"""
CLI Entry point for Phase D Calibrated Directional Stock Prediction & Evidence Synthesis.

Usage:
    python predict.py --ticker AAPL
    python predict.py --ticker MSFT
    python predict.py --ticker RELIANCE.NS
    python predict.py --ticker AAPL --json
"""

from __future__ import annotations

import argparse
import json
import logging
import os
import sys
from pathlib import Path

from tabulate import tabulate

from src.inference import PredictionService

# Ensure UTF-8 console output encoding on Windows
if sys.stdout.encoding and sys.stdout.encoding.lower() != "utf-8":
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

logging.basicConfig(
    level=logging.WARNING,
    format="[%(asctime)s] [%(levelname)s] %(name)s: %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger("predict")


def print_section_header(title: str) -> None:
    """Print an eye-catching section divider."""
    width = 82
    print("\n" + "=" * width)
    print(f" {title.upper()} ".center(width, "="))
    print("=" * width + "\n")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Directional Stock Prediction Pipeline - Calibrated Inference & RAG Insights",
        formatter_class=argparse.ArgumentDefaultsHelpFormatter,
    )
    parser.add_argument(
        "--ticker",
        type=str,
        default="AAPL",
        help="Stock ticker symbol (e.g. 'AAPL', 'MSFT', 'RELIANCE.NS')",
    )
    parser.add_argument(
        "--models-dir",
        type=str,
        default="models",
        help="Directory containing trained production models and metadata",
    )
    parser.add_argument(
        "--data-dir",
        type=str,
        default="data/processed",
        help="Directory containing preprocessed feature data",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        help="Output raw JSON response payload",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    ticker = args.ticker.upper().strip()

    service = PredictionService(
        models_dir=args.models_dir,
        data_dir=args.data_dir,
    )

    try:
        json_output = service.predict_and_explain(ticker)
    except FileNotFoundError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        sys.exit(1)
    except Exception as exc:
        print(f"Inference error for '{ticker}': {exc}", file=sys.stderr)
        sys.exit(1)

    if args.json:
        print(json_output)
        return

    data = json.loads(json_output)
    up_prob = data["up_probability"]
    signal = "BULLISH" if up_prob >= 0.55 else ("BEARISH" if up_prob <= 0.45 else "NEUTRAL")

    # Load metadata for display if available
    try:
        _, metadata = service.get_model_and_metadata(ticker)
        best_model = metadata.get("best_model_name", "Calibrated Classifier")
        brier = metadata.get("test_metrics", {}).get("brier_score", "N/A")
        acc = metadata.get("test_metrics", {}).get("accuracy", "N/A")
    except Exception:
        best_model = "Calibrated Classifier"
        brier, acc = "N/A", "N/A"

    print_section_header(f"Directional Prediction Report: {ticker}")

    summary_table = [
        ["Asset Ticker", ticker],
        ["Calibrated Up-Probability P(Close_t+1 > Close_t)", f"{up_prob * 100:.2f}% ({up_prob:.4f})"],
        ["Directional Stance", signal],
        ["Production Model", best_model],
        ["Test Brier Score", f"{brier:.4f}" if isinstance(brier, (int, float)) else brier],
        ["Test Accuracy", f"{acc * 100:.2f}%" if isinstance(acc, (int, float)) else acc],
    ]
    print(tabulate(summary_table, tablefmt="fancy_grid"))

    print_section_header("Primary Analytical Rationale")
    print(data.get("primary_reason", ""))

    print_section_header("Grounding Evidence Citations (ChromaDB RAG)")
    citations = data.get("evidence_citations", [])
    if citations:
        for idx, quote in enumerate(citations, 1):
            print(f"[{idx}] {quote}\n")
    else:
        print("No evidence citations available.")

    print_section_header("Forward Scenario Trajectories")
    scenarios = data.get("scenarios", {})
    scenario_rows = [
        ["Bull Case", scenarios.get("bull", "N/A")],
        ["Base Case", scenarios.get("base", "N/A")],
        ["Bear Case", scenarios.get("bear", "N/A")],
    ]
    print(tabulate(scenario_rows, headers=["Scenario", "Projection"], tablefmt="grid"))


if __name__ == "__main__":
    main()
