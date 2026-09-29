"""
Comprehensive Unit and Integration Tests for Phase A ML Pipeline.
"""

from __future__ import annotations

import datetime
from datetime import time

import numpy as np
import pandas as pd
import pytest
from pydantic import ValidationError

from src.data_loader import clean_yfinance_dataframe, resolve_default_benchmark
from src.features import (
    build_technical_features,
    compute_log_returns,
    compute_moving_averages,
    compute_rsi,
    compute_rolling_volatility,
    compute_volume_features,
)
from src.news_sentiment import (
    StructuredNews,
    aggregate_news_sentiment,
    generate_deterministic_mock_news,
)
from src.pipeline import (
    build_pipeline,
    chronological_split,
    create_leak_free_target,
    verify_no_lookahead_bias,
)


def create_synthetic_ohlcv(n_days: int = 100, seed: int = 42) -> pd.DataFrame:
    """Generate synthetic daily OHLCV data for reproducible testing."""
    rng = np.random.RandomState(seed)
    dates = pd.date_range("2024-01-01", periods=n_days, freq="B")

    # Geometric Brownian Motion
    daily_returns = rng.normal(0.0005, 0.015, size=n_days)
    price_paths = 100.0 * np.exp(np.cumsum(daily_returns))

    highs = price_paths * (1.0 + rng.uniform(0.002, 0.015, size=n_days))
    lows = price_paths * (1.0 - rng.uniform(0.002, 0.015, size=n_days))
    opens = price_paths * (1.0 + rng.uniform(-0.005, 0.005, size=n_days))
    volumes = rng.lognormal(14.0, 0.5, size=n_days)

    df = pd.DataFrame(
        {
            "Open": opens,
            "High": highs,
            "Low": lows,
            "Close": price_paths,
            "Volume": volumes,
        },
        index=dates,
    )
    df.index.name = "Date"
    return df


def test_resolve_default_benchmark():
    assert resolve_default_benchmark("AAPL") == "^GSPC"
    assert resolve_default_benchmark("MSFT") == "^GSPC"
    assert resolve_default_benchmark("RELIANCE.NS") == "^NSEI"
    assert resolve_default_benchmark("TCS.BO") == "^NSEI"


def test_clean_yfinance_dataframe():
    df = create_synthetic_ohlcv(20)
    # Add duplicated index and reverse order to test sorting & deduplication
    df_messy = pd.concat([df, df.iloc[[-1]]]).iloc[::-1]
    cleaned = clean_yfinance_dataframe(df_messy, "TEST")

    assert cleaned.index.is_monotonic_increasing
    assert not cleaned.index.duplicated().any()
    assert list(cleaned.columns) == ["Open", "High", "Low", "Close", "Volume"]


def test_rsi_bounds_and_properties():
    df = create_synthetic_ohlcv(100)
    rsi = compute_rsi(df["Close"], period=14).dropna()

    assert not rsi.empty
    assert (rsi >= 0.0).all() and (rsi <= 100.0).all()
    # Check monotonically increasing prices lead to high RSI
    up_series = pd.Series(np.linspace(10, 200, 50), index=pd.date_range("2024-01-01", periods=50, freq="B"))
    rsi_up = compute_rsi(up_series, period=14).dropna()
    assert rsi_up.iloc[-1] > 90.0


def test_moving_averages_and_momentum():
    df = create_synthetic_ohlcv(100)
    ret_df = compute_log_returns(df["Close"], lags=(1, 3, 5, 10))
    ma_df = compute_moving_averages(df["Close"], windows=(10, 20, 50))

    assert "log_ret_1d" in ret_df.columns
    assert "log_ret_10d" in ret_df.columns
    assert "price_to_sma_50" in ma_df.columns
    assert "price_to_ema_20" in ma_df.columns

    # Price to SMA ratio should center around 1.0
    ratios = ma_df["price_to_sma_20"].dropna()
    assert 0.7 < ratios.mean() < 1.3


def test_pydantic_news_schema():
    valid = StructuredNews(
        ticker="AAPL",
        timestamp=datetime.datetime(2026, 1, 15, 11, 0),
        sentiment_score=0.45,
        impact="medium",
        topics=["earnings"],
        summary="Positive quarterly updates.",
    )
    assert valid.sentiment_score == 0.45
    assert valid.impact == "medium"

    # Out of bounds sentiment score should raise ValidationError
    with pytest.raises(ValidationError):
        StructuredNews(
            ticker="AAPL",
            timestamp=datetime.datetime(2026, 1, 15, 11, 0),
            sentiment_score=1.5,  # Invalid: > 1.0
            impact="high",
            topics=[],
            summary="Invalid score test",
        )


def test_mock_news_strictly_before_market_close():
    dates = pd.date_range("2026-05-01", periods=15, freq="B")
    close_time = time(15, 30)
    news = generate_deterministic_mock_news("RELIANCE.NS", dates, market_close_time=close_time)

    for item in news:
        item_time = item.timestamp.time()
        assert item_time < close_time, f"Leakage detected! News item timestamp {item_time} >= close {close_time}!"


def test_target_shift_leak_free():
    df = create_synthetic_ohlcv(60)
    target, target_return = create_leak_free_target(df["Close"])

    # Verify last value is NaN
    assert pd.isna(target.iloc[-1])
    assert pd.isna(target_return.iloc[-1])

    # Verify shift logic: target_t == (Close_{t+1} > Close_t)
    for i in range(len(df) - 1):
        c_t = df["Close"].iloc[i]
        c_t1 = df["Close"].iloc[i + 1]
        assert target.iloc[i] == float(c_t1 > c_t)


def test_chronological_split_no_overlap():
    df = create_synthetic_ohlcv(100)
    features = build_technical_features(df).dropna()
    target, _ = create_leak_free_target(df["Close"])
    target = target.loc[features.index]

    X_train, y_train, X_test, y_test = chronological_split(features, target, train_ratio=0.8)

    assert len(X_train) + len(X_test) == len(features)
    assert X_train.index.max() < X_test.index.min()
    assert set(X_train.index).isdisjoint(set(X_test.index))
