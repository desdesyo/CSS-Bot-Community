import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
 POISON_RIVER_SPEC,POISON_RIVER_JUMP_PLATFORMS,POISON_RIVER_JUMP_LINKS,findPoisonRiverJumpPadAt,
 isPoisonRiverWalkableAt,isPoisonRiverWaterAt,isPoisonRiverChannelAt,
 isPoisonRiverTunnelAt,poisonRiverChannelToWorld,
 samplePoisonRiverHeight,samplePoisonRiverWalkHeight,samplePoisonRiverTerrainSlope,
 samplePoisonRiverTerrainIterationHeight,advancePoisonRiverExposure,poisonRiverLocalToChannel
} from './poison-river-worldforge.mjs';

test('iteration 1 uses the latest user blueprint axes and the three-pass layout',()=>{
 assert.equal(POISON_RIVER_SPEC.id,'poison-river');
 assert.equal(POISON_RIVER_SPEC.version,41);
 assert.equal(POISON_RIVER_SPEC.orientation,'X-width-1000m_Y-length-2000m_Z-height');
 assert.deepEqual(POISON_RIVER_SPEC.bounds,{width:1000,length:2000,height:10,units:'meters'});
 assert.deepEqual([POISON_RIVER_SPEC.objectives.A.elevation,POISON_RIVER_SPEC.objectives.B.elevation],[2.5,.35]);
 assert.deepEqual(POISON_RIVER_SPEC.terrain,{style:'mostly-flat-forest-floor',maximumNaturalRelief:1.2,laboratoryRise:2.5,localTunnelBerm:4.2,largeMountains:false,deepGorges:false});
 assert.deepEqual(POISON_RIVER_SPEC.perimeterFence,{type:'chain-link',height:2.1,barbedWire:true,continuous:true});
 assert.equal(POISON_RIVER_SPEC.forestTreeCount,280);
 assert.equal(POISON_RIVER_SPEC.river.axis,'east-west');
 assert.equal(POISON_RIVER_SPEC.river.waterColor,'toxic-yellow');
 assert.equal(POISON_RIVER_SPEC.skyStyle,'overcast-neutral-clouded-atmosphere');
 assert.deepEqual(POISON_RIVER_SPEC.crossings.map(c=>c.walkFloor),[0,0,0]);
 assert.deepEqual(POISON_RIVER_SPEC.crossings.map(c=>c.id),['left-bridge','mid-container-jump','right-mountain-tunnel']);
 assert.deepEqual(POISON_RIVER_SPEC.crossings.map(c=>[c.x,c.z]),[[-58,0],[0,0],[58,0]]);
 assert.deepEqual([POISON_RIVER_SPEC.crossings[0].deckHalfLength,POISON_RIVER_SPEC.crossings[0].approachHalfLength],[23,35]);
 assert.equal(POISON_RIVER_SPEC.crossings[0].type,'timber-bridge-over-toxic-river');
 assert.equal(POISON_RIVER_SPEC.crossings[2].type,'dry-tunnel-under-small-forest-berm');
 assert.equal(POISON_RIVER_SPEC.mapRotationDegrees,0);
 assert.deepEqual(POISON_RIVER_SPEC.spawnAnchors,{T:{x:-45,z:-70,elevation:.2},CT:{x:45,z:70,elevation:.35}});
 assert.deepEqual(POISON_RIVER_SPEC.verticalRange,{min:-3,max:5.5});
 assert.deepEqual([POISON_RIVER_SPEC.objectives.B.x,POISON_RIVER_SPEC.objectives.B.z],[-35,42]);
 assert.deepEqual([POISON_RIVER_SPEC.objectives.A.x,POISON_RIVER_SPEC.objectives.A.z],[35,-42]);
 assert.ok(POISON_RIVER_SPEC.spawnAnchors.T.x<0&&POISON_RIVER_SPEC.spawnAnchors.T.z<0);
 assert.ok(POISON_RIVER_SPEC.spawnAnchors.CT.x>0&&POISON_RIVER_SPEC.spawnAnchors.CT.z>0);
 assert.deepEqual(POISON_RIVER_SPEC.tacticalLanes.long.map(x=>[x.from,x.to,x.crossing]),[['T','B','left-bridge'],['CT','A','right-mountain-tunnel']]);
 assert.equal(POISON_RIVER_SPEC.crossings.length,3);
});

