"""Model evaluation metrics aggregation and 8 matplotlib visualizations."""

import json
import os
import tempfile
from pathlib import Path

os.environ.setdefault("MPLCONFIGDIR", tempfile.gettempdir())

import joblib
import matplotlib
import numpy as np
import pandas as pd

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

BASE_DIR = Path(__file__).resolve().parent
PLOTS_DIR = BASE_DIR / "plots"

GEN_PREDS_PATH = BASE_DIR / "generation_holdout_predictions.csv"
CONS_PREDS_PATH = BASE_DIR / "consumption_holdout_predictions.csv"
GEN_COMP_PATH = BASE_DIR / "generation_model_comparison.csv"
CONS_COMP_PATH = BASE_DIR / "consumption_model_comparison.csv"
CORR_PATH = BASE_DIR / "weather_correlation_matrix.csv"
CONFIG_PATH = BASE_DIR / "model_config.json"

METRICS_JSON_PATH = BASE_DIR / "evaluation_metrics.json"
METRICS_CSV_PATH = BASE_DIR / "evaluation_metrics.csv"


def _get_feature_importances(model_path: Path) -> pd.DataFrame:
    pipeline = joblib.load(model_path)
    preprocessor = pipeline.named_steps["preprocessor"]
    estimator = pipeline.named_steps["model"]
    feature_names = list(preprocessor.get_feature_names_out())
    clean_names = [n.replace("num__", "").replace("cat__", "") for n in feature_names]

    if hasattr(estimator, "feature_importances_"):
        importances = np.asarray(estimator.feature_importances_, dtype=float)
    elif hasattr(estimator, "coef_"):
        importances = np.abs(np.asarray(estimator.coef_, dtype=float))
    else:
        importances = np.zeros(len(clean_names))

    total = importances.sum()
    if total > 0:
        importances = importances / total

    return (
        pd.DataFrame({"feature": clean_names, "importance": importances})
        .sort_values("importance", ascending=True)
        .reset_index(drop=True)
    )


def _plot_actual_vs_predicted(
    df: pd.DataFrame,
    target_col: str,
    title: str,
    out_path: Path,
) -> None:
    fig, ax = plt.subplots(figsize=(9, 4.8), dpi=140)
    labels = [f"{int(r['year'])}-{int(r['month']):02d}\n({r['split'][:3]})" for _, r in df.iterrows()]
    x = np.arange(len(df))

    ax.plot(x, df[target_col], marker="o", linewidth=2.2, color="#0f172a", label="Actual")
    ax.plot(x, df["predicted"], marker="s", linewidth=2.0, linestyle="--", color="#059669", label="Predicted (Model)")
    ax.plot(x, df["baseline_predicted"], linestyle=":", linewidth=1.6, color="#64748b", label="Historical Mean Baseline")

    val_count = int((df["split"] == "validation").sum())
    if 0 < val_count < len(df):
        ax.axvline(val_count - 0.5, color="#cbd5e1", linestyle="-.", linewidth=1.2)
        ax.text(val_count - 0.4, ax.get_ylim()[1] * 0.96, "Test Split →", fontsize=9, color="#475569")

    ax.set_xticks(x)
    ax.set_xticklabels(labels, fontsize=8.5)
    ax.set_ylabel("Energy (kWh)")
    ax.set_title(title, fontsize=12, fontweight="bold")
    ax.grid(axis="y", linestyle="--", alpha=0.4)
    ax.legend(frameon=True)
    fig.tight_layout()
    fig.savefig(out_path)
    plt.close(fig)


def _plot_prediction_errors(df: pd.DataFrame, title: str, out_path: Path) -> None:
    fig, ax = plt.subplots(figsize=(9, 4.5), dpi=140)
    labels = [f"{int(r['year'])}-{int(r['month']):02d}\n({r['split'][:3]})" for _, r in df.iterrows()]
    x = np.arange(len(df))
    colors = ["#059669" if e >= 0 else "#dc2626" for e in df["error"]]

    ax.bar(x, df["error"], color=colors, alpha=0.85, edgecolor="#1e293b", linewidth=0.5)
    ax.axhline(0, color="#0f172a", linewidth=1.0)
    ax.set_xticks(x)
    ax.set_xticklabels(labels, fontsize=8.5)
    ax.set_ylabel("Residual Error: Actual - Predicted (kWh)")
    ax.set_title(title, fontsize=12, fontweight="bold")
    ax.grid(axis="y", linestyle="--", alpha=0.4)
    fig.tight_layout()
    fig.savefig(out_path)
    plt.close(fig)


def _plot_feature_importance(imp_df: pd.DataFrame, title: str, color: str, out_path: Path) -> None:
    top_df = imp_df.tail(12)
    fig, ax = plt.subplots(figsize=(8.5, 5.2), dpi=140)
    ax.barh(top_df["feature"], top_df["importance"] * 100.0, color=color, alpha=0.9)
    ax.set_xlabel("Relative Importance (%)")
    ax.set_title(title, fontsize=12, fontweight="bold")
    ax.grid(axis="x", linestyle="--", alpha=0.4)
    fig.tight_layout()
    fig.savefig(out_path)
    plt.close(fig)


