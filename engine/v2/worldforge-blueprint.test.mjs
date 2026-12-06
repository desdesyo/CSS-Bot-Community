import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createWorldForgeBlueprint, validateWorldForgeBlueprint, getBlueprintBuildReadiness,
  resolveBlueprintParameter, authorToWorldPosition, worldToAuthorPosition, roundTripBlueprintPosition
} from './worldforge-blueprint.mjs';

const base = () => createWorldForgeBlueprint({
  id: 'fixture-map', name: 'Fixture', status: 'approved',
  sources: [
    { id: 'drawing-1', type: 'drawing', name: 'User layout' },
    { id: 'note-1', type: 'drawing_annotation', name: 'Dimension note' },
    { id: 'clarification-1', type: 'user_clarification', name: 'Spoken clarification' }
  ],
  entities: [{ id: 'bridge', kind: 'structure', locked: true, position: { x: 10, y: 20, z: 0 }, parameterSources: { position: ['drawing-1', 'note-1'] } }]
});

test('Blueprint v1 validates provenance, entities, status and source links', () => {
  const doc = base();
  assert.equal(validateWorldForgeBlueprint(doc), doc);
  assert.equal(getBlueprintBuildReadiness(doc).ready, true);
  assert.throws(() => validateWorldForgeBlueprint({ ...doc, version: 2 }), /Unsupported/);
  assert.throws(() => validateWorldForgeBlueprint({ ...doc, entities: [{ id: 'bad', kind: 'asset', parameterSources: { position: ['missing'] } }] }), /Unknown or empty source/);
});

test('Blueprint cannot enter production with open conflicts or missing locked geometry provenance', () => {
  const conflict = base();
  conflict.conflicts.push({ id: 'c1', status: 'open', parameter: 'bridge.position' });
  assert.equal(getBlueprintBuildReadiness(conflict).reason, 'unresolved-blueprint-conflicts');
  const missing = base();
  missing.entities[0].parameterSources = {};
  assert.equal(getBlueprintBuildReadiness(missing).reason, 'locked-entity-missing-provenance');
  const draft = base();
  draft.status = 'draft';
  assert.equal(getBlueprintBuildReadiness(draft).reason, 'blueprint-not-approved');
});

test('explicit user clarification outranks drawing annotations while drawings remain primary', () => {
  assert.equal(resolveBlueprintParameter([
    { sourceType: 'drawing', sourceId: 'd', value: 10 },
    { sourceType: 'drawing_annotation', sourceId: 'a', value: 11 },
    { sourceType: 'user_clarification', sourceId: 'u', explicitOverride: true, value: 12 }
  ]).value, 10);
  assert.equal(resolveBlueprintParameter([
    { sourceType: 'drawing', sourceId: 'd', value: 10 },
    { sourceType: 'user_clarification', sourceId: 'u', value: 12 }
  ]).value, 12);
  assert.equal(resolveBlueprintParameter([
    { sourceType: 'drawing', sourceId: 'd1', value: 10 },
    { sourceType: 'drawing', sourceId: 'd2', value: 11 }
  ]).status, 'conflict');
});

test('author X/Y/Z to Babylon X/Z/Y conversion round-trips without coordinate drift', () => {
  const doc = base();
  const authored = { x: 100, y: 200, z: 30 };
  assert.deepEqual(authorToWorldPosition(doc, authored), { x: 100, z: 200, y: 30 });
  assert.deepEqual(worldToAuthorPosition(doc, { x: 100, y: 30, z: 200 }), authored);
  assert.equal(roundTripBlueprintPosition(doc, authored).passed, true);
});

test('coordinate conversion supports signs and world origin offsets', () => {
  const doc = createWorldForgeBlueprint({
    id: 'offset', coordinateSystem: { signs: [-1, 1, -1], origin: { x: 5, y: 7, z: 9 } }
  });
  const source = { x: 2, y: 3, z: 4 };
  const world = authorToWorldPosition(doc, source);
  assert.deepEqual(world, { x: 3, z: 10, y: 5 });
  assert.deepEqual(worldToAuthorPosition(doc, world), source);
});
