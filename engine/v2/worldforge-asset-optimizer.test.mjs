import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSET_OPTIMIZER_VERSION, classifyOptimizerMesh, collectOptimizerMetrics,
  normalizeOptimizationSettings, buildOptimizerReport
} from './worldforge-asset-optimizer.mjs';

function mesh(overrides = {}) {
  return {
    name: 'static-prop', material: { name: 'paint', alpha: 1 },
    getTotalVertices: () => 12, getIndices: () => Array.from({length: 30}, (_, i) => i % 12),
    ...overrides
  };
}

test('optimizer defaults are conservative and versioned', () => {
  assert.equal(ASSET_OPTIMIZER_VERSION, 1);
  assert.equal(normalizeOptimizationSettings({}).quality, 0.72);
});

test('optimizer classifies dynamic, instanced and transparent geometry as preserve-only', () => {
  assert.equal(classifyOptimizerMesh(mesh()).eligible, true);
  assert.ok(classifyOptimizerMesh(mesh({ skeleton: {} })).reasons.includes('skinned-mesh'));
  assert.ok(classifyOptimizerMesh(mesh({ morphTargetManager: {} })).reasons.includes('morph-targets'));
  assert.ok(classifyOptimizerMesh(mesh({ isAnInstance: true })).reasons.includes('instance'));
  assert.ok(classifyOptimizerMesh(mesh({ animations: [{}] })).reasons.includes('animated-mesh'));
  assert.ok(classifyOptimizerMesh(mesh({ physicsImpostor: {} })).reasons.includes('physics-bound'));
  assert.ok(classifyOptimizerMesh(mesh({ material: { alpha: 1, normalTexture: {} } })).reasons.includes('advanced-material-maps'));
  assert.ok(classifyOptimizerMesh(mesh({ material: { alpha: 0.5 } })).reasons.includes('transparent-material'));
  assert.equal(classifyOptimizerMesh(mesh({ material: { alpha: 1, transparencyMode: 0 } })).eligible, true);
  assert.ok(classifyOptimizerMesh(mesh({ material: { alpha: 1, transparencyMode: 2 } })).reasons.includes('transparent-material'));
});

test('metrics separate eligible and preserved meshes without dropping source counts', () => {
  const result = collectOptimizerMetrics([mesh(), mesh({ name: 'rig', skeleton: {} })]);
  assert.equal(result.meshCount, 2);
  assert.equal(result.eligibleMeshes, 1);
  assert.equal(result.preservedMeshes, 1);
  assert.equal(result.triangles, 20);
});

test('settings reject unsafe or invalid values', () => {
  assert.throws(() => normalizeOptimizationSettings({ quality: 0.01 }), /quality/);
  assert.throws(() => normalizeOptimizationSettings({ distance: 0 }), /distance/);
  assert.throws(() => normalizeOptimizationSettings({ boundsTolerance: 0.5 }), /boundsTolerance/);
  assert.throws(() => normalizeOptimizationSettings({ minimumTriangles: 0 }), /minimumTriangles/);
});

test('report never claims success without at least one passed audit', () => {
  const report = buildOptimizerReport({ source: { triangles: 100, vertices: 60 }, output: { triangles: 50, vertices: 30 }, settings: {}, audits: [] });
  assert.equal(report.passed, false);
  assert.equal(report.triangleReduction, 0.5);
  assert.ok(report.limitations.some(item => item.includes('separate reversible atlas bake')));
});
