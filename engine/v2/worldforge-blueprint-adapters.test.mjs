import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAutonomousCartographyPlan } from './worldforge-autonomous-cartographer.mjs';
import { cartographyPlanToBlueprint, auditBlueprintCoordinateRoundTrip, sceneDocumentToBlueprint } from './worldforge-blueprint-adapters.mjs';

const makePlan = () => buildAutonomousCartographyPlan('Poison River: toxic river, bridge, laboratory A and server B, collector, roads', {
  width: 120, depth: 160, cellSize: 4, maxSlopeDegrees: 50
});

test('legacy cartography plan adapts into draft Blueprint without claiming user-drawing provenance', () => {
  const plan = makePlan();
  const result = cartographyPlanToBlueprint(plan, { id: 'poison-river-draft' });
  assert.equal(result.blueprint.format, 'solo-worldforge-blueprint');
  assert.equal(result.blueprint.status, 'draft');
  assert.equal(result.blueprint.metadata.generatedProposal, true);
  assert.equal(result.blueprint.sources[0].type, 'generator_proposal');
  assert.ok(result.blueprint.entities.length > 0);
  assert.equal(result.readiness.ready, false);
  assert.equal(result.readiness.reason, 'blueprint-not-approved');
});

test('adapter preserves map dimensions and named objectives/spawns', () => {
  const plan = makePlan();
  const { blueprint } = cartographyPlanToBlueprint(plan);
  assert.deepEqual(blueprint.bounds.min, { x: -60, y: -80, z: -5 });
  assert.deepEqual(blueprint.bounds.max, { x: 60, y: 80, z: 18 });
  assert.ok(blueprint.entities.some(entity => entity.kind === 'spawn-attacker'));
  assert.ok(blueprint.entities.some(entity => entity.kind === 'spawn-defender'));
  assert.ok(blueprint.entities.some(entity => entity.kind === 'objective' && entity.properties.objectiveId === 'A'));
  assert.ok(blueprint.entities.some(entity => entity.kind === 'objective' && entity.properties.objectiveId === 'B'));
});

test('adapter records drawing sources separately but never attributes generated positions to them', () => {
  const plan = makePlan();
  const { blueprint } = cartographyPlanToBlueprint(plan, {
    sourceRecords: [{ id: 'drawing-top', type: 'drawing', name: 'User top-down drawing' }]
  });
  assert.ok(blueprint.sources.some(source => source.id === 'drawing-top'));
  assert.ok(blueprint.entities.every(entity => entity.parameterSources.position[0] === 'generated-cartography-plan'));
});

test('canonical authoring coordinates round-trip through Babylon axis permutation', () => {
  const { blueprint } = cartographyPlanToBlueprint(makePlan());
  const audit = auditBlueprintCoordinateRoundTrip(blueprint, [
    { x: -60, y: -80, z: 0 },
    { x: 0, y: 0, z: 18 },
    { x: 60, y: 80, z: -5 }
  ]);
  assert.equal(audit.passed, true);
  assert.equal(audit.maxError, 0);
});

test('legacy scene document adapts Babylon placements to author XYZ without inventing drawing provenance', () => {
  const legacy = {
    format: 'solo-worldforge-scene', version: 1, name: 'Legacy scene',
    assets: [{ id: 'tree', name: 'Tree' }],
    placements: [{ assetId: 'tree', x: 12, y: 7, z: -34 }]
  };
  const { blueprint } = sceneDocumentToBlueprint(legacy, { id: 'scene-draft' });
  assert.deepEqual(blueprint.entities[0].position, { x: 12, y: -34, z: 7 });
  assert.equal(blueprint.sources[0].type, 'generator_proposal');
  assert.equal(blueprint.metadata.generatedProposal, true);
  assert.equal(blueprint.entities[0].properties.assetId, 'tree');
});

test('scene document adapter rejects malformed or non-finite placement coordinates', () => {
  assert.throws(() => sceneDocumentToBlueprint({ format: 'wrong', assets: [], placements: [] }), /valid legacy/);
  assert.throws(() => sceneDocumentToBlueprint({ format: 'solo-worldforge-scene', assets: [], placements: [{ x: 1, y: NaN, z: 3 }] }), /finite Babylon XYZ/);
});
