"""FastAPI microservice serving SunShare anomaly predictions from model.pkl."""

import calendar
from contextlib import asynccontextmanager
from pathlib import Path
from typing import List, Optional

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, Field

from weather_service import get_climate_reference, get_seasonal_temp

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "model.pkl"
GENERATION_MODEL_PATH = BASE_DIR / "generation_model.pkl"
CONSUMPTION_MODEL_PATH = BASE_DIR / "consumption_model.pkl"

FEATURES = [
    "capacity_kw",
    "month",
    "generation_kwh",
    "consumption_kwh",
    "capacity_factor",
    "net_energy_kwh",
]
FORECAST_FEATURES = ["capacity_kw", "month", "days_in_period"]

model_pipeline: Optional[object] = None
generation_model: Optional[object] = None
consumption_model: Optional[object] = None


class AnomalyPredictionRequest(BaseModel):
    capacity_kw: float
    month: int = Field(..., ge=1, le=12)
    days_in_period: int = Field(..., ge=1)
    generation_kwh: float
    consumption_kwh: float


class AnomalyPredictionResponse(BaseModel):
    is_anomaly: bool
    anomaly_score: float
    reason: str


class UsageForecastRequest(BaseModel):
    capacity_kw: float
    month: int = Field(..., ge=1, le=12)
    days_in_period: int = Field(..., ge=1)
    location: Optional[str] = None
    avg_temp_c: Optional[float] = None
    appliances: Optional[List[str]] = None


class UsageForecastResponse(BaseModel):
    predicted_generation_kwh: float
    predicted_consumption_kwh: float
    estimated_surplus_kwh: float
    status: str
    recommendation: str
    resolved_location: str
    reference_temp_c: float
    weather_source: str


@asynccontextmanager
async def lifespan(_: FastAPI):
    global model_pipeline, generation_model, consumption_model
    if MODEL_PATH.exists():
        model_pipeline = joblib.load(MODEL_PATH)
    if GENERATION_MODEL_PATH.exists():
        generation_model = joblib.load(GENERATION_MODEL_PATH)
    if CONSUMPTION_MODEL_PATH.exists():
        consumption_model = joblib.load(CONSUMPTION_MODEL_PATH)
    yield
    model_pipeline = None
    generation_model = None
    consumption_model = None


app = FastAPI(
    title="SunShare Anomaly Detection Service",
    version="1.0.0",
    lifespan=lifespan,
)


def determine_reason(
    is_anomaly: bool,
    capacity_kw: float,
    generation_kwh: float,
    consumption_kwh: float,
    capacity_factor: float,
) -> str:
    if not is_anomaly:
        return "Within normal operating range"
    if generation_kwh < 0 or consumption_kwh < 0:
        return "Negative energy reading value detected"
    if capacity_kw > 0 and capacity_factor > 0.35:
        return "Generation exceeds capacity plausibility threshold"
    if capacity_kw > 0 and capacity_factor < 0.04:
        return "Sudden generation drop"
    if consumption_kwh > 700:
        return "Unusual consumption spike"
    if 0 <= consumption_kwh < 80:
        return "Near-zero consumption reading"
    return "Anomalous energy usage pattern detected"


