import test from 'node:test';
import assert from 'node:assert/strict';
import { PERFORMANCE_BUDGETS, resolvePerformanceProfile, collectPerformanceMetrics, evaluatePerformanceBudget, PerformanceDirector } from './worldforge-performance-director.mjs';

test('auto profile selects mobile for touch and Android devices', () => {
  assert.equal(resolvePerformanceProfile({ userAgent: 'Android', coarsePointer: false }), 'mobile');
  assert.equal(resolvePerformanceProfile({ userAgent: 'Desktop', coarsePointer: true }), 'mobile');
  assert.equal(resolvePerformanceProfile({ userAgent: 'Desktop' }), 'desktop');
});

test('scene metrics count visible geometry, instances, materials and unique textures', () => {
  const texture = { uniqueId: 8, getSize: () => ({ width: 256, height: 256 }) };
  const material = { uniqueId: 2, getActiveTextures: () => [texture] };
  const mesh = { uniqueId: 1, material, isVisible: true, isEnabled: () => true, getTotalVertices: () => 100, getIndices: () => Array(300).fill(0) };
  const instance = { ...mesh, uniqueId: 3, isAnInstance: true };
  const hidden = { ...mesh, uniqueId: 4, isVisible: false };
  const scene = { meshes: [mesh, instance, hidden] };
  const metrics = collectPerformanceMetrics(scene, { getFps: () => 40, getHardwareScalingLevel: () => 1.2 });
  assert.equal(metrics.meshes, 2);
  assert.equal(metrics.vertices, 200);
  assert.equal(metrics.triangles, 200);
  assert.equal(metrics.instances, 1);
  assert.equal(metrics.materials, 1);
  assert.equal(metrics.textures, 1);
  assert.ok(metrics.textureMB > 0);
  assert.equal(metrics.fps, 40);
});

test('mobile budget warns near limit and fails above hard limit', () => {
  const ok = evaluatePerformanceBudget({ meshes: 360, vertices: 1000, triangles: 1000, materials: 10, textures: 10, textureMB: 10 }, PERFORMANCE_BUDGETS.mobile);
  assert.equal(ok.passed, true);
  assert.equal(ok.warnings.some(x => x.key === 'meshes'), true);
  const bad = evaluatePerformanceBudget({ meshes: 421, vertices: 1000, triangles: 1000, materials: 10, textures: 10, textureMB: 10 }, PERFORMANCE_BUDGETS.mobile);
  assert.equal(bad.passed, false);
  assert.equal(bad.critical[0].key, 'meshes');
});

test('director samples at a bounded cadence and adapts resolution after sustained low FPS', () => {
  let scaling = 1;
  const engine = { getFps: () => 24, getHardwareScalingLevel: () => scaling, setHardwareScalingLevel: value => { scaling = value; } };
  const director = new PerformanceDirector({ meshes: [] }, engine, { profile: 'mobile' });
  assert.equal(director.update(1000), null);
  director.update(1500); director.update(2000); director.update(2500);
  assert.ok(scaling > 1);
  assert.equal(director.snapshot().adaptation, 'reduced-resolution');
});
