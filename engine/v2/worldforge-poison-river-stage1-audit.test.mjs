import test from 'node:test';
import assert from 'node:assert/strict';
import { POISON_RIVER_STAGE1_BLUEPRINT } from './poison-river-stage1-blueprint.mjs';
import { createPoisonRiverStage1TracedBlueprint } from './worldforge-poison-river-traces.mjs';
import { auditPoisonRiverStage1Blueprint, POISON_RIVER_STAGE1_TRACE_REQUIREMENTS } from './worldforge-poison-river-stage1-audit.mjs';

test('direct Poison River clarifications are recorded as explicit overrides', () => {
  const source = POISON_RIVER_STAGE1_BLUEPRINT.sources.find(item => item.id === 'user-clarifications-2026-12-06');
  assert.equal(source.type, 'user_clarification');
  assert.equal(source.explicitOverride, true);
  assert.equal(source.sourceRef.authority, 'explicit-user-override');
});

test('stage-one audit reports the real outstanding work without inventing boundaries', () => {
  const report = auditPoisonRiverStage1Blueprint(POISON_RIVER_STAGE1_BLUEPRINT);
  assert.equal(report.stage, 1);
  assert.equal(report.status, 'blocked');
  assert.equal(report.canApprove, false);
  assert.equal(report.canAssembleRuntime, false);
  assert.equal(report.grid.verified, false);
  assert.equal(report.traces.required, 13);
  assert.equal(report.traces.completed, 0);
  assert.equal(report.traces.provisionalCandidateCount, 0);
  assert.equal(report.traces.unmappedCandidateCount, 0);
  assert.equal(report.traces.provisionalLandmarkCenters, 9);
  assert.ok(report.traces.missing.some(item => item.role === 'main-river-north-bank'));
  assert.ok(report.conflicts.ids.includes('crossing-placement-vs-legacy-runtime'));
  assert.deepEqual(report.policy, {
    geometryInvented: false,
    provisionalCentersPromoted: false,
    provisionalCandidatesPromoted: false,
    blueprintStatusChanged: false
  });
});

test('the 6 December drawing trace is visible as provisional candidate coverage, never as completed geometry', () => {
  const doc = createPoisonRiverStage1TracedBlueprint();
  const report = auditPoisonRiverStage1Blueprint(doc);
  assert.equal(report.traces.completed, 0);
  assert.equal(report.traces.provisionalCandidateCount, 16);
  assert.equal(report.traces.unmappedCandidateCount, 7);
  assert.ok(report.traces.unmappedCandidates.some(item => item.candidateId === 'upper-corridor-west-to-east-06-12'));
  assert.ok(report.traces.unmappedCandidates.some(item => item.candidateId === 'streams-labelled-area-06-12'));
  assert.ok(report.traces.provisionalCandidateRoles.includes('zone-B-footprint'));
  assert.ok(report.traces.provisionalCandidateRoles.includes('spawn-CT-footprint'));
  assert.ok(report.traces.provisionalCandidateRoles.includes('crossing-west-bridge-footprint'));
  assert.ok(report.traces.provisionalCandidateRoles.includes('gorge-boundary'));
  assert.ok(report.traces.provisionalCandidateRoles.includes('mountain-ridge-boundary'));
  assert.ok(report.traces.missing.some(item => item.role === 'main-river-north-bank' && !item.hasProvisionalCandidate));
  assert.ok(report.traces.missing.some(item => item.role === 'crossing-west-bridge-footprint' && item.hasProvisionalCandidate));
  assert.equal(report.canApprove, false);
  assert.equal(report.canAssembleRuntime, false);
});

test('every required stage-one trace has an explicit role and closure contract', () => {
  assert.equal(new Set(POISON_RIVER_STAGE1_TRACE_REQUIREMENTS.map(item => item.role)).size, 13);
  assert.ok(POISON_RIVER_STAGE1_TRACE_REQUIREMENTS.filter(item => item.closed).length >= 7);
  assert.ok(POISON_RIVER_STAGE1_TRACE_REQUIREMENTS.filter(item => !item.closed).length >= 4);
});

test('trace audit only accepts geometry with source provenance and expected open/closed semantics', () => {
  const doc = structuredClone(POISON_RIVER_STAGE1_BLUEPRINT);
  const sourceId = 'drawing-2026-12-06-primary';
  const addTrace = (role, closed) => doc.entities.push({
    id: 'audit:' + role,
    kind: closed ? 'stage1-footprint' : 'stage1-polyline',
    locked: true,
    parameterSources: { boundary: [sourceId] },
    properties: {
      stage1TraceRole: role,
      boundaryTrace: {
        sourceId, closed, method: 'manual-grid-boundary-trace',
        vertices: closed
          ? [{x:0,y:0,z:0},{x:10,y:0,z:0},{x:10,y:10,z:0}]
          : [{x:0,y:0,z:0},{x:10,y:10,z:0}]
      }
    }
  });
  for (const requirement of POISON_RIVER_STAGE1_TRACE_REQUIREMENTS) addTrace(requirement.role, requirement.closed);
  const report = auditPoisonRiverStage1Blueprint(doc);
  assert.equal(report.traces.completed, 13);
  assert.equal(report.traces.missing.length, 0);
  assert.equal(report.canApprove, false, 'unconfirmed grid and open source conflict still block approval');
  assert.ok(report.blockers.includes('primary-grid-not-independently-confirmed'));
  assert.ok(report.blockers.includes('source-conflicts-unresolved'));
});

test('audit rejects a trace with wrong closure, missing provenance or malformed vertices', () => {
  const doc = structuredClone(POISON_RIVER_STAGE1_BLUEPRINT);
  const sourceId = 'drawing-2026-12-06-primary';
  doc.entities.push({
    id: 'bad-river-bank', kind: 'boundary', locked: true,
    parameterSources: { boundary: [sourceId] },
    properties: {
      stage1TraceRole: 'main-river-north-bank',
      boundaryTrace: { sourceId, closed: true, vertices: [{x:0,y:0,z:0},{x:1,y:0,z:0},{x:1,y:1,z:0}] }
    }
  });
  const report = auditPoisonRiverStage1Blueprint(doc);
  assert.ok(report.traces.missing.some(item => item.role === 'main-river-north-bank'));
});
