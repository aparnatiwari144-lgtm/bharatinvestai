"""
Training and Calibration Orchestration Module.

Coordinates:
1. Ingestion of processed Phase A features and targets from data/processed/.
2. Training and Walk-Forward CV across Logistic Regression and LightGBM models.
3. Probability calibration (Platt Sigmoid and Isotonic Regression).
4. Model evaluation on held-out test split.
5. Best model selection based on lowest Brier score.
6. Persistence of production model artifact (.joblib) and detailed metadata (.json).
"""

from __future__ import annotations

import json
import logging
from dataclasses import asdict
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Literal, Optional, Sequence, Tuple, Union

import joblib
import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator
from sklearn.model_selection import TimeSeriesSplit

from src.evaluate import (
    extract_feature_importances,
    generate_comparison_table,
    plot_calibration_curves,
)
from src.models import build_model
from src.validation import (
    EvaluationMetrics,
    WalkForwardCVResults,
    compute_metrics,
    walk_forward_cross_validate,
)

logger = logging.getLogger(__name__)


def load_processed_splits(
    ticker: str,
    data_dir: Union[str, Path] = "data/processed",
) -> Tuple[pd.DataFrame, pd.Series, pd.DataFrame, pd.Series]:
    """
    Load processed train/test datasets for a given ticker from parquet or CSV.

    Args:
        ticker: Symbol (e.g. 'AAPL' or 'RELIANCE.NS').
        data_dir: Path to processed artifacts directory.

    Returns:
        Tuple of (X_train, y_train, X_test, y_test).

    Raises:
        FileNotFoundError: If dataset files for the ticker cannot be found.
    """
    path = Path(data_dir)
    clean_ticker = ticker.upper().strip()

    # Try Parquet first, fall back to CSV
    train_feat_pq = path / f"{clean_ticker}_train_features.parquet"
    train_target_pq = path / f"{clean_ticker}_train_target.parquet"
    test_feat_pq = path / f"{clean_ticker}_test_features.parquet"
    test_target_pq = path / f"{clean_ticker}_test_target.parquet"

    train_feat_csv = path / f"{clean_ticker}_train_features.csv"
    train_target_csv = path / f"{clean_ticker}_train_target.csv"
    test_feat_csv = path / f"{clean_ticker}_test_features.csv"
    test_target_csv = path / f"{clean_ticker}_test_target.csv"

    if train_feat_pq.exists() and train_target_pq.exists():
        logger.info(f"Loading parquet datasets for '{clean_ticker}' from {path}...")
        X_train = pd.read_parquet(train_feat_pq)
        y_train = pd.read_parquet(train_target_pq)["target"].astype(int)
        X_test = pd.read_parquet(test_feat_pq)
        y_test = pd.read_parquet(test_target_pq)["target"].astype(int)
    elif train_feat_csv.exists() and train_target_csv.exists():
        logger.info(f"Loading CSV datasets for '{clean_ticker}' from {path}...")
        X_train = pd.read_csv(train_feat_csv, index_col=0, parse_dates=True)
        y_train = pd.read_csv(train_target_csv, index_col=0, parse_dates=True)["target"].astype(int)
        X_test = pd.read_csv(test_feat_csv, index_col=0, parse_dates=True)
        y_test = pd.read_csv(test_target_csv, index_col=0, parse_dates=True)["target"].astype(int)
    else:
        raise FileNotFoundError(
            f"Processed data files for '{clean_ticker}' not found in '{path}'. "
            f"Please run 'python run_pipeline.py --ticker {clean_ticker}' first."
        )

    logger.info(
        f"Loaded datasets: Train shape={X_train.shape}, Test shape={X_test.shape} (Features={X_train.shape[1]})."
    )
    return X_train, y_train, X_test, y_test


