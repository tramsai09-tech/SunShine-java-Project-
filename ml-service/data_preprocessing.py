"""Dataset inspection, cleaning, anomaly filtering, and historical weather merging."""

import json
from pathlib import Path
from typing import Any

import pandas as pd

from weather_service import DEFAULT_COORDS, fetch_monthly_historical_weather

BASE_DIR = Path(__file__).resolve().parent
RAW_DATASET_PATH = BASE_DIR / "sunshare_synthetic_dataset_2yr.csv"
CLEAN_DATASET_PATH = BASE_DIR / "cleaned_community_energy_dataset.csv"
REPORT_PATH = BASE_DIR / "data_quality_report.json"
CORR_PATH = BASE_DIR / "weather_correlation_matrix.csv"


def _iqr_outlier_count(series: pd.Series) -> int:
    q1 = float(series.quantile(0.25))
    q3 = float(series.quantile(0.75))
    iqr = q3 - q1
    lower = q1 - 1.5 * iqr
    upper = q3 + 1.5 * iqr
    return int(((series < lower) | (series > upper)).sum())


def analyze_raw_dataset(raw_df: pd.DataFrame) -> dict[str, Any]:
    """Perform missing-value, duplicate, outlier, location, and target analysis."""
    missing_counts = {col: int(cnt) for col, cnt in raw_df.isna().sum().items()}
    exact_dups = int(raw_df.duplicated().sum())
    key_dups = int(raw_df.duplicated(subset=["house_id", "period_start", "period_end"]).sum())

    anomaly_breakdown = {
        str(k): int(v) for k, v in raw_df["anomaly_reason"].value_counts().items()
    }
    block_counts = {
        str(k): int(v) for k, v in raw_df["building_block"].value_counts().items()
    }
    role_counts = {str(k): int(v) for k, v in raw_df["role"].value_counts().items()}

    clean_df = raw_df[raw_df["is_anomaly"] == 0]
    return {
        "raw_shape": {"rows": int(raw_df.shape[0]), "columns": int(raw_df.shape[1])},
        "columns": list(raw_df.columns),
        "date_range": {
            "min_period_start": str(raw_df["period_start"].min()),
            "max_period_end": str(raw_df["period_end"].max()),
            "granularity": "monthly",
            "distinct_months": int(raw_df[["year", "month"]].drop_duplicates().shape[0]),
        },
        "missing_values": missing_counts,
        "duplicates": {
            "exact_row_duplicates": exact_dups,
            "house_period_key_duplicates": key_dups,
        },
        "anomaly_summary": {
            "total_anomalies": int((raw_df["is_anomaly"] == 1).sum()),
            "clean_rows": int(len(clean_df)),
            "breakdown": anomaly_breakdown,
        },
        "iqr_outliers_raw": {
            "generation_kwh_prosumers": _iqr_outlier_count(
                raw_df.loc[raw_df["capacity_kw"] > 0, "generation_kwh"]
            ),
            "consumption_kwh_all": _iqr_outlier_count(raw_df["consumption_kwh"]),
        },
        "location_and_community": {
            "building_blocks": block_counts,
            "roles": role_counts,
            "unique_houses": int(raw_df["house_id"].nunique()),
            "unique_installations": int(
                raw_df.loc[raw_df["installation_id"] != "NONE", "installation_id"].nunique()
            ),
            "missing_dataset_fields": [
                "latitude/longitude/city (anchored to Bengaluru reference coordinates for weather lookup)",
                "observed weather variables (sourced via Open-Meteo Historical Archive API)",
                "daily/hourly timestamps (source data is monthly billing periods)",
            ],
        },
        "target_summary_clean_house_level": {
            "generation_kwh_mean": round(float(clean_df["generation_kwh"].mean()), 2),
            "generation_kwh_max": round(float(clean_df["generation_kwh"].max()), 2),
            "consumption_kwh_mean": round(float(clean_df["consumption_kwh"].mean()), 2),
            "consumption_kwh_max": round(float(clean_df["consumption_kwh"].max()), 2),
        },
    }


