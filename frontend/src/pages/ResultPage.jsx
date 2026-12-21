import React, { useEffect, useState } from "react";
import { Link, useParams, useLocation } from "react-router-dom";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from "recharts";
import {
  CheckCircle2,
  Printer,
  Calculator,
  History,
  ArrowLeft,
  AlertCircle,
} from "lucide-react";
import SyntheticBanner from "../components/SyntheticBanner.jsx";
import { fetchPredictionById } from "../services/api.js";
import {
  formatINR,
  formatINRCompact,
  formatNumber,
  formatDateTime,
} from "../utils/formatters.js";

function CompareTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div
      style={{
        background: "#0f172a",
        color: "#f8fafc",
        padding: "10px 14px",
        borderRadius: 10,
        fontSize: "0.82rem",
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: 3 }}>{item.name}</div>
      <div>{formatINR(item.rate)} / sq ft</div>
    </div>
  );
}

export default function ResultPage({ metadata }) {
  const { id } = useParams();
  const location = useLocation();
  const initialData =
    location.state?.result?.prediction?.id === Number(id)
      ? location.state.result
      : null;

  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(!initialData);
  const [error, setError] = useState("");

  useEffect(() => {
    if (initialData) {
      setData(initialData);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    fetchPredictionById(id)
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || "Could not load this prediction.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, initialData]);

  if (loading) {
    return (
      <div className="loading-state">
        <div className="spinner" />
        <span>Loading valuation report...</span>
      </div>
    );
  }

  if (error || !data?.prediction) {
    return (
      <div className="card">
        <div className="empty-state">
          <div className="empty-icon" style={{ background: "var(--danger-soft)", color: "var(--danger)" }}>
            <AlertCircle size={24} />
          </div>
          <h3>Valuation not found</h3>
          <p>{error || "This prediction may have been deleted from your history."}</p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
            <Link to="/predict" className="btn btn-primary">
              <Calculator size={16} />
              New Prediction
            </Link>
            <Link to="/history" className="btn btn-secondary">
              <History size={16} />
              View History
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const p = data.prediction;
  const cityBench =
    data.city_benchmark ||
    metadata?.city_stats?.find((c) => c.city === p.city) ||
    null;

  const span = Math.max(p.price_max - p.price_min, 1);
  const markerPct = Math.min(Math.max(((p.predicted_price - p.price_min) / span) * 100, 8), 92);

  const compareData = cityBench
    ? [
        { name: "This Property", rate: p.price_per_sqft },
        { name: `${p.city} Demo Avg`, rate: cityBench.avg_price_per_sqft },
      ]
    : [];

  const diffPercent = cityBench
    ? (((p.price_per_sqft - cityBench.avg_price_per_sqft) / cityBench.avg_price_per_sqft) * 100)
    : null;

  const modelMetrics = metadata?.metrics || {};
  const topFactors = (metadata?.feature_importances || []).slice(0, 5);

  return (
    <>
      <div className="page-header no-print">
        <div>
          <Link
            to="/history"
            className="btn btn-ghost btn-sm"
            style={{ paddingLeft: 0, marginBottom: 6 }}
          >
            <ArrowLeft size={15} />
            Back to History
          </Link>
          <h1 className="page-title">Estimated Valuation Report</h1>
          <p className="page-subtitle">
            Prediction #{p.id} · Generated {formatDateTime(p.created_at)}
          </p>
        </div>

        <div className="result-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => window.print()}
          >
            <Printer size={16} />
            Print / Save PDF
          </button>
          <Link to="/predict" className="btn btn-primary">
            <Calculator size={16} />
            Predict Another
          </Link>
        </div>
      </div>

      {/* Hero Valuation Card */}
      <section className="result-hero">
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <span
              className="badge"
              style={{
                background: "rgba(16,185,129,0.22)",
                color: "#6ee7b7",
                border: "1px solid rgba(52,211,153,0.4)",
              }}
            >
              <CheckCircle2 size={13} />
              Saved to SQLite History
            </span>
            <span
              className="badge"
              style={{
                background: "rgba(251,191,36,0.18)",
                color: "#fde68a",
                border: "1px solid rgba(251,191,36,0.35)",
              }}
            >
              Synthetic Demo Estimate
            </span>
          </div>

          <div className="result-price-compact tabular">
            {formatINRCompact(p.predicted_price)}
          </div>
          <div className="result-price-exact tabular">
            Exact Estimate: {formatINR(p.predicted_price)}
          </div>

          <div className="result-meta-pills">
            <span className="result-pill tabular">
              {formatINR(p.price_per_sqft)} / sq ft
            </span>
            <span className="result-pill">
              {p.bedrooms} BHK {p.property_type}
            </span>
            <span className="result-pill">{p.city}</span>
          </div>
        </div>

        <div className="range-card">
          <h3>Estimated Valuation Band</h3>
          <div className="range-track" aria-label="Estimated price range">
            <div className="range-fill" />
            <div
              className="range-marker"
              style={{ left: `${markerPct}%` }}
              title={`Expected: ${formatINR(p.predicted_price)}`}
            />
          </div>
          <div className="range-endpoints">
            <div className="range-endpoint">
              <span>Low (15th pct)</span>
              <strong className="tabular">{formatINRCompact(p.price_min)}</strong>
            </div>
            <div className="range-endpoint" style={{ textAlign: "right" }}>
              <span>High (85th pct)</span>
              <strong className="tabular">{formatINRCompact(p.price_max)}</strong>
            </div>
          </div>
          <p className="range-note">
            Calculated from the spread across all {metadata?.n_estimators || 200}{" "}
            decision trees inside the Random Forest Regressor.
          </p>
        </div>
      </section>

      <SyntheticBanner />

      {/* 7-Feature Spec Summary */}
      <section className="specs-grid" aria-label="Property specifications">
        <div className="spec-chip">
          <span>City</span>
          <strong>{p.city}</strong>
        </div>
        <div className="spec-chip">
          <span>Area</span>
          <strong className="tabular">{formatNumber(p.area_sqft)} sq ft</strong>
        </div>
        <div className="spec-chip">
          <span>Bedrooms</span>
          <strong className="tabular">{p.bedrooms} BHK</strong>
        </div>
        <div className="spec-chip">
          <span>Bathrooms</span>
          <strong className="tabular">{p.bathrooms}</strong>
        </div>
        <div className="spec-chip">
          <span>Type</span>
          <strong>{p.property_type}</strong>
        </div>
        <div className="spec-chip">
          <span>Age</span>
          <strong className="tabular">
            {p.property_age === 0 ? "Brand New" : `${p.property_age} yrs`}
          </strong>
        </div>
        <div className="spec-chip">
          <span>Parking</span>
          <strong>{p.parking}</strong>
        </div>
      </section>

      {/* Comparison & Model Insights */}
      <section className="charts-grid">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Comparison vs. {p.city} Demo Average</h2>
              <p className="card-subtitle">
                Price per sq ft compared with the synthetic dataset average for {p.city}
              </p>
            </div>
            {diffPercent !== null && (
              <span
                className={`badge ${diffPercent >= 0 ? "badge-amber" : "badge-emerald"}`}
              >
                {diffPercent >= 0 ? "+" : ""}
                {diffPercent.toFixed(1)}% vs avg
              </span>
            )}
          </div>
          {compareData.length > 0 ? (
            <div className="chart-wrapper" style={{ height: 240 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={compareData} margin={{ top: 12, right: 20, left: 10, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: "#334155", fontSize: 12, fontWeight: 600 }} />
                  <YAxis
                    tick={{ fill: "#64748b", fontSize: 11 }}
                    tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
                    width={50}
                  />
                  <Tooltip content={<CompareTooltip />} cursor={{ fill: "rgba(15,23,42,0.04)" }} />
                  <Bar dataKey="rate" radius={[10, 10, 0, 0]} maxBarSize={76}>
                    <Cell fill="#059669" />
                    <Cell fill="#1e293b" />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="card-subtitle">City benchmark data is unavailable.</p>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Model Quality & Key Drivers</h2>
              <p className="card-subtitle">
                Random Forest metrics evaluated on unseen test data
              </p>
            </div>
            <span className="badge badge-navy">Viva Reference</span>
          </div>

          <div className="metrics-mini-grid" style={{ marginBottom: 18 }}>
            <div className="metric-mini">
              <span>R² Score</span>
              <strong className="tabular">
                {modelMetrics.r2_score !== undefined ? modelMetrics.r2_score : "—"}
              </strong>
              <small>Variance explained by model</small>
            </div>
            <div className="metric-mini">
              <span>MAE (Avg Error)</span>
              <strong className="tabular">
                {modelMetrics.mae !== undefined ? formatINRCompact(modelMetrics.mae) : "—"}
              </strong>
              <small>Typical rupee difference</small>
            </div>
            <div className="metric-mini">
              <span>RMSE</span>
              <strong className="tabular">
                {modelMetrics.rmse !== undefined ? formatINRCompact(modelMetrics.rmse) : "—"}
              </strong>
              <small>Penalizes larger errors</small>
            </div>
            <div className="metric-mini">
              <span>MAPE</span>
              <strong className="tabular">
                {modelMetrics.mape_percent !== undefined ? `${modelMetrics.mape_percent}%` : "—"}
              </strong>
              <small>Avg. percentage error</small>
            </div>
          </div>

          {topFactors.length > 0 && (
            <div className="importance-list">
              {topFactors.map((item) => (
                <div className="importance-row" key={item.feature}>
                  <div className="importance-label">
                    <span>{item.label}</span>
                    <span className="tabular">{item.importance.toFixed(1)}%</span>
                  </div>
                  <div className="importance-track">
                    <div
                      className="importance-fill"
                      style={{ width: `${Math.max(item.importance, 2)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
