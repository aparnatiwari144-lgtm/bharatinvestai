"""
Modular news sentiment processing and structured schema interface.

Defines Pydantic models for structured financial news items, provides
an LLM interface (Gemini / LiteLLM / REST) for headline parsing with JSON schema,
and includes a deterministic mock generator ensuring zero lookahead leakage
(all news for trading day t is published strictly BEFORE market close on day t).
"""

from __future__ import annotations

import hashlib
import json
import logging
import os
from datetime import datetime, time, timedelta
from enum import Enum
from typing import Any, Dict, List, Literal, Optional, Sequence

import numpy as np
import pandas as pd
from pydantic import BaseModel, Field, field_validator

logger = logging.getLogger(__name__)

# Impact weight mapping for feature aggregation
IMPACT_WEIGHTS = {
    "low": 1.0,
    "medium": 2.0,
    "high": 3.0,
}


class ImpactLevel(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"


class StructuredNews(BaseModel):
    """
    Pydantic schema for structured news features extracted from raw articles/headlines.
    """
    ticker: str = Field(..., description="Stock ticker symbol (e.g. 'AAPL', 'RELIANCE.NS')")
    timestamp: datetime = Field(..., description="UTC publication timestamp")
    sentiment_score: float = Field(
        ...,
        ge=-1.0,
        le=1.0,
        description="Calibrated sentiment polarity from -1.0 (very negative) to 1.0 (very positive)",
    )
    impact: Literal["low", "medium", "high"] = Field(
        ...,
        description="Anticipated market impact magnitude",
    )
    topics: List[str] = Field(
        default_factory=list,
        description="Key financial topics/categories (e.g. ['earnings', 'guidance'])",
    )
    summary: str = Field(
        ...,
        description="One-sentence condensed financial summary of the news item",
    )

    @field_validator("sentiment_score")
    @classmethod
    def round_score(cls, v: float) -> float:
        return round(float(v), 4)


class NewsBatchResponse(BaseModel):
    """Container for batch LLM responses."""
    items: List[StructuredNews]


# Deterministic mock headline templates for financial news simulation
_MOCK_HEADLINE_TEMPLATES = [
    ("{ticker} beats Q{quarter} earnings estimates with record revenue growth", 0.78, "high", ["earnings", "revenue"]),
    ("Analyst upgrades {ticker} to Buy, raising price target by 15%", 0.65, "medium", ["analyst_rating", "target_price"]),
    ("{ticker} announces expansion into new high-margin enterprise markets", 0.52, "medium", ["expansion", "strategy"]),
    ("{ticker} introduces breakthrough AI capabilities in flagship product line", 0.70, "high", ["product", "ai"]),
    ("{ticker} declares quarterly dividend increase and expanded share buyback", 0.58, "medium", ["dividends", "buyback"]),
    ("{ticker} faces minor supply chain bottlenecks; production targets unchanged", -0.25, "low", ["supply_chain", "operations"]),
    ("Regulatory scrutiny intensifies regarding {ticker}'s market dominance", -0.62, "high", ["regulatory", "legal"]),
    ("{ticker} misses consensus margin expectations amid rising R&D expenditures", -0.55, "medium", ["earnings", "margins"]),
    ("Executive leadership transition announced at {ticker}", -0.15, "low", ["management", "governance"]),
    ("Broad sector selloff weighs on {ticker} despite steady fundamentals", -0.30, "medium", ["macro", "sector"]),
    ("Stable quarterly customer retention metrics reported by {ticker}", 0.20, "low", ["operations", "retention"]),
    ("{ticker} signs multi-year strategic partnership with key industry player", 0.60, "medium", ["partnership", "growth"]),
]


def parse_headline_with_llm(
    ticker: str,
    headline: str,
    timestamp: datetime,
    api_key: Optional[str] = None,
) -> Optional[StructuredNews]:
    """
    Parse a raw headline into StructuredNews format using an LLM.
    Supports Gemini API via google-genai or LiteLLM, with graceful fallback.

    Args:
        ticker: Symbol.
        headline: Raw headline text.
        timestamp: News publication timestamp.
    api_key: Optional API key (defaults to GEMINI_API_KEY).

    Returns:
        StructuredNews object or None if call fails.
    """
    active_key = api_key or os.getenv("GEMINI_API_KEY")
    if not active_key:
        logger.debug("No GEMINI_API_KEY found. Using deterministic fallback.")
        return None

    prompt = f"""
Analyze the following financial headline for stock ticker '{ticker}' published at {timestamp.isoformat()}.
Extract:
1. sentiment_score: float between -1.0 (extremely negative) and 1.0 (extremely positive), 0.0 is neutral.
2. impact: 'low', 'medium', or 'high'.
3. topics: list of 1-3 lowercase keywords.
4. summary: a concise 1-sentence synthesis.

Headline: "{headline}"

Respond ONLY with valid JSON conforming to:
{{
  "ticker": "{ticker}",
  "timestamp": "{timestamp.isoformat()}",
  "sentiment_score": float,
  "impact": "low" | "medium" | "high",
  "topics": ["topic1", "topic2"],
  "summary": "string"
}}
"""
    try:
        # Try importing google.genai or google.generativeai
        try:
            import google.generativeai as genai
            genai.configure(api_key=active_key)
            model = genai.GenerativeModel("gemini-1.5-flash")
            response = model.generate_content(
                prompt,
                generation_config={"response_mime_type": "application/json"}
            )
            data = json.loads(response.text)
            data["timestamp"] = timestamp
            data["ticker"] = ticker
            return StructuredNews(**data)
        except ImportError:
            pass

        # Try requests to Google Gemini REST endpoint directly
        import requests
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={active_key}"
        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"response_mime_type": "application/json"},
        }
        res = requests.post(url, json=payload, timeout=10)
        if res.status_code == 200:
            result_json = res.json()
            raw_text = result_json["candidates"][0]["content"]["parts"][0]["text"]
            data = json.loads(raw_text)
            data["timestamp"] = timestamp
            data["ticker"] = ticker
            return StructuredNews(**data)
        else:
            logger.warning(f"Gemini API returned status {res.status_code}: {res.text[:200]}")
            return None

    except Exception as exc:
        logger.warning(f"LLM parsing failed: {exc}. Falling back to deterministic generator.")
        return None


