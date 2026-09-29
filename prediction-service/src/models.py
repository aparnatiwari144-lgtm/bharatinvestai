"""
Machine learning model definitions and calibration factories for directional stock prediction.

Implements baseline classifiers:
1. Scikit-learn Logistic Regression with StandardScaler inside a Pipeline.
2. LightGBM Classifier tuned with low depth, leaf constraints, and L1/L2 regularization to prevent overfitting on financial market noise.
3. Probability Calibration wrappers using CalibratedClassifierCV (Platt Sigmoid and Isotonic Regression).
"""

from __future__ import annotations

import logging
from typing import Any, Dict, Literal, Optional, Union

import lightgbm as lgb
from sklearn.base import BaseEstimator
from sklearn.calibration import CalibratedClassifierCV
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import BaseCrossValidator, TimeSeriesSplit
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

logger = logging.getLogger(__name__)


def create_logistic_pipeline(
    C: float = 0.1,
    solver: str = "lbfgs",
    max_iter: int = 1000,
    random_state: int = 42,
) -> Pipeline:
    """
    Construct a Logistic Regression pipeline with StandardScaler.

    StandardScaler is embedded inside the pipeline to strictly prevent
    data leakage across train/validation/test folds during cross-validation.

    Args:
        C: Inverse regularization strength (lower values imply stronger L2 penalty).
        solver: Optimization algorithm ('lbfgs').
        max_iter: Maximum solver iterations.
        random_state: Seed for reproducibility.

    Returns:
        Sklearn Pipeline with StandardScaler and LogisticRegression.
    """
    pipeline = Pipeline(
        steps=[
            ("scaler", StandardScaler()),
            (
                "classifier",
                LogisticRegression(
                    C=C,
                    solver=solver,
                    max_iter=max_iter,
                    random_state=random_state,
                ),
            ),
        ]
    )
    return pipeline


def create_lgbm_classifier(
    max_depth: int = 3,
    num_leaves: Optional[int] = None,
    min_child_samples: int = 30,
    n_estimators: int = 60,
    learning_rate: float = 0.025,
    subsample: float = 0.75,
    colsample_bytree: float = 0.75,
    reg_alpha: float = 0.5,
    reg_lambda: float = 1.0,
    min_split_gain: float = 0.01,
    random_state: int = 42,
    **kwargs: Any,
) -> lgb.LGBMClassifier:
    """
    Construct a LightGBM Classifier with conservative anti-overfitting hyperparameters.

    Financial return time series feature low signal-to-noise ratios. Hyperparameters
    are constrained to prevent memorizing spurious patterns:
    - Low max_depth (3) and constrained num_leaves (7) to prevent deep interaction memorization.
    - min_child_samples (30) ensures leaves contain statistically meaningful sample sizes.
    - Conservative shrinkage learning_rate (0.025) with 60 estimators.
    - Feature subsampling (colsample_bytree=0.75) and bagging (subsample=0.75).
    - L1 (reg_alpha=0.5) and L2 (reg_lambda=1.0) regularization penalties on leaf weights.
    - min_split_gain (0.01) to prevent splitting on marginal, noisy gains.

    Args:
        max_depth: Maximum tree depth.
        num_leaves: Maximum tree leaves (defaults to 2^max_depth - 1).
        min_child_samples: Minimum data in one leaf.
        n_estimators: Number of boosting trees.
        learning_rate: Boosting learning rate.
        subsample: Row subsample ratio (bagging fraction).
        colsample_bytree: Feature subsample ratio.
        reg_alpha: L1 regularization penalty on weights.
        reg_lambda: L2 regularization penalty on weights.
        min_split_gain: Minimum loss reduction required for a split.
        random_state: Reproducibility seed.
        kwargs: Additional LightGBM arguments.

    Returns:
        Configured LGBMClassifier instance.
    """
    if num_leaves is None:
        num_leaves = min(31, (2**max_depth) - 1)

    classifier = lgb.LGBMClassifier(
        max_depth=max_depth,
        num_leaves=num_leaves,
        min_child_samples=min_child_samples,
        n_estimators=n_estimators,
        learning_rate=learning_rate,
        subsample=subsample,
        colsample_bytree=colsample_bytree,
        reg_alpha=reg_alpha,
        reg_lambda=reg_lambda,
        min_split_gain=min_split_gain,
        random_state=random_state,
        importance_type="gain",
        verbose=-1,
        **kwargs,
    )
    return classifier


def create_calibrated_model(
    base_estimator: BaseEstimator,
    method: Literal["sigmoid", "isotonic"] = "sigmoid",
    cv: Union[int, str, BaseCrossValidator] = 5,
    ensemble: bool = True,
) -> CalibratedClassifierCV:
    """
    Wrap an estimator in CalibratedClassifierCV.

    Methods:
    - 'sigmoid' (Platt Scaling): Fits a logistic transformation to predicted scores.
      Effective when scores follow an S-curve and robust to small sample sizes.
    - 'isotonic' (Isotonic Regression): Fits a non-parametric piecewise-constant isotonic function.
      More flexible, but requires sufficient data to avoid overfitting step functions.

    Supports both cross-validated calibration (cv=int or TimeSeriesSplit) and prefit estimators
    using FrozenEstimator (scikit-learn 1.4+ compatible).

    Args:
        base_estimator: Underlying classifier or pipeline.
        method: 'sigmoid' or 'isotonic'.
        cv: Cross-validation strategy for calibration (int, TimeSeriesSplit, or 'prefit').
        ensemble: Whether to average predictions across calibration folds (when cv != 'prefit').

    Returns:
        CalibratedClassifierCV wrapper.
    """
    if method not in ["sigmoid", "isotonic"]:
        raise ValueError(f"Unknown calibration method '{method}'. Choose 'sigmoid' or 'isotonic'.")

    # Handle prefit estimators across modern scikit-learn versions
    if cv == "prefit":
        try:
            from sklearn.frozen import FrozenEstimator
            return CalibratedClassifierCV(
                estimator=FrozenEstimator(base_estimator),
                method=method,
                cv=None,
                ensemble=False,
            )
        except ImportError:
            return CalibratedClassifierCV(
                estimator=base_estimator,
                method=method,
                cv="prefit",
                ensemble=False,
            )

    return CalibratedClassifierCV(
        estimator=base_estimator,
        method=method,
        cv=cv,
        ensemble=ensemble,
    )


def build_model(
    model_type: Literal["logistic", "lgbm"],
    calibration: Optional[Literal["sigmoid", "isotonic"]] = None,
    cv: Union[int, str, BaseCrossValidator] = 3,
    **kwargs: Any,
) -> BaseEstimator:
    """
    Unified model factory to instantiate uncalibrated or calibrated classifiers.

    Args:
        model_type: 'logistic' or 'lgbm'.
        calibration: None (uncalibrated), 'sigmoid', or 'isotonic'.
        cv: Cross-validation splits for calibration folds (default 3 TimeSeries splits).
        kwargs: Hyperparameters passed to underlying classifier builder.

    Returns:
        BaseEstimator instance ready for fitting.
    """
    clean_type = model_type.lower().strip()
    if clean_type == "logistic":
        base_model = create_logistic_pipeline(**kwargs)
    elif clean_type in ["lgbm", "lightgbm"]:
        base_model = create_lgbm_classifier(**kwargs)
    else:
        raise ValueError(f"Unsupported model_type '{model_type}'. Choose 'logistic' or 'lgbm'.")

    if calibration is None or calibration == "none":
        return base_model

    return create_calibrated_model(
        base_estimator=base_model,
        method=calibration,
        cv=cv,
    )
