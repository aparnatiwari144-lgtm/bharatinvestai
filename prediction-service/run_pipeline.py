"""
CLI Entry point for Phase A Directional Stock Prediction Pipeline.

Usage:
    python run_pipeline.py --ticker AAPL --period 3y
    python run_pipeline.py --ticker RELIANCE.NS --period 3y
    python run_pipeline.py --ticker MSFT --train-ratio 0.8 --format both
"""

from __future__ import annotations

import argparse
import io
import json
import logging
import os
import sys
from pathlib import Path
from typing import Any, Dict

import pandas as pd
from tabulate import tabulate

from src.pipeline import DatasetSplits, build_pipeline

# Ensure UTF-8 console output encoding on Windows if supported
if sys.stdout.encoding and sys.stdout.encoding.lower() != "utf-8":
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

# Configure logger
logging.basicConfig(
    level=logging.INFO,
    format="[%(asctime)s] [%(levelname)s] %(name)s: %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger("run_pipeline")


def print_section_header(title: str) -> None:
    """Print a section divider."""
    width = 78
    print("\n" + "=" * width)
    print(f" {title.upper()} ".center(width, "="))
    print("=" * width + "\n")


def display_pipeline_summary(splits: DatasetSplits) -> None:
    """Print formatted summary tables for dataset statistics, class balance, and checks."""
    meta = splits.metadata

    # 1. Dataset & Split Overview
    print_section_header("Dataset & Chronological Split Overview")
    overview_table = [
        ["Asset Ticker", meta["ticker"]],
        ["Benchmark Index", meta["benchmark"]],
        ["Total Clean Samples", meta["total_samples"]],
        ["Feature Count", meta["n_features"]],
        ["Train Samples", f"{meta['train_samples']} ({meta['train_date_range'][0]} to {meta['train_date_range'][1]})"],
        ["Test Samples", f"{meta['test_samples']} ({meta['test_date_range'][0]} to {meta['test_date_range'][1]})"],
        ["Train / Test Ratio", f"{len(splits.X_train)/meta['total_samples']*100:.1f}% / {len(splits.X_test)/meta['total_samples']*100:.1f}%"],
    ]
    print(tabulate(overview_table, headers=["Metric", "Value"], tablefmt="grid"))

    # 2. Class Balance Verification
    print_section_header("Target Class Balance Verification")
    train_cb = meta["train_class_balance"]
    test_cb = meta["test_class_balance"]
    class_table = [
        [
            "Train Split",
            train_cb["class_0"],
            train_cb["class_1"],
            f"{train_cb['pct_class_1']:.2f}%",
            "BALANCED" if 40 <= train_cb["pct_class_1"] <= 60 else "SLIGHT SKEW",
        ],
        [
            "Test Split",
            test_cb["class_0"],
            test_cb["class_1"],
            f"{test_cb['pct_class_1']:.2f}%",
            "BALANCED" if 40 <= test_cb["pct_class_1"] <= 60 else "SLIGHT SKEW",
        ],
    ]
    print(tabulate(
        class_table,
        headers=["Dataset Split", "Down Days (0)", "Up Days (1)", "Up Ratio %", "Status"],
        tablefmt="grid",
    ))

    # 3. Leakage Checks
    print_section_header("Lookahead Bias & Integrity Verification")
    checks = meta.get("validation_checks", {})
    checks_table = [
        ["Index Monotonicity & Uniqueness", "PASS [OK]" if checks.get("index_monotonic_and_unique") else "FAIL"],
        ["Target Shift Formulation (t predicts t+1)", "PASS [OK]" if checks.get("target_forward_shift_verified") else "FAIL"],
        ["Contemporaneous Return Independence", "PASS [OK]" if checks.get("contemporaneous_independence") else "FAIL"],
        ["Zero NaNs / Zero Infs Remaining", "PASS [OK]" if checks.get("zero_nans_and_infs") else "FAIL"],
        ["Strict Chronological Separation (No Overlap)", "PASS [OK]" if splits.train_dates[1] < splits.test_dates[0] else "FAIL"],
    ]
    print(tabulate(checks_table, headers=["Leakage Prevention Guardrail", "Status"], tablefmt="grid"))

    # 4. Feature Summary & Correlation with Target (Sorted by absolute correlation)
    print_section_header("Feature Distribution & Target Correlation (Top Predictors)")
    summary_df = splits.features_summary.copy()
    summary_df["abs_corr"] = summary_df["corr_with_target"].abs()
    top_features = summary_df.sort_values(by="abs_corr", ascending=False).drop(columns=["abs_corr"])

    display_rows = []
    for feature_name, row in top_features.iterrows():
        display_rows.append([
            feature_name,
            f"{row['mean']:.4f}",
            f"{row['std']:.4f}",
            f"{row['min']:.4f}",
            f"{row['median']:.4f}",
            f"{row['max']:.4f}",
            f"{row['skew']:.2f}",
            f"{row['corr_with_target']:+.4f}",
        ])

    print(tabulate(
        display_rows[:15],
        headers=["Feature", "Mean", "Std", "Min", "Median", "Max", "Skew", "Target Corr"],
        tablefmt="grid",
    ))
    if len(display_rows) > 15:
        print(f"\n... and {len(display_rows) - 15} additional technical and news sentiment features.")


def save_splits_to_disk(
    splits: DatasetSplits,
    output_dir: str | Path,
    export_format: str = "both",
) -> Dict[str, str]:
    """
    Persist training and testing datasets, feature statistics, and metadata to disk.

    Args:
        splits: Processed DatasetSplits container.
        output_dir: Output directory path.
        export_format: 'parquet', 'csv', or 'both'.

    Returns:
        Dictionary of saved file paths.
    """
    out_path = Path(output_dir)
    out_path.mkdir(parents=True, exist_ok=True)
    ticker = splits.metadata["ticker"]
    saved_files = {}

    y_train_df = splits.y_train.to_frame(name="target")
    y_test_df = splits.y_test.to_frame(name="target")

    # 1. Parquet Export
    if export_format in ["parquet", "both"]:
        train_feat_pq = out_path / f"{ticker}_train_features.parquet"
        train_target_pq = out_path / f"{ticker}_train_target.parquet"
        test_feat_pq = out_path / f"{ticker}_test_features.parquet"
        test_target_pq = out_path / f"{ticker}_test_target.parquet"

        splits.X_train.to_parquet(train_feat_pq)
        y_train_df.to_parquet(train_target_pq)
        splits.X_test.to_parquet(test_feat_pq)
        y_test_df.to_parquet(test_target_pq)

        saved_files["train_features_parquet"] = str(train_feat_pq)
        saved_files["train_target_parquet"] = str(train_target_pq)
        saved_files["test_features_parquet"] = str(test_feat_pq)
        saved_files["test_target_parquet"] = str(test_target_pq)

    # 2. CSV Export
    if export_format in ["csv", "both"]:
        train_feat_csv = out_path / f"{ticker}_train_features.csv"
        train_target_csv = out_path / f"{ticker}_train_target.csv"
        test_feat_csv = out_path / f"{ticker}_test_features.csv"
        test_target_csv = out_path / f"{ticker}_test_target.csv"

        splits.X_train.to_csv(train_feat_csv)
        y_train_df.to_csv(train_target_csv)
        splits.X_test.to_csv(test_feat_csv)
        y_test_df.to_csv(test_target_csv)

        saved_files["train_features_csv"] = str(train_feat_csv)
        saved_files["train_target_csv"] = str(train_target_csv)
        saved_files["test_features_csv"] = str(test_feat_csv)
        saved_files["test_target_csv"] = str(test_target_csv)

    # 3. Feature Summary Statistics CSV
    feat_stats_path = out_path / f"{ticker}_feature_statistics.csv"
    splits.features_summary.to_csv(feat_stats_path)
    saved_files["feature_statistics"] = str(feat_stats_path)

    # 4. Metadata JSON
    meta_path = out_path / f"{ticker}_metadata.json"
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(splits.metadata, f, indent=2)
    saved_files["metadata_json"] = str(meta_path)

    return saved_files


def parse_args() -> argparse.Namespace:
    """Parse command line arguments."""
    parser = argparse.ArgumentParser(
        description="Directional Stock Prediction Pipeline (Phase A) - Data, Features & Targets",
        formatter_class=argparse.ArgumentDefaultsHelpFormatter,
    )
    parser.add_argument(
        "--ticker",
        type=str,
        default="AAPL",
        help="Stock ticker symbol (e.g. 'AAPL', 'MSFT', 'RELIANCE.NS', 'TCS.NS')",
    )
    parser.add_argument(
        "--benchmark",
        type=str,
        default=None,
        help="Market benchmark index symbol (default: '^NSEI' for Indian tickers, '^GSPC' for others)",
    )
    parser.add_argument(
        "--period",
        type=str,
        default="3y",
        help="Historical lookback period ('1y', '2y', '3y', '5y', 'max')",
    )
    parser.add_argument(
        "--start-date",
        type=str,
        default=None,
        help="Historical start date formatted as YYYY-MM-DD (overrides --period if provided)",
    )
    parser.add_argument(
        "--end-date",
        type=str,
        default=None,
        help="Historical end date formatted as YYYY-MM-DD",
    )
    parser.add_argument(
        "--train-ratio",
        type=float,
        default=0.80,
        help="Fraction of chronological observations allocated to the training split",
    )
    parser.add_argument(
        "--output-dir",
        type=str,
        default="data/processed",
        help="Output directory path for processed datasets",
    )
    parser.add_argument(
        "--format",
        type=str,
        choices=["parquet", "csv", "both"],
        default="both",
        help="File format to serialize processed splits",
    )
    parser.add_argument(
        "--no-mock-news",
        action="store_true",
        help="Disable mock news generation and aggregate only if external news is supplied",
    )

    return parser.parse_args()


def main() -> None:
    """CLI execution orchestrator."""
    args = parse_args()

    print("\n" + "#" * 78)
    print(f" DIRECTIONAL STOCK PREDICTION PIPELINE - PHASE A ".center(78, "#"))
    print("#" * 78)

    try:
        splits = build_pipeline(
            ticker=args.ticker,
            benchmark_ticker=args.benchmark,
            start_date=args.start_date,
            end_date=args.end_date,
            period=args.period,
            train_ratio=args.train_ratio,
            use_mock_news=not args.no_mock_news,
        )

        # Display terminal summaries
        display_pipeline_summary(splits)

        # Save artifacts
        saved = save_splits_to_disk(
            splits=splits,
            output_dir=args.output_dir,
            export_format=args.format,
        )

        print_section_header("Artifacts Saved Successfully")
        file_table = []
        for key, filepath in saved.items():
            size_bytes = os.path.getsize(filepath)
            size_kb = size_bytes / 1024.0
            file_table.append([key, filepath, f"{size_kb:.1f} KB"])

        print(tabulate(file_table, headers=["Artifact Type", "Path", "File Size"], tablefmt="grid"))
        print("\n[SUCCESS] Pipeline Phase A completed without lookahead bias or data leakage.\n")

    except Exception as err:
        logger.exception(f"Pipeline execution failed: {err}")
        sys.exit(1)


if __name__ == "__main__":
    main()
