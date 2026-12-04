// Shared browser-smoke metric contract. Babylon metrics are localized with space-separated thousands.
export const MODEL_METRICS_PATTERN = /^\s*\d[\d\s,]*\s+verts\s*·\s*\d[\d\s,]*\s+tris\s*·\s*\d[\d\s,]*\s+деталей\s*$/i;
export function hasModelMetrics(value) {
  return MODEL_METRICS_PATTERN.test(String(value || ""));
}
