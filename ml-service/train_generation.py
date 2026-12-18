"""Train and select the best community solar generation intensive-rate regression model."""

from pathlib import Path

from feature_engineering import GENERATION_RATE_FEATURES
from training_utils import train_regression_task

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "community_supply_model.pkl"
PREDICTIONS_PATH = BASE_DIR / "generation_holdout_predictions.csv"
COMPARISON_PATH = BASE_DIR / "generation_model_comparison.csv"


def main() -> dict:
    result = train_regression_task(
        task_name="generation",
        target_col="total_generation_kwh",
        rate_col="gen_rate",
        lag_rate_col="prev_gen_rate",
        unit_col="total_capacity_kw",
        numeric_features=GENERATION_RATE_FEATURES,
        model_output_path=MODEL_PATH,
        predictions_output_path=PREDICTIONS_PATH,
        comparison_output_path=COMPARISON_PATH,
    )
    print(f"[Generation] Selected: {result['selected_model']}")
    print("  Validation:    ", result["validation_metrics"])
    print("  Test:          ", result["test_metrics"])
    print("  WalkForward12m:", result["walkforward_12m_metrics"])
    print(f"  Saved to:       {result['model_path']}")
    return result


if __name__ == "__main__":
    main()
