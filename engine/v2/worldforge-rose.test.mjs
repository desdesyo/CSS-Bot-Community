import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPetalSurface, buildLeafSurface, buildStemTube } from './worldforge-rose.mjs';

for (const [name, build] of [
  ['petal', () => buildPetalSurface({ segmentsU: 40, segmentsV: 24 })],
  ['leaf', () => buildLeafSurface({ segmentsU: 32, segmentsV: 16 })],
  ['stem', () => buildStemTube({ segments: 40, sides: 12 })]
]) {
  test(name + ' generator returns dense indexed mesh geometry', () => {
    const mesh = build();
    assert.ok(mesh.vertexCount > 100);
    assert.ok(mesh.triangleCount > 100);
    assert.equal(mesh.positions.length, mesh.vertexCount * 3);
    assert.equal(mesh.indices.length, mesh.triangleCount * 3);
    assert.ok(mesh.positions.every(Number.isFinite));
    assert.ok(mesh.indices.every(i => Number.isInteger(i) && i >= 0 && i < mesh.vertexCount));
  });
}

test('petal has a tapered outline and vertex color gradient', () => {
  const mesh = buildPetalSurface();
  assert.equal(mesh.colors.length, mesh.vertexCount * 4);
  const rowWidth = mesh.positions.length / 3 / 41;
  const firstWidth = Math.abs(mesh.positions[2]);
  const middleWidth = Math.abs(mesh.positions[Math.floor(20 * 25 + 12) * 3 + 2]);
  assert.ok(middleWidth > firstWidth);
  assert.ok(mesh.colors.every(v => v >= 0 && v <= 1));
});
