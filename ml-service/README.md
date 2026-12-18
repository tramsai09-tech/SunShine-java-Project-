# SunShare ML Module — Weather & Location-Based Community Energy Prediction

Modular Machine Learning pipeline inside `SunShare-main/backend/ml-service/ml-service/` that independently trains, evaluates, and runs community solar generation (`total_generation_kwh`) and electricity consumption (`total_consumption_kwh`) regression models enriched with historical Open-Meteo weather observations.

## 1. Dataset Inspection & Identified Gaps

Inspecting `sunshare_synthetic_dataset_2yr.csv` (480 rows × 19 columns) revealed:
- **Granularity & Span**: Monthly billing/reading periods from `2025-01-01` to `2026-12-31` (24 months × 20 houses: 6 prosumers totaling `40.0 kW`, 14 consumers with `0.0 kW`).
- **Missing Values & Duplicates**: `0` duplicate rows and `0` duplicate `(house_id, period_start, period_end)` keys. Only `commissioned_on` has 336 `NaN` values (expected on all `CONSUMER` rows).
- **Anomalies**: 18 rows (`3.75%`) are labeled `is_anomaly == 1` (`NEAR_ZERO_CONSUMPTION`, `UNUSUAL_CONSUMPTION_SPIKE`, `SUDDEN_GENERATION_DROP`, `GENERATION_EXCEEDS_CAPACITY_THRESHOLD`) and are excluded before aggregating clean community monthly totals.
- **Missing Information Handled**:
  1. **No coordinates/city column**: Anchored historical training to `Bengaluru, India (12.9719, 77.5937)` and added geocoding support for any target coordinates at inference time.
  2. **No weather columns**: Integrated real historical weather observations (`temperature_2m_mean`, `relative_humidity_2m_mean`, `cloud_cover_mean`, `shortwave_radiation_sum`, `sunshine_duration`, `rain_sum`, `wind_speed_10m_mean`) via the Open-Meteo Historical Archive API (cached in `weather_cache.json`).
  3. **Monthly granularity only**: Daily/hourly readings are absent in the source CSV, so training uses strictly causal monthly lag features (`prev_month_*`, `rolling_3m_avg_*` via `shift(1)`). Sub-monthly (`24h` / `7d`) predictions scale the daily rate from monthly-trained models using Open-Meteo's live weather forecast, with explicit granularity/uncertainty notes.

## 2. Module Structure

- `data_preprocessing.py` — Cleans raw CSV, generates `data_quality_report.json`, aggregates clean community months, fetches Open-Meteo historical weather, and writes `cleaned_community_energy_dataset.csv` and `weather_correlation_matrix.csv`.
- `weather_service.py` — Geocoding, Open-Meteo Archive & 1–16 day Forecast API client with disk caching (`weather_cache.json`), optional `OPEN_METEO_API_KEY` env var support, and seasonal climate fallback.
- `feature_engineering.py` — Cyclical month encoding, seasons, solar/thermal interaction terms, strictly past-only `shift(1)` lags, chronological `16/4/4` split, and leak-free `ColumnTransformer` pipelines.
- `training_utils.py`, `train_generation.py`, `train_consumption.py` — Trains and compares `HistoricalAverageBaseline`, `LinearRegression`, `RandomForestRegressor`, `GradientBoostingRegressor` (and optional `XGBRegressor`) using expanding-window `TimeSeriesSplit` CV on `train+val`, keeping the `Sep–Dec 2026` test split untouched, and saves `community_supply_model.pkl`, `community_demand_model.pkl`, and `model_config.json`.
- `evaluate_models.py` — Outputs `evaluation_metrics.json`, `evaluation_metrics.csv`, and 8 PNG plots in `plots/`.
- `predict_energy.py` — Reusable functions: `predict_community_energy`, `predict_next_24h`, `predict_next_7_days`, `predict_next_30_days`, and `compare_locations`.
- `test_ml_pipeline.py` — Unit and integration tests verifying model loading, zero data leakage, weather retrieval, offline fallback, capacity plausibility, and multi-location support.

## 3. How to Run

Activate `.venv` in `SunShare-main/backend/ml-service/ml-service/`:

```powershell
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Run the full pipeline in order:

```powershell
python data_preprocessing.py
python train_generation.py
python train_consumption.py
python evaluate_models.py
python predict_energy.py
python test_ml_pipeline.py
```

Optional environment variable (Open-Meteo's free tier requires no API key):

```powershell
$env:OPEN_METEO_API_KEY=""
```
