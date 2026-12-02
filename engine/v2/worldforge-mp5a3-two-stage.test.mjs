import test from 'node:test';
import assert from 'node:assert/strict';
import { MP5A3_TECHNICAL_PROFILE, validateMP5A3DimensionProfile } from './worldforge-mp5a3-technical-spec.mjs';
import { buildMP5A3Stage1, buildMP5A3Stage2, auditMP5A3TwoStage, MP5A3_STAGE1_ID, MP5A3_STAGE2_ID } from './worldforge-mp5a3-two-stage.mjs';

test('MP5A3 published dimension profile is complete and source-backed',()=>{
 const r=validateMP5A3DimensionProfile();assert.equal(r.valid,true);assert.ok(r.sourceCount>=2);
 assert.equal(MP5A3_TECHNICAL_PROFILE.dimensions.barrelLength.value,225);
});
test('Stage 1 locks the published external envelope',()=>{
 const p=buildMP5A3Stage1();assert.equal(p.candidateId,MP5A3_STAGE1_ID);assert.equal(p.audit.dimensionPass,true);assert.equal(p.audit.invalid,0);
});
test('Stage 2 is independently authored and references Stage 1',()=>{
 const one=buildMP5A3Stage1(),two=buildMP5A3Stage2(one);
 assert.equal(two.candidateId,MP5A3_STAGE2_ID);assert.equal(two.referenceCandidateId,one.candidateId);
 assert.equal(two.lineage.geometryCopied,false);assert.notEqual(two.parts[0].positions,one.parts[0].positions);
 assert.equal(two.audit.dimensionPass,true);assert.equal(two.audit.invalid,0);
});
test('Stage 2 rejects unrelated or absent references',()=>{
 assert.throws(()=>buildMP5A3Stage2({candidateId:'other'}),/requires the MP5A3 Stage 1 prototype/);
});
test('two-stage audit reports complete lineage',()=>{
 const r=auditMP5A3TwoStage();assert.equal(r.profileValid,true);assert.equal(r.stage2ReferencesStage1,true);assert.equal(r.independentGeometry,true);
});
