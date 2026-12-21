"""Train the Random Forest Regression pipeline for HomeValue AI.

Reads backend/data/indian_housing.csv, builds a Scikit-learn Pipeline with
OneHotEncoder + RandomForestRegressor, evaluates on a 20% test split, and
saves the trained pipeline and rich metadata for the Flask API & dashboard.
"""

import json
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

BASE_DIR = Path(__file__).resolve().parent
DATA_PATH = BASE_DIR / "data" / "indian_housing.csv"
MODEL_DIR = BASE_DIR / "model"
MODEL_PATH = MODEL_DIR / "house_price_model.pkl"
METRICS_PATH = MODEL_DIR / "model_metrics.json"

CATEGORICAL_FEATURES = ["city", "property_type", "parking"]
NUMERIC_FEATURES = ["area_sqft", "bedrooms", "bathrooms", "property_age"]
FEATURE_COLUMNS = CATEGORICAL_FEATURES + NUMERIC_FEATURES
TARGET_COLUMN = "price"

FRIENDLY_FEATURE_NAMES = {
    "city": "City / Location",
    "property_type": "Property Type",
    "parking": "Parking",
    "area_sqft": "Property Area",
    "bedrooms": "Bedrooms (BHK)",
    "bathrooms": "Bathrooms",
    "property_age": "Property Age",
}


def compute_grouped_importances(pipeline: Pipeline) -> list[dict]:
    """Sum one-hot encoded importances back to the 7 original input features."""
    preprocessor = pipeline.named_steps["preprocessor"]
    regressor = pipeline.named_steps["regressor"]

    encoded_names = preprocessor.get_feature_names_out()
    importances = regressor.feature_importances_

    grouped = {col: 0.0 for col in FEATURE_COLUMNS}
    for name, imp in zip(encoded_names, importances):
        # Names look like "cat__city_Mumbai" or "num__area_sqft"
        raw = name.split("__", 1)[1]
        matched = False
        for col in CATEGORICAL_FEATURES:
            if raw.startswith(f"{col}_"):
                grouped[col] += float(imp)
                matched = True
                break
        if not matched and raw in grouped:
            grouped[raw] += float(imp)

    result = [
        {
            "feature": col,
            "label": FRIENDLY_FEATURE_NAMES[col],
            "importance": round(val * 100.0, 2),
        }
        for col, val in grouped.items()
    ]
    result.sort(key=lambda item: item["importance"], reverse=True)
    return result


def compute_market_benchmarks(df: pd.DataFrame) -> tuple[list[dict], list[dict]]:
    """Compute city and property type benchmark stats for dashboard charts."""
    work = df.copy()
    work["price_per_sqft"] = work["price"] / work["area_sqft"]

    city_stats = []
    for city, group in work.groupby("city"):
        city_stats.append(
            {
                "city": str(city),
                "avg_price": round(float(group["price"].mean()), 0),
                "avg_price_per_sqft": round(float(group["price_per_sqft"].mean()), 0),
                "median_price": round(float(group["price"].median()), 0),
                "min_price": round(float(group["price"].min()), 0),
                "max_price": round(float(group["price"].max()), 0),
                "sample_count": int(len(group)),
            }
        )
    city_stats.sort(key=lambda item: item["avg_price_per_sqft"], reverse=True)

    type_stats = []
    for ptype, group in work.groupby("property_type"):
        type_stats.append(
            {
                "property_type": str(ptype),
                "avg_price": round(float(group["price"].mean()), 0),
                "avg_price_per_sqft": round(float(group["price_per_sqft"].mean()), 0),
                "sample_count": int(len(group)),
            }
        )
    type_stats.sort(key=lambda item: item["avg_price"], reverse=True)

    return city_stats, type_stats


def train() -> None:
    if not DATA_PATH.exists():
        raise FileNotFoundError(
            f"Dataset not found at {DATA_PATH}. Run backend/data/generate_dataset.py first."
        )

    # Keep literal "None" string in the parking column instead of parsing it as NaN
    df = pd.read_csv(DATA_PATH, keep_default_na=False, na_values=[""])
    df = df.dropna(subset=FEATURE_COLUMNS + [TARGET_COLUMN])
    df["parking"] = df["parking"].astype(str).str.strip()

    X = df[FEATURE_COLUMNS]
    y = df[TARGET_COLUMN].astype(float)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42
    )

    preprocessor = ColumnTransformer(
        transformers=[
            (
                "cat",
                OneHotEncoder(handle_unknown="ignore", sparse_output=False),
                CATEGORICAL_FEATURES,
            ),
            ("num", "passthrough", NUMERIC_FEATURES),
        ]
    )

    model = RandomForestRegressor(
        n_estimators=200,
        max_depth=22,
        min_samples_leaf=2,
        random_state=42,
        n_jobs=-1,
    )

    pipeline = Pipeline(
        steps=[
            ("preprocessor", preprocessor),
            ("regressor", model),
        ]
    )

    print(f"Training Random Forest on {len(X_train)} rows (testing on {len(X_test)} rows)...")
    pipeline.fit(X_train, y_train)

    y_pred = pipeline.predict(X_test)
    r2 = float(r2_score(y_test, y_pred))
    mae = float(mean_absolute_error(y_test, y_pred))
    rmse = float(root_mean_squared_error(y_test, y_pred))
    mape = float(np.mean(np.abs((y_test - y_pred) / y_test)) * 100.0)

    feature_importances = compute_grouped_importances(pipeline)
    city_stats, type_stats = compute_market_benchmarks(df)

    # Preserve clean ordering of options for UI dropdowns
    cities = [item["city"] for item in city_stats]
    property_types = ["Apartment", "Villa", "Independent House", "Penthouse", "Studio"]
    parking_options = ["Yes", "No", "None"]

    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(pipeline, MODEL_PATH)

    metrics = {
        "model_name": "Random Forest Regression",
        "n_estimators": 200,
        "dataset_rows": int(len(df)),
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "dataset_type": "Synthetic Demonstration Data (5,000 rows — educational use only, not actual market prices)",
        "is_synthetic_data": True,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "metrics": {
            "r2_score": round(r2, 4),
            "r2_percent": round(r2 * 100.0, 2),
            "mae": round(mae, 0),
            "rmse": round(rmse, 0),
            "mape_percent": round(mape, 2),
        },
        "feature_importances": feature_importances,
        "options": {
            "cities": cities,
            "property_types": property_types,
            "parking": parking_options,
        },
        "city_stats": city_stats,
        "property_type_stats": type_stats,
    }

    with METRICS_PATH.open("w", encoding="utf-8") as f:
        json.dump(metrics, f, indent=2)

    print("\nTraining complete!")
    print(f"  Model saved   -> {MODEL_PATH}")
    print(f"  Metrics saved -> {METRICS_PATH}")
    print(f"  R² Score      : {r2:.4f} ({r2 * 100:.2f}%)")
    print(f"  MAE           : Rs {mae:,.0f}")
    print(f"  RMSE          : Rs {rmse:,.0f}")
    print(f"  MAPE          : {mape:.2f}%")
    print("\nFeature Importances:")
    for item in feature_importances:
        print(f"  {item['label']:18s}: {item['importance']:5.2f}%")


if __name__ == "__main__":
    train()
