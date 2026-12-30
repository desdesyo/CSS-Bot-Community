import test from 'node:test';
import assert from 'node:assert/strict';
import { percentile, summarizeRenderProfile, createBabylonRenderProfiler } from './render-performance-diagnostics.mjs';

test('percentile ignores invalid samples and returns nearest-rank p50/p95', () => {
  assert.equal(percentile([10, 20, 30, 40, 50, NaN], .5), 30);
  assert.equal(percentile([10, 20, 30, 40, 50], .95), 50);
  assert.equal(percentile([], .95), null);
});

test('render profile summarizes phases separately and excludes warmup samples', () => {
  const summary = summarizeRenderProfile([
    { phase: 'baseline', warmup: true, frameMs: 999 },
    { phase: 'baseline', frameMs: 20, renderSubmitMs: 12, gpuMs: 7, drawCalls: 100 },
    { phase: 'baseline', frameMs: 40, renderSubmitMs: 24, gpuMs: null, drawCalls: 120 },
    { phase: 'resolution_72', frameMs: 16, renderSubmitMs: 8, drawCalls: 90 }
  ]);
  assert.equal(summary.baseline.sampleCount, 2);
  assert.equal(summary.baseline.frameMs.p50, 20);
  assert.equal(summary.baseline.frameMs.p95, 40);
  assert.equal(summary.baseline.gpuMs.count, 1);
  assert.equal(summary.resolution_72.sampleCount, 1);
});

test('Babylon instrumentation degrades safely when instrumentation classes are missing', () => {
  const profiler = createBabylonRenderProfiler({}, {}, {});
  assert.equal(profiler.availability.scene, false);
  assert.equal(profiler.availability.gpuTimer, false);
  assert.deepEqual(profiler.read(), {
    sceneFrameMs: null, sceneRenderMs: null, activeMeshesMs: null,
    renderTargetsMs: null, drawCalls: null, gpuMs: null
  });
  profiler.dispose();
});

test('Babylon instrumentation reports scene counters and converts GPU nanoseconds to milliseconds', () => {
  class SceneInstrumentation {
    constructor() {
      this.frameTimeCounter = { current: 18 };
      this.renderTimeCounter = { current: 14 };
      this.activeMeshesEvaluationTimeCounter = { current: 2 };
      this.renderTargetsRenderTimeCounter = { current: 3 };
      this.drawCallsCounter = { current: 88 };
    }
    set captureFrameTime(value) { this.frameCapture = value; }
    set captureRenderTime(value) { this.renderCapture = value; }
    set captureActiveMeshesEvaluationTime(value) { this.meshCapture = value; }
    set captureRenderTargetsRenderTime(value) { this.targetCapture = value; }
    dispose() {}
  }
  class EngineInstrumentation {
    constructor() { this.gpuFrameTimeCounter = { lastSecAverage: 6500000 }; }
    set captureGPUFrameTime(value) { this.gpuCapture = value; }
    dispose() {}
  }
  const profiler = createBabylonRenderProfiler({ SceneInstrumentation, EngineInstrumentation }, {}, {});
  assert.equal(profiler.availability.scene, true);
  assert.equal(profiler.availability.gpuTimer, true);
  assert.deepEqual(profiler.read(), {
    sceneFrameMs: 18, sceneRenderMs: 14, activeMeshesMs: 2,
    renderTargetsMs: 3, drawCalls: 88, gpuMs: 6.5
  });
  profiler.dispose();
});
