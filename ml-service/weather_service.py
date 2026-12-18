"""Open-Meteo geocoding, historical climate, and weather forecast service with caching."""

import calendar
import json
import os
from datetime import date, timedelta
from pathlib import Path
from typing import Any, Optional
from urllib.parse import urlencode
from urllib.request import Request, urlopen

import pandas as pd

BASE_DIR = Path(__file__).resolve().parent
CACHE_PATH = BASE_DIR / "weather_cache.json"

GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search"
ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"
FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
REQUEST_TIMEOUT_SECONDS = 8

# Optional commercial API key if configured; Open-Meteo free tier requires no key.
OPEN_METEO_API_KEY = os.getenv("OPEN_METEO_API_KEY", "").strip()

DEFAULT_COORDS = {
    "resolved_location": "Bengaluru, India",
    "latitude": 12.97194,
    "longitude": 77.59369,
}

# Realistic regional monthly climate fallback table (used only when API is unreachable).
SEASONAL_CLIMATE_BY_MONTH: dict[int, dict[str, float]] = {
    1:  {"temp_mean_c": 24.0, "humidity_mean_pct": 62.0, "cloud_cover_mean_pct": 28.0, "solar_radiation_mj_m2": 18.2, "sunshine_hours_per_day": 8.6, "rainfall_mm_per_day": 0.2, "wind_speed_ms": 2.6},
    2:  {"temp_mean_c": 26.5, "humidity_mean_pct": 55.0, "cloud_cover_mean_pct": 22.0, "solar_radiation_mj_m2": 20.5, "sunshine_hours_per_day": 9.3, "rainfall_mm_per_day": 0.3, "wind_speed_ms": 2.7},
    3:  {"temp_mean_c": 30.5, "humidity_mean_pct": 50.0, "cloud_cover_mean_pct": 20.0, "solar_radiation_mj_m2": 22.6, "sunshine_hours_per_day": 9.6, "rainfall_mm_per_day": 0.5, "wind_speed_ms": 2.8},
    4:  {"temp_mean_c": 34.0, "humidity_mean_pct": 52.0, "cloud_cover_mean_pct": 28.0, "solar_radiation_mj_m2": 22.4, "sunshine_hours_per_day": 9.2, "rainfall_mm_per_day": 1.5, "wind_speed_ms": 2.9},
    5:  {"temp_mean_c": 36.0, "humidity_mean_pct": 56.0, "cloud_cover_mean_pct": 42.0, "solar_radiation_mj_m2": 21.0, "sunshine_hours_per_day": 8.4, "rainfall_mm_per_day": 3.0, "wind_speed_ms": 3.2},
    6:  {"temp_mean_c": 32.0, "humidity_mean_pct": 72.0, "cloud_cover_mean_pct": 72.0, "solar_radiation_mj_m2": 16.5, "sunshine_hours_per_day": 5.6, "rainfall_mm_per_day": 4.8, "wind_speed_ms": 4.1},
    7:  {"temp_mean_c": 29.0, "humidity_mean_pct": 78.0, "cloud_cover_mean_pct": 82.0, "solar_radiation_mj_m2": 14.4, "sunshine_hours_per_day": 4.2, "rainfall_mm_per_day": 5.6, "wind_speed_ms": 4.4},
    8:  {"temp_mean_c": 28.5, "humidity_mean_pct": 78.0, "cloud_cover_mean_pct": 80.0, "solar_radiation_mj_m2": 15.2, "sunshine_hours_per_day": 4.6, "rainfall_mm_per_day": 5.2, "wind_speed_ms": 4.0},
    9:  {"temp_mean_c": 29.0, "humidity_mean_pct": 76.0, "cloud_cover_mean_pct": 70.0, "solar_radiation_mj_m2": 16.4, "sunshine_hours_per_day": 5.5, "rainfall_mm_per_day": 5.0, "wind_speed_ms": 3.1},
    10: {"temp_mean_c": 28.0, "humidity_mean_pct": 74.0, "cloud_cover_mean_pct": 58.0, "solar_radiation_mj_m2": 16.8, "sunshine_hours_per_day": 6.4, "rainfall_mm_per_day": 4.5, "wind_speed_ms": 2.4},
    11: {"temp_mean_c": 25.5, "humidity_mean_pct": 68.0, "cloud_cover_mean_pct": 44.0, "solar_radiation_mj_m2": 17.0, "sunshine_hours_per_day": 7.2, "rainfall_mm_per_day": 2.0, "wind_speed_ms": 2.5},
    12: {"temp_mean_c": 23.0, "humidity_mean_pct": 65.0, "cloud_cover_mean_pct": 35.0, "solar_radiation_mj_m2": 17.2, "sunshine_hours_per_day": 7.8, "rainfall_mm_per_day": 0.6, "wind_speed_ms": 2.6},
}

