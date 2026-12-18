"""Shared chronological training, intensive-rate modeling, walk-forward backtesting, and persistence."""

import json
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import LinearRegression, Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import TimeSeriesSplit
from sklearn.pipeline import Pipeline

from data_preprocessing import CLEAN_DATASET_PATH, preprocess_and_merge_weather
from feature_engineering import (
    build_numeric_preprocessor,
    chronological_split,
    engineer_features,
)

BASE_DIR = Path(__file__).resolve().parent
CONFIG_PATH = BASE_DIR / "model_config.json"


def load_featured_dataset() -> pd.DataFrame:
    if CLEAN_DATASET_PATH.exists():
        df = pd.read_csv(CLEAN_DATASET_PATH)
    else:
        df, _ = preprocess_and_merge_weather(save_outputs=True)
    return engineer_features(df)


def compute_regression_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> dict[str, Any]:
    y_true_arr = np.asarray(y_true, dtype=float)
    y_pred_arr = np.asarray(y_pred, dtype=float)
    mae = float(mean_absolute_error(y_true_arr, y_pred_arr))
    rmse = float(np.sqrt(mean_squared_error(y_true_arr, y_pred_arr)))
    r2 = float(r2_score(y_true_arr, y_pred_arr)) if len(y_true_arr) > 1 else None

    non_zero = np.abs(y_true_arr) > 1e-6
    mape = (
        float(np.mean(np.abs((y_true_arr[non_zero] - y_pred_arr[non_zero]) / y_true_arr[non_zero])) * 100.0)
        if np.any(non_zero)
        else None
    )
    return {
        "mae": round(mae, 2),
        "rmse": round(rmse, 2),
        "r2": round(r2, 4) if r2 is not None else None,
        "mape_pct": round(mape, 2) if mape is not None else None,
    }


def get_candidate_models() -> dict[str, Any]:
    candidates: dict[str, Any] = {
        "LinearRegression": LinearRegression(),
        "Ridge(alpha=5.0)": Ridge(alpha=5.0),
        "RandomForestRegressor": RandomForestRegressor(
            n_estimators=150, max_depth=3, min_samples_leaf=2, random_state=42
        ),
        "GradientBoostingRegressor": GradientBoostingRegressor(
            n_estimators=50, max_depth=2, learning_rate=0.05, random_state=42
        ),
    }
    try:
        from xgboost import XGBRegressor  # type: ignore

        candidates["XGBRegressor"] = XGBRegressor(
            n_estimators=60, max_depth=2, learning_rate=0.05, random_state=42
        )
    except ImportError:
        pass
    return candidates


def _update_model_config(section: str, section_data: dict[str, Any]) -> None:
    config: dict[str, Any] = {}
    if CONFIG_PATH.exists():
        try:
            config = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
        except Exception:
            config = {}
    config[section] = section_data
    CONFIG_PATH.write_text(json.dumps(config, indent=2), encoding="utf-8")


def _reconstruct_kwh(rate_preds: np.ndarray, df_slice: pd.DataFrame, unit_col: str) -> np.ndarray:
    scales = df_slice[unit_col].values * df_slice["days_in_period"].values
    return np.maximum(0.0, rate_preds) * scales