test('the three passages share exactly height zero while surrounding terrain has the authored profile',()=>{
 const bridge={x:-58,z:0},tunnel={x:58,z:0};
 for(const p of [bridge,tunnel])assert.ok(Math.abs(samplePoisonRiverWalkHeight(p.x,p.z))<.02,'solid passage floor must be height 0');
 for(const z of [-23,-18,0,18,23])assert.ok(Math.abs(samplePoisonRiverWalkHeight(-58,z))<.001,'the entire timber bridge deck must remain at height zero');
 for(const z of [-23,-18,-9.2,-4.1,0,4.1,9.2,18,23])assert.equal(isPoisonRiverWalkableAt(-58,z),true,'the solid bridge deck must remain walkable across its full length');
 for(const z of [-11,-8,-4,0,4,8,11])assert.equal(isPoisonRiverWalkableAt(58,z),true,'the dry tunnel floor must remain walkable through its full length');
 for(const z of [-32,32])assert.equal(isPoisonRiverWalkableAt(-58,z),true,'stone approach ramps must be walkable');
 for(const p of POISON_RIVER_JUMP_PLATFORMS)assert.ok(Math.abs(samplePoisonRiverWalkHeight(p.x,p.z))<.001,'MID container top must be height 0');
 assert.ok(samplePoisonRiverHeight(-58,0)>-3.5&&samplePoisonRiverHeight(-58,0)<1,'bridge crosses shallow river, not a deep gorge');
 assert.ok(samplePoisonRiverHeight(0,0)>-3.5&&samplePoisonRiverHeight(0,0)<1,'MID lies in the shallow toxic channel');
 assert.ok(samplePoisonRiverHeight(68,18)>1&&samplePoisonRiverHeight(68,18)<5.5,'dry tunnel passes under a small berm, not a mountain');
 assert.equal(isPoisonRiverTunnelAt(tunnel.x,tunnel.z),true);
 assert.equal(isPoisonRiverWaterAt(bridge.x,bridge.z,0),false);
 assert.equal(isPoisonRiverWaterAt(tunnel.x,tunnel.z,0),false);
});

test('the toxic river follows the east-west axis between the upper and lower map halves',()=>{
 for(const x of [-55,0,55])assert.equal(isPoisonRiverChannelAt(x,0),true);
 assert.equal(isPoisonRiverChannelAt(0,35),false);
 assert.equal(isPoisonRiverWaterAt(0,0,-1),true);
 assert.equal(isPoisonRiverWaterAt(0,0,0),false);
 assert.equal(POISON_RIVER_JUMP_PLATFORMS.length,4);
 assert.equal(POISON_RIVER_JUMP_LINKS.length,5);
 for(const [i,p] of POISON_RIVER_JUMP_PLATFORMS.entries()){
  const channel=poisonRiverLocalToChannel(p.x,p.z);
  assert.ok(Math.abs(channel.cross-[-5.4,-1.8,1.8,5.4][i])<.2);
  assert.ok(Math.abs(samplePoisonRiverWalkHeight(p.x,p.z))<.001);
  assert.equal(p.top,0);
  assert.equal(isPoisonRiverWalkableAt(p.x,p.z),true);
  assert.equal(isPoisonRiverWaterAt(p.x,p.z,0),false);
 }
});

test('the left bridge and right dry mountain tunnel have independent level-zero approaches',()=>{
 for(const x of [-58,58])for(const side of [-1,1]){
  const p={x,z:side*18};
  assert.equal(isPoisonRiverWalkableAt(p.x,p.z),true);
  assert.ok(samplePoisonRiverWalkHeight(p.x,p.z)>=Math.min(0,samplePoisonRiverHeight(p.x,p.z))-.02);
  assert.equal(isPoisonRiverWaterAt(p.x,p.z,samplePoisonRiverWalkHeight(p.x,p.z)),false);
 }
 const tunnel={x:58,z:0};
 assert.equal(isPoisonRiverTunnelAt(tunnel.x,tunnel.z),true);
});

test('terrain is continuous and the spawn pads are flat',()=>{
 let maximumSlope=0,maximumStep=0,maxSlopeAt={x:0,z:0};
 for(let x=-82;x<=82;x+=2)for(let z=-82;z<=82;z+=2){
  const slope=samplePoisonRiverTerrainSlope(x,z,.5);
  if(isPoisonRiverWalkableAt(x,z)&&slope>maximumSlope){maximumSlope=slope;maxSlopeAt={x,z};}
  if(isPoisonRiverWalkableAt(x,z)&&isPoisonRiverWalkableAt(x+.25,z))maximumStep=Math.max(maximumStep,Math.abs(samplePoisonRiverWalkHeight(x+.25,z)-samplePoisonRiverWalkHeight(x,z)));
 }
 assert.ok(maximumSlope<=1.15,'walkable terrain grade exceeds traversal limit: '+maximumSlope+' at '+JSON.stringify(maxSlopeAt));
 assert.ok(maximumStep<.35,'25cm movement crosses a walkable height discontinuity: '+maximumStep);
 assert.equal(isPoisonRiverWalkableAt(68,18),true,'small earth berm remains walkable on foot outside the toxic channel');
 assert.ok(samplePoisonRiverTerrainSlope(-45,-70)<.05,'T spawn must be a broad flat pad');
 assert.ok(samplePoisonRiverTerrainSlope(45,70)<.05,'CT spawn must be a broad flat pad');
 assert.ok(samplePoisonRiverHeight(35,-42)>2.2&&samplePoisonRiverHeight(35,-42)<2.8,'A laboratory is raised only a few metres');
 assert.ok(samplePoisonRiverHeight(-35,42)>0&&samplePoisonRiverHeight(-35,42)<.8,'B server compound stays near forest-floor height');
 assert.ok(samplePoisonRiverHeight(-45,-70)>-.3&&samplePoisonRiverHeight(-45,-70)<.7,'T base remains forest floor');
 assert.ok(samplePoisonRiverHeight(45,70)>-.2&&samplePoisonRiverHeight(45,70)<.8,'CT base remains forest floor');
});

