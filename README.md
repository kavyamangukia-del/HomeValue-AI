# HomeValue AI — House Price Prediction Website

A full-stack B.Tech CSE project that estimates house prices in **Indian Rupees (INR)** using **Random Forest Regression**, served through a **Python Flask** REST API with **SQLite** history storage and a modern **React + Vite** dashboard styled in clean plain CSS.

> **Synthetic Data Disclaimer:** The training dataset (`backend/data/indian_housing.csv`, 5,000 rows) is **100% synthetic demonstration data** generated for educational purposes. All predictions, rates per sq ft, and city averages are illustrative only and do **not** represent actual real estate listings, transactions, or current market prices.

---

## Tech Stack

- **Frontend:** React 18, Vite, React Router, Recharts, Lucide Icons, Plain CSS (CSS variables)
- **Backend:** Python 3.13, Flask, Flask-CORS
- **Machine Learning:** Scikit-learn (`ColumnTransformer`, `OneHotEncoder`, `RandomForestRegressor`), Pandas, NumPy, Joblib
- **Database:** SQLite (`backend/homevalue.db`)

---

## Features

- **7 Input Features:**
  1. City (`Mumbai`, `Delhi`, `Bengaluru`, `Hyderabad`, `Pune`, `Chennai`, `Kolkata`, `Ahmedabad`, `Surat`, `Jaipur`)
  2. Property Area (sq ft)
  3. Bedrooms (BHK)
  4. Bathrooms
  5. Property Type (`Apartment`, `Villa`, `Independent House`, `Penthouse`, `Studio`)
  6. Property Age (years)
  7. Parking Availability (`Yes`, `No`, `None`)
- **Dashboard:** KPI cards (Total Predictions, Avg. Estimated Price, Model R², Most Searched City), City Baseline Rate chart, Feature Importance breakdown, and Recent Predictions table.
- **Prediction Form:** Interactive sliders/steppers, visual property type cards, inline validation, and a live sticky Property Summary preview card.
- **Result Page:** Estimated value in Lakhs/Crores + exact INR format, Low–High valuation band calculated from all 200 individual Random Forest trees, city benchmark comparison chart, viva-friendly ML metrics (`R²`, `MAE`, `RMSE`, `MAPE`), and Print/Save as PDF support.
- **Prediction History:** Search, filter by City & Property Type, sort, revisit Result Page, safe inline delete confirmation, and Export CSV.

---

## Folder Structure

```text
HomeValue-AI/
├── backend/
│   ├── data/
│   │   ├── generate_dataset.py     # Generates 5,000 synthetic demo rows
│   │   └── indian_housing.csv      # Generated CSV dataset
│   ├── model/
│   │   ├── house_price_model.pkl   # Saved Scikit-learn Pipeline
│   │   └── model_metrics.json      # R², MAE, RMSE, MAPE, feature importances & city stats
│   ├── database.py                 # SQLite schema & CRUD helpers
│   ├── train_model.py              # Trains, evaluates, and saves Random Forest model
│   ├── app.py                      # Flask REST API (port 5000)
│   └── requirements.txt
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js              # Proxies /api -> http://127.0.0.1:5000
    └── src/
        ├── index.css               # Plain CSS design system with variables
        ├── main.jsx
        ├── App.jsx
        ├── services/api.js
        ├── utils/formatters.js     # INR / Lakhs / Crores / CSV export helpers
        ├── components/
        │   ├── Sidebar.jsx
        │   ├── KpiCard.jsx
        │   └── SyntheticBanner.jsx
        └── pages/
            ├── Dashboard.jsx
            ├── PredictForm.jsx
            ├── ResultPage.jsx
            └── HistoryPage.jsx
```

---

## How to Run Locally

### 1. Start the Flask Backend (Terminal 1)

```bash
cd backend
source .venv/bin/activate
python app.py
```

Flask starts at `http://127.0.0.1:5000`.

### 2. Start the React + Vite Frontend (Terminal 2)

```bash
cd frontend
npm install   # first time only
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## REST API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Check server & ML model status |
| `GET` | `/api/metadata` | Supported options, model metrics, feature importances & city benchmarks |
| `POST` | `/api/predict` | Validate inputs, predict price & range, store in SQLite |
| `GET` | `/api/predictions` | List saved history (supports `city`, `property_type`, `search`, `sort`) |
| `GET` | `/api/predictions/<id>` | Get one prediction for the Result Page |
| `DELETE` | `/api/predictions/<id>` | Delete a prediction record |
| `GET` | `/api/stats` | Dashboard KPIs & recent 5 predictions |

---

## Retraining the Model (Optional)

```bash
cd backend
source .venv/bin/activate
python data/generate_dataset.py
python train_model.py
```

> Note: `train_model.py` uses `keep_default_na=False, na_values=[""]` when reading `indian_housing.csv` so that the literal `"None"` parking category is preserved rather than treated as a missing value.
