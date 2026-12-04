import test from 'node:test';
import assert from 'node:assert/strict';
import { hasModelMetrics, MODEL_METRICS_PATTERN } from './worldforge-reference-assertions.mjs';

test('recognizes localized Babylon model metrics with space-separated thousands', () => {
  assert.equal(hasModelMetrics('12 212 verts · 24 224 tris · 50 деталей'), true);
  assert.equal(hasModelMetrics('1,024 verts · 2,048 tris · 16 деталей'), true);
  assert.equal(hasModelMetrics('0 verts · 0 tris · 0 деталей'), true);
});

test('rejects incomplete or non-metric status text', () => {
  assert.equal(hasModelMetrics('Авторская модель АК-74 загружается'), false);
  assert.equal(hasModelMetrics('12 212 verts · 24 224 tris'), false);
  assert.equal(hasModelMetrics('verts · \\d\\s tris · \\d\\s деталей'), false);
});

test('metric pattern is not double-escaped', () => {
  assert.ok(MODEL_METRICS_PATTERN.source.includes('\\d'));
  assert.equal(MODEL_METRICS_PATTERN.source.includes('\\\\d'), false);
});
