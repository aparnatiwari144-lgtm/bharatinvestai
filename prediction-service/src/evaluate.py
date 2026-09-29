"""
Evaluation, Visualization, and Diagnostic Reporting Module.

Implements:
1. Calibration Curve (Reliability Diagram) and probability distribution plotting.
2. Feature importance extraction across Pipelines, LightGBM, and Calibrated ensembles.
3. Formatted tabular performance comparisons with Brier score prioritization.
"""

from __future__ import annotations

import logging
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple, Union

import matplotlib
matplotlib.use("Agg")  # Non-interactive backend for headless / server environments
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator
from sklearn.calibration import CalibratedClassifierCV
from sklearn.pipeline import Pipeline
from tabulate import tabulate

from src.validation import EvaluationMetrics

logger = logging.getLogger(__name__)


def extract_feature_importances(
    model: BaseEstimator,
    feature_names: Sequence[str],
) -> pd.DataFrame:
    """
    Extract normalized feature importances or absolute regression coefficients.

    Handles:
    - Raw LightGBM models (split/gain importance).
    - Scikit-learn Pipelines (StandardScaler + LogisticRegression coefficients).
    - CalibratedClassifierCV ensembles (averages importances across calibration folds).

    Args:
        model: Fitted model or pipeline.
        feature_names: List of feature column names.

    Returns:
        DataFrame sorted by descending feature importance.
    """
    n_features = len(feature_names)
    importances = np.zeros(n_features)

    # 1. CalibratedClassifierCV ensemble
    if isinstance(model, CalibratedClassifierCV):
        cal_classifiers = getattr(model, "calibrated_classifiers_", [])
        if cal_classifiers:
            fold_importances = []
            for cc in cal_classifiers:
                base_est = getattr(cc, "estimator", getattr(cc, "base_estimator", None))
                if base_est is not None:
                    df_base = extract_feature_importances(base_est, feature_names)
                    fold_importances.append(df_base.set_index("feature").loc[list(feature_names), "importance"].values)
            if fold_importances:
                importances = np.mean(fold_importances, axis=0)
        else:
            base_est = getattr(model, "estimator", getattr(model, "base_estimator", None))
            if base_est is not None:
                return extract_feature_importances(base_est, feature_names)

    # 2. Pipeline (e.g. Scaler + LogisticRegression)
    elif isinstance(model, Pipeline):
        classifier = model.named_steps.get("classifier", model.steps[-1][1])
        if hasattr(classifier, "coef_"):
            # Use absolute coefficient value as linear magnitude importance
            importances = np.abs(classifier.coef_[0])
        elif hasattr(classifier, "feature_importances_"):
            importances = classifier.feature_importances_

    # 3. Tree-based model (LightGBM)
    elif hasattr(model, "feature_importances_"):
        importances = model.feature_importances_

    # 4. Fallback linear model
    elif hasattr(model, "coef_"):
        importances = np.abs(model.coef_[0])

    # Avoid zero division
    total = np.sum(importances)
    norm_importances = (importances / total) if total > 0 else importances

    df = pd.DataFrame(
        {
            "feature": list(feature_names),
            "importance": importances,
            "normalized_importance": norm_importances,
        }
    ).sort_values(by="importance", ascending=False).reset_index(drop=True)

    return df


