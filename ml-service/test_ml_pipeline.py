"""Comprehensive unit & integration test suite for the SunShare ML pipeline."""

import json
import unittest
from pathlib import Path

import pandas as pd

from data_preprocessing import CLEAN_DATASET_PATH
from feature_engineering import chronological_split, engineer_features
from predict_energy import (
    _build_feature_frame,
    compare_locations,
    load_artifacts,
    predict_community_energy,
    predict_next_24h,
    predict_next_7_days,
    predict_next_30_days,
)
from weather_service import fetch_monthly_historical_weather, get_climate_reference

BASE_DIR = Path(__file__).resolve().parent


class TestSunShareMLPipeline(unittest.TestCase):
    def test_models_load_successfully(self):
        supply_model, demand_model, config = load_artifacts()
        self.assertIsNotNone(supply_model)
        self.assertIsNotNone(demand_model)
        self.assertIn("generation", config)
        self.assertIn("consumption", config)
        self.assertEqual(config["generation"]["prediction_mode"], "intensive_rate")

    def test_no_future_leakage_in_lag_features_and_splits(self):
        df = pd.read_csv(CLEAN_DATASET_PATH)
        feat_df = engineer_features(df)

        for i in range(1, len(feat_df)):
            self.assertAlmostEqual(
                feat_df.loc[i, "prev_month_generation_kwh"],
                feat_df.loc[i - 1, "total_generation_kwh"],
                places=2,
            )
            self.assertAlmostEqual(
                feat_df.loc[i, "prev_month_consumption_kwh"],
                feat_df.loc[i - 1, "total_consumption_kwh"],
                places=2,
            )
            self.assertAlmostEqual(
                feat_df.loc[i, "prev_gen_rate"],
                feat_df.loc[i - 1, "gen_rate"],
                places=6,
            )
            self.assertAlmostEqual(
                feat_df.loc[i, "prev_cons_rate"],
                feat_df.loc[i - 1, "cons_rate"],
                places=6,
            )

        train_df, val_df, test_df = chronological_split(feat_df)
        self.assertTrue(train_df["period_start"].max() < val_df["period_start"].min())
        self.assertTrue(val_df["period_start"].max() < test_df["period_start"].min())

    def test_historical_weather_retrieval_from_cache_or_api(self):
        weather_df, source = fetch_monthly_historical_weather(
            latitude=12.9719,
            longitude=77.5937,
            start_date="2025-01-01",
            end_date="2026-12-31",
            required_year_months=[(2025, 1), (2025, 6)],
        )
        self.assertFalse(weather_df.empty)
        self.assertIn(source, {"Open-Meteo Archive", "Seasonal Fallback"})
        self.assertFalse(weather_df["temp_mean_c"].isna().any())

    def test_missing_and_invalid_weather_location_fallback(self):
        res_empty = get_climate_reference("", 4)
        self.assertEqual(res_empty["weather_source"], "Seasonal Fallback")
        self.assertEqual(res_empty["reference_temp_c"], 34.0)

        offline_pred = predict_next_30_days(location="", allow_live_weather=False)
        self.assertEqual(offline_pred["weather_source"], "Seasonal Fallback")
        self.assertGreaterEqual(offline_pred["predicted_generation_kwh"], 0.0)
        self.assertGreaterEqual(offline_pred["predicted_consumption_kwh"], 0.0)

    def test_predictions_non_negative_capacity_and_house_scaling(self):
        zero_cap = predict_community_energy(
            location="Bengaluru, India",
            prediction_days=30,
            total_capacity_kw=0.0,
            total_houses=10,
            allow_live_weather=False,
        )
        self.assertEqual(zero_cap["predicted_generation_kwh"], 0.0)
        self.assertGreater(zero_cap["predicted_consumption_kwh"], 0.0)

        p20 = predict_next_30_days(latitude=12.97, longitude=77.59, total_capacity_kw=20.0, total_houses=10, target_month=4, allow_live_weather=False)
        p40 = predict_next_30_days(latitude=12.97, longitude=77.59, total_capacity_kw=40.0, total_houses=20, target_month=4, allow_live_weather=False)
        self.assertAlmostEqual(p40["predicted_generation_kwh"], p20["predicted_generation_kwh"] * 2.0, delta=0.5)
        self.assertAlmostEqual(p40["predicted_consumption_kwh"], p20["predicted_consumption_kwh"] * 2.0, delta=0.5)

        p7 = predict_next_7_days(latitude=12.97, longitude=77.59, total_capacity_kw=40.0, allow_live_weather=False)
        p24 = predict_next_24h(latitude=12.97, longitude=77.59, total_capacity_kw=40.0, allow_live_weather=False)
        self.assertGreater(p40["predicted_generation_kwh"], p7["predicted_generation_kwh"])
        self.assertGreater(p7["predicted_generation_kwh"], p24["predicted_generation_kwh"])
        self.assertLessEqual(p7["predicted_generation_kwh"], 40.0 * 7 * 24.0 * 0.35 + 0.01)
        self.assertEqual(
            round(p40["predicted_generation_kwh"] - p40["predicted_consumption_kwh"], 2),
            p40["energy_balance_kwh"],
        )

    def test_weather_sensitivity_and_heatwave_extrapolation(self):
        supply_model, demand_model, cfg = load_artifacts()
        gen_cols = cfg["generation"]["numeric_features"]
        cons_cols = cfg["consumption"]["numeric_features"]

        sunny = _build_feature_frame(
            {"temp_mean_c": 35.0, "humidity_mean_pct": 40.0, "cloud_cover_mean_pct": 15.0, "solar_radiation_mj_m2": 25.0, "sunshine_hours_per_day": 11.0},
            month=4,
            config=cfg,
        )
        overcast = _build_feature_frame(
            {"temp_mean_c": 22.0, "humidity_mean_pct": 88.0, "cloud_cover_mean_pct": 92.0, "solar_radiation_mj_m2": 12.0, "sunshine_hours_per_day": 3.0},
            month=4,
            config=cfg,
        )
        heatwave = _build_feature_frame(
            {"temp_mean_c": 42.0, "humidity_mean_pct": 25.0, "cloud_cover_mean_pct": 10.0, "solar_radiation_mj_m2": 26.0, "sunshine_hours_per_day": 11.5},
            month=4,
            config=cfg,
        )

        gen_sunny = float(supply_model.predict(sunny[gen_cols])[0])
        gen_overcast = float(supply_model.predict(overcast[gen_cols])[0])
        self.assertGreater(gen_sunny, gen_overcast)

        cons_cool = float(demand_model.predict(overcast[cons_cols])[0])
        cons_hot = float(demand_model.predict(sunny[cons_cols])[0])
        cons_extreme = float(demand_model.predict(heatwave[cons_cols])[0])
        self.assertGreater(cons_hot, cons_cool)
        self.assertGreater(cons_extreme, cons_hot)

    def test_selected_models_beat_historical_baseline(self):
        metrics = json.loads((BASE_DIR / "evaluation_metrics.json").read_text(encoding="utf-8"))
        comp = pd.DataFrame(metrics["comparison"])
        for task in ["generation", "consumption"]:
            sel = metrics["selected_models"][task]
            for split in ["validation", "test"]:
                sel_rmse = float(comp[(comp["task"] == task) & (comp["model"] == sel) & (comp["split"] == split)]["rmse"].iloc[0])
                base_rmse = float(comp[(comp["task"] == task) & (comp["model"] == "HistoricalAverageBaseline") & (comp["split"] == split)]["rmse"].iloc[0])
                self.assertLess(sel_rmse, base_rmse)

    def test_multiple_locations_supported(self):
        p_blr = predict_community_energy(latitude=12.9719, longitude=77.5937, prediction_days=7, allow_live_weather=False)
        p_hyd = predict_community_energy(latitude=17.3850, longitude=78.4867, prediction_days=7, allow_live_weather=False)
        self.assertEqual(p_blr["latitude"], 12.9719)
        self.assertEqual(p_hyd["latitude"], 17.385)
        cmp_list = compare_locations(["Bengaluru, India", "Hyderabad, India"], prediction_days=7, allow_live_weather=False)
        self.assertEqual(len(cmp_list), 2)


if __name__ == "__main__":
    unittest.main(verbosity=2)