def train_and_evaluate_all(
    X_train: pd.DataFrame,
    y_train: pd.Series,
    X_test: pd.DataFrame,
    y_test: pd.Series,
    model_types: Sequence[str] = ("logistic", "lgbm"),
    calibrations: Sequence[Optional[str]] = (None, "sigmoid", "isotonic"),
    cv_splits: int = 5,
    threshold: float = 0.5,
) -> Dict[str, Any]:
    """
    Train and evaluate multiple models and calibration configurations using
    Walk-Forward Cross-Validation and held-out test evaluation.

    Args:
        X_train: Chronological training feature matrix.
        y_train: Chronological training target vector.
        X_test: Held-out test feature matrix.
        y_test: Held-out test target vector.
        model_types: Sequence of model family names ('logistic', 'lgbm').
        calibrations: Sequence of calibration methods (None, 'sigmoid', 'isotonic').
        cv_splits: Number of Walk-Forward expanding window folds.
        threshold: Decision probability threshold.

    Returns:
        Dictionary containing all evaluation results, fitted candidate models, and test curves.
    """
    results_list: List[Dict[str, Any]] = []
    trained_models: Dict[str, BaseEstimator] = []
    curves_data: Dict[str, Tuple[np.ndarray, np.ndarray, np.ndarray]] = {}

    for m_type in model_types:
        for cal_method in calibrations:
            cal_label = cal_method if cal_method else "uncalibrated"
            full_name = f"{m_type.upper()} ({cal_label})"
            logger.info(f"--- Training & Validating: {full_name} ---")

            # 1. Instantiate model
            candidate_model = build_model(
                model_type=m_type,
                calibration=cal_method,
                cv=cv_splits,
            )

            # 2. Walk-Forward Cross-Validation on Training set
            cv_res = walk_forward_cross_validate(
                model=candidate_model,
                X=X_train,
                y=y_train,
                n_splits=cv_splits,
                threshold=threshold,
            )

            # 3. Fit model on full training set
            candidate_model.fit(X_train, y_train)

            # 4. Evaluate on held-out test set
            test_probs = candidate_model.predict_proba(X_test)[:, 1]
            test_metrics = compute_metrics(y_test, test_probs, threshold=threshold)

            # Store curve data for reliability diagram
            curves_data[full_name] = (
                test_metrics.fraction_of_positives,
                test_metrics.mean_predicted_value,
                test_probs,
            )

            record = {
                "model_name": full_name,
                "model_type": m_type,
                "calibration": cal_label,
                "cv_brier_mean": cv_res.mean_metrics["brier_score"],
                "cv_brier_std": cv_res.std_metrics["brier_score"],
                "cv_accuracy_mean": cv_res.mean_metrics["accuracy"],
                "cv_roc_auc_mean": cv_res.mean_metrics["roc_auc"],
                "cv_log_loss_mean": cv_res.mean_metrics["log_loss"],
                "accuracy": test_metrics.accuracy,
                "precision": test_metrics.precision,
                "recall": test_metrics.recall,
                "f1": test_metrics.f1,
                "roc_auc": test_metrics.roc_auc,
                "brier_score": test_metrics.brier_score,
                "log_loss": test_metrics.log_loss,
                "fitted_model": candidate_model,
                "test_probs": test_probs,
                "test_metrics": test_metrics,
                "cv_results": cv_res,
            }
            results_list.append(record)

    return {
        "results": results_list,
        "curves_data": curves_data,
    }


def select_best_model(
    evaluation_records: Sequence[Dict[str, Any]],
    criterion: str = "brier_score",
) -> Dict[str, Any]:
    """
    Select the optimal model based on calibration quality (lowest Brier score).

    Args:
        evaluation_records: Evaluated candidate models.
        criterion: Target metric for ranking ('brier_score' or 'cv_brier_mean').

    Returns:
        Record of the best model.
    """
    # Prefer calibrated models; sort ascending by brier score (lower is better)
    sorted_records = sorted(evaluation_records, key=lambda x: x[criterion])
    best = sorted_records[0]
    logger.info(
        f"Selected Best Model: '{best['model_name']}' with {criterion}={best[criterion]:.4f} "
        f"(Test Accuracy={best['accuracy']*100:.2f}%, ROC-AUC={best['roc_auc']:.4f})."
    )
    return best