UI_HTML = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SunShare — ML Energy Intelligence</title>
  <style>
    :root {
      --bg: #f8fafc;
      --surface: #ffffff;
      --border: #e2e8f0;
      --border-focus: #059669;
      --text: #0f172a;
      --muted: #64748b;
      --emerald-600: #059669;
      --emerald-700: #047857;
      --emerald-50: #ecfdf5;
      --emerald-200: #a7f3d0;
      --red-700: #b91c1c;
      --red-50: #fef2f2;
      --red-200: #fecaca;
      --amber-700: #b45309;
      --amber-50: #fffbeb;
      --amber-200: #fde68a;
      --blue-700: #1d4ed8;
      --blue-50: #eff6ff;
      --blue-200: #bfdbfe;
    }

    * { box-sizing: border-box; }

    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      background: linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%);
      color: var(--text);
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px 16px;
    }

    .container {
      width: 100%;
      max-width: 600px;
    }

    .header {
      text-align: center;
      margin-bottom: 20px;
    }

    .brand {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 5px 12px;
      border-radius: 999px;
      background: var(--emerald-50);
      border: 1px solid var(--emerald-200);
      color: var(--emerald-700);
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.02em;
      margin-bottom: 10px;
    }

    .header h1 {
      margin: 0 0 6px;
      font-size: 24px;
      font-weight: 700;
      letter-spacing: -0.02em;
    }

    .header p {
      margin: 0;
      font-size: 14px;
      color: var(--muted);
    }

    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 24px;
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.05), 0 10px 28px rgba(15, 23, 42, 0.04);
    }

    .tabs {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 6px;
      background: #f1f5f9;
      padding: 4px;
      border-radius: 12px;
      margin-bottom: 20px;
    }

    .tab-btn {
      padding: 9px 12px;
      border: none;
      border-radius: 9px;
      background: transparent;
      color: var(--muted);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
    }

    .tab-btn.active {
      background: #ffffff;
      color: var(--text);
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
    }

    .tab-panel { display: none; }
    .tab-panel.active { display: block; }

    .presets {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 20px;
    }

    .btn-preset {
      flex: 1 1 180px;
      padding: 9px 14px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: #f8fafc;
      color: var(--text);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s ease, border-color 0.15s ease;
    }

    .btn-preset:hover {
      background: #f1f5f9;
      border-color: #cbd5e1;
    }

    .grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }

    @media (max-width: 520px) {
      .grid { grid-template-columns: 1fr; }
    }

    .field {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .field.full {
      grid-column: 1 / -1;
    }

    label {
      font-size: 13px;
      font-weight: 600;
      color: #334155;
    }

    input, select {
      width: 100%;
      padding: 10px 12px;
      border: 1px solid var(--border);
      border-radius: 10px;
      font-size: 14px;
      color: var(--text);
      background: #ffffff;
      outline: none;
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }

    input:focus, select:focus {
      border-color: var(--border-focus);
      box-shadow: 0 0 0 3px rgba(5, 150, 105, 0.12);
    }

    .btn-primary {
      width: 100%;
      margin-top: 20px;
      padding: 12px 16px;
      border: none;
      border-radius: 10px;
      background: var(--emerald-600);
      color: #ffffff;
      font-size: 15px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s ease, transform 0.05s ease;
    }

    .btn-primary:hover { background: var(--emerald-700); }
    .btn-primary:active { transform: translateY(1px); }
    .btn-primary:disabled {
      opacity: 0.65;
      cursor: not-allowed;
    }

    .result-card {
      margin-top: 20px;
      border-radius: 14px;
      padding: 18px 20px;
      border: 1px solid var(--border);
      background: #f8fafc;
      display: none;
    }

    .result-card.visible { display: block; }
    .result-card.normal {
      background: var(--emerald-50);
      border-color: var(--emerald-200);
    }
    .result-card.anomaly {
      background: var(--red-50);
      border-color: var(--red-200);
    }
    .result-card.error, .result-card.deficit {
      background: var(--amber-50);
      border-color: var(--amber-200);
    }
    .result-card.balanced {
      background: var(--blue-50);
      border-color: var(--blue-200);
    }

    .result-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 12px;
    }

    .projection-tag {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--muted);
    }

    .weather-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      margin-bottom: 12px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.85);
      border: 1px solid rgba(148, 163, 184, 0.35);
      font-size: 12px;
      font-weight: 600;
      color: #334155;
    }

    .badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 12px;
      border-radius: 999px;
      font-size: 13px;
      font-weight: 700;
    }

    .badge.normal {
      background: #d1fae5;
      color: var(--emerald-700);
    }

    .badge.anomaly {
      background: #fee2e2;
      color: var(--red-700);
    }

    .badge.error, .badge.deficit {
      background: #fef3c7;
      color: var(--amber-700);
    }

    .badge.balanced {
      background: #dbeafe;
      color: var(--blue-700);
    }

    .reason {
      margin: 0 0 14px;
      font-size: 15px;
      font-weight: 600;
      color: var(--text);
    }

    .metrics {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }

    .metrics.three {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    @media (max-width: 520px) {
      .metrics.three { grid-template-columns: 1fr; }
    }

    .metric-box {
      background: rgba(255, 255, 255, 0.85);
      border: 1px solid rgba(148, 163, 184, 0.25);
      border-radius: 10px;
      padding: 10px 12px;
    }

    .metric-label {
      font-size: 12px;
      color: var(--muted);
      margin-bottom: 2px;
    }

    .metric-value {
      font-size: 17px;
      font-weight: 700;
      color: var(--text);
    }
  </style>
</head>
<body>
  <main class="container">
    <header class="header">
      <div class="brand">SunShare ML Service</div>
      <h1>Solar Energy Intelligence</h1>
      <p>Validate monthly readings and project solar surplus or deficit.</p>
    </header>

    <section class="card">
      <div class="tabs" role="tablist">
        <button id="tab-anomaly" type="button" class="tab-btn active" onclick="switchTab('anomaly')">Anomaly Check</button>
        <button id="tab-forecast" type="button" class="tab-btn" onclick="switchTab('forecast')">Usage &amp; Surplus Forecast</button>
      </div>

      <div id="panel-anomaly" class="tab-panel active">
        <div class="presets">
          <button type="button" class="btn-preset" onclick="loadNormalSample()">Load Normal Sample</button>
          <button type="button" class="btn-preset" onclick="loadAnomalySample()">Load Anomaly Sample</button>
        </div>

        <form id="reading-form">
          <div class="grid">
            <div class="field">
              <label for="capacity_kw">Solar Capacity (kW)</label>
              <input id="capacity_kw" type="number" step="0.1" min="0" value="5.0" required />
            </div>

            <div class="field">
              <label for="month">Month</label>
              <select id="month" required>
                <option value="1">January (1)</option>
                <option value="2">February (2)</option>
                <option value="3">March (3)</option>
                <option value="4" selected>April (4)</option>
                <option value="5">May (5)</option>
                <option value="6">June (6)</option>
                <option value="7">July (7)</option>
                <option value="8">August (8)</option>
                <option value="9">September (9)</option>
                <option value="10">October (10)</option>
                <option value="11">November (11)</option>
                <option value="12">December (12)</option>
              </select>
            </div>

            <div class="field">
              <label for="days_in_period">Days in Period</label>
              <input id="days_in_period" type="number" step="1" min="1" max="31" value="30" required />
            </div>

            <div class="field">
              <label for="generation_kwh">Generation (kWh)</label>
              <input id="generation_kwh" type="number" step="0.01" value="650" required />
            </div>

            <div class="field full">
              <label for="consumption_kwh">Consumption (kWh)</label>
              <input id="consumption_kwh" type="number" step="0.01" value="320" required />
            </div>
          </div>

          <button id="submit-btn" type="submit" class="btn-primary">Check Reading</button>
        </form>

        <div id="result-card" class="result-card" aria-live="polite">
          <div class="result-header">
            <span id="status-badge" class="badge"></span>
          </div>
          <p id="result-reason" class="reason"></p>
          <div id="metrics-grid" class="metrics">
            <div class="metric-box">
              <div class="metric-label">Anomaly Score</div>
              <div id="anomaly-score" class="metric-value">—</div>
            </div>
            <div class="metric-box">
              <div class="metric-label">Capacity Factor</div>
              <div id="capacity-factor" class="metric-value">—</div>
            </div>
          </div>
        </div>
      </div>

      <div id="panel-forecast" class="tab-panel">
        <form id="forecast-form">
          <div class="grid">
            <div class="field">
              <label for="forecast_capacity_kw">Solar Capacity (kW)</label>
              <input id="forecast_capacity_kw" type="number" step="0.1" min="0" value="5.0" required />
            </div>

            <div class="field">
              <label for="forecast_month">Month</label>
              <select id="forecast_month" required>
                <option value="1">January (1)</option>
                <option value="2">February (2)</option>
                <option value="3">March (3)</option>
                <option value="4" selected>April (4)</option>
                <option value="5">May (5)</option>
                <option value="6">June (6)</option>
                <option value="7">July (7)</option>
                <option value="8">August (8)</option>
                <option value="9">September (9)</option>
                <option value="10">October (10)</option>
                <option value="11">November (11)</option>
                <option value="12">December (12)</option>
              </select>
            </div>

            <div class="field">
              <label for="forecast_days">Days in Period</label>
              <input id="forecast_days" type="number" step="1" min="1" max="31" value="30" required />
            </div>

            <div class="field">
              <label for="forecast_temp">Temperature Override (°C)</label>
              <input id="forecast_temp" type="number" step="0.1" placeholder="Optional manual °C" />
            </div>

            <div class="field full">
              <label for="forecast_location">Location / City Address</label>
              <input id="forecast_location" type="text" placeholder="e.g., Vijayawada, India" />
            </div>
          </div>

          <button id="forecast-btn" type="submit" class="btn-primary">Predict Usage</button>
        </form>

        <div id="forecast-result-card" class="result-card" aria-live="polite">
          <div class="result-header">
            <span id="forecast-badge" class="badge"></span>
            <span class="projection-tag">Estimated Projection</span>
          </div>
          <div id="forecast-weather-badge" class="weather-badge" style="display: none;"></div>
          <p id="forecast-recommendation" class="reason"></p>
          <div id="forecast-metrics" class="metrics three">
            <div class="metric-box">
              <div class="metric-label">Predicted Generation</div>
              <div id="pred-gen" class="metric-value">—</div>
            </div>
            <div class="metric-box">
              <div class="metric-label">Predicted Consumption</div>
              <div id="pred-cons" class="metric-value">—</div>
            </div>
            <div class="metric-box">
              <div class="metric-label">Surplus / Deficit</div>
              <div id="pred-surplus" class="metric-value">—</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  </main>

  <script>
    const form = document.getElementById("reading-form");
    const submitBtn = document.getElementById("submit-btn");
    const resultCard = document.getElementById("result-card");
    const statusBadge = document.getElementById("status-badge");
    const resultReason = document.getElementById("result-reason");
    const anomalyScoreEl = document.getElementById("anomaly-score");
    const capacityFactorEl = document.getElementById("capacity-factor");
    const metricsGrid = document.getElementById("metrics-grid");

    function setInputs(values) {
      document.getElementById("capacity_kw").value = values.capacity_kw;
      document.getElementById("month").value = String(values.month);
      document.getElementById("days_in_period").value = values.days_in_period;
      document.getElementById("generation_kwh").value = values.generation_kwh;
      document.getElementById("consumption_kwh").value = values.consumption_kwh;
    }

    function loadNormalSample() {
      setInputs({
        capacity_kw: 5.0,
        month: 4,
        days_in_period: 30,
        generation_kwh: 650,
        consumption_kwh: 320
      });
    }

    function loadAnomalySample() {
      setInputs({
        capacity_kw: 4.0,
        month: 9,
        days_in_period: 30,
        generation_kwh: 1160,
        consumption_kwh: 373.45
      });
    }

    function calculateCapacityFactorPct(payload) {
      if (payload.capacity_kw <= 0 || payload.days_in_period <= 0) {
        return 0;
      }
      return (payload.generation_kwh / (payload.capacity_kw * payload.days_in_period * 24)) * 100;
    }

    form.addEventListener("submit", async (event) => {
      event.preventDefault();

      const payload = {
        capacity_kw: parseFloat(document.getElementById("capacity_kw").value),
        month: parseInt(document.getElementById("month").value, 10),
        days_in_period: parseInt(document.getElementById("days_in_period").value, 10),
        generation_kwh: parseFloat(document.getElementById("generation_kwh").value),
        consumption_kwh: parseFloat(document.getElementById("consumption_kwh").value)
      };

      submitBtn.disabled = true;
      submitBtn.textContent = "Checking...";

      try {
        const response = await fetch("/predict-anomaly", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.detail || "Unable to evaluate reading.");
        }

        const isAnomaly = Boolean(data.is_anomaly);
        const cfPct = calculateCapacityFactorPct(payload);

        resultCard.className = `result-card visible ${isAnomaly ? "anomaly" : "normal"}`;
        statusBadge.className = `badge ${isAnomaly ? "anomaly" : "normal"}`;
        statusBadge.textContent = isAnomaly ? "Anomaly Detected" : "Normal Reading";
        resultReason.textContent = data.reason;
        anomalyScoreEl.textContent = Number(data.anomaly_score).toFixed(4);
        capacityFactorEl.textContent = `${cfPct.toFixed(2)}%`;
        metricsGrid.style.display = "grid";
      } catch (err) {
        resultCard.className = "result-card visible error";
        statusBadge.className = "badge error";
        statusBadge.textContent = "Request Error";
        resultReason.textContent = err.message || "Failed to reach /predict-anomaly.";
        metricsGrid.style.display = "none";
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Check Reading";
      }
    });

    function switchTab(tab) {
      const isAnomaly = tab === "anomaly";
      document.getElementById("tab-anomaly").classList.toggle("active", isAnomaly);
      document.getElementById("tab-forecast").classList.toggle("active", !isAnomaly);
      document.getElementById("panel-anomaly").classList.toggle("active", isAnomaly);
      document.getElementById("panel-forecast").classList.toggle("active", !isAnomaly);
    }

    const forecastForm = document.getElementById("forecast-form");
    const forecastMonthEl = document.getElementById("forecast_month");
    const forecastDaysEl = document.getElementById("forecast_days");
    const forecastLocationEl = document.getElementById("forecast_location");
    const forecastTempEl = document.getElementById("forecast_temp");
    const forecastBtn = document.getElementById("forecast-btn");
    const forecastCard = document.getElementById("forecast-result-card");
    const forecastBadge = document.getElementById("forecast-badge");
    const forecastWeatherBadge = document.getElementById("forecast-weather-badge");
    const forecastRec = document.getElementById("forecast-recommendation");
    const predGenEl = document.getElementById("pred-gen");
    const predConsEl = document.getElementById("pred-cons");
    const predSurplusEl = document.getElementById("pred-surplus");
    const forecastMetrics = document.getElementById("forecast-metrics");

    const DAYS_IN_MONTH = {
      1: 31, 2: 28, 3: 31, 4: 30, 5: 31, 6: 30,
      7: 31, 8: 31, 9: 30, 10: 31, 11: 30, 12: 31
    };

    forecastMonthEl.addEventListener("change", () => {
      const m = parseInt(forecastMonthEl.value, 10);
      if (DAYS_IN_MONTH[m]) {
        forecastDaysEl.value = DAYS_IN_MONTH[m];
      }
    });

    forecastForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      const locationVal = forecastLocationEl.value.trim();
      const tempRaw = forecastTempEl.value.trim();
      const payload = {
        capacity_kw: parseFloat(document.getElementById("forecast_capacity_kw").value),
        month: parseInt(forecastMonthEl.value, 10),
        days_in_period: parseInt(forecastDaysEl.value, 10),
        location: locationVal || null,
        avg_temp_c: tempRaw !== "" ? parseFloat(tempRaw) : null
      };

      forecastBtn.disabled = true;
      forecastBtn.textContent = "Predicting...";

      try {
        const response = await fetch("/predict-usage", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.detail || "Unable to predict usage.");
        }

        const status = data.status || "BALANCED";
        const styleMap = {
          SURPLUS: "normal",
          DEFICIT: "deficit",
          BALANCED: "balanced"
        };
        const styleClass = styleMap[status] || "balanced";
        const surplusVal = Number(data.estimated_surplus_kwh);
        const surplusSign = surplusVal > 0 ? "+" : "";
        const sourceLabel = data.weather_source === "Manual Override" ? "Manual" : data.weather_source;

        forecastCard.className = `result-card visible ${styleClass}`;
        forecastBadge.className = `badge ${styleClass}`;
        forecastBadge.textContent = status;
        forecastWeatherBadge.textContent = `${data.resolved_location} · ${Number(data.reference_temp_c).toFixed(1)}°C · ${sourceLabel}`;
        forecastWeatherBadge.style.display = "inline-flex";
        forecastRec.textContent = data.recommendation;
        predGenEl.textContent = `${Number(data.predicted_generation_kwh).toFixed(2)} kWh`;
        predConsEl.textContent = `${Number(data.predicted_consumption_kwh).toFixed(2)} kWh`;
        predSurplusEl.textContent = `${surplusSign}${surplusVal.toFixed(2)} kWh`;
        forecastMetrics.style.display = "grid";
      } catch (err) {
        forecastCard.className = "result-card visible error";
        forecastBadge.className = "badge error";
        forecastBadge.textContent = "Request Error";
        forecastWeatherBadge.style.display = "none";
        forecastRec.textContent = err.message || "Failed to reach /predict-usage.";
        forecastMetrics.style.display = "none";
      } finally {
        forecastBtn.disabled = false;
        forecastBtn.textContent = "Predict Usage";
      }
    });
  </script>
