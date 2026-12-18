"""Leak-free chronological feature engineering and scikit-learn preprocessors."""

from typing import Tuple

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

WEATHER_FEATURES = [
    "temp_mean_c",
    "humidity_mean_pct",
    "cloud_cover_mean_pct",
    "solar_radiation_mj_m2",
    "sunshine_hours_per_day",
    "rainfall_mm_per_day",
    "wind_speed_ms",
]

# Parsimonious physically grounded feature sets (p << n) to prevent small-sample overfitting.
GENERATION_RATE_FEATURES = [
    "month_sin",
    "month_cos",
    "solar_radiation_mj_m2",
    "cloud_cover_mean_pct",
    "sunshine_hours_per_day",
    "humidity_mean_pct",
    "prev_gen_rate",
]

CONSUMPTION_RATE_FEATURES = [
    "month_sin",
    "month_cos",
    "temp_mean_c",
    "temp_above_25",
    "prev_cons_rate",
]

# Retained for EDA / full-feature diagnostics
GENERATION_NUMERIC_FEATURES = [
    *WEATHER_FEATURES,
    "total_capacity_kw",
    "days_in_period",
    "latitude",
    "longitude",
    "month",
    "month_sin",
    "month_cos",
    "radiation_x_capacity",
    "temp_above_25",
    "prev_month_generation_kwh",
    "rolling_3m_avg_generation_kwh",
]

CONSUMPTION_NUMERIC_FEATURES = [
    *WEATHER_FEATURES,
    "total_houses",
    "days_in_period",
    "latitude",
    "longitude",
    "month",
    "month_sin",
    "month_cos",
    "temp_above_25",
    "prev_month_consumption_kwh",
    "rolling_3m_avg_consumption_kwh",
]

CATEGORICAL_FEATURES = ["season"]


def month_to_season(month: int) -> str:
    if month in (12, 1, 2):
        return "Winter"
    if month in (3, 4, 5):
        return "Summer"
    if month in (6, 7, 8, 9):
        return "Monsoon"
    return "Post-Monsoon"


def engineer_features(df: pd.DataFrame) -> pd.DataFrame:
    """
    Create temporal, cyclical, weather-interaction, intensive-rate targets, and
    strictly causal shift(1) lag features with zero future leakage.
    """
    out = df.copy()
    if "period_start" in out.columns:
        out["period_start"] = pd.to_datetime(out["period_start"])
        out = out.sort_values("period_start").reset_index(drop=True)
    else:
        out = out.sort_values(["year", "month"]).reset_index(drop=True)

    out["month_sin"] = np.sin(2 * np.pi * out["month"] / 12.0)
    out["month_cos"] = np.cos(2 * np.pi * out["month"] / 12.0)
    out["season"] = out["month"].astype(int).map(month_to_season)

    out["radiation_x_capacity"] = out["solar_radiation_mj_m2"] * out["total_capacity_kw"]
    out["temp_above_25"] = np.maximum(0.0, out["temp_mean_c"] - 25.0)

    # Intensive physical rates remove artificial variance when anomalous houses are filtered out.
    if "total_generation_kwh" in out.columns and "total_capacity_kw" in out.columns:
        denom_gen = np.maximum(1e-6, out["total_capacity_kw"] * out["days_in_period"])
        out["gen_rate"] = np.where(out["total_capacity_kw"] > 0, out["total_generation_kwh"] / denom_gen, 0.0)
        out["prev_gen_rate"] = out["gen_rate"].shift(1)
        out["prev_month_generation_kwh"] = out["total_generation_kwh"].shift(1)
        out["rolling_3m_avg_generation_kwh"] = (
            out["total_generation_kwh"].shift(1).rolling(window=3, min_periods=1).mean()
        )

    if "total_consumption_kwh" in out.columns and "total_houses" in out.columns:
        denom_cons = np.maximum(1e-6, out["total_houses"] * out["days_in_period"])
        out["cons_rate"] = out["total_consumption_kwh"] / denom_cons
        out["prev_cons_rate"] = out["cons_rate"].shift(1)
        out["prev_month_consumption_kwh"] = out["total_consumption_kwh"].shift(1)
        out["rolling_3m_avg_consumption_kwh"] = (
            out["total_consumption_kwh"].shift(1).rolling(window=3, min_periods=1).mean()
        )

    return out


def chronological_split(
    df: pd.DataFrame,
    train_size: int = 16,
    val_size: int = 4,
) -> Tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """Split time-ordered community data into chronological train / validation / test sets."""
    ordered = df.sort_values("period_start").reset_index(drop=True)
    n = len(ordered)
    if n < train_size + val_size + 1:
        train_end = max(1, int(n * 0.65))
        val_end = max(train_end + 1, int(n * 0.82))
    else:
        train_end = train_size
        val_end = train_size + val_size

    train_df = ordered.iloc[:train_end].copy()
    val_df = ordered.iloc[train_end:val_end].copy()
    test_df = ordered.iloc[val_end:].copy()
    return train_df, val_df, test_df


def build_numeric_preprocessor(numeric_features: list[str]) -> ColumnTransformer:
    """Create a scikit-learn ColumnTransformer for numeric features fit strictly on training splits."""
    numeric_pipeline = Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("scaler", StandardScaler()),
    ])
    return ColumnTransformer(transformers=[("num", numeric_pipeline, numeric_features)])


def build_preprocessor(
    numeric_features: list[str],
    categorical_features: list[str] = CATEGORICAL_FEATURES,
) -> ColumnTransformer:
    """Create a scikit-learn ColumnTransformer fit exclusively on training splits."""
    numeric_pipeline = Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("scaler", StandardScaler()),
    ])
    categorical_pipeline = Pipeline([
        ("imputer", SimpleImputer(strategy="most_frequent")),
        ("encoder", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
    ])
    return ColumnTransformer(
        transformers=[
            ("num", numeric_pipeline, numeric_features),
            ("cat", categorical_pipeline, categorical_features),
        ]
    )
