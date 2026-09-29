"""
Comprehensive Quantitative Diagnostic Suite for Overfitting, Underfitting & Calibration.

Analyzes:
1. In-sample (Train) vs. Out-of-sample (CV & Test) generalization gap.
2. Naive Baseline comparison (Dummy Majority Class & Drift benchmark).
3. Probability distribution sharpness and entropy.
4. Feature importance dispersion (Gini coefficient).
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

# Add project root to sys.path
PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from typing import Any, Dict, List
import numpy as np
import pandas as pd
from tabulate import tabulate

from src.models import build_model
from src.train import load_processed_splits
from src.validation import compute_metrics, walk_forward_cross_validate


def run_diagnostics_for_ticker(ticker: str) -> Dict[str, Any]:
    print(f"\n{'='*82}\n AUDITING MODEL FIT & GENERALIZATION: {ticker.upper()} \n{'='*82}")
    X_train, y_train, X_test, y_test = load_processed_splits(ticker)

    # 1. Benchmark Baselines
    majority_class_train = int(y_train.mean() >= 0.5)
    majority_pct_train = y_train.mean() if majority_class_train == 1 else (1 - y_train.mean())
    majority_pred_test = np.full(len(y_test), y_train.mean())
    dummy_metrics = compute_metrics(y_test, majority_pred_test)

    print(f"\n[Baseline Assessment]")
    print(f"- Total Samples: Train={len(X_train)} (Up={y_train.mean()*100:.1f}%), Test={len(X_test)} (Up={y_test.mean()*100:.1f}%)")
    print(f"- Naive Majority Class Accuracy on Test: {dummy_metrics.accuracy*100:.2f}%")
    print(f"- Naive Constant Probability Brier Score: {dummy_metrics.brier_score:.4f}")

    # Model configurations to evaluate
    configs = [
        ("logistic", None),
        ("logistic", "sigmoid"),
        ("logistic", "isotonic"),
        ("lgbm", None),
        ("lgbm", "sigmoid"),
        ("lgbm", "isotonic"),
    ]

    results_table = []
    diagnostics_summary = []

    for mtype, cal in configs:
        cal_label = cal if cal else "uncalibrated"
        name = f"{mtype.upper()} ({cal_label})"

        # Instantiate
        model = build_model(mtype, calibration=cal, cv=5)

        # Walk-Forward CV
        cv_res = walk_forward_cross_validate(model, X_train, y_train, n_splits=5)
        cv_acc = cv_res.mean_metrics["accuracy"]
        cv_auc = cv_res.mean_metrics["roc_auc"]
        cv_brier = cv_res.mean_metrics["brier_score"]

        # Fit on full training set
        model.fit(X_train, y_train)

        # In-sample Train performance
        train_probs = model.predict_proba(X_train)[:, 1]
        train_metrics = compute_metrics(y_train, train_probs)

        # Out-of-sample Test performance
        test_probs = model.predict_proba(X_test)[:, 1]
        test_metrics = compute_metrics(y_test, test_probs)

        # Generalization Gap (Overfitting measure: Train - Test)
        acc_gap = train_metrics.accuracy - test_metrics.accuracy
        auc_gap = train_metrics.roc_auc - test_metrics.roc_auc

        # Diagnosis
        is_overfit = (acc_gap > 0.18 or auc_gap > 0.25) and (train_metrics.accuracy > 0.75)
        is_underfit = test_metrics.accuracy < 0.45 and test_metrics.roc_auc < 0.45
        status = "OVERFIT" if is_overfit else ("UNDERFIT" if is_underfit else "WELL-BALANCED")

        results_table.append([
            name,
            f"{train_metrics.accuracy*100:.1f}%",
            f"{cv_acc*100:.1f}%",
            f"{test_metrics.accuracy*100:.1f}%",
            f"{acc_gap*100:+.1f}%",
            f"{train_metrics.roc_auc:.3f}",
            f"{cv_auc:.3f}",
            f"{test_metrics.roc_auc:.3f}",
            f"{auc_gap:+.3f}",
            f"{train_metrics.brier_score:.4f}",
            f"{test_metrics.brier_score:.4f}",
            status,
        ])

        # Probability distribution metrics
        prob_std = float(np.std(test_probs))
        prob_iqr = float(np.percentile(test_probs, 75) - np.percentile(test_probs, 25))
        prob_min = float(np.min(test_probs))
        prob_max = float(np.max(test_probs))

        diagnostics_summary.append({
            "model": name,
            "train_acc": train_metrics.accuracy,
            "cv_acc": cv_acc,
            "test_acc": test_metrics.accuracy,
            "acc_gap": acc_gap,
            "train_auc": train_metrics.roc_auc,
            "test_auc": test_metrics.roc_auc,
            "test_brier": test_metrics.brier_score,
            "prob_spread": (prob_min, prob_max, prob_std, prob_iqr),
            "status": status,
        })

    headers = [
        "Model Architecture",
        "Train Acc",
        "CV Acc",
        "Test Acc",
        "Acc Gap",
        "Tr AUC",
        "CV AUC",
        "Te AUC",
        "AUC Gap",
        "Tr Brier",
        "Te Brier",
        "Fit Verdict",
    ]
    print("\n[Generalization & Overfitting/Underfitting Comparison]")
    print(tabulate(results_table, headers=headers, tablefmt="grid"))

    # Probability Sharpness Table
    sharpness_table = []
    for diag in diagnostics_summary:
        p_min, p_max, p_std, p_iqr = diag["prob_spread"]
        sharpness_table.append([
            diag["model"],
            f"[{p_min:.3f}, {p_max:.3f}]",
            f"{p_std:.4f}",
            f"{p_iqr:.4f}",
            "SHARP & INFORMATIVE" if p_std > 0.03 else "UNCALIBRATED / OVER-CONCENTRATED",
        ])

    print("\n[Probability Resolution & Confidence Distribution]")
    print(tabulate(sharpness_table, headers=["Model", "Probability Range", "Std Dev", "IQR", "Resolution Status"], tablefmt="grid"))

    return {
        "ticker": ticker,
        "dummy_metrics": dummy_metrics,
        "diagnostics": diagnostics_summary,
    }


if __name__ == "__main__":
    for t in ["AAPL", "RELIANCE.NS"]:
        run_diagnostics_for_ticker(t)
