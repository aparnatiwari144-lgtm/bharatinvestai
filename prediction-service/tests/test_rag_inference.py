"""
Unit and Integration Tests for Phase C (ChromaDB RAG) and Phase D (Inference & FastAPI).
"""

from __future__ import annotations

import json
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app import app
from src.inference import PredictionService
from src.rag_engine import RAGEngine
from src.schema import InsightResponse


def test_schema_validation_success():
    """Verify InsightResponse validates conforming payload."""
    valid_data = {
        "symbol": "AAPL",
        "up_probability": 0.5432,
        "primary_reason": "Services revenue expanded while hardware supply chain risks remain contained.",
        "evidence_citations": [
            "Services revenue reached an all-time quarterly record of $24.2B, up 12% year-over-year."
        ],
        "scenarios": {
            "bull": "Upside continuation if subscription revenue accelerates.",
            "base": "Consolidation near current levels.",
            "bear": "Downside retracement if supply chain nodes encounter delays.",
        },
    }
    model = InsightResponse(**valid_data)
    assert model.symbol == "AAPL"
    assert model.up_probability == 0.5432
    assert "bull" in model.scenarios
    assert "base" in model.scenarios
    assert "bear" in model.scenarios


def test_schema_missing_scenario_key_raises_error():
    """Verify missing required scenario keys raises a ValidationError."""
    invalid_data = {
        "symbol": "AAPL",
        "up_probability": 0.5432,
        "primary_reason": "Rationale test",
        "evidence_citations": ["Citation quote"],
        "scenarios": {
            "bull": "Only bull scenario provided.",
            # Missing base and bear
        },
    }
    with pytest.raises(ValidationError):
        InsightResponse(**invalid_data)


def test_schema_probability_bounds_validation():
    """Verify up_probability outside [0, 1] raises ValidationError."""
    invalid_prob_data = {
        "symbol": "AAPL",
        "up_probability": 1.25,  # Invalid
        "primary_reason": "Rationale test",
        "evidence_citations": ["Citation quote"],
        "scenarios": {"bull": "x", "base": "y", "bear": "z"},
    }
    with pytest.raises(ValidationError):
        InsightResponse(**invalid_prob_data)


def test_rag_engine_chunking():
    """Verify sentence-based chunking logic in RAGEngine."""
    engine = RAGEngine(collection_name="test_chunk_col")
    text = (
        "First financial disclosure sentence. Second operating disclosure sentence. "
        "Third segment analysis sentence. Fourth risk factor summary sentence. "
        "Fifth macroeconomic update sentence. Sixth capital allocation sentence."
    )
    chunks = engine.chunk_text(text, max_chunk_words=10)
    assert len(chunks) >= 2
    for c in chunks:
        assert len(c.split()) <= 15


def test_rag_engine_ingest_and_retrieve():
    """Verify ChromaDB EphemeralClient document ingestion and ticker-filtered retrieval."""
    engine = RAGEngine(collection_name="test_rag_col")
    docs = [
        "Jio 5G subscriber additions exceeded expectations in Q3.",
        "Apple Intelligence features deployed across new iPhone models.",
        "Reliance Retail expanded physical store network across western states.",
    ]
    metas = [
        {"ticker": "RELIANCE.NS"},
        {"ticker": "AAPL"},
        {"ticker": "RELIANCE.NS"},
    ]
    ingested_count = engine.ingest_documents(docs, metas)
    assert ingested_count >= 3

    # Retrieve for RELIANCE.NS
    rel_evidence = engine.retrieve_evidence("RELIANCE.NS", query="5G and store network", top_k=2)
    assert len(rel_evidence) == 2
    assert any("5G" in chunk or "Retail" in chunk for chunk in rel_evidence)

    # Retrieve for AAPL
    aapl_evidence = engine.retrieve_evidence("AAPL", query="intelligence deployment", top_k=1)
    assert len(aapl_evidence) == 1
    assert "Apple Intelligence" in aapl_evidence[0]


def test_prediction_service_predict_and_explain():
    """Verify end-to-end PredictionService execution for AAPL."""
    svc = PredictionService()
    json_output = svc.predict_and_explain("AAPL")

    assert isinstance(json_output, str)
    parsed = json.loads(json_output)

    # Validate against Pydantic schema
    response_obj = InsightResponse(**parsed)
    assert response_obj.symbol == "AAPL"
    assert 0.0 <= response_obj.up_probability <= 1.0
    assert len(response_obj.evidence_citations) > 0
    assert all(k in response_obj.scenarios for k in ["bull", "base", "bear"])


def test_fastapi_health_endpoint():
    """Verify GET /health returns 200 OK."""
    client = TestClient(app)
    response = client.get("/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "healthy"


def test_fastapi_insight_endpoint_aapl():
    """Verify GET /api/v1/insight/AAPL returns conforming JSON."""
    client = TestClient(app)
    response = client.get("/api/v1/insight/AAPL")
    assert response.status_code == 200

    payload = response.json()
    insight = InsightResponse(**payload)
    assert insight.symbol == "AAPL"
    assert 0.0 <= insight.up_probability <= 1.0
    assert len(insight.evidence_citations) >= 1


def test_fastapi_insight_endpoint_unknown_ticker():
    """Verify GET /api/v1/insight/{unknown} returns 404."""
    client = TestClient(app)
    response = client.get("/api/v1/insight/NONEXISTENT_SYMBOL_XYZ")
    assert response.status_code == 404
