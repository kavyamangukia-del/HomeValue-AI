import React from "react";
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Calculator,
  History,
  Building2,
  X,
} from "lucide-react";

const navItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/predict", label: "Predict Price", icon: Calculator },
  { to: "/history", label: "Prediction History", icon: History },
];

export default function Sidebar({ isOpen, onClose, apiOnline, modelR2 }) {
  return (
    <>
      <div
        className={`sidebar-overlay ${isOpen ? "open" : ""}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className={`sidebar ${isOpen ? "open" : ""}`} aria-label="Primary">
        <div className="brand">
          <div className="brand-mark">
            <Building2 size={22} />
          </div>
          <div className="brand-text">
            <strong>HomeValue AI</strong>
            <span>House Price Estimator</span>
          </div>
          {isOpen && (
            <button
              className="mobile-menu-btn"
              onClick={onClose}
              aria-label="Close navigation"
              style={{ marginLeft: "auto" }}
            >
              <X size={18} />
            </button>
          )}
        </div>

        <div className="nav-section-label">Navigation</div>
        <nav className="nav-list">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              className={({ isActive }) =>
                `nav-link ${isActive ? "active" : ""}`
              }
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="model-status-card">
            <div className="status-row">
              <span className={`status-dot ${apiOnline ? "" : "offline"}`} />
              <span>{apiOnline ? "ML Engine Ready" : "Connecting API..."}</span>
            </div>
            <p>
              Random Forest Regression trained on{" "}
              <strong>5,000 synthetic demo rows</strong>
              {modelR2 ? ` · R² ${modelR2}%` : ""}.
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}
