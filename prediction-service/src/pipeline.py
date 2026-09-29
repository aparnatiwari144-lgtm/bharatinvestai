"""
End-to-end Directional Stock Prediction Pipeline.

Orchestrates data acquisition, technical indicator generation, news sentiment merging,
leak-free target construction, strict validation checks, and chronological time-series splitting.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd

from src.data_loader import load_market_and_benchmark, resolve_default_benchmark
from src.features import build_technical_features
from src.news_sentiment import (
    StructuredNews,
    aggregate_news_sentiment,
    generate_deterministic_mock_news,
)

logger = logging.getLogger(__name__)


@dataclass
class DatasetSplits:
    """Container for time-series train and validation/test datasets."""
    X_train: pd.DataFrame
    y_train: pd.Series
    X_test: pd.DataFrame
    y_test: pd.Series
    features_summary: pd.DataFrame
    metadata: Dict[str, Any]

    @property
    def feature_names(self) -> List[str]:
        return list(self.X_train.columns)

    @property
    def train_dates(self) -> Tuple[pd.Timestamp, pd.Timestamp]:
        return self.X_train.index[0], self.X_train.index[-1]

    @property
    def test_dates(self) -> Tuple[pd.Timestamp, pd.Timestamp]:
        return self.X_test.index[0], self.X_test.index[-1]


def create_leak_free_target(
    price_series: pd.Series,
) -> Tuple[pd.Series, pd.Series]:
    """
    Construct strictly leak-free directional target labels.

    Definition:
        target_t = 1 if Close_{t+1} > Close_t else 0
        target_return_t = (Close_{t+1} - Close_t) / Close_t

    To ensure that features at day t predict the directional movement into day t+1,
    the target is shifted backwards by 1 trading day:
        close.shift(-1) > close

    The last row will naturally become NaN (since tomorrow's close is not known
    at the end of the historical sample), and will be dropped.

    Args:
        price_series: Close price series indexed by date.

    Returns:
        Tuple of (binary_target_series, forward_return_series).
    """
    tomorrow_close = price_series.shift(-1)
    target = (tomorrow_close > price_series).astype(float)
    target_return = (tomorrow_close - price_series) / price_series

    # Mark the final row as NaN because tomorrow is unobserved
    target.iloc[-1] = np.nan
    target_return.iloc[-1] = np.nan

    target.name = "target"
    target_return.name = "target_forward_return"
    return target, target_return


def verify_no_lookahead_bias(
    raw_close: pd.Series,
    target: pd.Series,
    features: pd.DataFrame,
) -> Dict[str, bool]:
    """
    Rigorously verify absence of lookahead bias and data leakage:
    1. Verify target at index t exactly matches condition (Close_{t+1} > Close_t).
    2. Verify target at index t is NOT trivially derived from contemporaneous return (Close_t > Close_{t-1}).
    3. Verify index monotonicity and uniqueness.
    4. Verify no NaNs or Infinite values exist in features or target.

    Returns:
        Dictionary of check results.

    Raises:
        AssertionError: If any leakage or integrity violation is detected.
    """
    checks = {}

    # 1. Monotonicity & alignment
    assert features.index.is_monotonic_increasing, "Feature index must be strictly monotonically increasing!"
    assert not features.index.duplicated().any(), "Duplicate timestamps found in feature index!"
    assert target.index.equals(features.index), "Target index and feature index must match perfectly!"
    checks["index_monotonic_and_unique"] = True

    # 2. Target forward shift verification
    aligned_close = raw_close.loc[features.index]
    sample_eval_len = min(50, len(features) - 1)
    for idx in range(sample_eval_len):
        date_t = features.index[idx]
        date_t1 = raw_close.index[raw_close.index.get_loc(date_t) + 1]
        c_t = raw_close.loc[date_t]
        c_t1 = raw_close.loc[date_t1]
        expected_label = int(c_t1 > c_t)
        actual_label = int(target.loc[date_t])
        assert actual_label == expected_label, (
            f"Target leakage mismatch at {date_t}: Expected {expected_label} "
            f"(Close_t={c_t}, Close_t1={c_t1}), got {actual_label}."
        )
    checks["target_forward_shift_verified"] = True

    # 3. Contemporaneous independence check:
    # Ensure target_t is NOT simply today's return (Close_t > Close_{t-1})
    today_move = (aligned_close > aligned_close.shift(1)).dropna().astype(int)
    common_idx = today_move.index.intersection(target.index)
    match_rate = (today_move.loc[common_idx] == target.loc[common_idx]).mean()
    assert match_rate < 0.95, (
        f"Suspected leakage: Target matches contemporaneous move {match_rate*100:.1f}% of the time!"
    )
    checks["contemporaneous_independence"] = True

    # 4. No NaNs or Infs
    assert not features.isna().any().any(), "Feature matrix contains NaN values!"
    assert not np.isinf(features.values).any(), "Feature matrix contains Infinite values!"
    assert not target.isna().any(), "Target series contains NaN values!"
    checks["zero_nans_and_infs"] = True

    logger.info("Leakage and Data Integrity Validations PASSED.")
    return checks


def chronological_split(
    X: pd.DataFrame,
    y: pd.Series,
    train_ratio: float = 0.8,
) -> Tuple[pd.DataFrame, pd.Series, pd.DataFrame, pd.Series]:
    """
    Split time-series data chronologically into training and testing sets.

    NEVER uses random train_test_split to avoid future-to-past information leakage.

    Args:
        X: Feature matrix indexed by Date.
        y: Target series indexed by Date.
        train_ratio: Proportion of observations allocated to the training split (e.g. 0.8).

    Returns:
        Tuple of (X_train, y_train, X_test, y_test).
    """
    if not (0.1 < train_ratio < 0.95):
        raise ValueError(f"train_ratio must be between 0.1 and 0.95. Got {train_ratio}.")

    n_total = len(X)
    n_train = int(n_total * train_ratio)

    if n_train < 10 or (n_total - n_train) < 5:
        raise ValueError(f"Insufficient samples for train/test split: total={n_total}, n_train={n_train}.")

    X_train = X.iloc[:n_train].copy()
    y_train = y.iloc[:n_train].copy()

    X_test = X.iloc[n_train:].copy()
    y_test = y.iloc[n_train:].copy()

    # Strict chronological assertion
    train_max_date = X_train.index.max()
    test_min_date = X_test.index.min()
    assert train_max_date < test_min_date, (
        f"Chronological violation: train_max ({train_max_date}) >= test_min ({test_min_date})"
    )

    logger.info(
        f"Chronological split completed: Train={len(X_train)} samples ({X_train.index[0].date()} to {train_max_date.date()}), "
        f"Test={len(X_test)} samples ({test_min_date.date()} to {X_test.index[-1].date()})."
    )

    return X_train, y_train, X_test, y_test


def compute_feature_statistics(
    X: pd.DataFrame,
    y: pd.Series,
) -> pd.DataFrame:
    """
    Calculate feature distributions and point-biserial / Pearson correlation with binary target.

    Args:
        X: Feature matrix.
        y: Target vector.

    Returns:
        Summary DataFrame with columns: [mean, std, min, 25%, 50%, 75%, max, skew, corr_with_target].
    """
    stats_df = pd.DataFrame(index=X.columns)

    stats_df["mean"] = X.mean()
    stats_df["std"] = X.std()
    stats_df["min"] = X.min()
    stats_df["25%"] = X.quantile(0.25)
    stats_df["median"] = X.median()
    stats_df["75%"] = X.quantile(0.75)
    stats_df["max"] = X.max()
    stats_df["skew"] = X.skew()

    # Correlation with target
    corrs = []
    for col in X.columns:
        corr = X[col].corr(y)
        corrs.append(corr if not np.isnan(corr) else 0.0)
    stats_df["corr_with_target"] = corrs

    return stats_df


def build_pipeline(
    ticker: str,
    benchmark_ticker: Optional[str] = None,
    start_date: Optional[str | datetime] = None,
    end_date: Optional[str | datetime] = None,
    period: str = "3y",
    train_ratio: float = 0.8,
    news_items: Optional[List[StructuredNews]] = None,
    use_mock_news: bool = True,
) -> DatasetSplits:
    """
    Run end-to-end Phase A quantitative data engineering pipeline:
    1. Ingest historical daily OHLCV for asset and benchmark index.
    2. Compute causal technical indicators (log returns, momentum lags, MAs, RSI, vol, volume ratio, beta).
    3. Ingest and aggregate structured news sentiment strictly before market close.
    4. Construct leak-free shifted forward target (Close_{t+1} > Close_t).
    5. Cleanse and drop warmup NaNs.
    6. Execute strict lookahead validation checks.
    7. Split into chronological Train and Validation/Test sets.
    8. Generate statistical distribution summary and target correlations.

    Args:
        ticker: Symbol (e.g., 'AAPL' or 'RELIANCE.NS').
        benchmark_ticker: Optional benchmark symbol (e.g., '^GSPC' or '^NSEI').
        start_date: Historical start date.
        end_date: Historical end date.
        period: Historical lookback period (default '3y').
        train_ratio: Proportion for chronological train set (default 0.8).
        news_items: Optional pre-loaded structured news items.
        use_mock_news: Whether to generate deterministic mock news if news_items is None.

    Returns:
        DatasetSplits object containing processed train/test splits and metadata.
    """
    clean_ticker = ticker.upper().strip()
    active_benchmark = benchmark_ticker or resolve_default_benchmark(clean_ticker)

    logger.info(f"=== Starting Directional Stock Prediction Pipeline for '{clean_ticker}' ===")

    # 1. Download market & benchmark data
    stock_df, bench_df = load_market_and_benchmark(
        ticker=clean_ticker,
        benchmark_ticker=active_benchmark,
        start=start_date,
        end=end_date,
        period=period,
    )

    # 2. Compute technical features
    logger.info("Computing causal technical features...")
    tech_features = build_technical_features(stock_df, bench_df)

    # 3. News sentiment integration
    logger.info("Processing structured news sentiment...")
    is_indian_market = clean_ticker.endswith(".NS") or clean_ticker.endswith(".BO")
    market_close_hour = 15 if is_indian_market else 16
    market_close_minute = 30 if is_indian_market else 0

    if news_items is None and use_mock_news:
        news_items = generate_deterministic_mock_news(
            ticker=clean_ticker,
            trading_dates=stock_df.index,
            market_close_time=datetime(2000, 1, 1, market_close_hour, market_close_minute).time(),
        )

    if news_items:
        news_features = aggregate_news_sentiment(
            news_items=news_items,
            trading_dates=stock_df.index,
            market_close_hour=market_close_hour,
            market_close_minute=market_close_minute,
        )
    else:
        news_features = pd.DataFrame(index=stock_df.index)

    # 4. Construct leak-free target
    logger.info("Constructing leak-free target labels (Close_{t+1} > Close_t)...")
    target_series, target_return_series = create_leak_free_target(stock_df["Close"])

    # Combine all feature subsets and targets
    full_df = pd.concat([tech_features, news_features, target_series.to_frame(), target_return_series.to_frame()], axis=1)

    # 5. Drop NaN rows from rolling indicators warmup and shifted target
    initial_rows = len(full_df)
    full_df = full_df.dropna()
    clean_rows = len(full_df)
    dropped_rows = initial_rows - clean_rows
    logger.info(f"Dropped {dropped_rows} warmup/boundary rows with NaNs. {clean_rows} fully valid rows remain.")

    # Separate features and targets
    y = full_df["target"].astype(int)
    y_return = full_df["target_forward_return"]
    X = full_df.drop(columns=["target", "target_forward_return"])

    # 6. Strict validation assertions
    validation_checks = verify_no_lookahead_bias(raw_close=stock_df["Close"], target=y, features=X)

    # 7. Chronological train/test split
    X_train, y_train, X_test, y_test = chronological_split(X, y, train_ratio=train_ratio)

    # 8. Compute feature statistics on the training set (to prevent test leakage)
    features_summary = compute_feature_statistics(X_train, y_train)

    # Metadata
    train_pos_pct = float(y_train.mean() * 100.0)
    test_pos_pct = float(y_test.mean() * 100.0)

    metadata = {
        "ticker": clean_ticker,
        "benchmark": active_benchmark,
        "total_samples": clean_rows,
        "n_features": X.shape[1],
        "train_samples": len(X_train),
        "test_samples": len(X_test),
        "train_date_range": [str(X_train.index[0].date()), str(X_train.index[-1].date())],
        "test_date_range": [str(X_test.index[0].date()), str(X_test.index[-1].date())],
        "train_class_balance": {"class_0": int((y_train == 0).sum()), "class_1": int((y_train == 1).sum()), "pct_class_1": round(train_pos_pct, 2)},
        "test_class_balance": {"class_0": int((y_test == 0).sum()), "class_1": int((y_test == 1).sum()), "pct_class_1": round(test_pos_pct, 2)},
        "validation_checks": validation_checks,
    }

    logger.info(
        f"Pipeline complete for {clean_ticker}. Train class balance: {train_pos_pct:.2f}% positive | "
        f"Test class balance: {test_pos_pct:.2f}% positive."
    )

    return DatasetSplits(
        X_train=X_train,
        y_train=y_train,
        X_test=X_test,
        y_test=y_test,
        features_summary=features_summary,
        metadata=metadata,
    )
