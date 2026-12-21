import React, { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  Home,
  Castle,
  Crown,
  DoorOpen,
  Sparkles,
  AlertCircle,
  MapPin,
} from "lucide-react";
import SyntheticBanner from "../components/SyntheticBanner.jsx";
import { submitPrediction } from "../services/api.js";
import { formatINR, formatNumber } from "../utils/formatters.js";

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

const PROPERTY_TYPE_META = [
  { name: "Apartment", icon: Building2 },
  { name: "Villa", icon: Castle },
  { name: "Independent House", icon: Home },
  { name: "Penthouse", icon: Crown },
  { name: "Studio", icon: DoorOpen },
];

const PARKING_META = [
  { value: "Yes", title: "Yes", desc: "Dedicated parking" },
  { value: "No", title: "No", desc: "No dedicated slot" },
  { value: "None", title: "None", desc: "No parking provision" },
];

export default function PredictForm({ metadata, metaError }) {
  const navigate = useNavigate();

  const cities = metadata?.options?.cities?.length
    ? metadata.options.cities
    : DEFAULT_CITIES;

  const [form, setForm] = useState({
    city: "Bengaluru",
    property_type: "Apartment",
    area_sqft: 1250,
    bedrooms: 2,
    bathrooms: 2,
    property_age: 4,
    parking: "Yes",
  });

  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const selectedCityStat = useMemo(() => {
    return metadata?.city_stats?.find((c) => c.city === form.city) || null;
  }, [metadata, form.city]);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => ({ ...prev, [key]: "" }));
    setSubmitError("");
  };

  const validate = () => {
    const errs = {};
    const area = Number(form.area_sqft);
    if (!area || Number.isNaN(area) || area < 250 || area > 15000) {
      errs.area_sqft = "Please enter an area between 250 and 15,000 sq ft.";
    }
    const age = Number(form.property_age);
    if (Number.isNaN(age) || age < 0 || age > 50) {
      errs.property_age = "Property age must be between 0 and 50 years.";
    }
    if (form.bathrooms > form.bedrooms + 3) {
      errs.bathrooms = "Bathrooms seem too high for the selected bedroom count.";
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setSubmitError("");
    try {
      const result = await submitPrediction({
        city: form.city,
        property_type: form.property_type,
        area_sqft: Number(form.area_sqft),
        bedrooms: Number(form.bedrooms),
        bathrooms: Number(form.bathrooms),
        property_age: Number(form.property_age),
        parking: form.parking,
      });
      navigate(`/result/${result.prediction.id}`, { state: { result } });
    } catch (err) {
      setSubmitError(err.message || "Prediction failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Predict House Price</h1>
          <p className="page-subtitle">
            Enter 7 property details to compute an estimated valuation in Indian
            Rupees using Random Forest Regression.
          </p>
        </div>
        <span className="badge badge-emerald">7 Input Features</span>
      </div>

      <SyntheticBanner compact />

      {(metaError || submitError) && (
        <div className="error-banner" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{submitError || metaError}</span>
        </div>
      )}

      <form className="predict-layout" onSubmit={handleSubmit} noValidate>
        <div className="form-stack">
          {/* Section 1: Location & Property Type */}
          <div className="card">
            <div className="form-section-heading">
              <div className="step-pill">1</div>
              <div>
                <h2 className="card-title">Location & Property Type</h2>
                <p className="card-subtitle">
                  City and home category have a strong impact on valuations
                </p>
              </div>
            </div>

            <div className="field" style={{ marginBottom: 20 }}>
              <label className="field-label" htmlFor="city">
                City
              </label>
              <select
                id="city"
                className="select"
                value={form.city}
                onChange={(e) => updateField("city", e.target.value)}
              >
                {cities.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <span className="field-label">Property Type</span>
              <div className="type-grid">
                {PROPERTY_TYPE_META.map(({ name, icon: Icon }) => (
                  <button
                    key={name}
                    type="button"
                    className={`type-card ${form.property_type === name ? "selected" : ""}`}
                    onClick={() => updateField("property_type", name)}
                  >
                    <Icon size={20} />
                    <span>{name}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Section 2: Space & Layout */}
          <div className="card">
            <div className="form-section-heading">
              <div className="step-pill">2</div>
              <div>
                <h2 className="card-title">Space & Layout</h2>
                <p className="card-subtitle">
                  Specify built-up area along with bedroom and bathroom counts
                </p>
              </div>
            </div>

            <div className="field" style={{ marginBottom: 22 }}>
              <div className="field-label-row">
                <label className="field-label" htmlFor="area_sqft">
                  Property Area (sq ft)
                </label>
                <span className="field-value-pill tabular">
                  {formatNumber(form.area_sqft || 0)} sq ft
                </span>
              </div>
              <input
                id="area_sqft"
                type="number"
                min={250}
                max={15000}
                step={10}
                className={`input tabular ${fieldErrors.area_sqft ? "has-error" : ""}`}
                value={form.area_sqft}
                onChange={(e) => updateField("area_sqft", e.target.value)}
              />
              <input
                type="range"
                min={300}
                max={6500}
                step={50}
                className="range-slider"
                value={Math.min(Math.max(Number(form.area_sqft) || 300, 300), 6500)}
                onChange={(e) => updateField("area_sqft", Number(e.target.value))}
                aria-label="Property area slider"
              />
              <div className="slider-labels">
                <span>300 sq ft</span>
                <span>3,500 sq ft</span>
                <span>6,500+ sq ft (type up to 15,000)</span>
              </div>
              {fieldErrors.area_sqft && (
                <span className="field-error">{fieldErrors.area_sqft}</span>
              )}
            </div>

            <div className="form-grid-2">
              <div className="field">
                <span className="field-label">Bedrooms (BHK)</span>
                <div className="stepper">
                  <button
                    type="button"
                    className="stepper-btn"
                    onClick={() =>
                      updateField("bedrooms", Math.max(1, form.bedrooms - 1))
                    }
                    disabled={form.bedrooms <= 1}
                    aria-label="Decrease bedrooms"
                  >
                    −
                  </button>
                  <span className="stepper-value tabular">
                    {form.bedrooms} BHK
                  </span>
                  <button
                    type="button"
                    className="stepper-btn"
                    onClick={() =>
                      updateField("bedrooms", Math.min(6, form.bedrooms + 1))
                    }
                    disabled={form.bedrooms >= 6}
                    aria-label="Increase bedrooms"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="field">
                <span className="field-label">Bathrooms</span>
                <div className="stepper">
                  <button
                    type="button"
                    className="stepper-btn"
                    onClick={() =>
                      updateField("bathrooms", Math.max(1, form.bathrooms - 1))
                    }
                    disabled={form.bathrooms <= 1}
                    aria-label="Decrease bathrooms"
                  >
                    −
                  </button>
                  <span className="stepper-value tabular">
                    {form.bathrooms} {form.bathrooms === 1 ? "Bath" : "Baths"}
                  </span>
                  <button
                    type="button"
                    className="stepper-btn"
                    onClick={() =>
                      updateField("bathrooms", Math.min(6, form.bathrooms + 1))
                    }
                    disabled={form.bathrooms >= 6}
                    aria-label="Increase bathrooms"
                  >
                    +
                  </button>
                </div>
                {fieldErrors.bathrooms && (
                  <span className="field-error">{fieldErrors.bathrooms}</span>
                )}
              </div>
            </div>
          </div>

          {/* Section 3: Condition & Parking */}
          <div className="card">
            <div className="form-section-heading">
              <div className="step-pill">3</div>
              <div>
                <h2 className="card-title">Age & Parking Availability</h2>
                <p className="card-subtitle">
                  Newer homes and dedicated parking generally attract higher estimates
                </p>
              </div>
            </div>

            <div className="field" style={{ marginBottom: 22 }}>
              <div className="field-label-row">
                <label className="field-label" htmlFor="property_age">
                  Property Age (years)
                </label>
                <span className="field-value-pill tabular">
                  {Number(form.property_age) === 0
                    ? "Brand New"
                    : `${form.property_age} ${Number(form.property_age) === 1 ? "Year" : "Years"}`}
                </span>
              </div>
              <input
                id="property_age"
                type="number"
                min={0}
                max={50}
                className={`input tabular ${fieldErrors.property_age ? "has-error" : ""}`}
                value={form.property_age}
                onChange={(e) => updateField("property_age", e.target.value)}
              />
              <input
                type="range"
                min={0}
                max={40}
                step={1}
                className="range-slider"
                value={Math.min(Math.max(Number(form.property_age) || 0, 0), 40)}
                onChange={(e) => updateField("property_age", Number(e.target.value))}
                aria-label="Property age slider"
              />
              <div className="slider-labels">
                <span>0 (New)</span>
                <span>20 yrs</span>
                <span>40+ yrs (up to 50)</span>
              </div>
              {fieldErrors.property_age && (
                <span className="field-error">{fieldErrors.property_age}</span>
              )}
            </div>

            <div className="field">
              <span className="field-label">Parking Availability</span>
              <div className="parking-grid">
                {PARKING_META.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`parking-option ${form.parking === opt.value ? "selected" : ""}`}
                    onClick={() => updateField("parking", opt.value)}
                  >
                    <strong>{opt.title}</strong>
                    <span>{opt.desc}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Sticky Live Summary */}
        <aside className="summary-sticky">
          <div className="summary-card">
            <div className="summary-header">
              <h3>Property Summary</h3>
              <span className="badge badge-emerald" style={{ background: "rgba(16,185,129,0.2)", color: "#6ee7b7", borderColor: "rgba(52,211,153,0.35)" }}>
                <MapPin size={12} />
                {form.city}
              </span>
            </div>

            <div className="summary-rows">
              <div className="summary-row">
                <span>Property Type</span>
                <strong>{form.property_type}</strong>
              </div>
              <div className="summary-row">
                <span>Built-up Area</span>
                <strong className="tabular">{formatNumber(form.area_sqft || 0)} sq ft</strong>
              </div>
              <div className="summary-row">
                <span>Configuration</span>
                <strong className="tabular">
                  {form.bedrooms} BHK · {form.bathrooms} Bath
                </strong>
              </div>
              <div className="summary-row">
                <span>Property Age</span>
                <strong className="tabular">
                  {Number(form.property_age) === 0
                    ? "New Construction"
                    : `${form.property_age} years`}
                </strong>
              </div>
              <div className="summary-row">
                <span>Parking</span>
                <strong>{form.parking}</strong>
              </div>
            </div>

            {selectedCityStat && (
              <div className="summary-benchmark">
                <div className="summary-benchmark-label">
                  {form.city} Synthetic Demo Avg.
                </div>
                <div className="summary-benchmark-val tabular">
                  {formatINR(selectedCityStat.avg_price_per_sqft)} / sq ft
                </div>
                <p>
                  Computed from {selectedCityStat.sample_count} simulated rows
                  (educational reference only).
                </p>
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary btn-lg btn-full"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <span className="spinner spinner-sm" />
                  Estimating Value...
                </>
              ) : (
                <>
                  <Sparkles size={18} />
                  Estimate Property Value
                </>
              )}
            </button>
          </div>
        </aside>
      </form>
    </>
  );
}