DAILY_WEATHER_FIELDS = (
    "temperature_2m_mean,"
    "relative_humidity_2m_mean,"
    "cloud_cover_mean,"
    "shortwave_radiation_sum,"
    "sunshine_duration,"
    "rain_sum,"
    "wind_speed_10m_mean"
)


def get_seasonal_temp(month: int) -> float:
    return SEASONAL_CLIMATE_BY_MONTH.get(month, {"temp_mean_c": 28.0})["temp_mean_c"]


def get_seasonal_climate(month: int) -> dict[str, float]:
    return dict(SEASONAL_CLIMATE_BY_MONTH.get(month, SEASONAL_CLIMATE_BY_MONTH[4]))


def _load_cache() -> dict[str, Any]:
    if not CACHE_PATH.exists():
        return {}
    try:
        return json.loads(CACHE_PATH.read_text(encoding="utf-8"))
    except Exception:
        return {}


def _save_cache(cache: dict[str, Any]) -> None:
    try:
        CACHE_PATH.write_text(json.dumps(cache, indent=2), encoding="utf-8")
    except Exception:
        pass


def _fetch_json(url: str, use_cache: bool = True) -> dict[str, Any]:
    if OPEN_METEO_API_KEY:
        sep = "&" if "?" in url else "?"
        url = f"{url}{sep}{urlencode({'apikey': OPEN_METEO_API_KEY})}"

    if use_cache:
        cache = _load_cache()
        if url in cache:
            return cache[url]

    req = Request(url, headers={"User-Agent": "SunShare-ML-Service/2.0"})
    with urlopen(req, timeout=REQUEST_TIMEOUT_SECONDS) as resp:
        payload = json.loads(resp.read().decode("utf-8"))

    if use_cache and isinstance(payload, dict) and "error" not in payload:
        cache = _load_cache()
        cache[url] = payload
        _save_cache(cache)

    return payload


def geocode_location(location: str) -> Optional[dict[str, Any]]:
    """Resolve a city/address string into latitude, longitude, and normalized name."""
    cleaned = location.strip()
    if not cleaned:
        return None

    queries = [cleaned]
    if "," in cleaned:
        city_only = cleaned.split(",", 1)[0].strip()
        if city_only and city_only != cleaned:
            queries.append(city_only)

    for query in queries:
        params = urlencode({"name": query, "count": 1, "language": "en", "format": "json"})
        data = _fetch_json(f"{GEOCODING_URL}?{params}")
        results = data.get("results") or []
        if results:
            top = results[0]
            name = top.get("name") or cleaned
            country = top.get("country")
            return {
                "resolved_location": f"{name}, {country}" if country else str(name),
                "latitude": float(top["latitude"]),
                "longitude": float(top["longitude"]),
            }
    return None


def _daily_payload_to_df(daily: dict[str, Any]) -> pd.DataFrame:
    times = daily.get("time") or []
    if not times:
        return pd.DataFrame()

    df = pd.DataFrame({
        "date": pd.to_datetime(times),
        "temp_mean_c": daily.get("temperature_2m_mean"),
        "humidity_mean_pct": daily.get("relative_humidity_2m_mean"),
        "cloud_cover_mean_pct": daily.get("cloud_cover_mean"),
        "solar_radiation_mj_m2": daily.get("shortwave_radiation_sum"),
        "sunshine_seconds": daily.get("sunshine_duration"),
        "rainfall_mm_per_day": daily.get("rain_sum"),
        "wind_speed_ms": daily.get("wind_speed_10m_mean"),
    })
    df["sunshine_hours_per_day"] = pd.to_numeric(df["sunshine_seconds"], errors="coerce") / 3600.0
    df = df.drop(columns=["sunshine_seconds"])
    return df


