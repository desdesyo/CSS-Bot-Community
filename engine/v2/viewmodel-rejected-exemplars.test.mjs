import test from 'node:test';
import assert from 'node:assert/strict';
import { REJECTED_VIEWMODEL_EXEMPLARS, findRejectedViewmodelLineage, assertViewmodelCandidateAllowed } from './viewmodel-rejected-exemplars.mjs';
import { validateWorldForgeViewmodelCandidate } from './worldforge-reference-modeler.mjs';

test('all historical rejected MP5 generations are represented as negative exemplars',()=>{
  const ids=REJECTED_VIEWMODEL_EXEMPLARS.map(x=>x.id);
  for(const id of ['mp5-legacy-worldforge-baseline','mp5-legacy-photo-relief','mp5-r1-early-worldforge','mp5-r2-parametric','mp5-r2-orange-stripe-refinement','mp5-r3-stage-one','mp5-r3-stage-two','mp5-c1-clean-room','mp5-c2-photo-solid']) assert.ok(ids.includes(id),id);
});

test('named rejected R1, R2, R3, C1 and C2 assets are blocked',()=>{
  for(const assetId of ['legacy WorldForge MP5 preview','MP5A3 R1','MP5A3 R2','MP5A3 R2 orange stripes','MP5A3 R3 Stage 1','MP5A3 R3 Stage 2','MP5A3 C1','MP5A3 C2']) {
    assert.ok(findRejectedViewmodelLineage({assetId}).length>0,assetId);
    assert.throws(()=>assertViewmodelCandidateAllowed({assetId}),{code:'VIEWMODEL_NEGATIVE_EXEMPLAR'});
  }
});

test('single-photo relief and mirrored-back construction signatures are blocked',()=>{
  assert.ok(findRejectedViewmodelLineage({weaponFamily:'MP5',authoring:{geometryStrategy:'single-photo-relief'}}).length>0);
  assert.ok(findRejectedViewmodelLineage({assetId:'MP5A3 candidate',geometry:{backFace:'mirrored-opposite-face'}}).length>0);
});

test('accepted in-game MP5A3 R4 is explicitly not blacklisted',()=>{
  assert.deepEqual(findRejectedViewmodelLineage({assetId:'MP5A3 R4',modelId:'mp5a3-r4-four-view'}),[]);
  assert.equal(validateWorldForgeViewmodelCandidate({assetId:'MP5A3 R4'}).allowed,true);
});

test('WorldForge admission function refuses a rejected model before promotion',()=>{
  assert.throws(()=>validateWorldForgeViewmodelCandidate({assetId:'MP5A3 R3 Stage 2'}),{code:'VIEWMODEL_NEGATIVE_EXEMPLAR'});
});
