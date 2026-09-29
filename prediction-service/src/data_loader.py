"""
Historical OHLCV data loader with automatic benchmark mapping.

Supports US equities (e.g., 'AAPL', 'MSFT', 'NVDA') and Indian equities
(e.g., 'RELIANCE.NS', 'TCS.NS', 'INFY.NS') via Yahoo Finance (yfinance).
"""

from __future__ import annotations

import logging
from datetime import datetime
from typing import Optional, Tuple

import pandas as pd
import yfinance as yf

logger = logging.getLogger(__name__)


def resolve_default_benchmark(ticker: str) -> str:
    """
    Resolve the default market benchmark index based on the ticker symbol.

    Args:
        ticker: Asset ticker symbol (e.g., 'AAPL', 'RELIANCE.NS').

    Returns:
        Benchmark ticker symbol ('^NSEI' for Indian tickers, '^GSPC' for others).
    """
    clean_ticker = ticker.upper().strip()
    if clean_ticker.endswith(".NS") or clean_ticker.endswith(".BO"):
        return "^NSEI"  # NIFTY 50 for National Stock Exchange of India
    return "^GSPC"      # S&P 500 for US and global assets


def clean_yfinance_dataframe(df: pd.DataFrame, ticker_name: str) -> pd.DataFrame:
    """
    Clean yfinance output: flattens MultiIndex columns, validates required OHLCV
    fields, standardizes timestamps to timezone-naive normalized dates, sorts
    chronologically, and drops duplicate rows.

    Args:
        df: Raw DataFrame returned by yfinance.
        ticker_name: Symbol name for informative error messages.

    Returns:
        Cleaned, sorted DataFrame with standard OHLCV columns.

    Raises:
        ValueError: If data is empty or missing required price columns.
    """
    if df is None or df.empty:
        raise ValueError(f"No historical data returned for ticker '{ticker_name}'.")

    clean_df = df.copy()

    # Handle yfinance MultiIndex columns (e.g., ('Close', 'AAPL'))
    if isinstance(clean_df.columns, pd.MultiIndex):
        level_0_names = [col[0] for col in clean_df.columns]
        if any(col in ["Open", "High", "Low", "Close", "Volume", "Adj Close"] for col in level_0_names):
            clean_df.columns = [col[0] for col in clean_df.columns]
        else:
            clean_df.columns = [col[1] for col in clean_df.columns]

    # Required OHLCV columns
    required_cols = ["Open", "High", "Low", "Close", "Volume"]
    missing_cols = [col for col in required_cols if col not in clean_df.columns]
    if missing_cols:
        raise ValueError(
            f"Data for '{ticker_name}' is missing required columns: {missing_cols}."
        )

    # Convert index to timezone-naive normalized datetime (YYYY-MM-DD)
    if not isinstance(clean_df.index, pd.DatetimeIndex):
        clean_df.index = pd.to_datetime(clean_df.index)

    if clean_df.index.tz is not None:
        clean_df.index = clean_df.index.tz_convert(None)

    clean_df.index = clean_df.index.normalize()
    clean_df.index.name = "Date"

    # Sort chronologically and drop duplicated dates
    clean_df = clean_df.sort_index()
    clean_df = clean_df[~clean_df.index.duplicated(keep="last")]

    # Coerce columns to numeric
    for col in required_cols:
        clean_df[col] = pd.to_numeric(clean_df[col], errors="coerce")

    # Retain standard columns plus Adj Close if available
    cols_to_keep = [col for col in ["Open", "High", "Low", "Close", "Adj Close", "Volume"] if col in clean_df.columns]
    clean_df = clean_df[cols_to_keep]

    return clean_df


def fetch_historical_data(
    ticker: str,
    start: Optional[str | datetime] = None,
    end: Optional[str | datetime] = None,
    period: str = "3y",
    interval: str = "1d",
) -> pd.DataFrame:
    """
    Download historical daily OHLCV data for a given ticker.

    Args:
        ticker: Symbol (e.g., 'AAPL', 'RELIANCE.NS', '^GSPC').
        start: Start date formatted as 'YYYY-MM-DD' or datetime object.
        end: End date formatted as 'YYYY-MM-DD' or datetime object.
        period: Period string (e.g. '1y', '2y', '3y', '5y', 'max') if start/end not specified.
        interval: Data frequency ('1d').

    Returns:
        Cleaned OHLCV DataFrame indexed by normalized Date.
    """
    logger.info(f"Downloading historical data for '{ticker}' (period={period}, start={start}, end={end})...")

    try:
        yf_ticker = yf.Ticker(ticker)
        if start or end:
            raw_df = yf_ticker.history(start=start, end=end, interval=interval, auto_adjust=False)
        else:
            raw_df = yf_ticker.history(period=period, interval=interval, auto_adjust=False)

        # Fallback to yf.download if history returned empty
        if raw_df is None or raw_df.empty:
            logger.warning(f"Ticker.history empty for '{ticker}'. Attempting yf.download...")
            raw_df = yf.download(
                ticker,
                start=start,
                end=end,
                period=period if not (start or end) else None,
                interval=interval,
                auto_adjust=False,
                progress=False,
            )

        clean_df = clean_yfinance_dataframe(raw_df, ticker)
        logger.info(
            f"Successfully fetched {len(clean_df)} bars for '{ticker}' "
            f"from {clean_df.index[0].date()} to {clean_df.index[-1].date()}."
        )
        return clean_df

    except Exception as exc:
        logger.error(f"Failed to fetch data for ticker '{ticker}': {exc}")
        raise


def load_market_and_benchmark(
    ticker: str,
    benchmark_ticker: Optional[str] = None,
    start: Optional[str | datetime] = None,
    end: Optional[str | datetime] = None,
    period: str = "3y",
) -> Tuple[pd.DataFrame, pd.DataFrame]:
    """
    Fetch historical data for both asset ticker and its market benchmark index.

    Args:
        ticker: Asset ticker (e.g. 'AAPL' or 'RELIANCE.NS').
        benchmark_ticker: Optional benchmark ticker. Defaults to '^NSEI' or '^GSPC'.
        start: Start date.
        end: End date.
        period: Historical period.

    Returns:
        Tuple of (stock_df, benchmark_df).
    """
    resolved_benchmark = benchmark_ticker or resolve_default_benchmark(ticker)
    logger.info(f"Using benchmark '{resolved_benchmark}' for asset '{ticker}'.")

    stock_df = fetch_historical_data(ticker=ticker, start=start, end=end, period=period)
    bench_df = fetch_historical_data(ticker=resolved_benchmark, start=start, end=end, period=period)

    return stock_df, bench_df