def plot_calibration_curves(
    curves_data: Dict[str, Tuple[np.ndarray, np.ndarray, np.ndarray]],
    save_path: Union[str, Path],
    ticker: str = "Asset",
) -> str:
    """
    Generate and persist a dual-panel reliability diagram:
    - Panel 1: Calibration curve (empirical fraction of positives vs. mean predicted probability).
    - Panel 2: Predicted probability histogram distribution (confidence sharpness).

    Args:
        curves_data: Dictionary mapping model label -> (fraction_pos, mean_pred, all_probs).
        save_path: Destination image path.
        ticker: Symbol for chart title.

    Returns:
        String path to saved PNG.
    """
    save_path = Path(save_path)
    save_path.parent.mkdir(parents=True, exist_ok=True)

    fig, (ax1, ax2) = plt.subplots(
        nrows=2,
        ncols=1,
        figsize=(9, 10),
        gridspec_kw={"height_ratios": [2.2, 1]},
        dpi=150,
    )

    # Panel 1: Reliability Curve
    ax1.plot([0, 1], [0, 1], "k--", label="Perfect Calibration (y = x)", alpha=0.8, linewidth=1.5)

    colors = ["#1f77b4", "#ff7f0e", "#2ca02c", "#d62728", "#9467bd", "#8c564b"]
    color_idx = 0

    for name, (frac_pos, mean_pred, probs) in curves_data.items():
        if len(frac_pos) > 0 and len(mean_pred) > 0:
            c = colors[color_idx % len(colors)]
            ax1.plot(
                mean_pred,
                frac_pos,
                marker="o",
                linewidth=2.0,
                markersize=6,
                label=f"{name}",
                color=c,
            )
            # Panel 2: Density Histogram
            ax2.hist(
                probs,
                range=(0, 1),
                bins=20,
                histtype="step",
                linewidth=1.8,
                label=name,
                color=c,
                density=True,
            )
            color_idx += 1

    ax1.set_xlim([0.0, 1.0])
    ax1.set_ylim([0.0, 1.0])
    ax1.set_xlabel("Mean Predicted Probability P(up)", fontsize=11, fontweight="bold")
    ax1.set_ylabel("Empirical Fraction of Positives", fontsize=11, fontweight="bold")
    ax1.set_title(f"Reliability Diagram (Probability Calibration) - {ticker}", fontsize=13, fontweight="bold", pad=12)
    ax1.legend(loc="upper left", frameon=True, facecolor="#f8f9fa")
    ax1.grid(True, linestyle=":", alpha=0.6)

    # Panel 2: Distribution
    ax2.set_xlim([0.0, 1.0])
    ax2.set_xlabel("Predicted Probability P(up)", fontsize=11, fontweight="bold")
    ax2.set_ylabel("Density", fontsize=11, fontweight="bold")
    ax2.set_title("Probability Distribution Sharpness", fontsize=11, fontweight="bold", pad=8)
    ax2.legend(loc="upper right", frameon=True, facecolor="#f8f9fa")
    ax2.grid(True, linestyle=":", alpha=0.6)

    plt.tight_layout()
    plt.savefig(save_path, bbox_inches="tight")
    plt.close(fig)

    logger.info(f"Calibration plot saved to '{save_path}'.")
    return str(save_path)


def generate_comparison_table(
    evaluation_records: Sequence[Dict[str, Any]],
    best_model_name: Optional[str] = None,
) -> str:
    """
    Format a clean tabular comparison of models across CV and test evaluation metrics.

    Args:
        evaluation_records: Sequence of dicts containing evaluation fields.
        best_model_name: Name of the winning model to highlight.

    Returns:
        Formatted ASCII table string.
    """
    headers = [
        "Model",
        "Calibration",
        "Accuracy",
        "Precision",
        "Recall",
        "ROC-AUC",
        "Brier Score",
        "Log-Loss",
        "Status",
    ]
    rows = []

    for r in evaluation_records:
        name = r["model_name"]
        is_best = (name == best_model_name)
        status = "★ BEST" if is_best else "CANDIDATE"

        rows.append([
            name,
            r.get("calibration", "none").upper(),
            f"{r['accuracy'] * 100:.2f}%",
            f"{r['precision'] * 100:.2f}%",
            f"{r['recall'] * 100:.2f}%",
            f"{r['roc_auc']:.4f}",
            f"{r['brier_score']:.4f}",
            f"{r['log_loss']:.4f}",
            status,
        ])

    return tabulate(rows, headers=headers, tablefmt="grid")