def train_regression_task(
    task_name: str,
    target_col: str,
    rate_col: str,
    lag_rate_col: str,
    unit_col: str,
    numeric_features: list[str],
    model_output_path: Path,
    predictions_output_path: Path,
    comparison_output_path: Path,
) -> dict[str, Any]:
    """
    Train candidate regression models on intensive daily rates (kWh/kW/day or kWh/house/day)
    using chronological split and expanding-window TimeSeriesSplit CV, compare against
    historical-average baseline, run 12-month walk-forward backtest, and persist the best pipeline.
    """
    df = load_featured_dataset()
    train_df, val_df, test_df = chronological_split(df)

    X_train, y_train_rate = train_df[numeric_features], train_df[rate_col].values
    X_val, y_val = val_df[numeric_features], val_df[target_col].values
    X_test, y_test = test_df[numeric_features], test_df[target_col].values

    hist_mean_kwh = float(train_df[target_col].mean())
    baseline_val_preds = np.full(len(y_val), hist_mean_kwh)
    baseline_test_preds = np.full(len(y_test), hist_mean_kwh)

    comparison_rows = [
        {
            "task": task_name,
            "model": "HistoricalAverageBaseline",
            "split": "validation",
            "cv_rmse": None,
            **compute_regression_metrics(y_val, baseline_val_preds),
        },
        {
            "task": task_name,
            "model": "HistoricalAverageBaseline",
            "split": "test",
            "cv_rmse": None,
            **compute_regression_metrics(y_test, baseline_test_preds),
        },
    ]

    best_name = None
    best_cv_rmse = float("inf")
    best_estimator = None
    best_val_preds = None
    best_test_preds = None

    train_val_df = pd.concat([train_df, val_df], ignore_index=True)
    X_tv, y_tv_rate = train_val_df[numeric_features], train_val_df[rate_col].values
    tscv = TimeSeriesSplit(n_splits=3)

    for name, estimator in get_candidate_models().items():
        fold_rmses = []
        for tr_idx, va_idx in tscv.split(X_tv):
            cv_pipe = Pipeline([
                ("preprocessor", build_numeric_preprocessor(numeric_features)),
                ("model", clone(estimator)),
            ])
            cv_pipe.fit(X_tv.iloc[tr_idx], y_tv_rate[tr_idx])
            fold_rates = cv_pipe.predict(X_tv.iloc[va_idx])
            fold_kwh = _reconstruct_kwh(fold_rates, train_val_df.iloc[va_idx], unit_col)
            fold_rmses.append(float(np.sqrt(mean_squared_error(train_val_df.iloc[va_idx][target_col].values, fold_kwh))))
        mean_cv_rmse = float(np.mean(fold_rmses))

        pipeline = Pipeline([
            ("preprocessor", build_numeric_preprocessor(numeric_features)),
            ("model", clone(estimator)),
        ])
        pipeline.fit(X_train, y_train_rate)

        val_preds = _reconstruct_kwh(pipeline.predict(X_val), val_df, unit_col)
        test_preds = _reconstruct_kwh(pipeline.predict(X_test), test_df, unit_col)

        val_metrics = compute_regression_metrics(y_val, val_preds)
        test_metrics = compute_regression_metrics(y_test, test_preds)

        comparison_rows.append({
            "task": task_name,
            "model": name,
            "split": "validation",
            "cv_rmse": round(mean_cv_rmse, 2),
            **val_metrics,
        })
        comparison_rows.append({
            "task": task_name,
            "model": name,
            "split": "test",
            "cv_rmse": round(mean_cv_rmse, 2),
            **test_metrics,
        })

        if mean_cv_rmse < best_cv_rmse:
            best_cv_rmse = mean_cv_rmse
            best_name = name
            best_estimator = clone(estimator)
            best_val_preds = val_preds
            best_test_preds = test_preds

    # 12-month walk-forward backtest across Year 2 (2026-01..2026-12) for selected model
    wf_true, wf_pred = [], []
    for idx in range(12, len(df)):
        tr_slice = df.iloc[:idx]
        te_slice = df.iloc[idx:idx + 1]
        wf_pipe = Pipeline([
            ("preprocessor", build_numeric_preprocessor(numeric_features)),
            ("model", clone(best_estimator)),
        ])
        wf_pipe.fit(tr_slice[numeric_features], tr_slice[rate_col].values)
        pred_kwh = _reconstruct_kwh(wf_pipe.predict(te_slice[numeric_features]), te_slice, unit_col)[0]
        wf_true.append(float(te_slice[target_col].iloc[0]))
        wf_pred.append(float(pred_kwh))
    walkforward_metrics = compute_regression_metrics(np.array(wf_true), np.array(wf_pred))

    # Save honest out-of-sample holdout predictions (fitted strictly on train_df)
    holdout_df = pd.concat(
        [
            val_df[["year", "month", "period_start", target_col]].assign(
                split="validation",
                predicted=np.round(best_val_preds, 2),
                baseline_predicted=round(hist_mean_kwh, 2),
            ),
            test_df[["year", "month", "period_start", target_col]].assign(
                split="test",
                predicted=np.round(best_test_preds, 2),
                baseline_predicted=round(hist_mean_kwh, 2),
            ),
        ],
        ignore_index=True,
    )
    holdout_df["error"] = (holdout_df[target_col] - holdout_df["predicted"]).round(2)
    holdout_df["abs_error"] = holdout_df["error"].abs().round(2)
    holdout_df.to_csv(predictions_output_path, index=False)

    comparison_df = pd.DataFrame(comparison_rows)
    comparison_df.to_csv(comparison_output_path, index=False)

    # Fit winning model configuration on full chronological dataset for future forecasting
    final_pipeline = Pipeline([
        ("preprocessor", build_numeric_preprocessor(numeric_features)),
        ("model", best_estimator),
    ])
    final_pipeline.fit(df[numeric_features], df[rate_col].values)
    joblib.dump(final_pipeline, model_output_path)

    last_3 = df.tail(3)
    _update_model_config(
        task_name,
        {
            "selected_model": best_name,
            "prediction_mode": "intensive_rate",
            "rate_target": rate_col,
            "lag_rate_feature": lag_rate_col,
            "unit_scale_column": unit_col,
            "target": target_col,
            "model_file": model_output_path.name,
            "numeric_features": numeric_features,
            "categorical_features": [],
            "train_rows": int(len(train_df)),
            "validation_rows": int(len(val_df)),
            "test_rows": int(len(test_df)),
            "walkforward_12m_metrics": walkforward_metrics,
            "latest_observed_value": round(float(df[target_col].iloc[-1]), 2),
            "rolling_3m_avg_value": round(float(last_3[target_col].mean()), 2),
            "latest_observed_rate": round(float(df[rate_col].iloc[-1]), 4),
            "rolling_3m_avg_rate": round(float(last_3[rate_col].mean()), 4),
            "default_total_houses": int(df["total_houses"].median()),
            "default_total_capacity_kw": round(float(df["total_capacity_kw"].median()), 2),
            "reference_latitude": float(df["latitude"].iloc[-1]),
            "reference_longitude": float(df["longitude"].iloc[-1]),
        },
    )

    val_summary = comparison_df[(comparison_df["model"] == best_name) & (comparison_df["split"] == "validation")].iloc[0].to_dict()
    test_summary = comparison_df[(comparison_df["model"] == best_name) & (comparison_df["split"] == "test")].iloc[0].to_dict()
    return {
        "task": task_name,
        "selected_model": best_name,
        "validation_metrics": val_summary,
        "test_metrics": test_summary,
        "walkforward_12m_metrics": walkforward_metrics,
        "model_path": str(model_output_path),
    }
