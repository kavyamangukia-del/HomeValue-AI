import React, { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Search,
  Download,
  Trash2,
  Eye,
  Calculator,
  History as HistoryIcon,
  AlertCircle,
} from "lucide-react";
import SyntheticBanner from "../components/SyntheticBanner.jsx";
import { fetchPredictions, deletePrediction } from "../services/api.js";
import {
  formatINR,
  formatINRCompact,
  formatNumber,
  formatDateTime,
  exportPredictionsCSV,
} from "../utils/formatters.js";

const DEFAULT_CITIES = [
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
];

const DEFAULT_TYPES = [
  "Apartment",
  "Villa",
  "Independent House",
  "Penthouse",
  "Studio",
];

export default function HistoryPage({ metadata }) {
  const [predictions, setPredictions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [city, setCity] = useState("All");
  const [propertyType, setPropertyType] = useState("All");
  const [sort, setSort] = useState("newest");
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const cities = metadata?.options?.cities?.length
    ? metadata.options.cities
    : DEFAULT_CITIES;
  const propertyTypes = metadata?.options?.property_types?.length
    ? metadata.options.property_types
    : DEFAULT_TYPES;

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchPredictions({ city, propertyType, search, sort });
      setPredictions(data.predictions || []);
      setError("");
    } catch (err) {
      setError(err.message || "Could not load prediction history.");
    } finally {
      setLoading(false);
    }
  }, [city, propertyType, search, sort]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadHistory();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadHistory]);

  const handleDelete = async (id) => {
    setDeletingId(id);
    try {
      await deletePrediction(id);
      setPredictions((prev) => prev.filter((item) => item.id !== id));
      setConfirmDeleteId(null);
    } catch (err) {
      setError(err.message || "Failed to delete prediction.");
    } finally {
      setDeletingId(null);
    }
  };

  const resetFilters = () => {
    setSearch("");
    setCity("All");
    setPropertyType("All");
    setSort("newest");
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Prediction History</h1>
          <p className="page-subtitle">
            Browse, search, filter, export, or revisit every valuation stored in SQLite.
          </p>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={predictions.length === 0}
            onClick={() => exportPredictionsCSV(predictions)}
          >
            <Download size={16} />
            Export CSV
          </button>
          <Link to="/predict" className="btn btn-primary">
            <Calculator size={16} />
            New Prediction
          </Link>
        </div>
      </div>

      <SyntheticBanner compact />

      {error && (
        <div className="error-banner" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{error}</span>
        </div>
      )}

      {/* Filter Bar */}
      <section className="card" style={{ padding: 18 }}>
        <div className="filters-bar">
          <div className="search-box">
            <Search size={16} />
            <input
              type="text"
              className="input"
              placeholder="Search city, type, BHK, parking..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="select"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            aria-label="Filter by city"
          >
            <option value="All">All Cities</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            className="select"
            value={propertyType}
            onChange={(e) => setPropertyType(e.target.value)}
            aria-label="Filter by property type"
          >
            <option value="All">All Property Types</option>
            {propertyTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            className="select"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort predictions"
          >
            <option value="newest">Sort: Newest First</option>
            <option value="oldest">Sort: Oldest First</option>
            <option value="price_desc">Sort: Highest Price</option>
            <option value="price_asc">Sort: Lowest Price</option>
            <option value="area_desc">Sort: Largest Area</option>
          </select>
        </div>
      </section>

      {/* Results Table */}
      <section className="card" style={{ padding: 0, overflow: "hidden" }}>
        <div
          style={{
            padding: "16px 22px",
            borderBottom: "1px solid var(--border)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 10,
          }}
        >
          <span style={{ fontSize: "0.86rem", fontWeight: 700, color: "var(--ink)" }}>
            {loading
              ? "Loading records..."
              : `${predictions.length} record${predictions.length === 1 ? "" : "s"} found`}
          </span>
          {(search || city !== "All" || propertyType !== "All") && (
            <button className="btn btn-ghost btn-sm" onClick={resetFilters}>
              Clear filters
            </button>
          )}
        </div>

        {loading ? (
          <div className="loading-state">
            <div className="spinner" />
            <span>Loading prediction history...</span>
          </div>
        ) : predictions.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              <HistoryIcon size={24} />
            </div>
            <h3>No matching predictions</h3>
            <p>
              {search || city !== "All" || propertyType !== "All"
                ? "Try clearing your search or filters to see all saved valuations."
                : "Make your first house price prediction and it will appear here automatically."}
            </p>
            <Link to="/predict" className="btn btn-primary">
              <Calculator size={16} />
              Predict House Price
            </Link>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Property & City</th>
                  <th>Area</th>
                  <th>Specs</th>
                  <th>Age</th>
                  <th>Parking</th>
                  <th>Estimated Price</th>
                  <th>Rate / sq ft</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {predictions.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <div className="cell-primary">
                        {row.city} · {row.property_type}
                      </div>
                      <div className="cell-secondary">
                        #{row.id} · {formatDateTime(row.created_at)}
                      </div>
                    </td>
                    <td className="tabular">{formatNumber(row.area_sqft)} sq ft</td>
                    <td className="tabular">
                      {row.bedrooms} BHK · {row.bathrooms} Bath
                    </td>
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
                      <div
                        className="cell-primary tabular"
                        style={{ color: "var(--emerald-dark)" }}
                      >
                        {formatINRCompact(row.predicted_price)}
                      </div>
                      <div className="cell-secondary tabular">
                        {formatINR(row.predicted_price)}
                      </div>
                    </td>
                    <td className="tabular">{formatINR(row.price_per_sqft)}</td>
                    <td>
                      <div className="row-actions">
                        <Link
                          to={`/result/${row.id}`}
                          className="btn btn-secondary btn-sm"
                          title="View valuation report"
                        >
                          <Eye size={14} />
                          View
                        </Link>
                        {confirmDeleteId === row.id ? (
                          <>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              disabled={deletingId === row.id}
                              onClick={() => handleDelete(row.id)}
                            >
                              {deletingId === row.id ? "..." : "Confirm"}
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-sm"
                            title="Delete prediction"
                            onClick={() => setConfirmDeleteId(row.id)}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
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
