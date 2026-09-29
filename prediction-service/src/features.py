"""
Technical feature engineering module using Pandas and NumPy.

Computes mathematically sound, causal, leak-free technical indicators:
- Daily log returns and multi-horizon momentum lags (1d, 3d, 5d, 10d).
- Simple and Exponential Moving Averages (10, 20, 50) and price-to-MA ratios.
- Relative Strength Index (RSI 14-period) with Wilder's exponential smoothing.
- Rolling volatility (5-day and 20-day standard deviation of log returns).
- Rolling volume ratio (today's volume / 20-day volume SMA).
- Benchmark/Index relative return (stock return - benchmark return) and rolling beta.
"""

from __future__ import annotations

import logging
from typing import Optional, Sequence

import numpy as np
import pandas as pd

logger = logging.getLogger(__name__)


def compute_log_returns(
    series: pd.Series,
    lags: Sequence[int] = (1, 3, 5, 10),
) -> pd.DataFrame:
    """
    Compute daily log returns and cumulative multi-horizon momentum returns.

    Formula:
        log_ret_k = ln(Close_t / Close_{t-k})

    Args:
        series: Price series (typically Close price).
        lags: Horizons in trading days over which to calculate log returns.

    Returns:
        DataFrame with columns for each horizon, plus past-return lags.
    """
    df = pd.DataFrame(index=series.index)
    eps = 1e-9

    # Multi-day momentum (cumulative log return over window)
    for lag in lags:
        df[f"log_ret_{lag}d"] = np.log(series / (series.shift(lag) + eps))

    # Single-day lagged log returns (information from previous individual days)
    base_1d = df["log_ret_1d"]
    df["log_ret_lag_1"] = base_1d.shift(1)
    df["log_ret_lag_2"] = base_1d.shift(2)
    df["log_ret_lag_3"] = base_1d.shift(3)
    df["log_ret_lag_5"] = base_1d.shift(5)

    return df


def compute_moving_averages(
    series: pd.Series,
    windows: Sequence[int] = (10, 20, 50),
) -> pd.DataFrame:
    """
    Compute Simple Moving Averages (SMA), Exponential Moving Averages (EMA),
    and scale-invariant Price-to-MA ratios.

    Args:
        series: Close price series.
        windows: Window lengths in trading days.

    Returns:
        DataFrame containing SMAs, EMAs, and their price ratios.
    """
    df = pd.DataFrame(index=series.index)
    eps = 1e-9

    for w in windows:
        sma = series.rolling(window=w, min_periods=w).mean()
        ema = series.ewm(span=w, adjust=False, min_periods=w).mean()

        df[f"sma_{w}"] = sma
        df[f"ema_{w}"] = ema
        df[f"price_to_sma_{w}"] = series / (sma + eps)
        df[f"price_to_ema_{w}"] = series / (ema + eps)

    return df


def compute_rsi(
    series: pd.Series,
    period: int = 14,
) -> pd.Series:
    """
    Compute Wilder's Relative Strength Index (RSI).

    Args:
        series: Close price series.
        period: Lookback period (default 14).

    Returns:
        Series containing RSI values bounded between 0 and 100.
    """
    delta = series.diff()
    gain = delta.clip(lower=0.0)
    loss = -delta.clip(upper=0.0)

    # Wilder's exponential smoothing (alpha = 1 / period)
    avg_gain = gain.ewm(alpha=1.0 / period, min_periods=period, adjust=False).mean()
    avg_loss = loss.ewm(alpha=1.0 / period, min_periods=period, adjust=False).mean()

    rs = avg_gain / (avg_loss + 1e-9)
    rsi = 100.0 - (100.0 / (1.0 + rs))

    # Boundary handling
    rsi = rsi.mask(avg_loss == 0.0, 100.0)
    rsi = rsi.mask((avg_gain == 0.0) & (avg_loss == 0.0), 50.0)
    rsi.name = f"rsi_{period}"
    return rsi


def compute_rolling_volatility(
    log_returns: pd.Series,
    windows: Sequence[int] = (5, 20),
    annualize: bool = False,
) -> pd.DataFrame:
    """
    Compute rolling standard deviation of daily log returns.

    Args:
        log_returns: 1-day log returns series.
        windows: Rolling windows in trading days.
        annualize: If True, scale by sqrt(252).

    Returns:
        DataFrame containing rolling volatility indicators.
    """
    df = pd.DataFrame(index=log_returns.index)
    scale = np.sqrt(252.0) if annualize else 1.0

    for w in windows:
        col_name = f"vol_{w}d" + ("_annual" if annualize else "")
        df[col_name] = log_returns.rolling(window=w, min_periods=w).std() * scale

    return df


