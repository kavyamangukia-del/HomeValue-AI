"""Generate a synthetic Indian housing demonstration dataset (5,000 rows).

IMPORTANT: All records in this dataset are 100% synthetic demonstration data
created for educational/B.Tech project purposes. They do NOT represent actual
real estate listings, transactions, or real-time market prices.
"""

from pathlib import Path
import numpy as np
import pandas as pd

SEED = 42
NUM_ROWS = 5000

# Synthetic illustrative base rates (INR/sq ft) for demonstration only
CITY_BASE_RATE = {
    "Mumbai": 22500,
    "Delhi": 13800,
    "Bengaluru": 11200,
    "Pune": 9400,
    "Hyderabad": 8900,
    "Chennai": 8600,
    "Kolkata": 7300,
    "Ahmedabad": 6900,
    "Surat": 6100,
    "Jaipur": 5700,
}

# Market demand weights for sampling cities naturally
CITY_WEIGHTS = [0.13, 0.12, 0.13, 0.10, 0.10, 0.09, 0.09, 0.09, 0.08, 0.07]

PROPERTY_TYPES = [
    "Apartment",
    "Villa",
    "Independent House",
    "Penthouse",
    "Studio",
]
PROPERTY_TYPE_WEIGHTS = [0.46, 0.14, 0.20, 0.09, 0.11]

PROPERTY_TYPE_MULTIPLIER = {
    "Studio": 0.94,
    "Apartment": 1.00,
    "Independent House": 1.08,
    "Villa": 1.25,
    "Penthouse": 1.38,
}

# Exact parking options requested: Yes / No / None
PARKING_OPTIONS = ["Yes", "No", "None"]
PARKING_WEIGHTS = [0.62, 0.23, 0.15]
PARKING_MULTIPLIER = {
    "Yes": 1.06,
    "No": 1.00,
    "None": 0.97,
}


def sample_property_specs(rng: np.random.Generator, property_type: str):
    """Sample realistic area (sq ft), bedrooms, and bathrooms for a property type."""
    if property_type == "Studio":
        area = int(rng.uniform(300, 680))
        bedrooms = 1
        bathrooms = 1
    elif property_type == "Apartment":
        bedrooms = int(rng.choice([1, 2, 3, 4], p=[0.14, 0.42, 0.34, 0.10]))
        base_area = {1: (480, 760), 2: (820, 1320), 3: (1280, 1950), 4: (1850, 2750)}[bedrooms]
        area = int(rng.uniform(*base_area))
        bathrooms = int(np.clip(bedrooms + rng.choice([-1, 0, 1], p=[0.12, 0.62, 0.26]), 1, 5))
    elif property_type == "Independent House":
        bedrooms = int(rng.choice([2, 3, 4, 5], p=[0.18, 0.40, 0.30, 0.12]))
        base_area = {2: (1050, 1650), 3: (1500, 2350), 4: (2100, 3250), 5: (2800, 4200)}[bedrooms]
        area = int(rng.uniform(*base_area))
        bathrooms = int(np.clip(bedrooms + rng.choice([0, 1], p=[0.55, 0.45]), 2, 6))
    elif property_type == "Villa":
        bedrooms = int(rng.choice([3, 4, 5, 6], p=[0.24, 0.42, 0.24, 0.10]))
        base_area = {3: (1850, 2700), 4: (2550, 3850), 5: (3400, 4950), 6: (4300, 6200)}[bedrooms]
        area = int(rng.uniform(*base_area))
        bathrooms = int(np.clip(bedrooms + rng.choice([0, 1], p=[0.42, 0.58]), 3, 6))
    else:  # Penthouse
        bedrooms = int(rng.choice([3, 4, 5], p=[0.35, 0.45, 0.20]))
        base_area = {3: (1700, 2500), 4: (2400, 3600), 5: (3300, 4800)}[bedrooms]
        area = int(rng.uniform(*base_area))
        bathrooms = int(np.clip(bedrooms + rng.choice([0, 1], p=[0.45, 0.55]), 3, 6))

    # Round area to nearest 10 sq ft for cleaner records
    area = int(round(area / 10.0) * 10)
    return area, bedrooms, bathrooms


def calculate_price(
    rng: np.random.Generator,
    city: str,
    area_sqft: int,
    bedrooms: int,
    bathrooms: int,
    property_type: str,
    property_age: int,
    parking: str,
) -> int:
    """Compute a realistic simulated Indian house price in INR."""
    base_rate = CITY_BASE_RATE[city]

    # Mild non-linear economy of scale (very large homes slightly lower rate/sq ft)
    scale_factor = float(np.clip(1.06 - (area_sqft - 800) / 28000.0, 0.88, 1.07))

    # Property type & parking multipliers
    type_mult = PROPERTY_TYPE_MULTIPLIER[property_type]
    park_mult = PARKING_MULTIPLIER[parking]

    # Depreciation by age (new construction gets slight premium)
    if property_age <= 1:
        age_mult = 1.04
    else:
        age_mult = float(np.clip(1.0 - 0.009 * property_age, 0.64, 1.0))

    core_value = area_sqft * base_rate * scale_factor * type_mult * park_mult * age_mult

    # Modest utility premiums for bedrooms & bathrooms scaled by city tier
    city_tier_factor = base_rate / 10000.0
    room_bonus = (bedrooms * 110_000 + bathrooms * 95_000) * city_tier_factor

    # Market variance (realistic ~±5.5% listing noise)
    noise = float(np.clip(rng.normal(1.0, 0.055), 0.85, 1.16))

    raw_price = (core_value + room_bonus) * noise
    # Round to nearest ₹10,000
    rounded_price = int(round(max(raw_price, 950_000) / 10_000.0) * 10_000)
    return rounded_price


def generate_dataset(output_path: Path, num_rows: int = NUM_ROWS) -> pd.DataFrame:
    rng = np.random.default_rng(SEED)
    cities = list(CITY_BASE_RATE.keys())

    rows = []
    for _ in range(num_rows):
        city = str(rng.choice(cities, p=CITY_WEIGHTS))
        property_type = str(rng.choice(PROPERTY_TYPES, p=PROPERTY_TYPE_WEIGHTS))
        area_sqft, bedrooms, bathrooms = sample_property_specs(rng, property_type)

        # Realistic age distribution skewed toward newer/mid-age homes
        property_age = int(np.clip(rng.gamma(shape=2.0, scale=4.5), 0, 40))
        parking = str(rng.choice(PARKING_OPTIONS, p=PARKING_WEIGHTS))

        price = calculate_price(
            rng, city, area_sqft, bedrooms, bathrooms, property_type, property_age, parking
        )

        rows.append(
            {
                "city": city,
                "area_sqft": area_sqft,
                "bedrooms": bedrooms,
                "bathrooms": bathrooms,
                "property_type": property_type,
                "property_age": property_age,
                "parking": parking,
                "price": price,
            }
        )

    df = pd.DataFrame(rows)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(output_path, index=False)
    return df


if __name__ == "__main__":
    csv_path = Path(__file__).resolve().parent / "indian_housing.csv"
    dataset = generate_dataset(csv_path)
    print(f"Generated {len(dataset)} rows -> {csv_path}")
    print(dataset.head(5).to_string(index=False))
    print("\nAverage price per sq ft by city (INR):")
    rates = (dataset["price"] / dataset["area_sqft"]).groupby(dataset["city"]).mean().sort_values(ascending=False)
    for city, rate in rates.items():
        print(f"  {city:12s}: Rs {rate:,.0f}/sq ft")