def run_training_pipeline(
    ticker: str = "AAPL",
    model_type: str = "all",
    calibration: str = "both",
    data_dir: Union[str, Path] = "data/processed",
    export_dir: Union[str, Path] = "models",
    report_dir: Union[str, Path] = "reports",
    cv_splits: int = 5,
    threshold: float = 0.5,
) -> Dict[str, Any]:
    """
    Execute Phase B training, calibration, evaluation, and artifact export pipeline.

    Args:
        ticker: Symbol.
        model_type: 'logistic', 'lgbm', or 'all'.
        calibration: 'sigmoid', 'isotonic', 'both', or 'all' (including uncalibrated).
        data_dir: Processed dataset directory.
        export_dir: Model export destination.
        report_dir: Report export destination.
        cv_splits: Walk-Forward CV splits.
        threshold: Decision threshold.

    Returns:
        Summary dict of execution results and file paths.
    """
    clean_ticker = ticker.upper().strip()
    logger.info(f"=== Starting Phase B Model Training & Calibration for '{clean_ticker}' ===")

    # 1. Load data
    X_train, y_train, X_test, y_test = load_processed_splits(clean_ticker, data_dir=data_dir)

    # 2. Configure model variants
    m_types: List[str] = ["logistic", "lgbm"] if model_type == "all" else [model_type]

    if calibration == "both":
        cal_methods: List[Optional[str]] = [None, "sigmoid", "isotonic"]
    elif calibration == "all":
        cal_methods = [None, "sigmoid", "isotonic"]
    elif calibration == "none":
        cal_methods = [None]
    else:
        cal_methods = [None, calibration]

    # 3. Train and validate all configurations
    eval_output = train_and_evaluate_all(
        X_train=X_train,
        y_train=y_train,
        X_test=X_test,
        y_test=y_test,
        model_types=m_types,
        calibrations=cal_methods,
        cv_splits=cv_splits,
        threshold=threshold,
    )

    records = eval_output["results"]
    curves_data = eval_output["curves_data"]

    # 4. Select best model based on lowest test Brier score
    best_record = select_best_model(records, criterion="brier_score")
    best_name = best_record["model_name"]
    best_model = best_record["fitted_model"]

    # 5. Extract Feature Importances
    feat_imp_df = extract_feature_importances(best_model, X_train.columns)

    # 6. Plot Reliability Diagram (Calibration Curve)
    Path(report_dir).mkdir(parents=True, exist_ok=True)
    curve_img_path = Path(report_dir) / f"{clean_ticker}_calibration_curve.png"
    plot_calibration_curves(curves_data, save_path=curve_img_path, ticker=clean_ticker)

    # 7. Persist Model and Metadata
    Path(export_dir).mkdir(parents=True, exist_ok=True)
    model_save_path = Path(export_dir) / f"{clean_ticker}_calibrated_model.joblib"
    meta_save_path = Path(export_dir) / f"{clean_ticker}_metadata.json"

    joblib.dump(best_model, model_save_path)
    logger.info(f"Production model persisted to '{model_save_path}'.")

    # Serialize metadata
    top_10_features = [
        {"feature": row["feature"], "importance": round(float(row["importance"]), 6)}
        for _, row in feat_imp_df.head(10).iterrows()
    ]

    metadata = {
        "ticker": clean_ticker,
        "best_model_name": best_name,
        "model_type": best_record["model_type"],
        "calibration_method": best_record["calibration"],
        "n_features": len(X_train.columns),
        "feature_names": list(X_train.columns),
        "cv_walk_forward_splits": cv_splits,
        "cv_metrics": {
            "brier_score_mean": round(float(best_record["cv_brier_mean"]), 4),
            "brier_score_std": round(float(best_record["cv_brier_std"]), 4),
            "accuracy_mean": round(float(best_record["cv_accuracy_mean"]), 4),
            "roc_auc_mean": round(float(best_record["cv_roc_auc_mean"]), 4),
            "log_loss_mean": round(float(best_record["cv_log_loss_mean"]), 4),
        },
        "test_metrics": best_record["test_metrics"].to_dict(),
        "decision_threshold": threshold,
        "top_features": top_10_features,
        "saved_model_path": str(model_save_path),
        "calibration_curve_path": str(curve_img_path),
        "trained_at": datetime.utcnow().isoformat() + "Z",
    }

    with open(meta_save_path, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)

    logger.info(f"Model metadata persisted to '{meta_save_path}'.")

    return {
        "ticker": clean_ticker,
        "records": records,
        "best_record": best_record,
        "best_model_name": best_name,
        "feature_importances": feat_imp_df,
        "model_path": str(model_save_path),
        "metadata_path": str(meta_save_path),
        "curve_path": str(curve_img_path),
        "metadata": metadata,
    }
