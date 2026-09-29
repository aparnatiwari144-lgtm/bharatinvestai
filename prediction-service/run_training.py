"""
CLI Entry point for Phase B Model Training, Walk-Forward Validation, and Calibration.

Usage:
    python run_training.py --ticker AAPL --model-type all --calibration both
    python run_training.py --ticker RELIANCE.NS --model-type lgbm --calibration sigmoid
    python run_training.py --ticker MSFT --cv-splits 5 --export-dir models/
"""

from __future__ import annotations

import argparse
import logging
import os
import sys
from pathlib import Path

from tabulate import tabulate

from src.evaluate import generate_comparison_table
from src.train import run_training_pipeline

# Ensure UTF-8 console output encoding on Windows
if sys.stdout.encoding and sys.stdout.encoding.lower() != "utf-8":
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="[%(asctime)s] [%(levelname)s] %(name)s: %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger("run_training")


def print_section_header(title: str) -> None:
    """Print an eye-catching section divider."""
    width = 82
    print("\n" + "=" * width)
    print(f" {title.upper()} ".center(width, "="))
    print("=" * width + "\n")


def parse_args() -> argparse.Namespace:
    """Parse command line arguments."""
    parser = argparse.ArgumentParser(
        description="Directional Stock Prediction Pipeline (Phase B) - Training & Calibration",
        formatter_class=argparse.ArgumentDefaultsHelpFormatter,
    )
    parser.add_argument(
        "--ticker",
        type=str,
        default="AAPL",
        help="Stock ticker symbol (e.g. 'AAPL', 'RELIANCE.NS')",
    )
    parser.add_argument(
        "--model-type",
        type=str,
        choices=["lgbm", "logistic", "all"],
        default="all",
        help="Model family to train and evaluate",
    )
    parser.add_argument(
        "--calibration",
        type=str,
        choices=["sigmoid", "isotonic", "both", "all", "none"],
        default="both",
        help="Probability calibration technique to evaluate",
    )
    parser.add_argument(
        "--data-dir",
        type=str,
        default="data/processed",
        help="Directory where Phase A preprocessed datasets are located",
    )
    parser.add_argument(
        "--export-dir",
        type=str,
        default="models",
        help="Directory to save production model artifacts and metadata",
    )
    parser.add_argument(
        "--report-dir",
        type=str,
        default="reports",
        help="Directory to save calibration curves and evaluation charts",
    )
    parser.add_argument(
        "--cv-splits",
        type=int,
        default=5,
        help="Number of expanding-window folds in Walk-Forward Cross-Validation",
    )
    parser.add_argument(
        "--threshold",
        type=float,
        default=0.5,
        help="Decision boundary threshold for converting probabilities to binary classes",
    )

    return parser.parse_args()


def main() -> None:
    """CLI orchestrator for Phase B training and calibration."""
    args = parse_args()

    print("\n" + "#" * 82)
    print(f" DIRECTIONAL STOCK PREDICTION PIPELINE - PHASE B (TRAINING & CALIBRATION) ".center(82, "#"))
    print("#" * 82)

    try:
        output = run_training_pipeline(
            ticker=args.ticker,
            model_type=args.model_type,
            calibration=args.calibration,
            data_dir=args.data_dir,
            export_dir=args.export_dir,
            report_dir=args.report_dir,
            cv_splits=args.cv_splits,
            threshold=args.threshold,
        )

        records = output["records"]
        best_name = output["best_model_name"]
        feat_imp_df = output["feature_importances"]
        meta = output["metadata"]

        # 1. Walk-Forward Cross-Validation Results Table
        print_section_header("Walk-Forward Time-Series Cross-Validation (CV) Performance")
        cv_headers = [
            "Model",
            "Calibration",
            "Mean Accuracy",
            "Mean ROC-AUC",
            "Mean Brier Score",
            "Mean Log-Loss",
        ]
        cv_rows = []
        for r in records:
            cv_rows.append([
                r["model_name"],
                r["calibration"].upper(),
                f"{r['cv_accuracy_mean'] * 100:.2f}%",
                f"{r['cv_roc_auc_mean']:.4f}",
                f"{r['cv_brier_mean']:.4f} ± {r['cv_brier_std']:.4f}",
                f"{r['cv_log_loss_mean']:.4f}",
            ])
        print(tabulate(cv_rows, headers=cv_headers, tablefmt="grid"))

        # 2. Held-out Test Set Performance Table
        print_section_header("Held-Out Test Set Performance & Calibration Comparison")
        print(generate_comparison_table(records, best_model_name=best_name))

        # 3. Top Feature Importances Table
        print_section_header(f"Top 10 Feature Importances - Best Model: {best_name}")
        imp_headers = ["Rank", "Feature Name", "Raw Importance", "Relative Share %"]
        imp_rows = []
        for rank, (_, row) in enumerate(feat_imp_df.head(10).iterrows(), start=1):
            imp_rows.append([
                f"#{rank}",
                row["feature"],
                f"{row['importance']:.4f}",
                f"{row['normalized_importance'] * 100:.2f}%",
            ])
        print(tabulate(imp_rows, headers=imp_headers, tablefmt="grid"))

        # 4. Exported Artifacts Table
        print_section_header("Production Artifacts Persisted Successfully")
        saved_items = [
            ["Trained Calibrated Model", output["model_path"]],
            ["Model & Feature Metadata", output["metadata_path"]],
            ["Reliability Diagram Chart", output["curve_path"]],
        ]
        art_rows = []
        for label, fpath in saved_items:
            size_kb = os.path.getsize(fpath) / 1024.0
            art_rows.append([label, fpath, f"{size_kb:.1f} KB"])
        print(tabulate(art_rows, headers=["Artifact Description", "File Path", "Size"], tablefmt="grid"))

        print(
            f"\n[SUCCESS] Phase B execution complete for {args.ticker}. "
            f"Winning Model: '{best_name}' selected with Brier Score = {meta['test_metrics']['brier_score']:.4f}.\n"
        )

    except Exception as exc:
        logger.exception(f"Training pipeline execution failed: {exc}")
        sys.exit(1)


if __name__ == "__main__":
    main()
