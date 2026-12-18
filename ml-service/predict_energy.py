"""Reusable community solar generation, consumption, and energy balance predictors."""

import calendar
import json
from datetime import date
from pathlib import Path
from typing import Any, Optional

import joblib
import numpy as np
import pandas as pd

from feature_engineering import CONSUMPTION_RATE_FEATURES, GENERATION_RATE_FEATURES
from weather_service import (
    DEFAULT_COORDS,
    fetch_forecast_weather,
    geocode_location,
    get_seasonal_climate,
)

BASE_DIR = Path(__file__).resolve().parent
SUPPLY_MODEL_PATH = BASE_DIR / "community_supply_model.pkl"
DEMAND_MODEL_PATH = BASE_DIR / "community_demand_model.pkl"
CONFIG_PATH = BASE_DIR / "model_config.json"

MAX_PLAUSIBLE_CAPACITY_FACTOR = 0.35
DISCLAIMER = (
    "Estimated prediction based on weather and historical community patterns; "
    "not verified meter readings or actual electricity transactions."
)


def load_artifacts() -> tuple[Any, Any, dict[str, Any]]:
    supply_model = joblib.load(SUPPLY_MODEL_PATH)
    demand_model = joblib.load(DEMAND_MODEL_PATH)
    config = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
    return supply_model, demand_model, config


def _resolve_coordinates(
    location: Optional[str],
    latitude: Optional[float],
    longitude: Optional[float],
) -> dict[str, Any]:
    if latitude is not None and longitude is not None:
        return {
            "resolved_location": location.strip() if location and location.strip() else f"({latitude:.4f}, {longitude:.4f})",
            "latitude": float(latitude),
            "longitude": float(longitude),
        }
    if location and location.strip():
        try:
            geo = geocode_location(location)
            if geo:
                return geo
        except Exception:
            pass
        return {
            "resolved_location": location.strip(),
            "latitude": DEFAULT_COORDS["latitude"],
            "longitude": DEFAULT_COORDS["longitude"],
        }
    return dict(DEFAULT_COORDS)


def _build_feature_frame(
    weather: dict[str, float],
    month: int,
    config: dict[str, Any],
) -> pd.DataFrame:
    gen_cfg = config["generation"]
    cons_cfg = config["consumption"]

    row = {
        "month_sin": float(np.sin(2 * np.pi * month / 12.0)),
        "month_cos": float(np.cos(2 * np.pi * month / 12.0)),
        "temp_mean_c": float(weather["temp_mean_c"]),
        "temp_above_25": max(0.0, float(weather["temp_mean_c"]) - 25.0),
        "humidity_mean_pct": float(weather["humidity_mean_pct"]),
        "cloud_cover_mean_pct": float(weather["cloud_cover_mean_pct"]),
        "solar_radiation_mj_m2": float(weather["solar_radiation_mj_m2"]),
        "sunshine_hours_per_day": float(weather["sunshine_hours_per_day"]),
        "prev_gen_rate": float(gen_cfg["latest_observed_rate"]),
        "prev_cons_rate": float(cons_cfg["latest_observed_rate"]),
    }
    return pd.DataFrame([row])


def _interpret_balance(balance_kwh: float) -> str:
    if balance_kwh > 0:
        return "ESTIMATED_SURPLUS"
    if balance_kwh < 0:
        return "ESTIMATED_DEFICIT"
    return "ESTIMATED_BALANCE"


