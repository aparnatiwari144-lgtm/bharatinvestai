"""
Walk-Forward Time-Series Validation and Probabilistic Calibration Evaluation.

Implements:
1. Walk-Forward Cross-Validation using expanding windows (TimeSeriesSplit).
2. Comprehensive quantitative metrics: Directional Accuracy, Precision, Recall, F1, ROC-AUC, Brier Score, Log-Loss.
3. Reliability calibration curve computation (calibration_curve).
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, List, Optional, Tuple, Union

import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator, clone
from sklearn.calibration import calibration_curve
from sklearn.metrics import (
    accuracy_score,
    brier_score_loss,
    f1_score,
    log_loss,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import TimeSeriesSplit

logger = logging.getLogger(__name__)


@dataclass
class EvaluationMetrics:
    """Quantitative performance and calibration metrics for directional classification."""
    accuracy: float
    precision: float
    recall: float
    f1: float
    roc_auc: float
    brier_score: float
    log_loss: float
    fraction_of_positives: np.ndarray
    mean_predicted_value: np.ndarray
    sample_count: int

    def to_dict(self) -> Dict[str, Any]:
        """Convert metrics to serializable dictionary."""
        return {
            "accuracy": round(float(self.accuracy), 4),
            "precision": round(float(self.precision), 4),
            "recall": round(float(self.recall), 4),
            "f1": round(float(self.f1), 4),
            "roc_auc": round(float(self.roc_auc), 4),
            "brier_score": round(float(self.brier_score), 4),
            "log_loss": round(float(self.log_loss), 4),
            "sample_count": int(self.sample_count),
        }


@dataclass
class WalkForwardCVResults:
    """Container for Walk-Forward Time-Series Cross-Validation results."""
    fold_metrics: List[EvaluationMetrics]
    mean_metrics: Dict[str, float]
    std_metrics: Dict[str, float]
    oof_predictions: pd.Series
    oof_metrics: EvaluationMetrics
    n_splits: int


def compute_metrics(
    y_true: Union[pd.Series, np.ndarray],
    y_prob: Union[pd.Series, np.ndarray],
    threshold: float = 0.5,
    n_bins: int = 10,
) -> EvaluationMetrics:
    """
    Compute directional classification and calibration metrics.

    Args:
        y_true: Ground truth binary labels (0 or 1).
        y_prob: Predicted probability of positive class P(up).
        threshold: Decision boundary threshold (default 0.5).
        n_bins: Number of bins for reliability diagram calibration curve.

    Returns:
        EvaluationMetrics instance.
    """
    y_true_arr = np.asarray(y_true, dtype=int)
    y_prob_arr = np.asarray(y_prob, dtype=float)

    # Ensure probabilities are strictly clipped within [0, 1]
    y_prob_arr = np.clip(y_prob_arr, 1e-7, 1.0 - 1e-7)
    y_pred = (y_prob_arr >= threshold).astype(int)

    acc = float(accuracy_score(y_true_arr, y_pred))
    prec = float(precision_score(y_true_arr, y_pred, zero_division=0.0))
    rec = float(recall_score(y_true_arr, y_pred, zero_division=0.0))
    f1 = float(f1_score(y_true_arr, y_pred, zero_division=0.0))

    # ROC-AUC requires at least two distinct classes in true labels
    if len(np.unique(y_true_arr)) > 1:
        roc_auc = float(roc_auc_score(y_true_arr, y_prob_arr))
    else:
        roc_auc = 0.5

    brier = float(brier_score_loss(y_true_arr, y_prob_arr))
    ll = float(log_loss(y_true_arr, y_prob_arr, labels=[0, 1]))

    # Compute calibration curve: empirical frequency vs. mean predicted probability
    try:
        frac_pos, mean_pred = calibration_curve(y_true_arr, y_prob_arr, n_bins=n_bins, strategy="uniform")
    except Exception:
        frac_pos, mean_pred = np.array([]), np.array([])

    return EvaluationMetrics(
        accuracy=acc,
        precision=prec,
        recall=rec,
        f1=f1,
        roc_auc=roc_auc,
        brier_score=brier,
        log_loss=ll,
        fraction_of_positives=frac_pos,
        mean_predicted_value=mean_pred,
        sample_count=len(y_true_arr),
    )


def walk_forward_cross_validate(
    model: BaseEstimator,
    X: pd.DataFrame,
    y: pd.Series,
    n_splits: int = 5,
    threshold: float = 0.5,
) -> WalkForwardCVResults:
    """
    Execute Walk-Forward Time-Series Cross-Validation using expanding windows.

    In fold k, the model is trained strictly on historical observations X[0 : split_k]
    and evaluated out-of-sample on the immediately following segment X[split_k : split_{k+1}].
    This guarantees zero future-to-past information leakage during validation.

    Args:
        model: Estimator implementing fit and predict_proba.
        X: Feature matrix sorted chronologically.
        y: Target series sorted chronologically.
        n_splits: Number of walk-forward folds (default 5).
        threshold: Decision threshold for discrete classification.

    Returns:
        WalkForwardCVResults with fold-level, average, and out-of-fold metrics.
    """
    tscv = TimeSeriesSplit(n_splits=n_splits)
    fold_metrics: List[EvaluationMetrics] = []

    oof_probs = pd.Series(index=X.index, dtype=float)
    oof_indices: List[int] = []

    for fold_idx, (train_idx, val_idx) in enumerate(tscv.split(X)):
        X_train_fold, y_train_fold = X.iloc[train_idx], y.iloc[train_idx]
        X_val_fold, y_val_fold = X.iloc[val_idx], y.iloc[val_idx]

        # Monotonicity & chronological verification assertion
        assert X_train_fold.index.max() < X_val_fold.index.min(), (
            f"Fold {fold_idx} leakage: Train max {X_train_fold.index.max()} >= Val min {X_val_fold.index.min()}"
        )

        # Clone and train model on fold training slice
        fold_model = clone(model)
        fold_model.fit(X_train_fold, y_train_fold)

        # Predict probability P(up) on validation slice
        probs_fold = fold_model.predict_proba(X_val_fold)[:, 1]
        oof_probs.iloc[val_idx] = probs_fold
        oof_indices.extend(val_idx)

        # Compute fold-level metrics
        metrics = compute_metrics(y_val_fold, probs_fold, threshold=threshold)
        fold_metrics.append(metrics)

        logger.debug(
            f"Fold {fold_idx + 1}/{n_splits}: Acc={metrics.accuracy:.3f}, "
            f"ROC-AUC={metrics.roc_auc:.3f}, Brier={metrics.brier_score:.3f}, LogLoss={metrics.log_loss:.3f}"
        )

    # Compute mean and std across folds
    metric_keys = ["accuracy", "precision", "recall", "f1", "roc_auc", "brier_score", "log_loss"]
    mean_metrics = {}
    std_metrics = {}

    for k in metric_keys:
        vals = [getattr(m, k) for m in fold_metrics]
        mean_metrics[k] = float(np.mean(vals))
        std_metrics[k] = float(np.std(vals))

    # Evaluate pooled out-of-fold predictions
    valid_oof_idx = np.array(oof_indices)
    y_oof_true = y.iloc[valid_oof_idx]
    y_oof_prob = oof_probs.iloc[valid_oof_idx]
    oof_metrics = compute_metrics(y_oof_true, y_oof_prob, threshold=threshold)

    return WalkForwardCVResults(
        fold_metrics=fold_metrics,
        mean_metrics=mean_metrics,
        std_metrics=std_metrics,
        oof_predictions=oof_probs.dropna(),
        oof_metrics=oof_metrics,
        n_splits=n_splits,
    )
