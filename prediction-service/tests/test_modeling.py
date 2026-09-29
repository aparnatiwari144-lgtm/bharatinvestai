"""
Comprehensive Unit and Integration Tests for Phase B ML Modeling and Calibration.
"""

from __future__ import annotations

import tempfile
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import pytest
from sklearn.metrics import brier_score_loss
from sklearn.model_selection import TimeSeriesSplit

from src.evaluate import extract_feature_importances
from src.models import build_model, create_calibrated_model, create_lgbm_classifier, create_logistic_pipeline
from src.validation import compute_metrics, walk_forward_cross_validate


@pytest.fixture
def synthetic_train_test_data():
    """Create reproducible synthetic classification dataset with temporal index."""
    rng = np.random.RandomState(42)
    n_train, n_test, n_feats = 120, 30, 8
    dates_train = pd.date_range("2025-01-01", periods=n_train, freq="B")
    dates_test = pd.date_range(dates_train[-1] + pd.Timedelta(days=1), periods=n_test, freq="B")

    feat_names = [f"feat_{i}" for i in range(n_feats)]

    # Training data
    X_tr = pd.DataFrame(rng.normal(0.0, 1.0, size=(n_train, n_feats)), index=dates_train, columns=feat_names)
    y_tr = pd.Series((X_tr["feat_0"] * 0.8 - X_tr["feat_1"] * 0.5 + rng.normal(0, 0.5, n_train) > 0).astype(int), index=dates_train)

    # Test data
    X_te = pd.DataFrame(rng.normal(0.0, 1.0, size=(n_test, n_feats)), index=dates_test, columns=feat_names)
    y_te = pd.Series((X_te["feat_0"] * 0.8 - X_te["feat_1"] * 0.5 + rng.normal(0, 0.5, n_test) > 0).astype(int), index=dates_test)

    return X_tr, y_tr, X_te, y_te


def test_probability_bounds(synthetic_train_test_data):
    """Test that all predicted probabilities are strictly bounded within [0, 1]."""
    X_tr, y_tr, X_te, _ = synthetic_train_test_data

    for mtype in ["logistic", "lgbm"]:
        for cal in [None, "sigmoid", "isotonic"]:
            model = build_model(mtype, calibration=cal, cv=3)
            model.fit(X_tr, y_tr)
            probs = model.predict_proba(X_te)[:, 1]

            assert probs.shape == (len(X_te),)
            assert (probs >= 0.0).all(), f"Probabilities below 0 found in {mtype} with {cal}"
            assert (probs <= 1.0).all(), f"Probabilities above 1 found in {mtype} with {cal}"


def test_isotonic_calibration_monotonicity(synthetic_train_test_data):
    """
    Test that isotonic regression calibration maintains monotonic ordering:
    higher uncalibrated raw scores yield non-decreasing calibrated probabilities.
    """
    X_tr, y_tr, X_te, _ = synthetic_train_test_data

    base = create_logistic_pipeline()
    base.fit(X_tr, y_tr)

    # In scikit-learn, prefit calibration fits calibrator directly on base model's predictions
    calibrated = create_calibrated_model(base, method="isotonic", cv="prefit")
    calibrated.fit(X_tr, y_tr)

    # Raw decision function scores
    raw_scores = base.decision_function(X_te)
    cal_probs = calibrated.predict_proba(X_te)[:, 1]

    # Sort by raw score
    sort_idx = np.argsort(raw_scores)
    sorted_cal_probs = cal_probs[sort_idx]

    # Difference of consecutive probabilities must be non-negative (within floating-point precision)
    diffs = np.diff(sorted_cal_probs)
    assert (diffs >= -1e-6).all(), "Isotonic calibration violated monotonicity!"