def predict_community_energy(
    location: Optional[str] = None,
    prediction_days: int = 30,
    latitude: Optional[float] = None,
    longitude: Optional[float] = None,
    total_capacity_kw: Optional[float] = None,
    total_houses: Optional[int] = None,
    target_month: Optional[int] = None,
    allow_live_weather: bool = True,
) -> dict[str, Any]:
    """
    Predict community solar generation, electricity consumption, energy balance,
    and daily trends for any location and prediction horizon (days).
    """
    if prediction_days < 1:
        raise ValueError("prediction_days must be >= 1")

    supply_model, demand_model, config = load_artifacts()
    month = int(target_month or date.today().month)

    cap_kw = float(total_capacity_kw if total_capacity_kw is not None else config["generation"]["default_total_capacity_kw"])
    houses = int(total_houses if total_houses is not None else config["consumption"]["default_total_houses"])
    cap_kw = max(0.0, cap_kw)
    houses = max(1, houses)

    coords = _resolve_coordinates(location, latitude, longitude)

    if allow_live_weather:
        weather_bundle = fetch_forecast_weather(
            latitude=coords["latitude"],
            longitude=coords["longitude"],
            days=prediction_days,
            target_month=month,
        )
    else:
        weather_bundle = {
            "weather": get_seasonal_climate(month),
            "daily_forecast": [],
            "weather_source": "Seasonal Fallback",
            "forecast_horizon_days": 0,
        }

    weather = weather_bundle["weather"]
    frame = _build_feature_frame(weather=weather, month=month, config=config)

    gen_cols = config["generation"].get("numeric_features", GENERATION_RATE_FEATURES)
    cons_cols = config["consumption"].get("numeric_features", CONSUMPTION_RATE_FEATURES)

    # Intensive-rate models predict kWh/kW/day and kWh/house/day directly.
    daily_gen_rate = 0.0 if cap_kw <= 0 else max(0.0, float(supply_model.predict(frame[gen_cols])[0]))
    daily_cons_rate = max(0.0, float(demand_model.predict(frame[cons_cols])[0]))

    daily_gen_base = daily_gen_rate * cap_kw
    daily_cons_base = daily_cons_rate * houses

    max_daily_gen = cap_kw * 24.0 * MAX_PLAUSIBLE_CAPACITY_FACTOR
    daily_gen_base = min(daily_gen_base, max_daily_gen)

    daily_fc = weather_bundle.get("daily_forecast") or []
    avg_rad = max(1.0, float(weather["solar_radiation_mj_m2"]))
    avg_temp = float(weather["temp_mean_c"])

    daily_gen_trend: list[dict[str, Any]] = []
    daily_cons_trend: list[dict[str, Any]] = []

    for day_idx in range(prediction_days):
        if day_idx < len(daily_fc):
            day_row = daily_fc[day_idx]
            day_label = str(pd.to_datetime(day_row["date"]).date())
            rad_val = day_row.get("solar_radiation_mj_m2")
            temp_val = day_row.get("temp_mean_c")
            rad_ratio = float(rad_val) / avg_rad if rad_val is not None and pd.notna(rad_val) else 1.0
            rad_ratio = min(1.35, max(0.45, rad_ratio))
            temp_diff = (float(temp_val) - avg_temp) if temp_val is not None and pd.notna(temp_val) else 0.0
            temp_ratio = min(1.20, max(0.85, 1.0 + 0.015 * temp_diff))
        else:
            day_label = f"Day {day_idx + 1}"
            rad_ratio = 1.0
            temp_ratio = 1.0

        day_gen = round(min(max_daily_gen, max(0.0, daily_gen_base * rad_ratio)), 2)
        day_cons = round(max(0.0, daily_cons_base * temp_ratio), 2)
        daily_gen_trend.append({"day": day_label, "predicted_generation_kwh": day_gen})
        daily_cons_trend.append({"day": day_label, "predicted_consumption_kwh": day_cons})

    predicted_generation_kwh = round(sum(d["predicted_generation_kwh"] for d in daily_gen_trend), 2)
    predicted_consumption_kwh = round(sum(d["predicted_consumption_kwh"] for d in daily_cons_trend), 2)
    energy_balance_kwh = round(predicted_generation_kwh - predicted_consumption_kwh, 2)

    horizon_note = (
        "Uses actual weather forecast within Open-Meteo's forecast horizon; scaled from intensive-rate community models."
        if prediction_days <= 16
        else (
            "Exceeds 16-day live forecast horizon; blends available forecast with prior-year historical "
            "seasonal climate. Higher uncertainty applies to weeks 3-4."
        )
    )

    return {
        "location": coords["resolved_location"],
        "latitude": round(coords["latitude"], 4),
        "longitude": round(coords["longitude"], 4),
        "prediction_days": prediction_days,
        "target_month": month,
        "total_capacity_kw": cap_kw,
        "total_houses": houses,
        "weather_source": weather_bundle["weather_source"],
        "weather_summary": weather,
        "predicted_generation_kwh": predicted_generation_kwh,
        "predicted_consumption_kwh": predicted_consumption_kwh,
        "energy_balance_kwh": energy_balance_kwh,
        "balance_status": _interpret_balance(energy_balance_kwh),
        "daily_generation_trend": daily_gen_trend,
        "daily_consumption_trend": daily_cons_trend,
        "uncertainty_note": horizon_note,
        "disclaimer": DISCLAIMER,
    }


