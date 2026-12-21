import React, { useEffect, useState, useCallback } from "react";
import { Routes, Route, Link, useLocation } from "react-router-dom";
import { Menu, Building2 } from "lucide-react";
import Sidebar from "./components/Sidebar.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import PredictForm from "./pages/PredictForm.jsx";
import ResultPage from "./pages/ResultPage.jsx";
import HistoryPage from "./pages/HistoryPage.jsx";
import { fetchHealth, fetchMetadata } from "./services/api.js";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  return null;
}

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [apiOnline, setApiOnline] = useState(false);
  const [metadata, setMetadata] = useState(null);
  const [metaError, setMetaError] = useState("");

  const loadMetadata = useCallback(async () => {
    try {
      const [health, meta] = await Promise.all([fetchHealth(), fetchMetadata()]);
      setApiOnline(Boolean(health?.model_loaded));
      setMetadata(meta);
      setMetaError("");
    } catch (err) {
      setApiOnline(false);
      setMetaError(
        err.message ||
          "Could not connect to the Flask API. Make sure backend/app.py is running on port 5000."
      );
    }
  }, []);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  return (
    <div className="app-shell">
      <ScrollToTop />
      {/* Mobile Top Bar */}
      <header className="mobile-topbar">
        <Link to="/" style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div className="brand-mark" style={{ width: 34, height: 34, borderRadius: 10 }}>
            <Building2 size={18} />
          </div>
          <strong style={{ fontSize: "0.98rem", letterSpacing: "-0.02em" }}>
            HomeValue AI
          </strong>
        </Link>
        <button
          className="mobile-menu-btn"
          onClick={() => setSidebarOpen(true)}
          aria-label="Open navigation"
        >
          <Menu size={20} />
        </button>
      </header>

      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        apiOnline={apiOnline}
        modelR2={metadata?.metrics?.r2_percent}
      />

      <main className="main-content">
        <div className="page-container">
          <Routes>
            <Route
              path="/"
              element={
                <Dashboard
                  metadata={metadata}
                  metaError={metaError}
                  onRetry={loadMetadata}
                />
              }
            />
            <Route
              path="/predict"
              element={<PredictForm metadata={metadata} metaError={metaError} />}
            />
            <Route
              path="/result/:id"
              element={<ResultPage metadata={metadata} />}
            />
            <Route
              path="/history"
              element={<HistoryPage metadata={metadata} />}
            />
          </Routes>
        </div>

        <footer className="app-footer">
          <span>
            <strong>HomeValue AI</strong> · B.Tech CSE Project (React + Vite,
            Flask, Scikit-learn, Random Forest, SQLite)
          </span>
          <span>
            Synthetic demonstration dataset (5,000 rows) — not actual market
            prices.
          </span>
        </footer>
      </main>
    </div>
  );
}
