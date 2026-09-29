"""
BharatInvest AI Engine — FastAPI Microservice.
Fuses real-time Indian stock market data, Google Gemini 2.5 Flash RAG analysis,
and calibrated LightGBM machine learning predictions.
"""

from __future__ import annotations

import logging
import os
from typing import Any, Dict, List, Optional

import uvicorn
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Response, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# Load environment variables
load_dotenv()

from services.event_detector import detect_events
from services.evidence_store import load_corpus
from services.gemini_rag import GeminiRAGEngine
from services.news_scraper import scrape_stock_news
from services.predictor import HybridPredictor
from services.rag_engine import generate_reasons_for_events

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("ai-engine")

app = FastAPI(
    title="BharatInvest AI Engine",
    version="2.0.0",
    description="Microservice providing real-time financial RAG analysis, LightGBM directional prediction, and portfolio impact intelligence.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize engines
gemini_rag = GeminiRAGEngine()
predictor = HybridPredictor(gemini_client=gemini_rag.client)


@app.on_event("startup")
async def startup_event():
    try:
        load_corpus()
    except Exception as e:
        logger.warning(f"Note on corpus loading: {e}")
    logger.info("BharatInvest AI Engine initialized successfully on port 8000.")


# ───────────────────────────────────────────────────────────
# Request / Response Models
# ───────────────────────────────────────────────────────────

class Point(BaseModel):
    time: str
    price: float
    volume: Optional[int] = 0


class IntradayRequest(BaseModel):
    symbol: str
    data: List[Point]


class WhyItMovedRequest(BaseModel):
    symbol: str
    price: Optional[float] = None
    change: Optional[float] = None
    changePercent: Optional[float] = None
    sector: Optional[str] = "Equities"


class HoldingItem(BaseModel):
    symbol: str
    quantity: float
    buy_price: float
    current_price: Optional[float] = None


class PortfolioImpactRequest(BaseModel):
    holdings: List[HoldingItem]


class CompareRequest(BaseModel):
    symbol1: str
    symbol2: str


# ───────────────────────────────────────────────────────────
# Health Endpoints
# ───────────────────────────────────────────────────────────

@app.get("/", tags=["Health"])
@app.get("/health", tags=["Health"])
@app.get("/api/health", tags=["Health"])
def health_check() -> Dict[str, Any]:
    return {
        "status": "healthy",
        "service": "bharatinvest-ai-engine",
        "version": "2.0.0",
        "gemini_active": gemini_rag.client is not None,
    }


# ───────────────────────────────────────────────────────────
# "Why It Moved" — Real-Time News + Gemini 2.5 Flash RAG
# ───────────────────────────────────────────────────────────

@app.post("/api/why-it-moved", tags=["RAG Analysis"])
def why_it_moved(req: WhyItMovedRequest) -> Dict[str, Any]:
    """
    1. Scrapes real-time news for the stock from Google News and Yahoo Finance.
    2. Passes news to Google Gemini 2.5 Flash (or grounded fallback).
    3. Returns precise explanation with transparent cited evidence chain and Bull/Base/Bear scenarios.
    """
    clean_sym = req.symbol.upper().replace(".NS", "").replace(".BO", "")
    try:
        # 1. Scrape real-time news
        news_items = scrape_stock_news(clean_sym, limit=5)

        # Default price and change if not provided
        price = req.price if req.price is not None else 3000.0
        change = req.change if req.change is not None else 15.0
        change_pct = req.changePercent if req.changePercent is not None else 0.50

        # 2. RAG Synthesis
        result = gemini_rag.explain_stock_movement(
            symbol=clean_sym,
            price=price,
            change=change,
            change_percent=change_pct,
            news_articles=news_items,
            sector=req.sector or "Equities",
        )
        return result

    except Exception as exc:
        logger.exception(f"Error in /api/why-it-moved for {clean_sym}: {exc}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to generate Why It Moved analysis: {exc}",
        )


# ───────────────────────────────────────────────────────────
# "Tomorrow's Outlook" — Hybrid LightGBM + LLM Prediction
# ───────────────────────────────────────────────────────────

@app.get("/api/v1/insight/{ticker}", tags=["Prediction"])
def get_prediction_insight(ticker: str) -> Dict[str, Any]:
    """
    Directional prediction combining calibrated LightGBM models with
    online technical feature engineering and qualitative Gemini scenario reasoning.
    """
    clean_sym = ticker.upper().strip()
    try:
        insight = predictor.predict_outlook(clean_sym)
        return insight
    except Exception as exc:
        logger.exception(f"Prediction error for {clean_sym}: {exc}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Prediction error for {clean_sym}: {exc}",
        )


# ───────────────────────────────────────────────────────────
# Intraday Event Detection with Grounded Reasons
# ───────────────────────────────────────────────────────────

@app.post("/api/events", tags=["Anomaly Detection"])
def analyze_events(req: IntradayRequest) -> Dict[str, Any]:
    """
    Detects intraday anomaly price shocks and annotates them with grounded event context.
    """
    try:
        raw_data = [p.dict() for p in req.data]
        processed_data = detect_events(raw_data)
        final_data = generate_reasons_for_events(req.symbol, processed_data)
        return {"symbol": req.symbol, "events": final_data}
    except Exception as e:
        logger.error(f"Error in /api/events: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ───────────────────────────────────────────────────────────
# Portfolio Impact & Thesis Health Alerts
# ───────────────────────────────────────────────────────────

@app.post("/api/portfolio-impact", tags=["Portfolio"])
def calculate_portfolio_impact(req: PortfolioImpactRequest) -> Dict[str, Any]:
    """
    Evaluates each held stock's quantitative outlook and calculates:
    - Monetary (₹) impact
    - Proactive Thesis Health Alerts (flags when bearish signal appears for held stocks)
    - Total portfolio scenario simulations (Bull, Base, Bear)
    """
    items = []
    total_invested = 0.0
    total_current_value = 0.0
    total_bull_impact = 0.0
    total_bear_impact = 0.0
    alerts = []

    for h in req.holdings:
        sym = h.symbol.upper().replace(".NS", "").replace(".BO", "")
        invested = h.quantity * h.buy_price
        total_invested += invested

        # Predict outlook for held stock
        try:
            outlook = predictor.predict_outlook(sym)
            up_prob = outlook["up_probability"]
            label = "NEUTRAL" if abs(up_prob - 0.5) < 0.05 else "BULLISH" if up_prob > 0.5 else "BEARISH"
            cur_price = h.current_price or h.buy_price
        except Exception:
            label = "NEUTRAL"
            up_prob = 0.50
            cur_price = h.current_price or h.buy_price

        current_val = h.quantity * cur_price
        total_current_value += current_val
        pnl = current_val - invested
        pnl_pct = (pnl / invested) * 100 if invested > 0 else 0.0

        # Scenario impact in ₹: Bull +2.5%, Bear -2.5%
        bull_val_change = current_val * 0.025
        bear_val_change = -(current_val * 0.025)
        total_bull_impact += bull_val_change
        total_bear_impact += bear_val_change

        # Check for Thesis Health Alerts
        thesis_status = "HEALTHY"
        if label == "BEARISH":
            thesis_status = "BEARISH_ALERT"
            alerts.append({
                "symbol": sym,
                "type": "BEARISH_SIGNAL",
                "severity": "HIGH",
                "message": f"Bearish signal detected for {sym}. Quantitative model estimates {round((1-up_prob)*100)}% probability of downward continuation.",
                "potentialLoss": abs(round(bear_val_change, 2)),
                "action": "Review thesis and monitor stop-loss support levels.",
            })
        elif pnl_pct < -8.0:
            thesis_status = "UNDERPERFORMING"
            alerts.append({
                "symbol": sym,
                "type": "DRAWDOWN_WARNING",
                "severity": "MODERATE",
                "message": f"{sym} is trading at a {pnl_pct:.1f}% drawdown from your buy price.",
                "potentialLoss": abs(round(pnl, 2)),
                "action": "Assess whether the original investment thesis remains intact.",
            })

        items.append({
            "symbol": sym,
            "quantity": h.quantity,
            "buy_price": h.buy_price,
            "current_price": cur_price,
            "invested": round(invested, 2),
            "current_value": round(current_val, 2),
            "pnl": round(pnl, 2),
            "pnl_percent": round(pnl_pct, 2),
            "ai_outlook": label,
            "up_probability": up_prob,
            "thesis_status": thesis_status,
            "bull_case_impact_inr": round(bull_val_change, 2),
            "bear_case_impact_inr": round(bear_val_change, 2),
        })

    return {
        "summary": {
            "total_invested": round(total_invested, 2),
            "total_current_value": round(total_current_value, 2),
            "total_unrealized_pnl": round(total_current_value - total_invested, 2),
            "bull_scenario_impact": round(total_bull_impact, 2),
            "bear_scenario_impact": round(total_bear_impact, 2),
        },
        "holdings": items,
        "alerts": alerts,
    }


# ───────────────────────────────────────────────────────────
# Stock Comparison Analysis
# ───────────────────────────────────────────────────────────

@app.post("/api/compare", tags=["Comparison"])
def compare_stocks(req: CompareRequest) -> Dict[str, Any]:
    """
    Generates comparative analysis between two Indian equities.
    """
    s1 = req.symbol1.upper().replace(".NS", "").replace(".BO", "")
    s2 = req.symbol2.upper().replace(".NS", "").replace(".BO", "")

    try:
        p1 = predictor.predict_outlook(s1)
        p2 = predictor.predict_outlook(s2)

        return {
            "stock1": {
                "symbol": s1,
                "outlook": p1.get("primary_reason"),
                "up_probability": p1.get("up_probability"),
                "features": p1.get("technical_features"),
                "scenarios": p1.get("scenarios"),
            },
            "stock2": {
                "symbol": s2,
                "outlook": p2.get("primary_reason"),
                "up_probability": p2.get("up_probability"),
                "features": p2.get("technical_features"),
                "scenarios": p2.get("scenarios"),
            },
        }
    except Exception as exc:
        logger.error(f"Error comparing {s1} and {s2}: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