def predict_next_24h(
    location: Optional[str] = None,
    latitude: Optional[float] = None,
    longitude: Optional[float] = None,
    total_capacity_kw: Optional[float] = None,
    total_houses: Optional[int] = None,
    allow_live_weather: bool = True,
) -> dict[str, Any]:
    res = predict_community_energy(
        location=location,
        prediction_days=1,
        latitude=latitude,
        longitude=longitude,
        total_capacity_kw=total_capacity_kw,
        total_houses=total_houses,
        allow_live_weather=allow_live_weather,
    )
    res["horizon"] = "24_hours"
    res["granularity_note"] = (
        "Source dataset has monthly granularity (no hourly meter logs); "
        "24-hour output is derived from the daily intensive rate adjusted by next-day forecast weather."
    )
    return res


def predict_next_7_days(
    location: Optional[str] = None,
    latitude: Optional[float] = None,
    longitude: Optional[float] = None,
    total_capacity_kw: Optional[float] = None,
    total_houses: Optional[int] = None,
    allow_live_weather: bool = True,
) -> dict[str, Any]:
    res = predict_community_energy(
        location=location,
        prediction_days=7,
        latitude=latitude,
        longitude=longitude,
        total_capacity_kw=total_capacity_kw,
        total_houses=total_houses,
        allow_live_weather=allow_live_weather,
    )
    res["horizon"] = "7_days"
    return res


def predict_next_30_days(
    location: Optional[str] = None,
    latitude: Optional[float] = None,
    longitude: Optional[float] = None,
    total_capacity_kw: Optional[float] = None,
    total_houses: Optional[int] = None,
    target_month: Optional[int] = None,
    allow_live_weather: bool = True,
) -> dict[str, Any]:
    res = predict_community_energy(
        location=location,
        prediction_days=30,
        latitude=latitude,
        longitude=longitude,
        total_capacity_kw=total_capacity_kw,
        total_houses=total_houses,
        target_month=target_month,
        allow_live_weather=allow_live_weather,
    )
    res["horizon"] = "30_days"
    return res


def compare_locations(
    locations: list[str],
    prediction_days: int = 30,
    total_capacity_kw: Optional[float] = None,
    total_houses: Optional[int] = None,
    allow_live_weather: bool = True,
) -> list[dict[str, Any]]:
    comparisons = []
    for loc in locations:
        pred = predict_community_energy(
            location=loc,
            prediction_days=prediction_days,
            total_capacity_kw=total_capacity_kw,
            total_houses=total_houses,
            allow_live_weather=allow_live_weather,
        )
        comparisons.append({
            "location": pred["location"],
            "latitude": pred["latitude"],
            "longitude": pred["longitude"],
            "weather_source": pred["weather_source"],
            "temp_mean_c": pred["weather_summary"]["temp_mean_c"],
            "solar_radiation_mj_m2": pred["weather_summary"]["solar_radiation_mj_m2"],
            "predicted_generation_kwh": pred["predicted_generation_kwh"],
            "predicted_consumption_kwh": pred["predicted_consumption_kwh"],
            "energy_balance_kwh": pred["energy_balance_kwh"],
            "balance_status": pred["balance_status"],
        })
    return comparisons


if __name__ == "__main__":
    sample_7d = predict_next_7_days(location="Bengaluru, India")
    print("7-Day Bengaluru Forecast:")
    print(json.dumps({k: v for k, v in sample_7d.items() if not k.startswith("daily_")}, indent=2))

    loc_cmp = compare_locations(["Bengaluru, India", "Vijayawada, India", "Hyderabad, India"], prediction_days=30)
    print("\n30-Day Location Comparison:")
    print(json.dumps(loc_cmp, indent=2))
