import test from 'node:test';
import assert from 'node:assert/strict';
import { POISON_RIVER_STAGE1_BLUEPRINT } from './poison-river-stage1-blueprint.mjs';
import { createPoisonRiverStage1TracedBlueprint, POISON_RIVER_STAGE1_DRAWING_TRACES } from './worldforge-poison-river-traces.mjs';

test('06.12 notebook sheet is transcribed into provisional 35x70 grid candidates', () => {
  const blueprint = createPoisonRiverStage1TracedBlueprint();
  const source = blueprint.sources.find(item => item.id === 'drawing-2026-12-06-primary');
  assert.ok(source);
  assert.equal(source.sourceRef.gridCalibrationCandidate.columns, 35);
  assert.equal(source.sourceRef.gridCalibrationCandidate.rows, 70);
  assert.equal(source.sourceRef.gridBoundaryCandidates.length, POISON_RIVER_STAGE1_DRAWING_TRACES.length);
  assert.equal(blueprint.metadata.drawingReview.traceCount, POISON_RIVER_STAGE1_DRAWING_TRACES.length);
  for (const candidate of source.sourceRef.gridBoundaryCandidates) {
    assert.equal(candidate.status, 'provisional');
    assert.deepEqual(candidate.gridSpec, { columns: 35, rows: 70 });
    assert.equal(candidate.method, 'manual-grid-cell-trace');
    assert.equal(candidate.promotedEntityId, undefined);
    for (const point of candidate.gridPoints) {
      assert.ok(point.column >= 0 && point.column <= 35);
      assert.ok(point.row >= 0 && point.row <= 70);
    }
  }
});

test('digitization does not invent author-world geometry or alter canonical locked coordinates', () => {
  const blueprint = createPoisonRiverStage1TracedBlueprint();
  assert.equal(blueprint.metadata.runtimeAssemblyAllowed, false);
  assert.equal(blueprint.metadata.acceptance.blueprintApproved, false);
  assert.equal(blueprint.metadata.drawingReview.worldCoordinatePromotion, 'blocked');
  assert.deepEqual(blueprint.entities, POISON_RIVER_STAGE1_BLUEPRINT.entities);
  assert.deepEqual(blueprint.bounds, { min: { x: 0, y: 0, z: -300 }, max: { x: 1000, y: 2000, z: 300 } });
});

test('axis annotation ambiguity is explicitly preserved instead of silently swapping X and Y', () => {
  const blueprint = createPoisonRiverStage1TracedBlueprint();
  assert.equal(blueprint.metadata.drawingReview.axisAnnotationStatus, 'requires-reconciliation');
  assert.match(blueprint.metadata.drawingReview.axisAnnotationNote, /X=0/);
  assert.match(blueprint.metadata.drawingReview.axisAnnotationNote, /Y=0/);
});

test('zone, crossing, gorge and mountain traces are distinct candidates with conservative confidence', () => {
  const blueprint = createPoisonRiverStage1TracedBlueprint();
  const candidates = blueprint.sources.find(item => item.id === 'drawing-2026-12-06-primary').sourceRef.gridBoundaryCandidates;
  const byId = new Map(candidates.map(item => [item.candidateId, item]));
  for (const id of [
    'zone-B-footprint-06-12','spawn-CT-footprint-06-12','spawn-T-footprint-06-12','zone-A-footprint-06-12',
    'west-bridge-footprint-06-12','mid-platform-footprint-06-12','east-collector-footprint-06-12',
    'west-gorge-visible-outline-06-12','east-mountain-visible-outline-06-12'
  ]) assert.ok(byId.has(id), 'missing trace candidate: ' + id);
  for (const candidate of candidates) assert.ok(candidate.confidence <= .62);
});
