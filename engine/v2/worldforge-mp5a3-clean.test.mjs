import test from 'node:test';
import assert from 'node:assert/strict';
import {MP5A3_CLEAN_ID,MP5A3_PROFILE,MP5A3_REFERENCE_SOURCES,buildMP5A3CleanGeometry} from './worldforge-mp5a3-clean.mjs';

test('clean-room candidate is independent and targets the MP5A3 retractable-stock variant',()=>{
  const g=buildMP5A3CleanGeometry();
  assert.equal(g.candidateId,MP5A3_CLEAN_ID);
  assert.match(g.profile.variant,/MP5A3/);
  assert.match(g.profile.variant,/retractable stock/);
  assert.equal(g.axes,'X=muzzle-to-stock; Y=vertical; Z=weapon width');
  assert.ok(g.componentPlan.length>=18);
});
test('published external envelope is stored without invented averaging',()=>{
  assert.equal(MP5A3_PROFILE.overallLengthExtended,.694);
  assert.equal(MP5A3_PROFILE.overallLengthCollapsed,.535);
  assert.equal(MP5A3_PROFILE.overallHeight,.260);
  assert.equal(MP5A3_PROFILE.overallWidth,.050);
  assert.equal(MP5A3_PROFILE.barrelLength,.225);
  assert.equal(MP5A3_PROFILE.sightRadius,.340);
  assert.equal(MP5A3_PROFILE.emptyWeightKg,3.25);
});
test('source manifest separates visual references from manufacturer dimension data',()=>{
  assert.ok(MP5A3_REFERENCE_SOURCES.some(s=>s.id==='iwm-left'));
  assert.ok(MP5A3_REFERENCE_SOURCES.some(s=>s.id==='iwm-right'));
  assert.ok(MP5A3_REFERENCE_SOURCES.some(s=>s.id==='hk-specs'));
  assert.ok(MP5A3_REFERENCE_SOURCES.every(s=>s.url.startsWith('https://')));
  assert.ok(buildMP5A3CleanGeometry().inferred.length>=3);
});
