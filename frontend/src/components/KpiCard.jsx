import React from "react";

export default function KpiCard({ label, value, helper, icon: Icon, tone = "default" }) {
  return (
    <div className="kpi-card">
      <div className="kpi-top">
        <span className="kpi-label">{label}</span>
        {Icon && (
          <div className={`kpi-icon ${tone}`}>
            <Icon size={18} />
          </div>
        )}
      </div>
      <div className="kpi-value tabular">{value}</div>
      {helper && <div className="kpi-helper">{helper}</div>}
    </div>
  );
}
