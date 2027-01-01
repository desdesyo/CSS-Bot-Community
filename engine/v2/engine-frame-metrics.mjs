// Frame-loop telemetry helpers. Values are callback intervals in a visible browser tab.
export function summarizeFrameIntervals(intervals, elapsedMs) {
  if (!Array.isArray(intervals) || !Number.isFinite(elapsedMs) || elapsedMs <= 0) return null;
  const samples = intervals.filter(value => Number.isFinite(value) && value > 0);
  if (!samples.length) return null;
  const sorted = [...samples].sort((a, b) => a - b);
  const percentile = fraction => sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * fraction) - 1))];
  const p50Ms = percentile(.50);
  const p95Ms = percentile(.95);
  const p99Ms = percentile(.99);
  return {
    frameCount: samples.length,
    elapsedMs,
    averageFps: samples.length * 1000 / elapsedMs,
    p50Ms,
    p95Ms,
    p99Ms,
    onePercentLowFps: 1000 / p99Ms
  };
}