def compute_volume_features(
    volume: pd.Series,
    window: int = 20,
) -> pd.DataFrame:
    """
    Compute rolling volume ratio and volume dynamics.

    Args:
        volume: Daily volume series.
        window: Rolling baseline window (default 20).

    Returns:
        DataFrame containing volume ratio and log volume changes.
    """
    df = pd.DataFrame(index=volume.index)
    eps = 1.0  # safe small constant for volume

    volume_sma = volume.rolling(window=window, min_periods=window).mean()
    df[f"volume_ratio_{window}d"] = volume / (volume_sma + eps)
    df["log_volume_change_1d"] = np.log((volume + eps) / (volume.shift(1) + eps))

    return df


def compute_benchmark_relative_features(
    stock_close: pd.Series,
    benchmark_close: pd.Series,
    beta_window: int = 20,
) -> pd.DataFrame:
    """
    Compute stock performance relative to its benchmark index:
    - Relative 1-day and 5-day log return (stock return - benchmark return).
    - Rolling 20-day Beta and Alpha.

    Args:
        stock_close: Stock close price series.
        benchmark_close: Benchmark close price series.
        beta_window: Rolling window for beta/alpha calculation.

    Returns:
        DataFrame of relative benchmark features.
    """
    # Align dates
    combined = pd.DataFrame({
        "stock": stock_close,
        "bench": benchmark_close,
    }).dropna(how="all")

    # Forward fill isolated missing benchmark trading holidays if needed
    combined["stock"] = combined["stock"].ffill()
    combined["bench"] = combined["bench"].ffill()

    stock_ret_1d = np.log(combined["stock"] / combined["stock"].shift(1))
    bench_ret_1d = np.log(combined["bench"] / combined["bench"].shift(1))

    stock_ret_5d = np.log(combined["stock"] / combined["stock"].shift(5))
    bench_ret_5d = np.log(combined["bench"] / combined["bench"].shift(5))

    df = pd.DataFrame(index=combined.index)
    df["relative_return_1d"] = stock_ret_1d - bench_ret_1d
    df["relative_return_5d"] = stock_ret_5d - bench_ret_5d

    # Rolling beta: cov(stock, bench) / var(bench)
    cov = stock_ret_1d.rolling(window=beta_window, min_periods=beta_window).cov(bench_ret_1d)
    var = bench_ret_1d.rolling(window=beta_window, min_periods=beta_window).var()
    beta = cov / (var + 1e-9)
    alpha = (
        stock_ret_1d.rolling(window=beta_window, min_periods=beta_window).mean()
        - beta * bench_ret_1d.rolling(window=beta_window, min_periods=beta_window).mean()
    )

    df[f"rolling_beta_{beta_window}d"] = beta
    df[f"rolling_alpha_{beta_window}d"] = alpha

    return df


def build_technical_features(
    stock_df: pd.DataFrame,
    benchmark_df: Optional[pd.DataFrame] = None,
) -> pd.DataFrame:
    """
    End-to-end technical feature calculation on OHLCV market data.

    All indicators are computed strictly causally (only information up to day t is used).

    Args:
        stock_df: Cleaned OHLCV DataFrame for the target stock.
        benchmark_df: Cleaned OHLCV DataFrame for the benchmark index (optional).

    Returns:
        DataFrame containing all technical features indexed by Date.
    """
    close = stock_df["Close"]
    volume = stock_df["Volume"]
    feature_dfs = []

    # 1. Log returns & momentum lags
    ret_df = compute_log_returns(close, lags=(1, 3, 5, 10))
    feature_dfs.append(ret_df)

    # 2. Moving averages & price-to-MA ratios
    ma_df = compute_moving_averages(close, windows=(10, 20, 50))
    feature_dfs.append(ma_df)

    # 3. Relative Strength Index (RSI-14)
    rsi_14 = compute_rsi(close, period=14)
    feature_dfs.append(rsi_14.to_frame())

    # 4. Rolling volatility (5-day & 20-day)
    vol_df = compute_rolling_volatility(ret_df["log_ret_1d"], windows=(5, 20))
    feature_dfs.append(vol_df)

    # 5. Rolling volume ratio (20-day)
    vol_ratio_df = compute_volume_features(volume, window=20)
    feature_dfs.append(vol_ratio_df)

    # 6. Benchmark relative return
    if benchmark_df is not None and not benchmark_df.empty:
        rel_df = compute_benchmark_relative_features(close, benchmark_df["Close"], beta_window=20)
        feature_dfs.append(rel_df)

    # Concatenate all feature subsets
    features_df = pd.concat(feature_dfs, axis=1)

    # Keep only dates that exist in stock_df
    features_df = features_df.reindex(stock_df.index)

    return features_df
