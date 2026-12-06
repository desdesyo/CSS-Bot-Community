import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorldForgeBlueprint, getBlueprintBuildReadiness } from './worldforge-blueprint.mjs';
import { registerBlueprintSource, linkBlueprintSource, addBlueprintParameterCandidate, reconcileBlueprintParameter, resolveBlueprintConflict, getBlueprintSourceAudit, resolveBlueprintParameter } from './worldforge-blueprint-sources.mjs';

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

test('parameter candidates retain source evidence and are not applied before reconciliation', () => {
  const baseDoc = fixture();
  const drawing = registerBlueprintSource(baseDoc, { id:'drawing', type:'drawing', name:'Plan', referenceId:'ref-1' });
  const annotated = registerBlueprintSource(drawing, { id:'annotation', type:'drawing_annotation', name:'Dimension', description:'Bridge deck is 12m', relatedSourceId:'drawing' });
  const withCandidate = addBlueprintParameterCandidate(annotated, {
    sourceId:'annotation', entityId:'bridge', parameter:'properties.deckWidth', value:12,
    confidence:.98, sourceRegion:'page 1 / callout B', note:'Explicit dimension label'
  });
  assert.equal(withCandidate.entities[0].properties?.deckWidth, undefined);
  assert.equal(withCandidate.entities[0].parameterCandidates['properties.deckWidth'][0].sourceRegion, 'page 1 / callout B');
  assert.equal(getBlueprintSourceAudit(withCandidate).mappings.some(item => item.candidateCount === 1), true);
});

test('drawing outranks annotation and ordinary clarification; explicit user override is recorded', () => {
  let doc = registerBlueprintSource(fixture(), { id:'drawing', type:'drawing', name:'Plan', referenceId:'ref-1' });
  doc = registerBlueprintSource(doc, { id:'annotation', type:'drawing_annotation', name:'Note', description:'Text on plan', relatedSourceId:'drawing' });
  doc = registerBlueprintSource(doc, { id:'clarification', type:'user_clarification', name:'Clarification', description:'I meant 14m' });
  doc = registerBlueprintSource(doc, { id:'override', type:'user_clarification', name:'Explicit override', description:'Replace prior value', explicitOverride:true });
  doc = addBlueprintParameterCandidate(doc,{sourceId:'drawing',entityId:'bridge',parameter:'properties.deckWidth',value:10});
  doc = addBlueprintParameterCandidate(doc,{sourceId:'annotation',entityId:'bridge',parameter:'properties.deckWidth',value:11});
  doc = addBlueprintParameterCandidate(doc,{sourceId:'clarification',entityId:'bridge',parameter:'properties.deckWidth',value:14});
  let result = reconcileBlueprintParameter(doc,{entityId:'bridge',parameter:'properties.deckWidth'});
  assert.equal(result.status,'resolved');
  assert.equal(result.value,10);
  doc = addBlueprintParameterCandidate(result.blueprint,{sourceId:'override',entityId:'bridge',parameter:'properties.deckWidth',value:14});
  result = reconcileBlueprintParameter(doc,{entityId:'bridge',parameter:'properties.deckWidth'});
  assert.equal(result.status,'resolved');
  assert.equal(result.value,14);
  assert.deepEqual(result.sourceIds,['override']);
  assert.equal(result.blueprint.entities[0].parameterHistory.length,2);
});

test('equal-priority drawing disagreement creates a blocking conflict without guessing', () => {
  let doc = registerBlueprintSource(fixture(), { id:'drawing-a', type:'drawing', name:'Sheet A', referenceId:'ref-a' });
  doc = registerBlueprintSource(doc, { id:'drawing-b', type:'drawing', name:'Sheet B', referenceId:'ref-b' });
  doc = addBlueprintParameterCandidate(doc,{sourceId:'drawing-a',entityId:'bridge',parameter:'position.x',value:10});
  doc = addBlueprintParameterCandidate(doc,{sourceId:'drawing-b',entityId:'bridge',parameter:'position.x',value:12});
  const result = reconcileBlueprintParameter(doc,{entityId:'bridge',parameter:'position.x'});
  assert.equal(result.status,'conflict');
  assert.equal(result.blueprint.entities[0].position.x,0);
  assert.equal(result.blueprint.conflicts[0].status,'open');
  assert.equal(getBlueprintSourceAudit(result.blueprint).openConflicts.length,1);
  const approved = { ...result.blueprint, status:'approved' };
  assert.equal(getBlueprintBuildReadiness(approved).reason,'unresolved-blueprint-conflicts');
});

