import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeFrameIntervals } from '../engine/v2/engine-frame-metrics.mjs';

test('average FPS uses wall-clock elapsed time and includes visible stalls', () => {
  const result = summarizeFrameIntervals([16.67, 16.67, 300], 333.34);
  assert.ok(result);
  assert.equal(result.frameCount, 3);
  assert.ok(Math.abs(result.averageFps - (3 * 1000 / 333.34)) < 0.001);
  assert.equal(result.p99Ms, 300);
  assert.ok(Math.abs(result.onePercentLowFps - (1000 / 300)) < 0.001);
});

test('steady 60 FPS cadence is reported without averaging frame intervals', () => {
  const result = summarizeFrameIntervals(Array(120).fill(1000 / 60), 2000);
  assert.ok(result);
  assert.equal(Math.round(result.averageFps), 60);
  assert.ok(Math.abs(result.p95Ms - 1000 / 60) < 0.001);
});

test('30 FPS and 20 FPS cadence remain correctly scaled', () => {
  assert.equal(Math.round(summarizeFrameIntervals(Array(60).fill(1000 / 30), 2000).averageFps), 30);
  assert.equal(Math.round(summarizeFrameIntervals(Array(40).fill(50), 2000).averageFps), 20);
});

test('invalid or empty windows do not produce a stale numeric metric', () => {
  assert.equal(summarizeFrameIntervals([], 2000), null);
  assert.equal(summarizeFrameIntervals([16.7], 0), null);
  assert.equal(summarizeFrameIntervals([0, -1, NaN, Infinity], 2000), null);
});
