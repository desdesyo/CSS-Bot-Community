import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from './poison-river-layout.mjs';
import { FENCE, planFence, planOuterForest } from './poison-river-stage1-environment.mjs';
import { ambienceMix } from './poison-river-stage1-audio.mjs';
import { TREE_SPECIES, planStage1Forest } from './poison-river-stage1-forest.mjs';

test('perimeter fence stays outside the playable bounds and leaves only the authored gate openings',()=>{
  const {spans}=planFence();
  for(const s of spans)for(const p of [s.a,s.b])assert.ok(Math.abs(p.x)>75||Math.abs(p.z)>150);
  const total=spans.reduce((sum,s)=>sum+Math.hypot(s.b.x-s.a.x,s.b.z-s.a.z),0);
  const open=FENCE.gates.reduce((sum,g)=>sum+g.width,0);
  assert.ok(Math.abs(total+open-4*(FENCE.halfX+FENCE.halfZ))<1e-6);
});
test('outer woodland never enters the playable rectangle',()=>{
  for(const p of planOuterForest())assert.ok(p.x<=-78||Math.abs(p.z)>=153.5);
});
test('woodland mixes every species and keeps conifers in the majority of any single species',()=>{
  const counts={};for(const t of planStage1Forest().trees)counts[t.species]=(counts[t.species]||0)+1;
  for(const name of TREE_SPECIES)assert.ok(counts[name]>10,name);
  assert.ok(counts.spruce>=460/3);
});
test('ambience follows the river and tunnel and never exceeds unity',()=>{
  const bank=ambienceMix(0,L.riverCentreZ(0)),far=ambienceMix(0,-120);
  assert.ok(bank.river>.9&&far.river===0);
  const tx=L.planToWorld(L.CROSSINGS.tunnel.u,1000).x;
  assert.ok(ambienceMix(tx,0).crickets<.5);
  for(const v of Object.values(bank))assert.ok(v>=0&&v<=1);
});
