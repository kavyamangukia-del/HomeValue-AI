"""Flask REST API server for HomeValue AI.

Provides endpoints for:
- GET    /api/health            -> Server & model status
- GET    /api/metadata          -> Dropdown options, model metrics, feature importances & city stats
- POST   /api/predict           -> Validate inputs, run Random Forest, save to SQLite, return result
- GET    /api/predictions       -> List prediction history (filterable & sortable)
- GET    /api/predictions/<id>  -> Fetch a single saved prediction
- DELETE /api/predictions/<id>  -> Delete a saved prediction
- GET    /api/stats             -> Dashboard KPIs and recent predictions
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from flask import Flask, jsonify, request
from flask_cors import CORS

import database

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "model" / "house_price_model.pkl"
METRICS_PATH = BASE_DIR / "model" / "model_metrics.json"

VALID_CITIES = [
    "Mumbai",
    "Delhi",
    "Bengaluru",
    "Hyderabad",
    "Pune",
    "Chennai",
    "Kolkata",
    "Ahmedabad",
    "Surat",
    "Jaipur",
]

VALID_PROPERTY_TYPES = [
    "Apartment",
    "Villa",
    "Independent House",
    "Penthouse",
    "Studio",
]

VALID_PARKING_OPTIONS = ["Yes", "No", "None"]

FEATURE_COLUMNS = [
    "city",
    "property_type",
    "parking",
    "area_sqft",
    "bedrooms",
    "bathrooms",
    "property_age",
]

app = Flask(__name__)
# Allow local Vite dev server (localhost:5173) to call this API
CORS(app, resources={r"/api/*": {"origins": "*"}})

# Initialize SQLite schema on startup
database.init_db()

# Load trained model pipeline and metrics once at startup
model_pipeline = None
model_metadata: dict[str, Any] = {}


def load_artifacts() -> None:
    global model_pipeline, model_metadata
    if MODEL_PATH.exists():
        model_pipeline = joblib.load(MODEL_PATH)
    if METRICS_PATH.exists():
        with METRICS_PATH.open("r", encoding="utf-8") as f:
            model_metadata = json.load(f)


load_artifacts()


def validate_prediction_payload(payload: dict[str, Any]) -> tuple[dict[str, Any] | None, list[str]]:
    """Validate and normalize the 7 property inputs from the client."""
    errors: list[str] = []

    if not isinstance(payload, dict):
        return None, ["Request body must be a valid JSON object."]

    city = str(payload.get("city", "")).strip()
    if city not in VALID_CITIES:
        errors.append(f"Please select a valid city from: {', '.join(VALID_CITIES)}.")

    property_type = str(payload.get("property_type", "")).strip()
    if property_type not in VALID_PROPERTY_TYPES:
        errors.append(
            f"Please select a valid property type from: {', '.join(VALID_PROPERTY_TYPES)}."
        )

    parking = str(payload.get("parking", "")).strip()
    if parking not in VALID_PARKING_OPTIONS:
        errors.append(
            f"Please select a valid parking option from: {', '.join(VALID_PARKING_OPTIONS)}."
        )

    try:
        area_sqft = float(payload.get("area_sqft"))
        if area_sqft < 250 or area_sqft > 15000:
            errors.append("Property area must be between 250 and 15,000 sq ft.")
    except (TypeError, ValueError):
        area_sqft = 0.0
        errors.append("Property area must be a valid number.")

    try:
        bedrooms = int(payload.get("bedrooms"))
        if bedrooms < 1 or bedrooms > 6:
            errors.append("Bedrooms must be between 1 and 6.")
    except (TypeError, ValueError):
        bedrooms = 0
        errors.append("Bedrooms must be a whole number.")

    try:
        bathrooms = int(payload.get("bathrooms"))
        if bathrooms < 1 or bathrooms > 6:
            errors.append("Bathrooms must be between 1 and 6.")
    except (TypeError, ValueError):
        bathrooms = 0
        errors.append("Bathrooms must be a whole number.")

    try:
        property_age = int(payload.get("property_age"))
        if property_age < 0 or property_age > 50:
            errors.append("Property age must be between 0 and 50 years.")
    except (TypeError, ValueError):
        property_age = 0
        errors.append("Property age must be a whole number.")

    # Gentle sanity check so users don't accidentally enter impossible layouts
    if not errors and bathrooms > bedrooms + 3:
        errors.append("Bathrooms count seems too high compared to bedrooms.")

    if errors:
        return None, errors

    cleaned = {
        "city": city,
        "area_sqft": round(area_sqft, 1),
        "bedrooms": bedrooms,
        "bathrooms": bathrooms,
        "property_type": property_type,
        "property_age": property_age,
        "parking": parking,
    }
    return cleaned, []


def predict_with_range(features: dict[str, Any]) -> tuple[float, float, float]:
    """Predict house price and derive a low–high estimate from Random Forest trees."""
    input_df = pd.DataFrame([features])[FEATURE_COLUMNS]
    predicted_price = float(model_pipeline.predict(input_df)[0])

    # Pass transformed input through each individual tree to measure tree agreement
    preprocessor = model_pipeline.named_steps["preprocessor"]
    regressor = model_pipeline.named_steps["regressor"]
    transformed = preprocessor.transform(input_df)
    tree_preds = np.array([tree.predict(transformed)[0] for tree in regressor.estimators_])

    low = float(np.percentile(tree_preds, 15))
    high = float(np.percentile(tree_preds, 85))

    # Ensure sensible ordering and minimum band around the point estimate
    min_band = predicted_price * 0.04
    price_min = min(low, predicted_price - min_band)
    price_max = max(high, predicted_price + min_band)

    # Round cleanly to nearest ₹10,000
    def round_inr(val: float) -> float:
        return float(round(max(val, 500_000.0) / 10_000.0) * 10_000)

    return round_inr(predicted_price), round_inr(price_min), round_inr(price_max)


@app.get("/api/health")
def health_check():
    return jsonify(
        {
            "status": "ok",
            "model_loaded": model_pipeline is not None,
            "is_synthetic_data": True,
            "message": "HomeValue AI API is running.",
        }
    )


@app.get("/api/metadata")
def get_metadata():
    if not model_metadata:
        return jsonify({"error": "Model metadata not found. Run train_model.py first."}), 503
    return jsonify(model_metadata)


@app.post("/api/predict")
def predict():
    if model_pipeline is None:
        return (
            jsonify({"error": "ML model is not loaded. Please run train_model.py first."}),
            503,
        )

    payload = request.get_json(silent=True)
    cleaned, errors = validate_prediction_payload(payload or {})
    if errors:
        return jsonify({"error": errors[0], "details": errors}), 400

    predicted_price, price_min, price_max = predict_with_range(cleaned)
    price_per_sqft = round(predicted_price / cleaned["area_sqft"], 0)

    saved_record = database.insert_prediction(
        {
            **cleaned,
            "predicted_price": predicted_price,
            "price_min": price_min,
            "price_max": price_max,
            "price_per_sqft": price_per_sqft,
        }
    )

    # Include city benchmark context for the Result Page
    city_stat = next(
        (c for c in model_metadata.get("city_stats", []) if c["city"] == cleaned["city"]),
        None,
    )

    return (
        jsonify(
            {
                "prediction": saved_record,
                "city_benchmark": city_stat,
                "is_synthetic_data": True,
                "disclaimer": (
                    "Estimate generated from synthetic demonstration data for "
                    "educational purposes only. Does not represent actual market prices."
                ),
            }
        ),
        201,
    )


@app.get("/api/predictions")
def list_predictions_route():
    city = request.args.get("city")
    property_type = request.args.get("property_type")
    search = request.args.get("search")
    sort = request.args.get("sort", "newest")

    records = database.list_predictions(
        city=city, property_type=property_type, search=search, sort=sort
    )
    return jsonify({"predictions": records, "count": len(records)})


@app.get("/api/predictions/<int:prediction_id>")
def get_prediction_route(prediction_id: int):
    record = database.get_prediction(prediction_id)
    if not record:
        return jsonify({"error": "Prediction not found."}), 404

    city_stat = next(
        (c for c in model_metadata.get("city_stats", []) if c["city"] == record["city"]),
        None,
    )
    return jsonify(
        {
            "prediction": record,
            "city_benchmark": city_stat,
            "is_synthetic_data": True,
            "disclaimer": (
                "Estimate generated from synthetic demonstration data for "
                "educational purposes only. Does not represent actual market prices."
            ),
        }
    )


@app.delete("/api/predictions/<int:prediction_id>")
def delete_prediction_route(prediction_id: int):
    deleted = database.delete_prediction(prediction_id)
    if not deleted:
        return jsonify({"error": "Prediction not found."}), 404
    return jsonify({"deleted": True, "id": prediction_id})


@app.get("/api/stats")
def stats_route():
    db_stats = database.get_dashboard_stats()
    return jsonify(
        {
            **db_stats,
            "model_metrics": model_metadata.get("metrics", {}),
            "model_name": model_metadata.get("model_name", "Random Forest Regression"),
            "n_estimators": model_metadata.get("n_estimators", 200),
            "dataset_rows": model_metadata.get("dataset_rows", 0),
            "is_synthetic_data": True,
        }
    )


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
