import React from "react";
import { Info } from "lucide-react";

export default function SyntheticBanner({ compact = false }) {
  return (
    <div className="synthetic-banner" role="note">
      <Info size={16} />
      <span>
        <strong>Synthetic Demonstration Data:</strong>{" "}
        {compact
          ? "Estimates are generated from a simulated 5,000-row dataset for educational purposes and do not represent actual market prices."
          : "All house price predictions and city averages shown in HomeValue AI are trained on a simulated 5,000-row Indian housing dataset created for B.Tech educational demonstration. They do not represent actual real estate listings or current market prices."}
      </span>
    </div>
  );
}