</body>
</html>
"""


@app.get("/", response_class=HTMLResponse, include_in_schema=False)
def home():
    return HTMLResponse(content=UI_HTML)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/predict-anomaly", response_model=AnomalyPredictionResponse)
def predict_anomaly(payload: AnomalyPredictionRequest):
    if model_pipeline is None:
        raise HTTPException(
            status_code=503,
            detail="Model not loaded. Run train.py to generate model.pkl before starting the service.",
        )

    capacity_factor = (
        payload.generation_kwh / (payload.capacity_kw * payload.days_in_period * 24)
        if payload.capacity_kw > 0
        else 0.0
    )
    net_energy_kwh = payload.generation_kwh - payload.consumption_kwh

    features_df = pd.DataFrame(
        [
            {
                "capacity_kw": payload.capacity_kw,
                "month": payload.month,
                "generation_kwh": payload.generation_kwh,
                "consumption_kwh": payload.consumption_kwh,
                "capacity_factor": capacity_factor,
                "net_energy_kwh": net_energy_kwh,
            }
        ],
        columns=FEATURES,
    )

    prediction = int(model_pipeline.predict(features_df)[0])
    is_anomaly = prediction == -1

    # Negate decision_function so positive scores indicate higher anomaly severity.
    anomaly_score = round(float(-model_pipeline.decision_function(features_df)[0]), 4)

    reason = determine_reason(
        is_anomaly=is_anomaly,
        capacity_kw=payload.capacity_kw,
        generation_kwh=payload.generation_kwh,
        consumption_kwh=payload.consumption_kwh,
        capacity_factor=capacity_factor,
    )

    return AnomalyPredictionResponse(
        is_anomaly=is_anomaly,
        anomaly_score=anomaly_score,
        reason=reason,
    )


APPLIANCE_CATALOG: dict[str, dict] = {
    "ev_charger": {
        "label": "EV charger",
        "monthly_kwh": 120.0,
        "hot_weight": 0,
        "cool_weight": 0,
        "shift_action": "schedule EV charging during peak midday sun",
        "trim_action": "delay EV charging past evening grid peak or cap charge sessions",
    },
    "ac": {
        "label": "air conditioning",
        "monthly_kwh": 110.0,
        "hot_weight": 3,
        "cool_weight": -2,
        "shift_action": "pre-cool rooms with AC during midday solar peak",
        "trim_action": "raise evening AC setpoints by 1-2°C",
    },
    "inverter_battery": {
        "label": "inverter battery",
        "monthly_kwh": 90.0,
        "hot_weight": 1,
        "cool_weight": 1,
        "shift_action": "charge inverter battery storage from midday excess",
        "trim_action": "discharge stored battery power during evening peak hours",
    },
    "water_heater": {
        "label": "water heater",
        "monthly_kwh": 65.0,
        "hot_weight": -1,
        "cool_weight": 3,
        "shift_action": "run water heating during afternoon peak sun",
        "trim_action": "limit water heater reheat cycles outside solar hours",
    },
    "refrigerator": {
        "label": "refrigerator",
        "monthly_kwh": 55.0,
        "hot_weight": 2,
        "cool_weight": 0,
        "shift_action": "keep refrigerator condenser coils clear for midday efficiency",
        "trim_action": "set refrigerator to eco mode and minimize door openings",
    },
    "water_pump": {
        "label": "water pump",
        "monthly_kwh": 45.0,
        "hot_weight": 1,
        "cool_weight": 0,
        "shift_action": "run water pumping between 10 AM and 3 PM",
        "trim_action": "restrict water pumping to off-peak hours",
    },
    "dishwasher": {
        "label": "dishwasher",
        "monthly_kwh": 32.0,
        "hot_weight": 0,
        "cool_weight": 0,
        "shift_action": "run dishwasher eco cycles during midday sun",
        "trim_action": "run only full dishwasher loads off-peak",
    },
    "washing_machine": {
        "label": "washing machine",
        "monthly_kwh": 28.0,
        "hot_weight": 0,
        "cool_weight": 0,
        "shift_action": "shift laundry cycles to 11 AM-3 PM solar hours",
        "trim_action": "use cold-water washing cycles off-peak",
    },
}


def classify_status(estimated_surplus_kwh: float) -> str:
    if estimated_surplus_kwh > 20:
        return "SURPLUS"
    if estimated_surplus_kwh < -20:
        return "DEFICIT"
    return "BALANCED"


def _seasonal_cue(month_name: str, avg_temp_c: float) -> str:
    if avg_temp_c >= 32.0:
        return f"At {avg_temp_c:.1f}°C in {month_name} (high cooling demand)"
    if avg_temp_c <= 24.0:
        return f"At {avg_temp_c:.1f}°C in {month_name} (cooler weather)"
    return f"In {month_name} ({avg_temp_c:.1f}°C)"


def build_recommendation(
    surplus_kwh: float,
    month: int,
    avg_temp_c: float,
    selected_appliances: Optional[List[str]] = None,
) -> str:
    month_name = calendar.month_name[month]
    status = classify_status(surplus_kwh)
    cue = _seasonal_cue(month_name, avg_temp_c)

    selected: list[str] = []
    for raw in selected_appliances or []:
        key = raw.strip().lower()
        if key in APPLIANCE_CATALOG and key not in selected:
            selected.append(key)

    if status == "SURPLUS":
        if selected:
            def _surplus_rank(k: str) -> tuple[int, float]:
                item = APPLIANCE_CATALOG[k]
                temp_bonus = (
                    item["hot_weight"]
                    if avg_temp_c >= 32.0
                    else (item["cool_weight"] if avg_temp_c <= 24.0 else 0)
                )
                return (-temp_bonus, -item["monthly_kwh"])

            ordered = sorted(selected, key=_surplus_rank)
            chosen: list[str] = []
            running_kwh = 0.0
            for key in ordered:
                chosen.append(key)
                running_kwh += APPLIANCE_CATALOG[key]["monthly_kwh"]
                if running_kwh >= surplus_kwh and len(chosen) >= 2:
                    break

            actions = "; ".join(APPLIANCE_CATALOG[k]["shift_action"] for k in chosen[:3])
            covered_kwh = min(surplus_kwh, running_kwh)
            coverage_pct = min(100, round((covered_kwh / surplus_kwh) * 100))
            tail = (
                f" Remaining ~{surplus_kwh - running_kwh:.0f} kWh can be shared via the community board."
                if surplus_kwh - running_kwh > 25
                else ""
            )
            return (
                f"{cue}, prioritize your selected loads: {actions} — covering ~{covered_kwh:.0f} kWh "
                f"({coverage_pct}%) of the {surplus_kwh:.1f} kWh surplus.{tail}"
            )

        if surplus_kwh < 80:
            temp_tip = (
                "plus brief midday AC pre-cooling"
                if avg_temp_c >= 32.0
                else ("plus midday water heating" if avg_temp_c <= 24.0 else "or a water pump run")
            )
            return (
                f"{cue}, your {surplus_kwh:.1f} kWh surplus fits lighter daytime loads — "
                f"run the washing machine (~28 kWh/mo) or dishwasher (~32 kWh/mo) during 11 AM-3 PM, {temp_tip}."
            )
        if surplus_kwh <= 150:
            temp_tip = (
                "daytime AC pre-cooling (~110 kWh/mo)"
                if avg_temp_c >= 32.0
                else ("midday water heating (~65 kWh/mo)" if avg_temp_c <= 24.0 else "water heater and laundry loads")
            )
            return (
                f"{cue}, utilize the {surplus_kwh:.1f} kWh surplus by shifting {temp_tip} "
                f"and scheduled water pumping into peak solar hours."
            )
        return (
            f"{cue}, a large {surplus_kwh:.1f} kWh surplus supports heavy daytime loads — "
            f"run EV charging (~120 kWh/mo), water pumping, or inverter battery charging during peak sun, "
            f"and share remaining excess on the community board."
        )

    if status == "DEFICIT":
        deficit_kwh = abs(surplus_kwh)
        if selected:
            heaviest = sorted(
                selected, key=lambda k: APPLIANCE_CATALOG[k]["monthly_kwh"], reverse=True
            )[:3]
            actions = "; ".join(APPLIANCE_CATALOG[k]["trim_action"] for k in heaviest)
            potential_save = sum(APPLIANCE_CATALOG[k]["monthly_kwh"] * 0.25 for k in heaviest)
            return (
                f"{cue}, a {deficit_kwh:.1f} kWh grid deficit is projected. Focus on your heaviest loads: "
                f"{actions} — potentially saving ~{potential_save:.0f} kWh during peak grid hours."
            )

        temp_tip = (
            "raise evening AC setpoints by 1-2°C"
            if avg_temp_c >= 32.0
            else (
                "complete water heating before sunset"
                if avg_temp_c <= 24.0
                else "defer heavy laundry and pumping out of 6-10 PM peak hours"
            )
        )
        return (
            f"{cue}, expect a {deficit_kwh:.1f} kWh grid shortfall. "
            f"To reduce grid draw, {temp_tip}."
        )

    if selected:
        top_labels = ", ".join(APPLIANCE_CATALOG[k]["label"] for k in selected[:3])
        return (
            f"{cue}, generation and demand are balanced ({surplus_kwh:+.1f} kWh). "
            f"Keep {top_labels} running during midday solar hours to stay grid-neutral."
        )
    return (
        f"{cue}, generation and consumption are well balanced ({surplus_kwh:+.1f} kWh). "
        f"Maintain steady daytime usage and avoid extra evening peak loads."
    )


@app.post("/predict-usage", response_model=UsageForecastResponse)
def predict_usage(payload: UsageForecastRequest):
    if generation_model is None or consumption_model is None:
        raise HTTPException(
            status_code=503,
            detail="Forecast models not loaded. Run train_forecast.py to generate generation_model.pkl and consumption_model.pkl.",
        )

    baseline_temp_c = get_seasonal_temp(payload.month)
    if payload.avg_temp_c is not None:
        reference_temp_c = round(float(payload.avg_temp_c), 1)
        resolved_location = (
            payload.location.strip()
            if payload.location and payload.location.strip()
            else "Manual Input"
        )
        weather_source = "Manual Override"
    elif payload.location and payload.location.strip():
        climate = get_climate_reference(payload.location, payload.month)
        resolved_location = climate["resolved_location"]
        reference_temp_c = float(climate["reference_temp_c"])
        weather_source = climate["weather_source"]
    else:
        resolved_location = "Regional Baseline"
        reference_temp_c = baseline_temp_c
        weather_source = "Seasonal Fallback"

    features_df = pd.DataFrame(
        [
            {
                "capacity_kw": payload.capacity_kw,
                "month": payload.month,
                "days_in_period": payload.days_in_period,
            }
        ],
        columns=FORECAST_FEATURES,
    )

    base_generation_kwh = (
        0.0
        if payload.capacity_kw <= 0
        else max(0.0, float(generation_model.predict(features_df)[0]))
    )
    base_consumption_kwh = max(0.0, float(consumption_model.predict(features_df)[0]))

    # Cooling/AC demand scales ~2% per +1°C vs monthly baseline; panel efficiency drops ~0.4% per +1°C above 25°C.
    temp_delta = reference_temp_c - baseline_temp_c
    consumption_multiplier = min(1.35, max(0.85, 1.0 + 0.02 * temp_delta))
    excess_heat = max(0.0, reference_temp_c - 25.0)
    generation_efficiency = max(0.80, 1.0 - 0.004 * excess_heat)

    predicted_generation_kwh = (
        0.0
        if payload.capacity_kw <= 0
        else round(base_generation_kwh * generation_efficiency, 2)
    )
    predicted_consumption_kwh = round(base_consumption_kwh * consumption_multiplier, 2)
    estimated_surplus_kwh = round(
        predicted_generation_kwh - predicted_consumption_kwh, 2
    )
    status = classify_status(estimated_surplus_kwh)
    recommendation = build_recommendation(
        surplus_kwh=estimated_surplus_kwh,
        month=payload.month,
        avg_temp_c=reference_temp_c,
        selected_appliances=payload.appliances,
    )

    return UsageForecastResponse(
        predicted_generation_kwh=predicted_generation_kwh,
        predicted_consumption_kwh=predicted_consumption_kwh,
        estimated_surplus_kwh=estimated_surplus_kwh,
        status=status,
        recommendation=recommendation,
        resolved_location=resolved_location,
        reference_temp_c=reference_temp_c,
        weather_source=weather_source,
    )
