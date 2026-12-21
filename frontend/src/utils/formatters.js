/* Indian currency, number, and date formatting helpers */

/**
 * Format an amount in INR using Indian numbering commas (e.g., ₹85,40,000)
 */
export function formatINR(amount) {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) {
    return "₹0";
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(Number(amount)));
}

/**
 * Format large INR amounts into readable Crores / Lakhs (e.g., ₹1.42 Cr, ₹85.40 Lakhs)
 */
export function formatINRCompact(amount) {
  const value = Number(amount);
  if (!value || Number.isNaN(value)) return "₹0";

  if (value >= 10_000_000) {
    return `₹${(value / 10_000_000).toFixed(2)} Cr`;
  }
  if (value >= 100_000) {
    return `₹${(value / 100_000).toFixed(2)} Lakhs`;
  }
  return formatINR(value);
}

/**
 * Format plain number with Indian commas (e.g., 1,250)
 */
export function formatNumber(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "0";
  }
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 0,
  }).format(Number(value));
}

/**
 * Format SQLite UTC timestamp nicely in Indian local format
 */
export function formatDateTime(isoString) {
  if (!isoString) return "—";
  // SQLite CURRENT_TIMESTAMP returns "YYYY-MM-DD HH:MM:SS" in UTC
  const normalized = isoString.includes("T")
    ? isoString
    : `${isoString.replace(" ", "T")}Z`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return isoString;

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Download an array of prediction objects as a CSV file
 */
export function exportPredictionsCSV(predictions) {
  const headers = [
    "ID",
    "Date",
    "City",
    "Property Type",
    "Area (sq ft)",
    "Bedrooms (BHK)",
    "Bathrooms",
    "Property Age (yrs)",
    "Parking",
    "Estimated Price (INR)",
    "Low Estimate (INR)",
    "High Estimate (INR)",
    "Price per sq ft (INR)",
  ];

  const rows = predictions.map((p) => [
    p.id,
    `"${formatDateTime(p.created_at)}"`,
    p.city,
    `"${p.property_type}"`,
    p.area_sqft,
    p.bedrooms,
    p.bathrooms,
    p.property_age,
    p.parking,
    p.predicted_price,
    p.price_min,
    p.price_max,
    p.price_per_sqft,
  ]);

  const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = `homevalue-ai-predictions-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
