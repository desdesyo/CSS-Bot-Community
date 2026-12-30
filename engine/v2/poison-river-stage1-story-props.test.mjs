import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from './poison-river-layout.mjs';
import { planStage1StoryProps } from './poison-river-stage1-story-props.mjs';

test('T and CT narrative props stay anchored to their authored spawn zones',()=>{
  const plan=planStage1StoryProps();
  const t=L.planToWorld((L.ZONES.T.u0+L.ZONES.T.u1)/2,(L.ZONES.T.v0+L.ZONES.T.v1)/2);
  const ct=L.planToWorld((L.ZONES.CT.u0+L.ZONES.CT.u1)/2,(L.ZONES.CT.v0+L.ZONES.CT.v1)/2);
  assert.deepEqual(plan.T.spawn,{x:t.x,z:t.z});
  assert.deepEqual(plan.CT.spawn,{x:ct.x,z:ct.z});
  assert.equal(plan.T.vehicle.kind,'damaged-pickup');
  assert.equal(plan.CT.vehicle.kind,'assault-van');
  assert.equal(plan.anchoredToSpawnZones,true);
  assert.equal(plan.routeClearanceMeters,8);
});

test('spawn props remain inside the playable bounds and clear of authored routes',()=>{
  const plan=planStage1StoryProps();
  const points=[plan.T.vehicle,plan.T.barrier,plan.T.evidenceTable,...plan.T.crates,...plan.T.drums,plan.CT.vehicle,plan.CT.operationBoard,...plan.CT.crates];
  for(const p of points){
    assert.ok(Math.abs(p.x)<=73&&Math.abs(p.z)<=148);
    assert.ok(L.trailDistance(p.x,p.z)>=8);
  }
  assert.equal(plan.T.vehicle.y,L.walkHeight(plan.T.vehicle.x,plan.T.vehicle.z));
  assert.equal(plan.CT.vehicle.y,L.walkHeight(plan.CT.vehicle.x,plan.CT.vehicle.z));
});
