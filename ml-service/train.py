"""Training script for the SunShare IsolationForest anomaly detection model."""

from pathlib import Path

import joblib
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.metrics import confusion_matrix, precision_score, recall_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

BASE_DIR = Path(__file__).resolve().parent
DATASET_PATH = BASE_DIR / "sunshare_synthetic_dataset_2yr.csv"
MODEL_PATH = BASE_DIR / "model.pkl"

FEATURES = [
    "capacity_kw",
    "month",
    "generation_kwh",
    "consumption_kwh",
    "capacity_factor",
    "net_energy_kwh",
]


def main() -> None:
    df = pd.read_csv(DATASET_PATH)

    # Train strictly on operational/energy features; never include label columns.
    X = df[FEATURES]
    y_true = df["is_anomaly"].astype(int)

    pipeline = Pipeline([
        ("scaler", StandardScaler()),
        ("model", IsolationForest(contamination=0.05, random_state=42)),
    ])
    pipeline.fit(X)

    # IsolationForest returns -1 for anomalies and 1 for normal observations.
    raw_preds = pipeline.predict(X)
    y_pred = (raw_preds == -1).astype(int)

    precision = precision_score(y_true, y_pred, zero_division=0)
    recall = recall_score(y_true, y_pred, zero_division=0)
    cm = confusion_matrix(y_true, y_pred)

    print(f"Dataset rows: {len(df)} (anomalies: {int(y_true.sum())}, normal: {int((y_true == 0).sum())})")
    print(f"Precision: {precision:.4f}")
    print(f"Recall:    {recall:.4f}")
    print("Confusion Matrix (rows=actual [0, 1], cols=predicted [0, 1]):")
    print(cm)

    joblib.dump(pipeline, MODEL_PATH)
    print(f"Saved trained pipeline to {MODEL_PATH}")


if __name__ == "__main__":
    main()