def preprocess_and_merge_weather(
    raw_path: Path = RAW_DATASET_PATH,
    location_name: str = DEFAULT_COORDS["resolved_location"],
    latitude: float = DEFAULT_COORDS["latitude"],
    longitude: float = DEFAULT_COORDS["longitude"],
    save_outputs: bool = True,
) -> tuple[pd.DataFrame, dict[str, Any]]:
    """
    Clean raw readings, aggregate to chronological community monthly records,
    and merge observed Open-Meteo historical weather for the community coordinates.
    """
    raw_df = pd.read_csv(raw_path)

    # Type corrections and timestamp conversion
    raw_df["period_start"] = pd.to_datetime(raw_df["period_start"])
    raw_df["period_end"] = pd.to_datetime(raw_df["period_end"])
    raw_df["commissioned_on"] = pd.to_datetime(raw_df["commissioned_on"], errors="coerce")
    for col in ["capacity_kw", "generation_kwh", "consumption_kwh", "net_energy_kwh", "capacity_factor"]:
        raw_df[col] = pd.to_numeric(raw_df[col], errors="coerce")

    report = analyze_raw_dataset(raw_df)

    # Deduplicate defensively and filter out labeled anomalies before community aggregation
    dedup_df = raw_df.drop_duplicates(subset=["house_id", "period_start", "period_end"]).copy()
    clean_df = dedup_df[dedup_df["is_anomaly"] == 0].copy()
    clean_df["is_prosumer"] = (clean_df["role"] == "PROSUMER").astype(int)
    clean_df["is_consumer"] = (clean_df["role"] == "CONSUMER").astype(int)

    community_df = (
        clean_df.groupby(["year", "month", "days_in_period", "period_start", "period_end"], as_index=False)
        .agg(
            total_houses=("house_id", "count"),
            prosumer_count=("is_prosumer", "sum"),
            consumer_count=("is_consumer", "sum"),
            total_capacity_kw=("capacity_kw", "sum"),
            total_generation_kwh=("generation_kwh", "sum"),
            total_consumption_kwh=("consumption_kwh", "sum"),
        )
        .sort_values("period_start")
        .reset_index(drop=True)
    )

    community_df["energy_balance_kwh"] = (
        community_df["total_generation_kwh"] - community_df["total_consumption_kwh"]
    ).round(2)
    community_df["total_generation_kwh"] = community_df["total_generation_kwh"].round(2)
    community_df["total_consumption_kwh"] = community_df["total_consumption_kwh"].round(2)

    # Fetch historical observed weather matching the community's date range
    start_str = community_df["period_start"].min().strftime("%Y-%m-%d")
    end_str = community_df["period_end"].max().strftime("%Y-%m-%d")
    ym_pairs = list(zip(community_df["year"].astype(int), community_df["month"].astype(int)))

    weather_df, weather_source = fetch_monthly_historical_weather(
        latitude=latitude,
        longitude=longitude,
        start_date=start_str,
        end_date=end_str,
        required_year_months=ym_pairs,
    )

    merged_df = community_df.merge(weather_df, on=["year", "month"], how="left")
    merged_df["location_name"] = location_name
    merged_df["latitude"] = round(float(latitude), 4)
    merged_df["longitude"] = round(float(longitude), 4)
    merged_df["weather_source"] = weather_source

    corr_cols = [
        "total_generation_kwh",
        "total_consumption_kwh",
        "total_capacity_kw",
        "temp_mean_c",
        "humidity_mean_pct",
        "cloud_cover_mean_pct",
        "solar_radiation_mj_m2",
        "sunshine_hours_per_day",
        "rainfall_mm_per_day",
        "wind_speed_ms",
    ]
    corr_matrix = merged_df[corr_cols].corr().round(4)

    report["community_monthly_summary"] = {
        "rows": int(len(merged_df)),
        "weather_source": weather_source,
        "reference_location": location_name,
        "latitude": round(float(latitude), 4),
        "longitude": round(float(longitude), 4),
        "total_generation_kwh_mean": round(float(merged_df["total_generation_kwh"].mean()), 2),
        "total_consumption_kwh_mean": round(float(merged_df["total_consumption_kwh"].mean()), 2),
        "generation_weather_correlations": {
            k: float(corr_matrix.loc["total_generation_kwh", k])
            for k in corr_cols[3:]
        },
        "consumption_weather_correlations": {
            k: float(corr_matrix.loc["total_consumption_kwh", k])
            for k in corr_cols[3:]
        },
    }

    if save_outputs:
        merged_df.to_csv(CLEAN_DATASET_PATH, index=False)
        corr_matrix.to_csv(CORR_PATH)
        REPORT_PATH.write_text(json.dumps(report, indent=2), encoding="utf-8")

    return merged_df, report


if __name__ == "__main__":
    df_out, summary = preprocess_and_merge_weather()
    print(f"Saved cleaned community dataset ({len(df_out)} rows) to {CLEAN_DATASET_PATH}")
    print(f"Weather source: {summary['community_monthly_summary']['weather_source']}")
    print("Generation correlations with weather:", summary["community_monthly_summary"]["generation_weather_correlations"])
    print("Consumption correlations with weather:", summary["community_monthly_summary"]["consumption_weather_correlations"])