def fetch_historical_weather(
    latitude: float,
    longitude: float,
    start_date: str,
    end_date: str,
) -> pd.DataFrame:
    """Fetch observed daily historical weather from Open-Meteo Archive API."""
    params = urlencode(
        {
            "latitude": round(latitude, 4),
            "longitude": round(longitude, 4),
            "start_date": start_date,
            "end_date": end_date,
            "daily": DAILY_WEATHER_FIELDS,
            "wind_speed_unit": "ms",
            "timezone": "auto",
        }
    )
    data = _fetch_json(f"{ARCHIVE_URL}?{params}", use_cache=True)
    return _daily_payload_to_df(data.get("daily") or {})


def fetch_monthly_historical_weather(
    latitude: float,
    longitude: float,
    start_date: str,
    end_date: str,
    required_year_months: Optional[list[tuple[int, int]]] = None,
) -> tuple[pd.DataFrame, str]:
    """
    Fetch observed historical daily weather and aggregate by (year, month).
    Clamps end_date to the latest available archive date (today - 2 days) so Open-Meteo
    does not reject periods extending past the current date.
    """
    try:
        latest_available = (date.today() - timedelta(days=2)).strftime("%Y-%m-%d")
        effective_end = min(end_date, latest_available)
        daily_df = fetch_historical_weather(latitude, longitude, start_date, effective_end)
        if not daily_df.empty:
            daily_df["year"] = daily_df["date"].dt.year
            daily_df["month"] = daily_df["date"].dt.month
            monthly_df = (
                daily_df.groupby(["year", "month"], as_index=False)
                .agg(
                    temp_mean_c=("temp_mean_c", "mean"),
                    humidity_mean_pct=("humidity_mean_pct", "mean"),
                    cloud_cover_mean_pct=("cloud_cover_mean_pct", "mean"),
                    solar_radiation_mj_m2=("solar_radiation_mj_m2", "mean"),
                    sunshine_hours_per_day=("sunshine_hours_per_day", "mean"),
                    rainfall_mm_per_day=("rainfall_mm_per_day", "mean"),
                    wind_speed_ms=("wind_speed_ms", "mean"),
                    weather_obs_days=("temp_mean_c", "count"),
                )
            )
            # Fill any trailing missing month (e.g., future days of current month) via seasonal climate.
            if required_year_months:
                existing = set(zip(monthly_df["year"], monthly_df["month"]))
                missing_rows = []
                for yr, mo in required_year_months:
                    if (yr, mo) not in existing:
                        row = get_seasonal_climate(mo)
                        row.update({"year": yr, "month": mo, "weather_obs_days": 0})
                        missing_rows.append(row)
                if missing_rows:
                    monthly_df = pd.concat([monthly_df, pd.DataFrame(missing_rows)], ignore_index=True)

            # Impute any individual NaN cells using monthly seasonal climate.
            for idx, r in monthly_df.iterrows():
                seasonal = get_seasonal_climate(int(r["month"]))
                for col, val in seasonal.items():
                    if pd.isna(monthly_df.at[idx, col]):
                        monthly_df.at[idx, col] = val

            return monthly_df, "Open-Meteo Archive"
    except Exception:
        pass

    rows = []
    target_pairs = required_year_months or [(2025, m) for m in range(1, 13)]
    for yr, mo in target_pairs:
        row = get_seasonal_climate(mo)
        row.update({"year": yr, "month": mo, "weather_obs_days": 0})
        rows.append(row)
    return pd.DataFrame(rows), "Seasonal Fallback"


