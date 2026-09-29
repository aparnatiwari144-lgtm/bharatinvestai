"""
FastAPI Service for Directional Stock Predictions and Evidence-Backed Insights.

Provides:
- GET /api/v1/insight/{ticker}: Returns structured InsightResponse JSON fusing
  calibrated ML probabilities, ChromaDB evidence citations, and scenario forecasts.
- GET /health: Service liveness and readiness probe.
"""

from __future__ import annotations

import logging
import os
from contextlib import asynccontextmanager
from typing import Any, Dict

import uvicorn
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Response, status
from fastapi.middleware.cors import CORSMiddleware

from src.inference import PredictionService
from src.schema import InsightResponse

logger = logging.getLogger("app")
load_dotenv()

# Global singleton service instance
prediction_service: PredictionService | None = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifecycle manager to initialize PredictionService on startup."""
    global prediction_service
    if not os.getenv("GEMINI_API_KEY"):
        logger.info("GEMINI_API_KEY is not configured; using the deterministic grounded explanation fallback.")
    logger.info("Initializing PredictionService and vector store...")
    prediction_service = PredictionService()
    yield
    logger.info("Shutting down prediction service.")


app = FastAPI(
    title="Quantitative Directional Stock Prediction API",
    version="1.0.0",
    description="Fuses calibrated LightGBM/Logistic directional models with ChromaDB RAG and Gemini 2.5 Flash.",
    lifespan=lifespan,
)

# Enable CORS for frontend or external microservice consumption
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/", tags=["Health"])
@app.get("/health", tags=["Health"])
async def health_check() -> Dict[str, str]:
    """Service health probe."""
    return {
        "status": "healthy",
        "service": "directional-stock-prediction",
        "version": "1.0.0",
    }


@app.get(
    "/api/v1/insight/{ticker}",
    response_model=InsightResponse,
    tags=["Inference"],
    summary="Get Calibrated Directional Prediction & Grounded Insights",
)
async def get_stock_insight(ticker: str) -> Response:
    """
    Generate calibrated directional probability P(Close_{t+1} > Close_t),
    retrieve supporting ChromaDB filings/news evidence, and synthesize
    structured scenario projections.

    Args:
        ticker: Asset ticker symbol (e.g. 'AAPL', 'MSFT', 'RELIANCE.NS').

    Returns:
        JSON response conforming strictly to InsightResponse schema.
    """
    global prediction_service
    if prediction_service is None:
        prediction_service = PredictionService()

    clean_ticker = ticker.upper().strip()

    try:
        json_output = prediction_service.predict_and_explain(clean_ticker)
        return Response(content=json_output, media_type="application/json", status_code=status.HTTP_200_OK)
    except FileNotFoundError as fnf_err:
        logger.warning(f"Model or data missing for '{clean_ticker}': {fnf_err}")
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(fnf_err),
        )
    except Exception as exc:
        logger.exception(f"Inference error for ticker '{clean_ticker}': {exc}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Inference error for ticker '{clean_ticker}': {exc}",
        )


if __name__ == "__main__":
    uvicorn.run("app:app", host="0.0.0.0", port=8000, reload=False)