test('terrain-only preview and runtime use the same iteration-1 heightfield',()=>{
 for(const [x,z] of [[-58,0],[0,0],[58,18],[-45,-70],[35,-42]])assert.equal(samplePoisonRiverTerrainIterationHeight(x,z),samplePoisonRiverHeight(x,z));
});

test('toxic river exposure applies escalating HP-only damage each second',()=>{
 const expected=[12,16,20,24,28],actual=[];let elapsed=0;
 for(let frame=0;frame<100;frame++){
  const result=advancePoisonRiverExposure(elapsed,.05);elapsed=result.elapsedSeconds;
  if(result.damage)actual.push({second:result.second,damage:result.damage,ticks:result.ticks});
  assert.equal(result.dead,frame===99);
 }
 assert.deepEqual(actual,expected.map((damage,index)=>({second:index+1,damage,ticks:1})));
});

test('the WorldForge runtime is tied to the latest authored plan and has no diagonal mountain fallback',async()=>{
 const source=await readFile(new URL('./poison-river-worldforge.mjs',import.meta.url),'utf8');
 assert.ok(source.includes('logs/IMG_20261205_193101.jpg'));
 assert.match(source,/X-width-1000m_Y-length-2000m_Z-height/);
 assert.match(source,/bounds:Object.freeze\(\{width:1000,length:2000,height:10,units:"meters"\}\)/);
 assert.match(source,/poisonRiverWorldAxes/);
 assert.match(source,/mostly-flat-forest-floor-with-small-lab-rise-and-local-tunnel-berm/);
 assert.match(source,/full perimeter galvanized chain-link mesh/);
 assert.match(source,/perimeter continuous barbed wire/);
 assert.match(source,/PR B hacker network service van/);
 assert.match(source,/PR A laboratory chemical storage tank/);
 assert.match(source,/PR T localized rockfall boulder/);
 assert.match(source,/PR T scattered handwritten operation paper/);
 assert.match(source,/PR left bridge individually laid timber plank/);
 assert.match(source,/PR bridge under-deck cross bearer .*mats\.steel,false\)/,'under-deck supports must not create 2D navigation blockers across the bridge deck');
 assert.match(source,/PR right dry forest-berm tunnel/);
 assert.match(source,/arched-concrete-earth-berm-tunnel/);
 assert.match(source,/openFloor:true/);
 assert.match(source,/PR molded plastic crossing container/);
 assert.match(source,/PR toxic yellow water/);
 assert.match(source,/PR overcast equirectangular atmosphere/);
 assert.match(source,/mostly-flat forest floor/);
 assert.match(source,/small local earth berm/);
 assert.match(source,/PR breached south perimeter gate leaf/);
 assert.doesNotMatch(source,/southwest-to-northeast/);
 assert.doesNotMatch(source,/diagonal-central-mountain-massif/);
 assert.doesNotMatch(source,/dual-ridge-valley-heightfield/);
});


test('jump pad detection matches the inner walkable footprint, not the decorative outer edge',()=>{
 const pad=POISON_RIVER_JUMP_PLATFORMS[0];
 assert.equal(findPoisonRiverJumpPadAt(pad.x+.9,pad.z),-1);
 assert.equal(findPoisonRiverJumpPadAt(pad.x+.5,pad.z),0);
 assert.equal(findPoisonRiverJumpPadAt(pad.x,pad.z),0);
});

test('runtime crossing floors and approaches expose solid collision surfaces',async()=>{
 const source=await readFile(new URL('./poison-river-worldforge.mjs',import.meta.url),'utf8');
 assert.match(source,/PR left bridge individually laid timber plank .*mats\\.wood\\);plank\\.checkCollisions=true/,'every bridge deck plank must collide with the player');
 assert.match(source,/PR right mountain tunnel continuous walk floor .*mats\\.concrete\\);tunnelFloor\\.checkCollisions=true/,'tunnel floor must collide with the player');
 assert.match(source,/north-south-crossing-ramp.*collisionSurface:true/s,'approach ramp meshes must advertise and enable collision');
 assert.match(source,/PR bridge under-deck cross bearer .*mats\\.steel,false\\)/,'under-deck cross bearers remain non-blocking');
});
