import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from './poison-river-layout.mjs';
import { planStage1Forest, partitionPointsByCell, refreshSpatialInstanceBounds, planTreeCollisionBoxes, applySpatialThinInstances, rockRadius, spruceRimPoint } from './poison-river-stage1-forest.mjs';

test('Stage 1 woodland is deterministic, instanced and keeps authored routes clear',()=>{
  const plan=planStage1Forest(),again=planStage1Forest();
  assert.equal(plan.treeCount,460);
  assert.equal(plan.shrubCount,160);
  assert.equal(plan.rockCount,80);
  assert.deepEqual(plan.trees,again.trees);
  assert.deepEqual(plan.shrubs,again.shrubs);
  assert.deepEqual(plan.rocks,again.rocks);
  assert.equal(plan.style,'mixed-autumn-forest');
  for(const p of plan.trees){
    assert.ok(p.x>=-84&&p.x<=84&&p.z>=-158&&p.z<=158);
    assert.ok(L.trailDistance(p.x,p.z)>=4.8);
    assert.ok(L.sourceStreamDistance(p.x,p.z)>=5);
    assert.ok(L.mountainHeight(p.x,p.z)<=12);
    assert.ok(!['T','CT'].some(n=>L.zoneDistance(n,p.x,p.z)<14));
    assert.ok(!['A','B'].some(n=>L.zoneDistance(n,p.x,p.z)<16));
  }
  for(const p of plan.rocks){
    assert.ok(p.x>=-84&&p.x<=84&&p.z>=-158&&p.z<=158);
    assert.ok(L.trailDistance(p.x,p.z)>=7.5);
    assert.ok(L.sourceStreamDistance(p.x,p.z)>=5);
    assert.ok(L.mountainHeight(p.x,p.z)<=12);
    assert.ok(!['T','CT'].some(n=>L.zoneDistance(n,p.x,p.z)<14));
    assert.ok(!['A','B'].some(n=>L.zoneDistance(n,p.x,p.z)<16));
  }
});

test('mobile woodland retains a dense visible tree line with a lighter understory budget',()=>{
  const plan=planStage1Forest({mobile:true});
  assert.equal(plan.treeCount,320);
  assert.equal(plan.shrubCount,110);
  assert.equal(plan.rockCount,50);
  assert.equal(plan.trees.length,320);
  assert.equal(plan.shrubs.length,110);
  assert.equal(plan.rocks.length,50);
});

test('spatial forest batches partition every instance exactly once with stable local bounds',()=>{
  const points=[{id:'a',x:-49,z:-1},{id:'b',x:-1,z:-1},{id:'c',x:0,z:0},{id:'d',x:47,z:47},{id:'e',x:48,z:48},{id:'f',x:96,z:-48}];
  const cells=partitionPointsByCell(points,48);
  const flattened=cells.flatMap(c=>c.points);
  assert.equal(flattened.length,points.length);
  assert.deepEqual(flattened.map(p=>p.id).sort(),points.map(p=>p.id).sort());
  assert.equal(new Set(flattened.map(p=>p.id)).size,points.length);
  for(const cell of cells)for(const p of cell.points){
    assert.equal(Math.floor(p.x/48),cell.x);
    assert.equal(Math.floor(p.z/48),cell.z);
  }
  assert.deepEqual(cells.map(c=>c.key),partitionPointsByCell(points,48).map(c=>c.key));
});


test('spatial thin-instance bounds are refreshed after each populated chunk',()=>{
  const calls=[];
  const mesh={thinInstanceRefreshBoundingInfo(force){calls.push(['bounds',force]);},computeWorldMatrix(force){calls.push(['world',force]);}};
  refreshSpatialInstanceBounds(mesh);
  assert.deepEqual(calls,[['bounds',true],['world',true]]);
});

test('tree collision AABBs preserve every trunk blocker without scene meshes',()=>{
  const boxes=planTreeCollisionBoxes([{x:2,y:3,z:4,scale:2},{x:-1,y:0,z:8,scale:1}]);
  assert.equal(boxes.length,2);
  assert.deepEqual(boxes[0],{name:'PR forest tree collider 0',minX:1.38,maxX:2.62,minY:3,maxY:15.4,minZ:3.38,maxZ:4.62});
  assert.ok(boxes[1].minY===0&&boxes[1].maxY===6.2);
});

test('every spatial cell owns its geometry, so one cell cannot overwrite another cell matrices',()=>{
  // Mirrors Babylon: clone() shares geometry and thin-instance buffers are stored on the geometry.
  const make=geometry=>({name:'t',geometry,metadata:null,
    clone(){return make(this.geometry);},
    makeGeometryUnique(){this.geometry={...this.geometry};},
    thinInstanceSetBuffer(kind,data){this.geometry[kind]=data;}});
  const meshes=[],template=make({});
  template.clone=function(){const m=make(this.geometry);meshes.push(m);return m;};
  const points=[{x:1,z:1},{x:101,z:1},{x:201,z:1}];
  applySpatialThinInstances(template,points,group=>group.map(p=>p.x),'test',48);
  assert.deepEqual([template,...meshes].map(m=>m.geometry.matrix),[[1],[101],[201]]);
});

test('rock roughening is bounded and identical for duplicated vertices',()=>{
  const r=rockRadius(.5,.5,.7,7);
  assert.equal(rockRadius(.5,.5,.7,7),r);
  assert.ok(r>=.82&&r<=1.12);
});

test('spruce tier rim alternates long and short points all the way round',()=>{
  const reach=Array.from({length:16},(_,i)=>spruceRimPoint(Math.cos(i*Math.PI/8),Math.sin(i*Math.PI/8)).reach);
  reach.forEach((r,i)=>assert.notEqual(r,reach[(i+1)%16]));
});
