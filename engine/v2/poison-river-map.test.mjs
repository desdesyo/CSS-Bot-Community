import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
 POISON_RIVER_SPEC,POISON_RIVER_JUMP_PLATFORMS,POISON_RIVER_JUMP_LINKS,
 isPoisonRiverWalkableAt,isPoisonRiverWaterAt,isPoisonRiverChannelAt,
 isPoisonRiverCollectorAt,poisonRiverChannelToWorld,
 samplePoisonRiverHeight,samplePoisonRiverWalkHeight,samplePoisonRiverTerrainSlope,samplePoisonRiverTerrainIterationHeight,advancePoisonRiverExposure,poisonRiverLocalToChannel
} from './poison-river-worldforge.mjs';

test('Poison River is authored directly in the user drawing coordinate frame',()=>{
 assert.equal(POISON_RIVER_SPEC.id,'poison-river');
 assert.equal(POISON_RIVER_SPEC.version,36);
 assert.equal(POISON_RIVER_SPEC.forestTreeCount,280);
 assert.equal(POISON_RIVER_SPEC.river.waterColor,'toxic-emerald');
 assert.equal(POISON_RIVER_SPEC.skyStyle,'city-v3-equirectangular-atmosphere');
 assert.deepEqual(POISON_RIVER_SPEC.crossings.slice(0,2).map(c=>c.walkFloor),[5.8,5.8]);
 assert.equal(POISON_RIVER_SPEC.forestStyle,'layered-conifer-boughs');
 assert.equal(POISON_RIVER_SPEC.mapRotationDegrees,0);
 assert.deepEqual(POISON_RIVER_SPEC.spawnAnchors,{T:{x:-45,z:-70},CT:{x:45,z:70}});
 assert.deepEqual([POISON_RIVER_SPEC.objectives.B.x,POISON_RIVER_SPEC.objectives.B.z],[-35,42]);
 assert.deepEqual([POISON_RIVER_SPEC.objectives.A.x,POISON_RIVER_SPEC.objectives.A.z],[35,-42]);
 assert.ok(POISON_RIVER_SPEC.spawnAnchors.T.x<0&&POISON_RIVER_SPEC.spawnAnchors.T.z<0,'T must be lower-left');
 assert.ok(POISON_RIVER_SPEC.spawnAnchors.CT.x>0&&POISON_RIVER_SPEC.spawnAnchors.CT.z>0,'CT must be upper-right');
 assert.ok(POISON_RIVER_SPEC.spawnAnchors.T.z<0&&POISON_RIVER_SPEC.objectives.A.z<0,'T and A must be below Z=0');
 assert.ok(POISON_RIVER_SPEC.spawnAnchors.T.z-POISON_RIVER_SPEC.spawnAnchors.T.x<0&&POISON_RIVER_SPEC.objectives.A.z-POISON_RIVER_SPEC.objectives.A.x<0,'T and A must share the southeast bank');
 assert.ok(POISON_RIVER_SPEC.spawnAnchors.CT.z>0&&POISON_RIVER_SPEC.objectives.B.z>0,'CT and B must be above Z=0');
 assert.ok(POISON_RIVER_SPEC.spawnAnchors.CT.z-POISON_RIVER_SPEC.spawnAnchors.CT.x>0&&POISON_RIVER_SPEC.objectives.B.z-POISON_RIVER_SPEC.objectives.B.x>0,'CT and B must share the northwest bank');
 assert.deepEqual(POISON_RIVER_SPEC.tacticalLanes.long.map(x=>[x.from,x.to]),[['T','B'],['CT','A']]);
 assert.deepEqual(POISON_RIVER_SPEC.tacticalLanes.short.map(x=>[x.from,x.to]),[['T','A'],['CT','B']]);
 assert.equal(POISON_RIVER_SPEC.crossings.length,3);
});

test('sculpted terrain places A high, B low and the diagonal channel between banks',()=>{
 assert.ok(samplePoisonRiverHeight(35,-42)>5);
 assert.ok(samplePoisonRiverHeight(-35,42)<0);
 const spread=(cx,cz)=>{let lo=Infinity,hi=-Infinity;for(let x=cx-12;x<=cx+12;x+=2)for(let z=cz-9;z<=cz+9;z+=2){const h=samplePoisonRiverHeight(x,z);lo=Math.min(lo,h);hi=Math.max(hi,h);}return hi-lo;};
 assert.ok(spread(35,-42)<.001);
 assert.ok(spread(-35,42)<.001);
 const river=poisonRiverChannelToWorld(0,0);
 assert.equal(isPoisonRiverChannelAt(river.x,river.z),true);
 assert.equal(isPoisonRiverWaterAt(river.x,river.z,-1),true);
 assert.ok(samplePoisonRiverWalkHeight(river.x,river.z)<-.2);
});

