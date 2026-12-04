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

test('built-in model branches publish complete metrics through the shared formatter', async () => {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../engine/v2/worldforge-reference.html', import.meta.url), 'utf8');
  for (const modelId of ['ballpoint-pen','mp5a3-r4','ak74','diamond-fork','tarrhun-bottle','gaming-monitor','car-wheel','cat-figurine']) {
    const branch = new RegExp("modelId\\s*===\\s*['\"]" + modelId + "['\"]");
    assert.match(html, branch, 'missing openModel branch for ' + modelId);
  }
  for (const model of ['openedPen','mp5Model','ak74Model','diamondForkModel','tarrhunBottleModel','gamingMonitorModel','carWheelModel','catFigurineModel']) {
    assert.ok(html.includes('setModelMetrics(' + model + ')'), model + ' must use the shared complete-metrics formatter');
  }
  assert.match(html, /function setModelMetrics\\(model\\)/);
  assert.ok(html.includes('mesh.getIndices?.()'), 'triangle count must be derived from indexed geometry');
});

test('vertices-only model output is a hard failure, not an accepted metric state', () => {
  assert.equal(hasModelMetrics('2 448 verts'), false);
  assert.equal(hasModelMetrics('2 448 verts · 816 tris'), false);
  assert.equal(hasModelMetrics('2 448 verts · 816 tris · 4 деталей'), true);
});