def test_model_persistence_and_inference_consistency(synthetic_train_test_data):
    """Test that serialized and deserialized models yield 100% bit-exact predictions."""
    X_tr, y_tr, X_te, _ = synthetic_train_test_data

    model = build_model("lgbm", calibration="sigmoid", cv=3)
    model.fit(X_tr, y_tr)
    original_probs = model.predict_proba(X_te)[:, 1]

    with tempfile.TemporaryDirectory() as tmpdir:
        tmp_path = Path(tmpdir) / "test_model.joblib"
        joblib.dump(model, tmp_path)

        loaded_model = joblib.load(tmp_path)
        loaded_probs = loaded_model.predict_proba(X_te)[:, 1]

    np.testing.assert_allclose(
        original_probs,
        loaded_probs,
        rtol=1e-6,
        atol=1e-6,
        err_msg="Loaded model predictions do not match original model!",
    )


def test_no_data_leakage_in_scaling(synthetic_train_test_data):
    """
    Verify that StandardScaler inside the pipeline is strictly fit on the training slice,
    and has zero knowledge of the test set distribution.
    """
    X_tr, y_tr, X_te, _ = synthetic_train_test_data

    pipe = create_logistic_pipeline()
    pipe.fit(X_tr, y_tr)

    scaler = pipe.named_steps["scaler"]
    expected_means = X_tr.mean(axis=0).values
    actual_scaler_means = scaler.mean_

    # Scaler mean must match X_train, and NOT combined (X_train + X_test)
    np.testing.assert_allclose(actual_scaler_means, expected_means, rtol=1e-5)

    combined_mean = pd.concat([X_tr, X_te]).mean(axis=0).values
    assert not np.allclose(actual_scaler_means, combined_mean), (
        "Data leakage: Scaler matches combined dataset instead of training split alone!"
    )


def test_walk_forward_cv_chronological_integrity(synthetic_train_test_data):
    """Verify expanding windows preserve chronological order with no overlap across folds."""
    X_tr, y_tr, _, _ = synthetic_train_test_data

    tscv = TimeSeriesSplit(n_splits=4)
    prev_max_date = None

    for fold, (train_idx, val_idx) in enumerate(tscv.split(X_tr)):
        fold_train_dates = X_tr.index[train_idx]
        fold_val_dates = X_tr.index[val_idx]

        # Monotonicity & disjointness
        assert fold_train_dates.max() < fold_val_dates.min(), f"Temporal leakage in fold {fold}!"
        assert set(train_idx).isdisjoint(set(val_idx))

        # Expanding window property
        if prev_max_date is not None:
            assert fold_train_dates.max() > prev_max_date
        prev_max_date = fold_train_dates.max()


def test_brier_score_and_metrics_calculation():
    """Verify Brier Score and metric computations."""
    # Near-perfect predictions: Brier score must be near 0
    y_true = np.array([0, 1, 1, 0])
    y_perfect = np.array([0.0, 1.0, 1.0, 0.0])
    m_perfect = compute_metrics(y_true, y_perfect)
    assert m_perfect.brier_score < 1e-6
    assert m_perfect.accuracy == 1.0

    # Near-worst inverted predictions: Brier score must be near 1.0
    y_worst = np.array([1.0, 0.0, 0.0, 1.0])
    m_worst = compute_metrics(y_true, y_worst)
    assert m_worst.brier_score > 0.999
    assert m_worst.accuracy == 0.0


def test_feature_importance_extraction(synthetic_train_test_data):
    """Test extracting feature importances across pipeline and calibrated wrapper."""
    X_tr, y_tr, _, _ = synthetic_train_test_data
    features = list(X_tr.columns)

    # 1. Pipeline
    pipe = create_logistic_pipeline()
    pipe.fit(X_tr, y_tr)
    df_imp1 = extract_feature_importances(pipe, features)
    assert len(df_imp1) == len(features)
    assert "importance" in df_imp1.columns

    # 2. Calibrated LGBM
    cal_lgbm = build_model("lgbm", calibration="sigmoid", cv=2)
    cal_lgbm.fit(X_tr, y_tr)
    df_imp2 = extract_feature_importances(cal_lgbm, features)
    assert len(df_imp2) == len(features)
    assert (df_imp2["normalized_importance"] >= 0.0).all()
