"""Train and select the best community electricity consumption intensive-rate regression model."""

from pathlib import Path

from feature_engineering import CONSUMPTION_RATE_FEATURES
from training_utils import train_regression_task

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "community_demand_model.pkl"
PREDICTIONS_PATH = BASE_DIR / "consumption_holdout_predictions.csv"
COMPARISON_PATH = BASE_DIR / "consumption_model_comparison.csv"


def main() -> dict:
    result = train_regression_task(
        task_name="consumption",
        target_col="total_consumption_kwh",
        rate_col="cons_rate",
        lag_rate_col="prev_cons_rate",
        unit_col="total_houses",
        numeric_features=CONSUMPTION_RATE_FEATURES,
        model_output_path=MODEL_PATH,
        predictions_output_path=PREDICTIONS_PATH,
        comparison_output_path=COMPARISON_PATH,
    )
    print(f"[Consumption] Selected: {result['selected_model']}")
    print("  Validation:    ", result["validation_metrics"])
    print("  Test:          ", result["test_metrics"])
    print("  WalkForward12m:", result["walkforward_12m_metrics"])
    print(f"  Saved to:       {result['model_path']}")
    return result


if __name__ == "__main__":
    main()
