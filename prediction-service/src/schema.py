"""
Pydantic Schemas for Structured LLM Insight Generation.

Defines the output schema used by Gemini 2.5 Flash with structured outputs.
"""

from __future__ import annotations

from typing import Dict, List
from pydantic import BaseModel, Field, field_validator


class Scenarios(BaseModel):
    """Scenario projections for directional movement."""
    bull: str = Field(..., description="Bullish scenario projection and upside catalysts")
    base: str = Field(..., description="Base scenario projection and expected trajectory")
    bear: str = Field(..., description="Bearish scenario projection and downside risk factors")


class Explanation(BaseModel):
    """Grounded, user-facing explanation derived only from supplied signals."""
    summary: str
    key_reasons: List[str]
    risk_factors: List[str]
    what_could_change: List[str]


class InsightResponse(BaseModel):
    """
    Structured quantitative insight response fusing calibrated ML probability
    with retrieved textual evidence and scenario projections.
    """
    symbol: str = Field(
        ...,
        description="Asset ticker symbol (e.g. 'AAPL', 'RELIANCE.NS')",
    )
    up_probability: float = Field(
        ...,
        ge=0.0,
        le=1.0,
        description="Calibrated probability of next-day positive directional return P(Close_{t+1} > Close_t)",
    )
    primary_reason: str = Field(
        ...,
        description="Core qualitative rationale derived strictly from the retrieved evidence chunks",
    )
    evidence_citations: List[str] = Field(
        ...,
        description="Direct quotes or grounded citations extracted strictly from the retrieved ChromaDB chunks",
    )
    scenarios: Dict[str, str] = Field(
        ...,
        description="Scenario projections strictly containing 'bull', 'base', and 'bear' string keys",
    )
    technical_features: Dict[str, float] = Field(
        default_factory=dict,
        description="Latest actual model feature values used at inference time.",
    )
    explanation: Explanation = Field(
        ..., description="Structured, grounded explanation of the model output.",
    )

    @field_validator("scenarios")
    @classmethod
    def validate_scenarios(cls, v: Dict[str, str]) -> Dict[str, str]:
        required = {"bull", "base", "bear"}
        missing = required - set(k.lower() for k in v.keys())
        if missing:
            raise ValueError(f"Scenarios dictionary is missing required keys: {missing}")
        return v
