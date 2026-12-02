import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHeightfieldGeometry, createWorldForgeDocument, makeScatterPlacements, sampleHeightfieldHeight,
  seededRandom, sculptHeightfield, heightfieldWorldToGrid, validateAssetRecord, validateWorldForgeDocument
} from './worldforge-pipeline.mjs';

test('heightfield creates a complete indexed terrain grid with normals-ready geometry', () => {
  const result = buildHeightfieldGeometry({ width: 100, depth: 80, segmentsX: 2, segmentsZ: 2, heights: [0,.2,0,.3,1,.3,0,.2,0], minHeight: -2, maxHeight: 18 });
  assert.equal(result.vertexCount, 9);
  assert.equal(result.triangleCount, 8);
  assert.equal(result.positions.length, 27);
  assert.equal(result.uvs.length, 18);
  assert.equal(result.positions[13], 18);
  assert.equal(Math.min(...result.positions.filter((_,i)=>i%3===1)), -2);
});

test('heightfield rejects malformed samples and dimensions', () => {
  assert.throws(() => buildHeightfieldGeometry({ width: 0, depth: 10, segmentsX: 1, segmentsZ: 1, heights: [0,0,0,0] }), /Invalid heightfield/);
  assert.throws(() => buildHeightfieldGeometry({ width: 10, depth: 10, segmentsX: 1, segmentsZ: 1, heights: [0] }), /sample count/);
});

test('seeded scatter is deterministic and bounded', () => {
  const options = { count: 64, bounds: { minX: -20, maxX: 30, minZ: 10, maxZ: 90 }, seed: 77 };
  const a = makeScatterPlacements(options), b = makeScatterPlacements(options);
  assert.deepEqual(a, b);
  assert.equal(a.length, 64);
  assert.ok(a.every(p => p.x >= -20 && p.x <= 30 && p.z >= 10 && p.z <= 90));
  assert.equal(seededRandom(4)(), seededRandom(4)());
});

test('asset provenance is mandatory', () => {
  assert.throws(() => validateAssetRecord({ id: 'tree' }), /requires name/);
  const asset = validateAssetRecord({ id: 'tree-01', name: 'Oak', url: 'https://assets.example/oak.glb', author: 'Studio', license: 'CC-BY-4.0' });
  assert.equal(asset.category, 'environment');
});

test('scene document round trips through schema validation', () => {
  const asset = { id: 'oak', name: 'Oak', url: 'https://assets.example/oak.glb', author: 'Studio', license: 'CC-BY-4.0' };
  const doc = createWorldForgeDocument({ name: 'Forest test', assets: [asset], placements: [{ x: 1, y: 0, z: 2 }] });
  assert.equal(validateWorldForgeDocument(doc), doc);
  assert.throws(() => validateWorldForgeDocument({ ...doc, version: 9 }), /Unsupported/);
});

test('height sampling bilinearly follows the authored heightmap and clamps at its edges', () => {
  const cfg = { width: 10, depth: 10, segmentsX: 1, segmentsZ: 1, heights: [0, 1, 1, 0], minHeight: 0, maxHeight: 20 };
  assert.equal(sampleHeightfieldHeight({ x: -5, z: -5, ...cfg }), 0);
  assert.equal(sampleHeightfieldHeight({ x: 5, z: -5, ...cfg }), 20);
  assert.equal(sampleHeightfieldHeight({ x: -5, z: 5, ...cfg }), 20);
  assert.equal(sampleHeightfieldHeight({ x: 5, z: 5, ...cfg }), 0);
  assert.equal(sampleHeightfieldHeight({ x: 0, z: 0, ...cfg }), 10);
});

test('terrain sculpt raises and lowers a smooth local area without changing distant vertices', () => {
  const base = Array(25).fill(.5);
  const raised = sculptHeightfield({ heights: base, segmentsX: 4, segmentsZ: 4, centerX: 2, centerZ: 2, radius: 2, strength: .4, direction: 1 });
  assert.equal(raised.heights[12], .9); assert.equal(raised.heights[0], .5);
  assert.ok(raised.heights[11] > .5 && raised.heights[11] < .9);
  const lowered = sculptHeightfield({ heights: raised.heights, segmentsX: 4, segmentsZ: 4, centerX: 2, centerZ: 2, radius: 2, strength: .2, direction: -1 });
  assert.equal(lowered.heights[12], .7); assert.equal(lowered.heights[0], .5);
});

test('terrain sculpt clamps heights and rejects invalid brush settings', () => {
  const high = sculptHeightfield({ heights: Array(9).fill(.95), segmentsX: 2, segmentsZ: 2, centerX: 1, centerZ: 1, radius: 2, strength: 1 });
  assert.ok(high.heights.every(v => v <= 1));
  assert.throws(() => sculptHeightfield({ heights: [0], segmentsX: 2, segmentsZ: 2, centerX: 1, centerZ: 1, radius: 2, strength: 1 }), /Invalid terrain sculpt/);
});

test('terrain world coordinates map to the segmented height grid', () => {
  assert.deepEqual(heightfieldWorldToGrid({ x: 0, z: 0, width: 100, depth: 100, segmentsX: 20, segmentsZ: 10 }), { x: 10, z: 5 });
});