test('terrain is continuous and traversable instead of millimetre-hash pits',()=>{
 let maximumSlope=0,maximumStep=0,maxSlopeAt={x:0,z:0};
 for(let x=-82;x<=82;x+=2)for(let z=-82;z<=82;z+=2){
  const slope=samplePoisonRiverTerrainSlope(x,z,.5);if(slope>maximumSlope){maximumSlope=slope;maxSlopeAt={x,z};}
  maximumStep=Math.max(maximumStep,Math.abs(samplePoisonRiverHeight(x+.25,z)-samplePoisonRiverHeight(x,z)));
 }
 assert.ok(maximumSlope<1.15,'terrain grade should remain below a near-vertical climb: '+maximumSlope+' at '+JSON.stringify(maxSlopeAt));
 assert.ok(maximumStep<.35,'25cm movement must not hit a vertical height discontinuity: '+maximumStep);
 assert.ok(samplePoisonRiverTerrainSlope(-45,-70)<.05,'T spawn must be a broad flat pad');
 assert.ok(samplePoisonRiverTerrainSlope(45,70)<.05,'CT spawn must be a broad flat pad');
});

test('terrain iteration 02 follows the user drawing with two diagonal mountain ridges around the river gorge',async()=>{
 const sample=(along,cross)=>{const x=(along+cross)*Math.SQRT1_2,z=(along-cross)*Math.SQRT1_2;return samplePoisonRiverTerrainIterationHeight(x,z);};
 const river=sample(0,0),ridgeA=sample(-34,-23),ridgeB=sample(13,23);
 assert.ok(ridgeA>river+15,'first mountain ridge must visibly rise above the river gorge');
 assert.ok(ridgeB>river+20,'second mountain ridge must visibly rise above the river gorge');
 assert.ok(ridgeA>30&&ridgeB>35,'the terrain iteration must contain a real mountain mass, not a shallow ramp');
 const source=await readFile(new URL('./poison-river-worldforge.mjs',import.meta.url),'utf8');
 assert.match(source,/diagonal-central-mountain-massif-and-river-gorge/);
 assert.ok(source.includes('logs/IMG_20261204_215920.jpg'));
});

test('four fixed container platforms form five safe jumps',()=>{
 assert.equal(POISON_RIVER_JUMP_PLATFORMS.length,4);
 assert.equal(POISON_RIVER_JUMP_LINKS.length,5);
 const start=poisonRiverChannelToWorld(-8.5,-1.0),end=poisonRiverChannelToWorld(8.5,1.0);
 for(const point of [start,end]){
  assert.ok(Math.abs(samplePoisonRiverWalkHeight(point.x,point.z)-samplePoisonRiverHeight(point.x,point.z))<.001);
  assert.equal(isPoisonRiverWalkableAt(point.x,point.z),true);
  assert.equal(isPoisonRiverWaterAt(point.x,point.z,2.05),false);
 }
 assert.notDeepEqual(POISON_RIVER_JUMP_LINKS[0][0],POISON_RIVER_JUMP_LINKS[0][1]);
 assert.notDeepEqual(POISON_RIVER_JUMP_LINKS[4][0],POISON_RIVER_JUMP_LINKS[4][1]);
 for(const [index,pad] of POISON_RIVER_JUMP_PLATFORMS.entries()){
  const channel=poisonRiverLocalToChannel(pad.x,pad.z);
  assert.ok(Math.abs(channel.cross-([-5.4,-1.8,1.8,5.4][index]))<.15);
  assert.ok(Math.abs(samplePoisonRiverWalkHeight(pad.x,pad.z)-.55)<.001);
  assert.equal(pad.halfWidth,1.3);
  if(index>0)assert.ok(Math.hypot(pad.x-POISON_RIVER_JUMP_PLATFORMS[index-1].x,pad.z-POISON_RIVER_JUMP_PLATFORMS[index-1].z)>2.6,"containers must have real jump gaps");
  assert.equal(isPoisonRiverWalkableAt(pad.x,pad.z),true);
  assert.equal(isPoisonRiverWaterAt(pad.x,pad.z,.55),false);
 }
});

