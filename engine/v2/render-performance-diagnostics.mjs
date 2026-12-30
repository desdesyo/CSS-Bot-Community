// Low-overhead, opt-in Babylon.js render profiling helpers.
export function percentile(values, fraction) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const index = Math.max(0, Math.min(sorted.length - 1, Math.ceil(fraction * sorted.length) - 1));
  return Number(sorted[index].toFixed(2));
}

const readCounter = counter => {
  const value = Number(counter?.current);
  return Number.isFinite(value) ? value : null;
};

export function summarizeRenderProfile(samples) {
  const phases = {};
  for (const sample of samples || []) {
    if (!sample || sample.warmup || !sample.phase) continue;
    (phases[sample.phase] ||= []).push(sample);
  }
  const metrics = [
    ['frameMs', 'frameMs'],
    ['updateMs', 'updateMs'],
    ['renderSubmitMs', 'renderSubmitMs'],
    ['sceneFrameMs', 'sceneFrameMs'],
    ['sceneRenderMs', 'sceneRenderMs'],
    ['activeMeshesMs', 'activeMeshesMs'],
    ['renderTargetsMs', 'renderTargetsMs'],
    ['gpuMs', 'gpuMs']
  ];
  const result = {};
  for (const [phase, rows] of Object.entries(phases)) {
    const summary = { sampleCount: rows.length, droppedStalls: rows.reduce((n, row) => n + (row.stall ? 1 : 0), 0) };
    for (const [key, field] of metrics) {
      const values = rows.map(row => row[field]).filter(Number.isFinite);
      summary[key] = { p50: percentile(values, .5), p95: percentile(values, .95), count: values.length };
    }
    for (const key of ['drawCalls', 'activeMeshes', 'activeIndices', 'totalVertices', 'renderWidth', 'renderHeight']) {
      const values = rows.map(row => row[key]).filter(Number.isFinite);
      summary[key] = values.length ? percentile(values, .5) : null;
    }
    result[phase] = summary;
  }
  return result;
}

export function createBabylonRenderProfiler(BABYLON, engine, scene) {
  let sceneInstrumentation = null;
  let engineInstrumentation = null;
  const availability = { scene: false, gpuTimer: false, gpuTimerNote: 'unavailable' };
  try {
    if (typeof BABYLON?.SceneInstrumentation === 'function') {
      sceneInstrumentation = new BABYLON.SceneInstrumentation(scene);
      sceneInstrumentation.captureFrameTime = true;
      sceneInstrumentation.captureRenderTime = true;
      sceneInstrumentation.captureActiveMeshesEvaluationTime = true;
      sceneInstrumentation.captureRenderTargetsRenderTime = true;
      availability.scene = true;
    }
  } catch (error) {
    availability.sceneError = String(error?.message || error).slice(0, 160);
  }
  try {
    if (typeof BABYLON?.EngineInstrumentation === 'function') {
      engineInstrumentation = new BABYLON.EngineInstrumentation(engine);
      engineInstrumentation.captureGPUFrameTime = true;
      availability.gpuTimer = !!engineInstrumentation.gpuFrameTimeCounter;
      availability.gpuTimerNote = availability.gpuTimer ? 'timer-query-requested; samples may be unavailable in this browser' : 'Babylon GPU timer counter unavailable';
    }
  } catch (error) {
    availability.gpuTimerNote = String(error?.message || error).slice(0, 160);
  }
  return {
    availability,
    read() {
      const gpuCounter = engineInstrumentation?.gpuFrameTimeCounter;
      const gpuNs = Number(gpuCounter?.lastSecAverage);
      return {
        sceneFrameMs: readCounter(sceneInstrumentation?.frameTimeCounter),
        sceneRenderMs: readCounter(sceneInstrumentation?.renderTimeCounter),
        activeMeshesMs: readCounter(sceneInstrumentation?.activeMeshesEvaluationTimeCounter),
        renderTargetsMs: readCounter(sceneInstrumentation?.renderTargetsRenderTimeCounter),
        drawCalls: readCounter(sceneInstrumentation?.drawCallsCounter),
        gpuMs: Number.isFinite(gpuNs) && gpuNs > 0 ? Number((gpuNs / 1e6).toFixed(3)) : null
      };
    },
    dispose() {
      try { sceneInstrumentation?.dispose(); } catch {}
      try { engineInstrumentation?.dispose(); } catch {}
      sceneInstrumentation = null;
      engineInstrumentation = null;
    }
  };
}