def _plot_weather_correlation(corr_df: pd.DataFrame, out_path: Path) -> None:
    fig, ax = plt.subplots(figsize=(8.8, 7.2), dpi=140)
    vals = corr_df.values.astype(float)
    im = ax.imshow(vals, cmap="coolwarm", vmin=-1.0, vmax=1.0)

    labels = list(corr_df.columns)
    ax.set_xticks(np.arange(len(labels)))
    ax.set_yticks(np.arange(len(labels)))
    ax.set_xticklabels(labels, rotation=40, ha="right", fontsize=8)
    ax.set_yticklabels(labels, fontsize=8)

    for i in range(len(labels)):
        for j in range(len(labels)):
            txt_color = "white" if abs(vals[i, j]) > 0.55 else "#0f172a"
            ax.text(j, i, f"{vals[i, j]:.2f}", ha="center", va="center", color=txt_color, fontsize=7)

    fig.colorbar(im, ax=ax, fraction=0.046, pad=0.04, label="Pearson r")
    ax.set_title("Weather & Community Energy Correlation Matrix", fontsize=12, fontweight="bold")
    fig.tight_layout()
    fig.savefig(out_path)
    plt.close(fig)


def _plot_model_comparison(comp_df: pd.DataFrame, out_path: Path) -> None:
    fig, axes = plt.subplots(1, 2, figsize=(12, 4.8), dpi=140)
    for ax, task in zip(axes, ["generation", "consumption"]):
        sub = comp_df[comp_df["task"] == task]
        models = list(dict.fromkeys(sub["model"]))
        val_rmse = [
            float(sub[(sub["model"] == m) & (sub["split"] == "validation")]["rmse"].iloc[0])
            for m in models
        ]
        test_rmse = [
            float(sub[(sub["model"] == m) & (sub["split"] == "test")]["rmse"].iloc[0])
            for m in models
        ]
        x = np.arange(len(models))
        w = 0.36
        ax.bar(x - w / 2, val_rmse, width=w, color="#0284c7", label="Validation RMSE")
        ax.bar(x + w / 2, test_rmse, width=w, color="#059669", label="Test RMSE")
        ax.set_xticks(x)
        ax.set_xticklabels(models, rotation=20, ha="right", fontsize=8.5)
        ax.set_ylabel("RMSE (kWh)")
        ax.set_title(f"{task.capitalize()} Model Comparison", fontsize=11, fontweight="bold")
        ax.grid(axis="y", linestyle="--", alpha=0.4)
        ax.legend(fontsize=8.5)

    fig.tight_layout()
    fig.savefig(out_path)
    plt.close(fig)


def main() -> dict:
    PLOTS_DIR.mkdir(parents=True, exist_ok=True)

    gen_preds = pd.read_csv(GEN_PREDS_PATH)
    cons_preds = pd.read_csv(CONS_PREDS_PATH)
    gen_comp = pd.read_csv(GEN_COMP_PATH)
    cons_comp = pd.read_csv(CONS_COMP_PATH)
    all_comp = pd.concat([gen_comp, cons_comp], ignore_index=True)

    corr_df = pd.read_csv(CORR_PATH, index_col=0)
    config = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))

    gen_imp = _get_feature_importances(BASE_DIR / "community_supply_model.pkl")
    cons_imp = _get_feature_importances(BASE_DIR / "community_demand_model.pkl")

    # Generate all 8 required visualizations
    _plot_actual_vs_predicted(
        gen_preds,
        "total_generation_kwh",
        "Actual vs Predicted Community Solar Generation (Holdout Splits)",
        PLOTS_DIR / "01_actual_vs_predicted_generation.png",
    )
    _plot_actual_vs_predicted(
        cons_preds,
        "total_consumption_kwh",
        "Actual vs Predicted Community Electricity Consumption (Holdout Splits)",
        PLOTS_DIR / "02_actual_vs_predicted_consumption.png",
    )
    _plot_prediction_errors(
        gen_preds,
        "Community Generation Prediction Error (Actual - Predicted)",
        PLOTS_DIR / "03_generation_prediction_error.png",
    )
    _plot_prediction_errors(
        cons_preds,
        "Community Consumption Prediction Error (Actual - Predicted)",
        PLOTS_DIR / "04_consumption_prediction_error.png",
    )
    _plot_feature_importance(
        gen_imp,
        f"Feature Importance — Generation ({config['generation']['selected_model']})",
        "#059669",
        PLOTS_DIR / "05_feature_importance_generation.png",
    )
    _plot_feature_importance(
        cons_imp,
        f"Feature Importance — Consumption ({config['consumption']['selected_model']})",
        "#0284c7",
        PLOTS_DIR / "06_feature_importance_consumption.png",
    )
    _plot_weather_correlation(
        corr_df,
        PLOTS_DIR / "07_weather_feature_correlation.png",
    )
    _plot_model_comparison(
        all_comp,
        PLOTS_DIR / "08_model_performance_comparison.png",
    )

    all_comp.to_csv(METRICS_CSV_PATH, index=False)
    metrics_payload = {
        "selected_models": {
            "generation": config["generation"]["selected_model"],
            "consumption": config["consumption"]["selected_model"],
        },
        "walkforward_12m": {
            "generation": config["generation"].get("walkforward_12m_metrics"),
            "consumption": config["consumption"].get("walkforward_12m_metrics"),
        },
        "comparison": all_comp.to_dict(orient="records"),
        "top_features_generation": gen_imp.tail(8).iloc[::-1].to_dict(orient="records"),
        "top_features_consumption": cons_imp.tail(8).iloc[::-1].to_dict(orient="records"),
        "plots_generated": sorted(p.name for p in PLOTS_DIR.glob("*.png")),
    }
    METRICS_JSON_PATH.write_text(json.dumps(metrics_payload, indent=2), encoding="utf-8")

    print(f"Saved metrics to {METRICS_JSON_PATH} and {METRICS_CSV_PATH}")
    print(f"Generated {len(metrics_payload['plots_generated'])} plots in {PLOTS_DIR}:")
    for p in metrics_payload["plots_generated"]:
        print(" -", p)
    return metrics_payload


if __name__ == "__main__":
    main()
