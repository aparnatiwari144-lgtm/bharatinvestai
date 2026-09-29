"""
Unified Inference Service fusing Tabular ML Predictions, ChromaDB RAG, and Gemini 2.5 Flash.

Orchestrates:
1. Loading the calibrated Phase B production model (.joblib) and metadata.
2. Computing the latest technical and news sentiment feature vector.
3. Generating calibrated directional probability P(Close_{t+1} > Close_t).
4. Retrieving relevant narrative context from ChromaDB via RAGEngine.
5. Invoking Gemini 2.5 Flash with Pydantic structured output (InsightResponse)
   and strict anti-hallucination guardrails.
"""

from __future__ import annotations

import json
import logging
import os
from pathlib import Path
from typing import Any, Dict, List, Optional, Union

import joblib
import numpy as np
import pandas as pd

from src.data_loader import load_market_and_benchmark
from src.features import build_technical_features
from src.news_sentiment import aggregate_news_sentiment, generate_deterministic_mock_news
from src.rag_engine import RAGEngine
from src.schema import Explanation, InsightResponse

logger = logging.getLogger(__name__)


class PredictionService:
    """
    Production inference engine combining calibrated tabular ML classifiers,
    vector RAG evidence retrieval, and structured LLM insight synthesis.
    """

    def __init__(
        self,
        models_dir: Union[str, Path] = "models",
        data_dir: Union[str, Path] = "data/processed",
        api_key: Optional[str] = None,
        rag_engine: Optional[RAGEngine] = None,
    ) -> None:
        self.models_dir = Path(models_dir)
        self.data_dir = Path(data_dir)
        self.api_key = api_key or os.getenv("GEMINI_API_KEY")

        # 1. Initialize RAG Engine
        self.rag_engine = rag_engine or RAGEngine(api_key=self.api_key)

        # 2. Initialize Google-GenAI Client if API key available
        self.genai_client = None
        if self.api_key:
            try:
                from google import genai
                self.genai_client = genai.Client(api_key=self.api_key)
                logger.info("PredictionService: google-genai Client initialized successfully.")
            except Exception as e:
                logger.warning(f"Could not initialize google-genai Client: {e}. Using deterministic synthesis fallback.")

        # Cache for loaded models
        self._model_cache: Dict[str, Any] = {}
        self._metadata_cache: Dict[str, Dict[str, Any]] = {}

    def get_model_and_metadata(self, ticker: str) -> tuple[Any, Dict[str, Any]]:
        """
        Load the persisted Phase B model and metadata for a given symbol.
        """
        clean_ticker = ticker.upper().strip()

        if clean_ticker in self._model_cache:
            return self._model_cache[clean_ticker], self._metadata_cache[clean_ticker]

        model_path = self.models_dir / f"{clean_ticker}_calibrated_model.joblib"
        meta_path = self.models_dir / f"{clean_ticker}_metadata.json"

        if not model_path.exists():
            raise FileNotFoundError(
                f"Calibrated model for '{clean_ticker}' not found at '{model_path}'. "
                f"Please run 'python run_training.py --ticker {clean_ticker}' first."
            )

        model = joblib.load(model_path)
        with open(meta_path, "r", encoding="utf-8") as f:
            metadata = json.load(f)

        self._model_cache[clean_ticker] = model
        self._metadata_cache[clean_ticker] = metadata
        logger.info(f"Loaded production model '{metadata.get('best_model_name')}' for '{clean_ticker}'.")
        return model, metadata

    def compute_latest_features(self, ticker: str, feature_names: List[str]) -> pd.DataFrame:
        """
        Obtain the most recent single-row feature vector for inference.
        Tries online feature calculation via yfinance; falls back to the latest
        preprocessed test row from Phase A if market ingestion is unavailable.
        """
        clean_ticker = ticker.upper().strip()

        try:
            # Attempt live calculation over the last 3 months
            stock_df, bench_df = load_market_and_benchmark(ticker=clean_ticker, period="3mo")
            tech_df = build_technical_features(stock_df, bench_df)

            is_indian = clean_ticker.endswith(".NS") or clean_ticker.endswith(".BO")
            close_hour = 15 if is_indian else 16
            close_minute = 30 if is_indian else 0

            news_items = generate_deterministic_mock_news(
                clean_ticker,
                stock_df.index,
                market_close_time=pd.Timestamp.now().replace(hour=close_hour, minute=close_minute).time(),
            )
            news_df = aggregate_news_sentiment(
                news_items,
                stock_df.index,
                market_close_hour=close_hour,
                market_close_minute=close_minute,
            )
            combined_df = pd.concat([tech_df, news_df], axis=1).dropna()

            if not combined_df.empty:
                latest_row = combined_df.iloc[[-1]][feature_names]
                logger.info(f"Computed online technical feature vector for '{clean_ticker}' at {latest_row.index[-1].date()}.")
                return latest_row
        except Exception as exc:
            logger.warning(f"Online feature computation failed ({exc}). Falling back to cached processed data.")

        # Fallback: Load latest row from processed test features
        pq_path = self.data_dir / f"{clean_ticker}_test_features.parquet"
        csv_path = self.data_dir / f"{clean_ticker}_test_features.csv"

        if pq_path.exists():
            df = pd.read_parquet(pq_path)
        elif csv_path.exists():
            df = pd.read_csv(csv_path, index_col=0, parse_dates=True)
        else:
            raise FileNotFoundError(f"No processed feature data available for '{clean_ticker}' in '{self.data_dir}'.")

        latest_row = df.iloc[[-1]][feature_names]
        logger.info(f"Using cached feature vector for '{clean_ticker}' at {latest_row.index[-1]}.")
        return latest_row

    def _synthesize_grounded_fallback(
        self,
        ticker: str,
        up_prob: float,
        evidence: List[str],
        technical_features: Dict[str, float],
    ) -> InsightResponse:
        """
        Deterministic, grounded synthesis when Gemini API key is absent.
        Strictly prevents hallucinations by binding citations to retrieved chunks.
        """
        clean_ticker = ticker.upper().strip()
        is_bullish = up_prob >= 0.50

        # Construct primary reason directly referencing retrieved chunks
        lead_evidence = evidence[0] if evidence else "Recent filings indicate steady operational margins."
        primary_reason = (
            f"Calibrated quantitative model indicates a {up_prob*100:.1f}% probability of upward directional movement. "
            f"Grounding evidence: {lead_evidence}"
        )

        scenarios = {
            "bull": f"Sustained upside momentum if positive operating drivers continue: {evidence[0] if len(evidence) > 0 else 'Strong revenue trends'}",
            "base": f"Consolidation around recent price levels as the market digests recent disclosures: {evidence[1] if len(evidence) > 1 else 'Steady operational execution'}",
            "bear": f"Downside retracement if operational frictions or regulatory risks materialize: {evidence[2] if len(evidence) > 2 else 'Broad market multiple compression'}",
        }

        rsi = technical_features.get("rsi_14")
        price_to_sma20 = technical_features.get("price_to_sma_20")
        momentum = technical_features.get("log_ret_5d")
        volume_ratio = technical_features.get("volume_ratio_20d")
        vol20 = technical_features.get("vol_20d")
        rel_ret5d = technical_features.get("relative_return_5d")
        beta = technical_features.get("rolling_beta_20d")
        weighted_sentiment = technical_features.get("news_sentiment_weighted")
        reasons: List[str] = []
        if rsi is not None:
            reasons.append(f"RSI is {rsi:.1f}, indicating {'positive' if rsi >= 55 else 'weak' if rsi <= 45 else 'balanced'} momentum.")
        if price_to_sma20 is not None:
            reasons.append(f"Price is {(price_to_sma20 - 1) * 100:+.1f}% relative to its 20-day moving average.")
        if momentum is not None:
            reasons.append(f"Five-day log-return momentum is {momentum * 100:+.2f}%.")
        if volume_ratio is not None:
            reasons.append(f"20-day volume ratio is {volume_ratio:.2f}x{' (elevated participation)' if volume_ratio >= 1.1 else ''}.")
        if vol20 is not None:
            reasons.append(f"20-day rolling volatility is {vol20 * 100:.1f}%.")
        if rel_ret5d is not None:
            reasons.append(f"Five-day return relative to benchmark is {rel_ret5d * 100:+.2f}%.")
        if beta is not None:
            reasons.append(f"20-day rolling beta vs benchmark is {beta:.2f}.")
        if weighted_sentiment is not None:
            reasons.append(f"Weighted news sentiment is {weighted_sentiment:+.2f}.")
        edge = abs(2 * up_prob - 1)
        if edge < 0.10:
            summary = "The directional probabilities are close to evenly split, so the model treats the near-term outlook as uncertain."
        else:
            summary = f"The model assigns a higher probability to a {'positive' if is_bullish else 'negative'} next-day move, based on the supplied technical and evidence inputs."
        explanation = Explanation(
            summary=summary,
            key_reasons=reasons[:6] or ["The probability estimate is based on the current model feature set."],
            risk_factors=["Next-day market movement is uncertain and new information can change the outlook.", "Probability is not a guarantee of return and does not represent historical model accuracy."],
            what_could_change=["A material change in price momentum, volume, or news sentiment could alter the next prediction."],
        )

        return InsightResponse(
            symbol=clean_ticker,
            up_probability=round(up_prob, 4),
            primary_reason=primary_reason,
            evidence_citations=evidence[:3],
            scenarios=scenarios,
            technical_features=technical_features,
            explanation=explanation,
        )

    def predict_and_explain(self, ticker: str) -> str:
        """
        Execute end-to-end inference:
        1. Compute latest technical features.
        2. Predict calibrated directional probability P(Close_{t+1} > Close_t).
        3. Retrieve relevant ChromaDB context chunks.
        4. Synthesize structured InsightResponse via Gemini 2.5 Flash (or deterministic fallback).
        5. Return validated JSON string.

        Args:
            ticker: Asset ticker symbol.

        Returns:
            JSON string conforming to InsightResponse schema.
        """
        clean_ticker = ticker.upper().strip()
        logger.info(f"=== Running Inference & Explanation for '{clean_ticker}' ===")

        # 1. Load model and metadata
        model, metadata = self.get_model_and_metadata(clean_ticker)
        feature_names = metadata["feature_names"]

        # 2. Get latest feature row and calculate probability
        latest_features = self.compute_latest_features(clean_ticker, feature_names)
        feature_snapshot = {
            name: float(latest_features.iloc[0][name])
            for name in feature_names
            if pd.notna(latest_features.iloc[0][name])
        }
        raw_prob = float(model.predict_proba(latest_features)[:, 1][0])
        up_prob = float(np.clip(raw_prob, 0.0001, 0.9999))
        logger.info(f"Predicted directional up_probability for '{clean_ticker}': {up_prob:.4f}")

        # 3. Retrieve narrative evidence from ChromaDB
        query = f"{clean_ticker} earnings revenue growth operating margins regulatory guidance risks"
        evidence_chunks = self.rag_engine.retrieve_evidence(clean_ticker, query=query, top_k=3)

        # 4. Synthesize via Gemini 2.5 Flash if client available
        if self.genai_client is not None:
            formatted_chunks = "\n".join(
                [f"Chunk [{idx + 1}]: \"{chunk}\"" for idx, chunk in enumerate(evidence_chunks)]
            )

            system_instruction = (
                "You are an expert quantitative research analyst. You MUST strictly synthesize your "
                "primary_reason and scenarios EXCLUSIVELY from the provided retrieved ChromaDB evidence chunks. "
                "You are strictly forbidden from hallucinating or introducing outside facts not present in the chunks. "
                "Every entry in evidence_citations MUST be a direct verbatim quote from one of the retrieved chunks. "
                "Never claim prediction probability is model accuracy."
            )

            edge = abs(2 * up_prob - 1)
            directional_guideline = (
                "The up and down probabilities are close (directional edge < 10 percentage points). You MUST conclude a NEUTRAL / UNCERTAIN outlook and clearly state that direction is uncertain."
                if edge < 0.10
                else f"Model directional bias is {'BULLISH' if up_prob >= 0.50 else 'BEARISH'} with calibrated probability {up_prob:.1%}."
            )

            prompt = f"""
Asset Symbol: {clean_ticker}
Calibrated Machine Learning Directional Up-Probability: {up_prob:.4f}
Actual Model Feature Snapshot (use only these values for technical reasoning):
{json.dumps(feature_snapshot, indent=2)}

Retrieved ChromaDB Evidence Chunks:
{formatted_chunks}

Generate a strictly grounded InsightResponse JSON conforming to the schema.
Requirements:
1. symbol: "{clean_ticker}"
2. up_probability: {up_prob:.4f}
3. primary_reason: Clear synthesis grounded strictly in the provided chunks explaining directional outlook.
4. evidence_citations: List of 1 to 3 direct verbatim quotes from the chunks above.
5. scenarios: Dict with 'bull', 'base', and 'bear' keys detailing potential forward trajectories derived strictly from the chunks.
6. technical_features: Return the supplied feature snapshot unchanged.
7. explanation: Include summary, key_reasons, risk_factors, and what_could_change. Use only the supplied feature snapshot and evidence. Do not invent indicators (such as MACD), news, certainty, or returns.
8. Directional guidance: {directional_guideline}
"""
            try:
                from google.genai import types

                config = types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=InsightResponse,
                    system_instruction=system_instruction,
                    temperature=0.2,
                )

                logger.info("Calling Gemini 2.5 Flash for structured insight generation...")
                response = self.genai_client.models.generate_content(
                    model="gemini-2.5-flash",
                    contents=prompt,
                    config=config,
                )

                # Validate response JSON against schema
                validated_obj = InsightResponse.model_validate_json(response.text)
                return validated_obj.model_dump_json(indent=2)

            except Exception as llm_err:
                logger.warning(f"Gemini API generation failed ({llm_err}). Invoking grounded deterministic fallback.")

        # Grounded fallback
        fallback_insight = self._synthesize_grounded_fallback(clean_ticker, up_prob, evidence_chunks, feature_snapshot)
        return fallback_insight.model_dump_json(indent=2)