def fetch_forecast_weather(
    latitude: float,
    longitude: float,
    days: int = 7,
    target_month: Optional[int] = None,
) -> dict[str, Any]:
    """
    Retrieve actual Open-Meteo weather forecast within provider horizon (1-16 days).
    For horizons > 16 days, blends available forecast days with historical climate for target_month.
    """
    forecast_days = min(16, max(1, days))
    month_ref = target_month or date.today().month

    try:
        params = urlencode(
            {
                "latitude": round(latitude, 4),
                "longitude": round(longitude, 4),
                "daily": DAILY_WEATHER_FIELDS,
                "wind_speed_unit": "ms",
                "forecast_days": forecast_days,
                "timezone": "auto",
            }
        )
        # Forecast responses are short-lived; still cache in memory/file by date key? Keep fresh or cache.
        data = _fetch_json(f"{FORECAST_URL}?{params}", use_cache=False)
        daily_df = _daily_payload_to_df(data.get("daily") or {})
        if not daily_df.empty:
            fc_summary = {
                col: round(float(daily_df[col].dropna().mean()), 2)
                for col in [
                    "temp_mean_c",
                    "humidity_mean_pct",
                    "cloud_cover_mean_pct",
                    "solar_radiation_mj_m2",
                    "sunshine_hours_per_day",
                    "rainfall_mm_per_day",
                    "wind_speed_ms",
                ]
                if not daily_df[col].dropna().empty
            }
            # Ensure all 7 keys exist even if a forecast field is missing.
            seasonal = get_seasonal_climate(month_ref)
            for k, v in seasonal.items():
                fc_summary.setdefault(k, v)

            if days <= 16:
                return {
                    "weather": fc_summary,
                    "daily_forecast": daily_df.to_dict(orient="records"),
                    "weather_source": "Open-Meteo Forecast",
                    "forecast_horizon_days": len(daily_df),
                }

            # For 30-day predictions, fetch prior-year historical climate for the month and blend.
            hist = fetch_prior_year_month_climate(latitude, longitude, month_ref)
            weight_fc = len(daily_df) / float(days)
            blended = {
                k: round(weight_fc * fc_summary[k] + (1.0 - weight_fc) * hist["weather"][k], 2)
                for k in fc_summary
            }
            return {
                "weather": blended,
                "daily_forecast": daily_df.to_dict(orient="records"),
                "weather_source": f"Open-Meteo {len(daily_df)}-Day Forecast + {hist['weather_source']}",
                "forecast_horizon_days": len(daily_df),
            }
    except Exception:
        pass

    # Fallback: try prior-year historical archive for the target month, else seasonal baseline.
    return fetch_prior_year_month_climate(latitude, longitude, month_ref)


def fetch_prior_year_month_climate(
    latitude: float,
    longitude: float,
    month: int,
) -> dict[str, Any]:
    """Fetch observed historical climate for the same month in the previous year."""
    prev_year = date.today().year - 1
    last_day = calendar.monthrange(prev_year, month)[1]
    start_date = f"{prev_year}-{month:02d}-01"
    end_date = f"{prev_year}-{month:02d}-{last_day:02d}"
    try:
        daily_df = fetch_historical_weather(latitude, longitude, start_date, end_date)
        if not daily_df.empty:
            seasonal = get_seasonal_climate(month)
            summary = {}
            for k, fallback_val in seasonal.items():
                series = daily_df[k].dropna()
                summary[k] = round(float(series.mean()), 2) if not series.empty else fallback_val
            return {
                "weather": summary,
                "daily_forecast": [],
                "weather_source": "Open-Meteo Historical Climate",
                "forecast_horizon_days": 0,
            }
    except Exception:
        pass

    return {
        "weather": get_seasonal_climate(month),
        "daily_forecast": [],
        "weather_source": "Seasonal Fallback",
        "forecast_horizon_days": 0,
    }


def get_climate_reference(location: Optional[str], month: int) -> dict[str, Any]:
    """Backward-compatible helper used by app.py /predict-usage."""
    fallback_temp = get_seasonal_temp(month)
    fallback_name = location.strip() if location and location.strip() else "Regional Baseline"

    if not location or not location.strip():
        return {
            "resolved_location": fallback_name,
            "reference_temp_c": fallback_temp,
            "weather_source": "Seasonal Fallback",
        }

    try:
        geo = geocode_location(location)
        if not geo:
            return {
                "resolved_location": fallback_name,
                "reference_temp_c": fallback_temp,
                "weather_source": "Seasonal Fallback",
            }
        hist = fetch_prior_year_month_climate(geo["latitude"], geo["longitude"], month)
        source = "Open-Meteo" if "Open-Meteo" in hist["weather_source"] else "Seasonal Fallback"
        return {
            "resolved_location": geo["resolved_location"],
            "reference_temp_c": round(float(hist["weather"]["temp_mean_c"]), 1),
            "weather_source": source,
        }
    except Exception:
        return {
            "resolved_location": fallback_name,
            "reference_temp_c": fallback_temp,
            "weather_source": "Seasonal Fallback",
        }
