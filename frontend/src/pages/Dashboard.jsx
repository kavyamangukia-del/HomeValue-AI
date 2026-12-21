import React, { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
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
  Calculator,
  TrendingUp,
  IndianRupee,
  MapPin,
  BrainCircuit,
  ArrowRight,
  AlertCircle,
  History,
  RefreshCw,
} from "lucide-react";
import KpiCard from "../components/KpiCard.jsx";
import SyntheticBanner from "../components/SyntheticBanner.jsx";
import { fetchStats } from "../services/api.js";
import {
  formatINR,
  formatINRCompact,
  formatNumber,
  formatDateTime,
} from "../utils/formatters.js";

function CityTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div
      style={{
        background: "#0f172a",
        color: "#f8fafc",
        padding: "10px 14px",
        borderRadius: 10,
        fontSize: "0.8rem",
        boxShadow: "0 10px 25px rgba(15,23,42,0.25)",
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: 4 }}>{item.city}</div>
      <div>Avg Rate: {formatINR(item.avg_price_per_sqft)} / sq ft</div>
      <div style={{ color: "#94a3b8" }}>
        Avg Price: {formatINRCompact(item.avg_price)} ({item.sample_count} demo rows)
      </div>
    </div>
  );
}

export default function Dashboard({ metadata, metaError, onRetry }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadStats = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchStats();
      setStats(data);
      setError("");
    } catch (err) {
      setError(err.message || "Failed to load dashboard statistics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const cityStats = metadata?.city_stats || [];
  const featureImportances = metadata?.feature_importances || [];
  const modelMetrics = stats?.model_metrics || metadata?.metrics || {};
  const recent = stats?.recent_predictions || [];

  return (
    <>
      {/* Hero Banner */}
      <section className="hero-banner">
        <div className="hero-content">
          <div className="hero-eyebrow">
            <BrainCircuit size={14} />
            Random Forest Regression · 10 Indian Cities
          </div>
          <h1>Smart House Price Estimates in Indian Rupees</h1>
          <p>
            Analyze property area, bedrooms, bathrooms, property type, age, and
            parking availability with HomeValue AI. Every estimate is saved to
            SQLite so you can compare and revisit valuations anytime.
          </p>
        </div>
        <div className="hero-actions">
          <Link to="/predict" className="btn btn-primary btn-lg">
            <Calculator size={18} />
            Predict House Price
          </Link>
          <Link to="/history" className="btn hero-btn-ghost btn-lg">
            <History size={18} />
            View History
          </Link>
        </div>
      </section>

      <SyntheticBanner />

      {(metaError || error) && (
        <div className="error-banner" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <div style={{ flex: 1 }}>
            <strong>Backend Connection Issue:</strong> {metaError || error}
          </div>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => {
              onRetry?.();
              loadStats();
            }}
          >
            <RefreshCw size={14} />
            Retry
          </button>
        </div>
      )}

      {/* KPI Row */}
      <section className="kpi-grid">
        <KpiCard
          label="Total Predictions"
          value={loading ? "—" : formatNumber(stats?.total_predictions || 0)}
          helper="Saved in SQLite history"
          icon={TrendingUp}
          tone="emerald"
        />
        <KpiCard
          label="Avg. Estimated Price"
          value={
            loading
              ? "—"
              : stats?.total_predictions > 0
              ? formatINRCompact(stats.avg_predicted_price)
              : "₹0"
          }
          helper={
            stats?.total_predictions > 0
              ? `${formatINR(stats.avg_price_per_sqft)} / sq ft avg`
              : "Run a prediction to compute"
          }
          icon={IndianRupee}
        />
        <KpiCard
          label="Model Accuracy (R²)"
          value={
            modelMetrics.r2_percent !== undefined
              ? `${modelMetrics.r2_percent}%`
              : "—"
          }
          helper={
            modelMetrics.mape_percent !== undefined
              ? `MAPE ${modelMetrics.mape_percent}% · ${metadata?.n_estimators || 200} trees`
              : "Random Forest Regression"
          }
          icon={BrainCircuit}
          tone="emerald"
        />
        <KpiCard
          label="Most Searched City"
          value={stats?.top_city || "None yet"}
          helper={
            stats?.top_city
              ? `${stats.top_city_count} valuation${stats.top_city_count === 1 ? "" : "s"} made`
              : "10 cities supported"
          }
          icon={MapPin}
          tone="amber"
        />
      </section>

      {/* Analytics Charts */}
      <section className="charts-grid">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">City Baseline Rates (₹ / sq ft)</h2>
              <p className="card-subtitle">
                Synthetic demonstration averages across the 10 supported Indian cities
              </p>
            </div>
            <span className="badge badge-amber">Synthetic Avg</span>
          </div>
          {cityStats.length > 0 ? (
            <div className="chart-wrapper">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={cityStats}
                  margin={{ top: 8, right: 10, left: 6, bottom: 28 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="city"
                    tick={{ fill: "#475569", fontSize: 11, fontWeight: 600 }}
                    angle={-28}
                    textAnchor="end"
                    interval={0}
                    height={52}
                  />
                  <YAxis
                    tick={{ fill: "#64748b", fontSize: 11 }}
                    tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
                    width={48}
                  />
                  <Tooltip content={<CityTooltip />} cursor={{ fill: "rgba(15,23,42,0.04)" }} />
                  <Bar dataKey="avg_price_per_sqft" radius={[8, 8, 0, 0]} maxBarSize={42}>
                    {cityStats.map((entry, idx) => (
                      <Cell
                        key={entry.city}
                        fill={idx === 0 ? "#059669" : idx < 3 ? "#0f766e" : "#1e293b"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="loading-state">
              <div className="spinner" />
              <span>Loading city benchmarks...</span>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Model Feature Importance</h2>
              <p className="card-subtitle">
                How strongly each input drives Random Forest predictions
              </p>
            </div>
            <span className="badge badge-emerald">ML Insight</span>
          </div>
          {featureImportances.length > 0 ? (
            <div className="importance-list">
              {featureImportances.map((item) => (
                <div className="importance-row" key={item.feature}>
                  <div className="importance-label">
                    <span>{item.label}</span>
                    <span className="tabular">{item.importance.toFixed(2)}%</span>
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
          ) : (
            <div className="loading-state">
              <div className="spinner" />
              <span>Loading feature weights...</span>
            </div>
          )}
        </div>
      </section>

      {/* Recent Predictions */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Recent Predictions</h2>
            <p className="card-subtitle">
              Your latest 5 house price estimates saved in SQLite
            </p>
          </div>
          {recent.length > 0 && (
            <Link to="/history" className="btn btn-secondary btn-sm">
              View All
              <ArrowRight size={14} />
            </Link>
          )}
        </div>

        {loading ? (
          <div className="loading-state">
            <div className="spinner" />
            <span>Loading recent predictions...</span>
          </div>
        ) : recent.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              <Calculator size={24} />
            </div>
            <h3>No predictions yet</h3>
            <p>
              Enter your first property's city, area, rooms, type, age, and
              parking status to generate an estimated value in Indian Rupees.
            </p>
            <Link to="/predict" className="btn btn-primary">
              Make Your First Prediction
              <ArrowRight size={16} />
            </Link>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Property</th>
                  <th>Area</th>
                  <th>Age</th>
                  <th>Parking</th>
                  <th>Estimated Price</th>
                  <th>Rate / sq ft</th>
                  <th style={{ textAlign: "right" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <div className="cell-primary">
                        {row.bedrooms} BHK {row.property_type}
                      </div>
                      <div className="cell-secondary">
                        {row.city} · {formatDateTime(row.created_at)}
                      </div>
                    </td>
                    <td className="tabular">{formatNumber(row.area_sqft)} sq ft</td>
                    <td className="tabular">
                      {row.property_age === 0 ? "New" : `${row.property_age} yrs`}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          row.parking === "Yes"
                            ? "badge-emerald"
                            : row.parking === "No"
                            ? "badge-neutral"
                            : "badge-amber"
                        }`}
                      >
                        {row.parking}
                      </span>
                    </td>
                    <td>
                      <div className="cell-primary tabular" style={{ color: "var(--emerald-dark)" }}>
                        {formatINRCompact(row.predicted_price)}
                      </div>
                      <div className="cell-secondary tabular">
                        {formatINR(row.predicted_price)}
                      </div>
                    </td>
                    <td className="tabular">{formatINR(row.price_per_sqft)}</td>
                    <td style={{ textAlign: "right" }}>
                      <Link
                        to={`/result/${row.id}`}
                        className="btn btn-secondary btn-sm"
                      >
                        View Result
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
