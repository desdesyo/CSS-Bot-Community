import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
 POISON_RIVER_SPEC,POISON_RIVER_JUMP_PLATFORMS,POISON_RIVER_JUMP_LINKS,
 isPoisonRiverWalkableAt,isPoisonRiverWaterAt,isPoisonRiverChannelAt,
 isPoisonRiverCollectorAt,poisonRiverChannelToWorld,
 samplePoisonRiverHeight,samplePoisonRiverWalkHeight,samplePoisonRiverTerrainSlope,advancePoisonRiverExposure,poisonRiverLocalToChannel
} from './poison-river-worldforge.mjs';

test('Poison River is authored directly in the user drawing coordinate frame',()=>{
 assert.equal(POISON_RIVER_SPEC.id,'poison-river');
 assert.equal(POISON_RIVER_SPEC.version,25);
 assert.equal(POISON_RIVER_SPEC.river.waterColor,'toxic-yellow');
 assert.equal(POISON_RIVER_SPEC.skyStyle,'overcast-clouds');
 assert.equal(POISON_RIVER_SPEC.forestStyle,'layered-conifer-boughs');
 assert.equal(POISON_RIVER_SPEC.mapRotationDegrees,0);
 assert.deepEqual(POISON_RIVER_SPEC.spawnAnchors,{T:{x:20,z:54},CT:{x:18,z:-62}});
 assert.deepEqual([POISON_RIVER_SPEC.objectives.B.x,POISON_RIVER_SPEC.objectives.B.z],[-38,-42]);
 assert.deepEqual([POISON_RIVER_SPEC.objectives.A.x,POISON_RIVER_SPEC.objectives.A.z],[58,60]);
 assert.deepEqual(POISON_RIVER_SPEC.tacticalLanes.long.map(x=>[x.from,x.to]),[['T','B'],['CT','A']]);
 assert.deepEqual(POISON_RIVER_SPEC.tacticalLanes.short.map(x=>[x.from,x.to]),[['T','A'],['CT','B']]);
 assert.equal(POISON_RIVER_SPEC.crossings.length,3);
});

test('sculpted terrain places A high, B low and the diagonal channel between banks',()=>{
 assert.ok(samplePoisonRiverHeight(58,60)>5);
 assert.ok(samplePoisonRiverHeight(-38,-42)<0);
 const spread=(cx,cz)=>{let lo=Infinity,hi=-Infinity;for(let x=cx-12;x<=cx+12;x+=2)for(let z=cz-9;z<=cz+9;z+=2){const h=samplePoisonRiverHeight(x,z);lo=Math.min(lo,h);hi=Math.max(hi,h);}return hi-lo;};
 assert.ok(spread(58,60)<.001);
 assert.ok(spread(-38,-42)<.001);
 const river=poisonRiverChannelToWorld(0,0);
 assert.equal(isPoisonRiverChannelAt(river.x,river.z),true);
 assert.equal(isPoisonRiverWaterAt(river.x,river.z,-1),true);
 assert.ok(samplePoisonRiverWalkHeight(river.x,river.z)<-.2);
});

test('terrain is continuous and traversable instead of millimetre-hash pits',()=>{
 let maximumSlope=0,maximumStep=0;
 for(let x=-82;x<=82;x+=2)for(let z=-82;z<=82;z+=2){
  maximumSlope=Math.max(maximumSlope,samplePoisonRiverTerrainSlope(x,z,.5));
  maximumStep=Math.max(maximumStep,Math.abs(samplePoisonRiverHeight(x+.25,z)-samplePoisonRiverHeight(x,z)));
 }
 assert.ok(maximumSlope<1.15,'terrain grade should remain below a near-vertical climb: '+maximumSlope);
 assert.ok(maximumStep<.35,'25cm movement must not hit a vertical height discontinuity: '+maximumStep);
 assert.ok(samplePoisonRiverTerrainSlope(20,54)<.05,'T spawn must be a broad flat pad');
 assert.ok(samplePoisonRiverTerrainSlope(18,-62)<.05,'CT spawn must be a broad flat pad');
});