test('human conflict resolution requires a selected candidate and decision note and preserves history', () => {
  let doc = registerBlueprintSource(fixture(), { id:'drawing-a', type:'drawing', name:'Sheet A', referenceId:'ref-a' });
  doc = registerBlueprintSource(doc, { id:'drawing-b', type:'drawing', name:'Sheet B', referenceId:'ref-b' });
  doc = addBlueprintParameterCandidate(doc,{sourceId:'drawing-a',entityId:'bridge',parameter:'position.x',value:10,candidateId:'candidate-a'});
  doc = addBlueprintParameterCandidate(doc,{sourceId:'drawing-b',entityId:'bridge',parameter:'position.x',value:12,candidateId:'candidate-b'});
  const conflict = reconcileBlueprintParameter(doc,{entityId:'bridge',parameter:'position.x'});
  assert.throws(()=>resolveBlueprintConflict(conflict.blueprint,{conflictId:conflict.conflict.id,selectedCandidateId:'candidate-a'}),/decision note/);
  const resolved = resolveBlueprintConflict(conflict.blueprint,{conflictId:conflict.conflict.id,selectedCandidateId:'candidate-b',decisionNote:'Пользователь подтвердил лист B'});
  assert.equal(resolved.entities[0].position.x,12);
  assert.deepEqual(resolved.entities[0].parameterSources['position.x'],['drawing-b']);
  assert.equal(resolved.entities[0].parameterHistory[0].reason,'human-resolved-source-conflict');
  assert.equal(resolved.conflicts[0].status,'resolved');
});

test('parameter evidence rejects unknown sources, invalid confidence and unsafe paths', () => {
  const doc = fixture();
  assert.throws(()=>addBlueprintParameterCandidate(doc,{sourceId:'missing',entityId:'bridge',parameter:'position.x',value:1}),/Unknown Blueprint source/);
  const withSource = registerBlueprintSource(doc,{id:'drawing',type:'drawing',name:'Plan',referenceId:'ref'});
  assert.throws(()=>addBlueprintParameterCandidate(withSource,{sourceId:'drawing',entityId:'bridge',parameter:'__proto__.polluted',value:true}),/safe dotted/);
  assert.throws(()=>addBlueprintParameterCandidate(withSource,{sourceId:'drawing',entityId:'bridge',parameter:'position.x',value:1,confidence:2}),/between 0 and 1/);
  assert.throws(()=>registerBlueprintSource(withSource,{id:'note',type:'drawing_annotation',name:'Note',description:'annotation',relatedSourceId:'missing'}),/Unknown Blueprint source/);
});


test('source module re-exports the canonical parameter resolver for cartographer consumers', () => {
  const result = resolveBlueprintParameter([
    { sourceType: 'drawing', sourceId: 'drawing-1', value: 10 },
    { sourceType: 'user_clarification', sourceId: 'clarification-1', value: 12 }
  ]);
  assert.equal(result.status, 'resolved');
  assert.equal(result.value, 10);
  assert.deepEqual(result.sourceIds, ['drawing-1']);
  const conflict = resolveBlueprintParameter([
    { sourceType: 'drawing', sourceId: 'drawing-a', value: 10 },
    { sourceType: 'drawing', sourceId: 'drawing-b', value: 12 }
  ]);
  assert.equal(conflict.status, 'conflict');
  assert.deepEqual(conflict.candidates.map(candidate => candidate.sourceId), ['drawing-a', 'drawing-b']);
});
