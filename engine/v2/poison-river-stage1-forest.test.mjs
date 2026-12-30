import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from './poison-river-layout.mjs';
import { planStage1Forest } from './poison-river-stage1-forest.mjs';

test('Stage 1 woodland is deterministic, instanced and keeps authored routes clear',()=>{
  const plan=planStage1Forest(),again=planStage1Forest();
  assert.equal(plan.treeCount,280);
  assert.equal(plan.shrubCount,90);
  assert.deepEqual(plan.trees,again.trees);
  assert.deepEqual(plan.shrubs,again.shrubs);
  assert.equal(plan.style,'layered-conifer-boughs');
  for(const p of plan.trees){
    assert.ok(p.x>=-84&&p.x<=84&&p.z>=-158&&p.z<=158);
    assert.ok(L.trailDistance(p.x,p.z)>=4.8);
    assert.ok(L.sourceStreamDistance(p.x,p.z)>=5);
    assert.ok(L.mountainHeight(p.x,p.z)<=12);
    assert.ok(!['T','CT'].some(n=>L.zoneDistance(n,p.x,p.z)<21));
    assert.ok(!['A','B'].some(n=>L.zoneDistance(n,p.x,p.z)<23));
  }
});

test('mobile woodland retains a dense visible tree line with a lighter understory budget',()=>{
  const plan=planStage1Forest({mobile:true});
  assert.equal(plan.treeCount,220);
  assert.equal(plan.shrubCount,60);
  assert.equal(plan.trees.length,220);
  assert.equal(plan.shrubs.length,60);
});