test('left bridge and right twin-barrel collector are dry traversable routes',()=>{
 const bridge=poisonRiverChannelToWorld(0,-50.84);
 assert.ok(Math.abs(samplePoisonRiverWalkHeight(bridge.x,bridge.z)-5.8)<.02);
 assert.equal(isPoisonRiverWaterAt(bridge.x,bridge.z,5.8),false);
 const bridgeRamp=poisonRiverChannelToWorld(22,-50.84);assert.equal(isPoisonRiverWalkableAt(bridgeRamp.x,bridgeRamp.z),true);assert.equal(isPoisonRiverWaterAt(bridgeRamp.x,bridgeRamp.z,samplePoisonRiverWalkHeight(bridgeRamp.x,bridgeRamp.z)),false);
 const collector=poisonRiverChannelToWorld(0,54.73);
 assert.ok(Math.abs(samplePoisonRiverWalkHeight(collector.x,collector.z)-5.8)<.02);
 assert.equal(isPoisonRiverCollectorAt(collector.x,collector.z),true);
 assert.equal(isPoisonRiverWaterAt(collector.x,collector.z,5.8),false);
 const collectorRamp=poisonRiverChannelToWorld(22,54.73);assert.equal(isPoisonRiverWalkableAt(collectorRamp.x,collectorRamp.z),true);assert.equal(isPoisonRiverWaterAt(collectorRamp.x,collectorRamp.z,samplePoisonRiverWalkHeight(collectorRamp.x,collectorRamp.z)),false);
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
 assert.match(source,/PR City V3 sunset sky atmosphere/);
 assert.match(source,/PR City V3 sunset equirectangular atmosphere/);
 assert.match(source,/PR toxic emerald water texture/);
 assert.match(source,/PR winding toxic emerald river surface/);
 assert.match(source,/PR WorldForge authored conifer bough mesh/);
 assert.match(source,/PR WorldForge dense pine needle spray/);
 assert.match(source,/function createGrassTemplate/);
 assert.match(source,/PR WorldForge authored summer grass tuft/);
 assert.match(source,/instanced-summer-grass-clumps/);
 assert.match(source,/PR dry collector concrete portal collar/);
 assert.match(source,/new B\.MirrorTexture/);
 assert.match(source,/const along=clamp\(\(x\+z\+164\)\/328/);
 assert.match(source,/reflectionReady/);
 assert.doesNotMatch(source,/CreateSphere\("PR WorldForge irregular foliage bough cluster"/);
 assert.match(source,/dual-ridge-valley-heightfield/);
 assert.match(source,/material.backFaceCulling=false/);
 assert.match(source,/PR southern T to A packed-earth trail/);
 assert.match(source,/PR WorldForge understory shrub lobe/);
 assert.match(source,/PR CT SWAT armored transport van/);
 assert.match(source,/PR CT marked patrol sedan west/);
 assert.match(source,/PR CT ballistic shield/);
 assert.match(source,/PR CT operation map board/);
 assert.match(source,/PR T explosive preparation table/);
 assert.match(source,/PR T base abandoned tactical body torso/);
 assert.doesNotMatch(source,/PR WorldForge needle cluster template/);
 assert.match(source,/instanced-layered-conifer-needle-tiers/);
 assert.match(source,/vd\.uvs=uvs/);
 assert.match(source,/function buildRiverBanks/);
 assert.match(source,/PR wet silt riverbank/);
 assert.match(source,/PR gravel shelf riverbank/);
 assert.match(source,/PR left bridge individually laid timber plank/);
 assert.doesNotMatch(source,/CreateCylinder\("PR WorldForge tapered conifer crown tier"/);
 assert.match(source,/rampsPassed/);
 assert.match(source,/i<10000&&treeCount<POISON_RIVER_SPEC\.forestTreeCount/);
 assert.match(source,/treeCount!==POISON_RIVER_SPEC\.forestTreeCount/);
 assert.match(source,/instanced-authored-conifer-trunks/);
 assert.match(source,/instanced-bark-boughs/);
 assert.doesNotMatch(source,/mapRotationDegrees:\s*90/);
 assert.doesNotMatch(source,/from ['"]\.\/poison-river-map\.mjs/);
});
