"""Training script for SunShare community-level power demand and solar supply models."""

from pathlib import Path

import joblib
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split

BASE_DIR = Path(__file__).resolve().parent
DATASET_PATH = BASE_DIR / "sunshare_synthetic_dataset_2yr.csv"
DEMAND_MODEL_PATH = BASE_DIR / "community_demand_model.pkl"
SUPPLY_MODEL_PATH = BASE_DIR / "community_supply_model.pkl"

FEATURES = ["month", "days_in_period", "total_houses", "total_capacity_kw"]


def aggregate_community_months(df: pd.DataFrame) -> pd.DataFrame:
    clean_df = df[df["is_anomaly"] == 0].copy()
    clean_df["is_prosumer"] = (clean_df["role"] == "PROSUMER").astype(int)
    clean_df["is_consumer"] = (clean_df["role"] == "CONSUMER").astype(int)

    grouped = (
        clean_df.groupby(["year", "month", "days_in_period"], as_index=False)
        .agg(
            total_houses=("house_id", "count"),
            prosumer_count=("is_prosumer", "sum"),
            consumer_count=("is_consumer", "sum"),
            total_capacity_kw=("capacity_kw", "sum"),
            total_consumption_kwh=("consumption_kwh", "sum"),
            total_generation_kwh=("generation_kwh", "sum"),
        )
    )
    return grouped


def train_and_evaluate(
    community_df: pd.DataFrame,
    target_col: str,
    model_path: Path,
    label: str,
) -> None:
    X = community_df[FEATURES]
    y = community_df[target_col]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42
    )

    eval_model = RandomForestRegressor(n_estimators=100, random_state=42)
    eval_model.fit(X_train, y_train)
    preds = eval_model.predict(X_test)

    mae = mean_absolute_error(y_test, preds)
    r2 = r2_score(y_test, preds)
    print(
        f"[{label}] community_months={len(community_df)} | "
        f"MAE={mae:.2f} kWh | R2={r2:.4f}"
    )

    # Refit on all aggregated community months for full seasonal coverage.
    final_model = RandomForestRegressor(n_estimators=100, random_state=42)
    final_model.fit(X, y)
    joblib.dump(final_model, model_path)
    print(f"Saved {label} model to {model_path}")


def main() -> None:
    raw_df = pd.read_csv(DATASET_PATH)
    community_df = aggregate_community_months(raw_df)
    print(
        f"Aggregated {len(raw_df[raw_df['is_anomaly'] == 0])} clean rows "
        f"into {len(community_df)} community monthly records."
    )

    train_and_evaluate(
        community_df=community_df,
        target_col="total_consumption_kwh",
        model_path=DEMAND_MODEL_PATH,
        label="Community Demand",
    )

    train_and_evaluate(
        community_df=community_df,
        target_col="total_generation_kwh",
        model_path=SUPPLY_MODEL_PATH,
        label="Community Supply",
    )


if __name__ == "__main__":
    main()