test('four fixed container platforms form five safe jumps',()=>{
 assert.equal(POISON_RIVER_JUMP_PLATFORMS.length,4);
 assert.equal(POISON_RIVER_JUMP_LINKS.length,5);
 const start=poisonRiverChannelToWorld(-7.5,-.5),end=poisonRiverChannelToWorld(7.5,.5);
 for(const point of [start,end]){
  assert.ok(Math.abs(samplePoisonRiverWalkHeight(point.x,point.z)-1.0)<.1);
  assert.equal(isPoisonRiverWalkableAt(point.x,point.z),true);
  assert.equal(isPoisonRiverWaterAt(point.x,point.z,2.05),false);
 }
 assert.notDeepEqual(POISON_RIVER_JUMP_LINKS[0][0],POISON_RIVER_JUMP_LINKS[0][1]);
 assert.notDeepEqual(POISON_RIVER_JUMP_LINKS[4][0],POISON_RIVER_JUMP_LINKS[4][1]);
 for(const [index,pad] of POISON_RIVER_JUMP_PLATFORMS.entries()){
  const channel=poisonRiverLocalToChannel(pad.x,pad.z);
  assert.ok(Math.abs(channel.cross-([-4.5,-1.5,1.5,4.5][index]))<.15);
  assert.ok(Math.abs(samplePoisonRiverWalkHeight(pad.x,pad.z)-.55)<.001);
  assert.equal(isPoisonRiverWalkableAt(pad.x,pad.z),true);
  assert.equal(isPoisonRiverWaterAt(pad.x,pad.z,.55),false);
 }
});

test('left bridge and right twin-barrel collector are dry traversable routes',()=>{
 const bridge=poisonRiverChannelToWorld(0,-50.84);
 assert.ok(Math.abs(samplePoisonRiverWalkHeight(bridge.x,bridge.z)-5.8)<.02);
 assert.equal(isPoisonRiverWaterAt(bridge.x,bridge.z,5.8),false);
 const collector=poisonRiverChannelToWorld(0,52.48);
 assert.ok(Math.abs(samplePoisonRiverWalkHeight(collector.x,collector.z)-.48)<.02);
 assert.equal(isPoisonRiverCollectorAt(collector.x,collector.z),true);
 assert.equal(isPoisonRiverWaterAt(collector.x,collector.z,.48),false);
});

test('toxic river exposure applies one escalating HP-only damage tick per second',()=>{
 const expected=[12,16,20,24,28],actual=[];let elapsed=0;
 for(let frame=0;frame<100;frame++){
  const result=advancePoisonRiverExposure(elapsed,.05);elapsed=result.elapsedSeconds;
  if(result.damage)actual.push({second:result.second,damage:result.damage,ticks:result.ticks});
  assert.equal(result.dead,frame===99);
 }
 assert.deepEqual(actual,expected.map((damage,index)=>({second:index+1,damage,ticks:1})));
 const noDamage=advancePoisonRiverExposure(2.05,.05);
 assert.equal(noDamage.damage,0);
 assert.equal(noDamage.ticks,0);
});

test('forest trunks and boughs are authored through the native WorldForge modeler',async()=>{
 const source=await readFile(new URL('./poison-river-worldforge.mjs',import.meta.url),'utf8');
 assert.match(source,/buildSweepGeometry/);
 assert.match(source,/ground.checkCollisions=false/);
 assert.match(source,/Math.abs\(t-\.5\)<\.09/);
 assert.match(source,/PR overcast sky/);
 assert.match(source,/PR overcast cloud texture/);
 assert.match(source,/PR toxic yellow water texture/);
 assert.match(source,/PR winding toxic yellow river surface/);
 assert.match(source,/PR WorldForge tapered conifer crown tier/);
 assert.doesNotMatch(source,/PR WorldForge needle cluster template/);
 assert.match(source,/instanced-layered-conifer-needle-tiers/);
 assert.match(source,/rampsPassed/);
 assert.match(source,/i<10000&&treeCount<POISON_RIVER_SPEC\.forestTreeCount/);
 assert.match(source,/treeCount!==POISON_RIVER_SPEC\.forestTreeCount/);
 assert.match(source,/instanced-authored-conifer-trunks/);
 assert.match(source,/instanced-bark-boughs/);
 assert.doesNotMatch(source,/mapRotationDegrees:\s*90/);
 assert.doesNotMatch(source,/from ['"]\.\/poison-river-map\.mjs/);
});
