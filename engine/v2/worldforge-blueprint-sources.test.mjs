import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorldForgeBlueprint } from './worldforge-blueprint.mjs';
import { registerBlueprintSource, linkBlueprintSource } from './worldforge-blueprint-sources.mjs';

const fixture = () => createWorldForgeBlueprint({
  id: 'source-fixture',
  sources: [],
  entities: [{ id: 'bridge', kind: 'structure', locked: true, position: { x: 0, y: 0, z: 0 } }]
});

test('drawing source is explicitly registered from a selected image and remains provenance metadata', () => {
  const doc = registerBlueprintSource(fixture(), {
    id: 'drawing-1', type: 'drawing', name: 'bridge-plan.png',
    referenceId: 'ref-1', fileName: 'bridge-plan.png'
  });
  assert.equal(doc.sources[0].type, 'drawing');
  assert.equal(doc.sources[0].sourceRef.referenceId, 'ref-1');
  assert.equal(doc.sources[0].explicitOverride, false);
});

test('source registration refuses guessed drawings, duplicate ids and empty annotations', () => {
  assert.throws(() => registerBlueprintSource(fixture(), { id: 'd', type: 'drawing', name: 'Plan' }), /selected user image/);
  assert.throws(() => registerBlueprintSource(fixture(), { id: 'a', type: 'drawing_annotation', name: 'Note' }), /description/);
  const doc = registerBlueprintSource(fixture(), { id: 'd', type: 'drawing', name: 'Plan', referenceId: 'r' });
  assert.throws(() => registerBlueprintSource(doc, { id: 'd', type: 'drawing', name: 'Plan', referenceId: 'r' }), /already registered/);
});

test('clarification only becomes an override when the user explicitly checks it', () => {
  const ordinary = registerBlueprintSource(fixture(), { id: 'u1', type: 'user_clarification', name: 'Clarification', description: 'Bridge deck is level 0' });
  const override = registerBlueprintSource(fixture(), { id: 'u2', type: 'user_clarification', name: 'Clarification', description: 'Replace prior height', explicitOverride: true });
  assert.equal(ordinary.sources[0].explicitOverride, false);
  assert.equal(override.sources[0].explicitOverride, true);
});

test('provenance links require an explicit entity and parameter; no automatic coordinate mapping', () => {
  const doc = registerBlueprintSource(fixture(), { id: 'd1', type: 'drawing', name: 'Plan', referenceId: 'r1' });
  assert.throws(() => linkBlueprintSource(doc, { sourceId: 'd1' }), /entityId and parameter/);
  const linked = linkBlueprintSource(doc, { sourceId: 'd1', entityId: 'bridge', parameter: 'position' });
  assert.deepEqual(linked.entities[0].parameterSources.position, ['d1']);
  assert.throws(() => linkBlueprintSource(doc, { sourceId: 'd1', entityId: 'missing', parameter: 'position' }), /Unknown Blueprint entity/);
});