def generate_deterministic_mock_news(
    ticker: str,
    trading_dates: Sequence[pd.Timestamp | datetime],
    market_close_time: time = time(15, 30),
    articles_per_active_day: int = 2,
    news_probability: float = 0.75,
) -> List[StructuredNews]:
    """
    Generate deterministic, reproducible mock news items for a sequence of trading dates.

    STRICT LEAKAGE PREVENTION:
    All news items for trading day t are timestamped strictly BEFORE market_close_time on day t
    (specifically between 07:30 AM and 14:30 PM local market time), ensuring that on day t,
    all news features are available before the market closes and before day t's closing price is recorded.

    Args:
        ticker: Symbol.
        trading_dates: Sequence of trading day dates.
        market_close_time: Market close time (default 15:30).
        articles_per_active_day: Average number of news items per active day.
        news_probability: Probability that a given trading day has news.

    Returns:
        List of StructuredNews items sorted by timestamp.
    """
    news_items: List[StructuredNews] = []
    clean_ticker = ticker.upper()

    for date_item in trading_dates:
        dt = pd.to_datetime(date_item)
        date_str = dt.strftime("%Y-%m-%d")

        # Create deterministic seed from ticker + date
        seed_val = int(hashlib.md5(f"{clean_ticker}_{date_str}".encode("utf-8")).hexdigest()[:8], 16)
        rng = np.random.RandomState(seed_val)

        # Decide if news occurred on this day
        if rng.uniform(0.0, 1.0) > news_probability:
            continue

        num_articles = rng.randint(1, articles_per_active_day + 2)

        # Publication hours strictly before market close (e.g., between 8:00 AM and 14:30 PM)
        available_minutes = rng.choice(range(8 * 60, 14 * 60 + 30), size=num_articles, replace=False)
        available_minutes.sort()

        for minute_offset in available_minutes:
            hour = minute_offset // 60
            minute = minute_offset % 60
            pub_time = datetime(dt.year, dt.month, dt.day, hour, minute, 0)

            # Pick template deterministically
            template_idx = rng.randint(0, len(_MOCK_HEADLINE_TEMPLATES))
            template, base_sentiment, impact, topics = _MOCK_HEADLINE_TEMPLATES[template_idx]

            # Add slight deterministic jitter to sentiment
            jitter = rng.uniform(-0.08, 0.08)
            sentiment_score = float(np.clip(base_sentiment + jitter, -1.0, 1.0))

            quarter = ((dt.month - 1) // 3) + 1
            headline = template.format(ticker=clean_ticker, quarter=quarter)

            news_item = StructuredNews(
                ticker=clean_ticker,
                timestamp=pub_time,
                sentiment_score=round(sentiment_score, 4),
                impact=impact,
                topics=list(topics),
                summary=f"Automated news alert: {headline}",
            )
            news_items.append(news_item)

    # Sort strictly chronologically
    news_items.sort(key=lambda x: x.timestamp)
    logger.info(f"Generated {len(news_items)} mock news items for '{ticker}' across {len(trading_dates)} dates.")
    return news_items


def aggregate_news_sentiment(
    news_items: Sequence[StructuredNews],
    trading_dates: pd.DatetimeIndex,
    market_close_hour: int = 16,
    market_close_minute: int = 0,
) -> pd.DataFrame:
    """
    Aggregate news items into daily numerical features aligned with trading dates.

    STRICT LEAKAGE PREVENTION:
    For any trading day t, only news published strictly BEFORE market close on day t
    (and after market close of day t-1) is included in day t's feature vector.

    Args:
        news_items: Sequence of StructuredNews items.
        trading_dates: DatetimeIndex of trading days (normalized YYYY-MM-DD).
        market_close_hour: Hour of market close (default 16 for US, 15:30 for India).
        market_close_minute: Minute of market close.

    Returns:
        DataFrame indexed by trading_dates with daily sentiment features:
        - news_sentiment_mean
        - news_sentiment_weighted
        - news_sentiment_std
        - news_impact_max (0: none, 1: low, 2: medium, 3: high)
        - news_article_count
        - news_positive_ratio
        - news_negative_ratio
    """
    # Initialize empty features container
    feature_cols = [
        "news_sentiment_mean",
        "news_sentiment_weighted",
        "news_sentiment_std",
        "news_impact_max",
        "news_article_count",
        "news_positive_ratio",
        "news_negative_ratio",
    ]
    df = pd.DataFrame(0.0, index=trading_dates, columns=feature_cols)

    if not news_items:
        return df

    # Convert news items to DataFrame for fast vectorized grouping
    records = []
    for item in news_items:
        impact_num = IMPACT_WEIGHTS.get(item.impact, 1.0)
        records.append({
            "timestamp": pd.to_datetime(item.timestamp),
            "sentiment": item.sentiment_score,
            "impact_weight": impact_num,
            "is_pos": 1.0 if item.sentiment_score > 0.05 else 0.0,
            "is_neg": 1.0 if item.sentiment_score < -0.05 else 0.0,
        })
    news_df = pd.DataFrame(records)

    # For each trading day t, determine valid news cutoff window:
    # Window starts after day t-1 market close and ends at day t market close.
    # Note: For the very first day, cutoff starts at beginning of that day.
    sorted_dates = trading_dates.sort_values()

    for i, current_day in enumerate(sorted_dates):
        current_close = current_day.replace(hour=market_close_hour, minute=market_close_minute, second=0)

        if i == 0:
            prev_close = current_day.replace(hour=0, minute=0, second=0)
        else:
            prev_day = sorted_dates[i - 1]
            prev_close = prev_day.replace(hour=market_close_hour, minute=market_close_minute, second=0)

        # Strictly before current market close and after previous close
        mask = (news_df["timestamp"] > prev_close) & (news_df["timestamp"] <= current_close)
        day_news = news_df[mask]

        if not day_news.empty:
            count = len(day_news)
            mean_sent = day_news["sentiment"].mean()
            # Weighted average sentiment by impact magnitude
            weighted_sent = (day_news["sentiment"] * day_news["impact_weight"]).sum() / day_news["impact_weight"].sum()
            std_sent = day_news["sentiment"].std() if count > 1 else 0.0
            max_impact = day_news["impact_weight"].max()
            pos_ratio = day_news["is_pos"].sum() / count
            neg_ratio = day_news["is_neg"].sum() / count

            df.loc[current_day, "news_sentiment_mean"] = float(mean_sent)
            df.loc[current_day, "news_sentiment_weighted"] = float(weighted_sent)
            df.loc[current_day, "news_sentiment_std"] = float(std_sent if not np.isnan(std_sent) else 0.0)
            df.loc[current_day, "news_impact_max"] = float(max_impact)
            df.loc[current_day, "news_article_count"] = float(count)
            df.loc[current_day, "news_positive_ratio"] = float(pos_ratio)
            df.loc[current_day, "news_negative_ratio"] = float(neg_ratio)

    return df
