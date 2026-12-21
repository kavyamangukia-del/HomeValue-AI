/* Centralized API client communicating with the Flask backend via Vite proxy (/api) */

const API_BASE = import.meta.env.VITE_API_URL || "/api";

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message = data?.error || `Request failed with status ${response.status}`;
    const err = new Error(message);
    err.status = response.status;
    err.details = data?.details || [];
    throw err;
  }

  return data;
}

export function fetchHealth() {
  return request("/health");
}

export function fetchMetadata() {
  return request("/metadata");
}

export function fetchStats() {
  return request("/stats");
}

export function submitPrediction(payload) {
  return request("/predict", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchPredictions({ city, propertyType, search, sort } = {}) {
  const params = new URLSearchParams();
  if (city && city !== "All") params.set("city", city);
  if (propertyType && propertyType !== "All") params.set("property_type", propertyType);
  if (search && search.trim()) params.set("search", search.trim());
  if (sort) params.set("sort", sort);

  const query = params.toString();
  return request(`/predictions${query ? `?${query}` : ""}`);
}

export function fetchPredictionById(id) {
  return request(`/predictions/${id}`);
}

export function deletePrediction(id) {
  return request(`/predictions/${id}`, {
    method: "DELETE",
  });
}
