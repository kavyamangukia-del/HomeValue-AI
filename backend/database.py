"""SQLite persistence layer for HomeValue AI prediction history."""

import sqlite3
from pathlib import Path
from typing import Any, Optional

DB_PATH = Path(__file__).resolve().parent / "homevalue.db"


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    """Create the predictions table and helpful indexes if they do not exist."""
    with get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS predictions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                city TEXT NOT NULL,
                area_sqft REAL NOT NULL,
                bedrooms INTEGER NOT NULL,
                bathrooms INTEGER NOT NULL,
                property_type TEXT NOT NULL,
                property_age INTEGER NOT NULL,
                parking TEXT NOT NULL,
                predicted_price REAL NOT NULL,
                price_min REAL NOT NULL,
                price_max REAL NOT NULL,
                price_per_sqft REAL NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_predictions_city ON predictions(city)"
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_predictions_created ON predictions(created_at DESC)"
        )
        conn.commit()


def _row_to_dict(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "city": row["city"],
        "area_sqft": float(row["area_sqft"]),
        "bedrooms": int(row["bedrooms"]),
        "bathrooms": int(row["bathrooms"]),
        "property_type": row["property_type"],
        "property_age": int(row["property_age"]),
        "parking": row["parking"],
        "predicted_price": float(row["predicted_price"]),
        "price_min": float(row["price_min"]),
        "price_max": float(row["price_max"]),
        "price_per_sqft": float(row["price_per_sqft"]),
        "created_at": row["created_at"],
    }


def insert_prediction(record: dict[str, Any]) -> dict[str, Any]:
    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO predictions (
                city, area_sqft, bedrooms, bathrooms, property_type,
                property_age, parking, predicted_price, price_min, price_max, price_per_sqft
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                record["city"],
                record["area_sqft"],
                record["bedrooms"],
                record["bathrooms"],
                record["property_type"],
                record["property_age"],
                record["parking"],
                record["predicted_price"],
                record["price_min"],
                record["price_max"],
                record["price_per_sqft"],
            ),
        )
        conn.commit()
        row = conn.execute(
            "SELECT * FROM predictions WHERE id = ?", (cursor.lastrowid,)
        ).fetchone()
    return _row_to_dict(row)


def list_predictions(
    city: Optional[str] = None,
    property_type: Optional[str] = None,
    search: Optional[str] = None,
    sort: str = "newest",
) -> list[dict[str, Any]]:
    clauses: list[str] = []
    params: list[Any] = []

    if city and city != "All":
        clauses.append("city = ?")
        params.append(city)

    if property_type and property_type != "All":
        clauses.append("property_type = ?")
        params.append(property_type)

    if search:
        like_term = f"%{search.strip()}%"
        clauses.append(
            "(city LIKE ? OR property_type LIKE ? OR parking LIKE ? OR CAST(bedrooms AS TEXT) LIKE ?)"
        )
        params.extend([like_term, like_term, like_term, like_term])

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""

    sort_map = {
        "newest": "created_at DESC, id DESC",
        "oldest": "created_at ASC, id ASC",
        "price_desc": "predicted_price DESC",
        "price_asc": "predicted_price ASC",
        "area_desc": "area_sqft DESC",
    }
    order_sql = sort_map.get(sort, sort_map["newest"])

    query = f"SELECT * FROM predictions {where_sql} ORDER BY {order_sql}"
    with get_connection() as conn:
        rows = conn.execute(query, params).fetchall()
    return [_row_to_dict(row) for row in rows]


def get_prediction(prediction_id: int) -> Optional[dict[str, Any]]:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM predictions WHERE id = ?", (prediction_id,)
        ).fetchone()
    return _row_to_dict(row) if row else None


def delete_prediction(prediction_id: int) -> bool:
    with get_connection() as conn:
        cursor = conn.execute("DELETE FROM predictions WHERE id = ?", (prediction_id,))
        conn.commit()
        return cursor.rowcount > 0


def get_dashboard_stats() -> dict[str, Any]:
    with get_connection() as conn:
        totals = conn.execute(
            """
            SELECT
                COUNT(*) AS total_predictions,
                AVG(predicted_price) AS avg_price,
                AVG(price_per_sqft) AS avg_price_per_sqft,
                MAX(predicted_price) AS max_price,
                MIN(predicted_price) AS min_price
            FROM predictions
            """
        ).fetchone()

        top_city_row = conn.execute(
            """
            SELECT city, COUNT(*) AS cnt
            FROM predictions
            GROUP BY city
            ORDER BY cnt DESC, city ASC
            LIMIT 1
            """
        ).fetchone()

        recent_rows = conn.execute(
            "SELECT * FROM predictions ORDER BY created_at DESC, id DESC LIMIT 5"
        ).fetchall()

        city_breakdown_rows = conn.execute(
            """
            SELECT city, COUNT(*) AS count, AVG(predicted_price) AS avg_price
            FROM predictions
            GROUP BY city
            ORDER BY count DESC
            """
        ).fetchall()

    return {
        "total_predictions": int(totals["total_predictions"] or 0),
        "avg_predicted_price": round(float(totals["avg_price"] or 0), 0),
        "avg_price_per_sqft": round(float(totals["avg_price_per_sqft"] or 0), 0),
        "max_predicted_price": round(float(totals["max_price"] or 0), 0),
        "min_predicted_price": round(float(totals["min_price"] or 0), 0),
        "top_city": top_city_row["city"] if top_city_row else None,
        "top_city_count": int(top_city_row["cnt"]) if top_city_row else 0,
        "user_city_breakdown": [
            {
                "city": row["city"],
                "count": int(row["count"]),
                "avg_price": round(float(row["avg_price"]), 0),
            }
            for row in city_breakdown_rows
        ],
        "recent_predictions": [_row_to_dict(row) for row in recent_rows],
    }
