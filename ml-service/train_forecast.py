"""Training script for SunShare monthly generation and consumption forecasting models."""

from pathlib import Path

import joblib
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split

BASE_DIR = Path(__file__).resolve().parent
DATASET_PATH = BASE_DIR / "sunshare_synthetic_dataset_2yr.csv"
GENERATION_MODEL_PATH = BASE_DIR / "generation_model.pkl"
CONSUMPTION_MODEL_PATH = BASE_DIR / "consumption_model.pkl"

FEATURES = ["capacity_kw", "month", "days_in_period"]


def train_and_evaluate(
    df: pd.DataFrame,
    target_col: str,
    model_path: Path,
    label: str,
) -> None:
    X = df[FEATURES]
    y = df[target_col]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42
    )

    eval_model = RandomForestRegressor(n_estimators=100, random_state=42)
    eval_model.fit(X_train, y_train)
    preds = eval_model.predict(X_test)

    mae = mean_absolute_error(y_test, preds)
    r2 = r2_score(y_test, preds)
    print(f"[{label}] rows={len(df)} | MAE={mae:.2f} kWh | R2={r2:.4f}")

    # Refit on all clean rows before persisting for full seasonal coverage.
    final_model = RandomForestRegressor(n_estimators=100, random_state=42)
    final_model.fit(X, y)
    joblib.dump(final_model, model_path)
    print(f"Saved {label} model to {model_path}")


def main() -> None:
    df = pd.read_csv(DATASET_PATH)
    clean_df = df[df["is_anomaly"] == 0].copy()
    print(f"Loaded {len(df)} total rows; {len(clean_df)} normal rows after filtering anomalies.")

    prosumer_df = clean_df[clean_df["capacity_kw"] > 0].copy()
    train_and_evaluate(
        df=prosumer_df,
        target_col="generation_kwh",
        model_path=GENERATION_MODEL_PATH,
        label="Generation",
    )

    train_and_evaluate(
        df=clean_df,
        target_col="consumption_kwh",
        model_path=CONSUMPTION_MODEL_PATH,
        label="Consumption",
    )


if __name__ == "__main__":
    main()
