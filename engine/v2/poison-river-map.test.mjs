import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildNavigationGrid, findPathAStar } from './engine-core.mjs';
import {
 POISON_RIVER_SPEC, POISON_RIVER_JUMP_PLATFORMS, POISON_RIVER_JUMP_LINKS, POISON_RIVER_LOCAL_JUMP_PLATFORMS, isPoisonRiverWalkableAt, poisonRiverChannelToLocal, poisonRiverChannelToWorld,
 samplePoisonRiverHeight, samplePoisonRiverWalkHeight, samplePoisonRiverLocalWalkHeight, poisonRiverLocalToWorld, poisonRiverWorldToLocal,
 auditPoisonRiverGeometry, validatePoisonRiverLayout
} from './poison-river-map.mjs';

test('Poison River follows the user blueprint with a southwest-to-northeast diagonal channel',()=>{
 assert.equal(POISON_RIVER_SPEC.id,'poison-river');
 assert.equal(POISON_RIVER_SPEC.version,9);
 assert.equal(POISON_RIVER_SPEC.orientation,'diagonal-southwest-northeast');
 assert.equal(POISON_RIVER_SPEC.mapRotationDegrees,90);
 assert.deepEqual(POISON_RIVER_SPEC.bounds,{width:148,depth:176});
 assert.deepEqual(POISON_RIVER_SPEC.crossings.map(x=>x.type),['bridge','dry-concrete-collector','high-risk-jump']);
 assert.deepEqual(POISON_RIVER_SPEC.spawnAnchors,{T:{x:-68,z:22},CT:{x:68,z:-22}});
 assert.equal(POISON_RIVER_SPEC.objectives.A.side,'south-bank');
 assert.equal(POISON_RIVER_SPEC.objectives.B.side,'north-bank');
 assert.equal(POISON_RIVER_SPEC.forestTreeCount,192);
 assert.deepEqual(POISON_RIVER_SPEC.tacticalLanes.long.map(x=>[x.from,x.to]),[['T','B'],['CT','A']]);
 assert.deepEqual(POISON_RIVER_SPEC.tacticalLanes.short.map(x=>[x.from,x.to]),[['T','A'],['CT','B']]);
 assert.equal(POISON_RIVER_SPEC.tacticalLanes.mid.cubeCount,4);
 assert.equal(POISON_RIVER_SPEC.tacticalLanes.mid.jumpCount,5);
 assert.equal(POISON_RIVER_SPEC.tacticalLanes.mid.bypassAllowed,false);
 assert.equal(POISON_RIVER_SPEC.mountainRidge.axis,'southwest-northeast');
 assert.ok(POISON_RIVER_SPEC.mountainRidge.minimumBankRise>=.8);
});
test('terrain retains level objectives, dry spawns and both shoulders of the diagonal ridge',async()=>{
 assert.equal(samplePoisonRiverHeight(-42,35),5.2);
 assert.equal(samplePoisonRiverHeight(42,-35),-1.35);
 assert.equal(samplePoisonRiverHeight(0,0),-2.35);
 assert.ok(samplePoisonRiverHeight(-22,-68)>=.25);
 assert.ok(samplePoisonRiverHeight(22,68)>=.25);
 assert.ok(samplePoisonRiverHeight(-70,20)>5.5);
 assert.ok(samplePoisonRiverHeight(70,-20)>1);
 const left=poisonRiverChannelToLocal(-42,0),right=poisonRiverChannelToLocal(42,0);
 assert.ok(samplePoisonRiverHeight(left.x,left.z)>samplePoisonRiverHeight(0,0)+4.5);
 assert.ok(samplePoisonRiverHeight(right.x,right.z)>samplePoisonRiverHeight(0,0)+.8);
 assert.ok(Number.isNaN(samplePoisonRiverHeight(NaN,0)));
 const source=await readFile(new URL('./poison-river-map.mjs',import.meta.url),'utf8');
 assert.ok(source.includes("axis:'southwest-northeast'"));
 assert.ok(source.includes('poisonRiverChannelToLocal'));
});
test('sampled terrain grade stays within the 0.48 traversal limit',()=>{
 let max=0;
 for(let x=-87;x<=87;x+=2)for(let z=-73;z<=73;z+=2){
  const dx=(samplePoisonRiverHeight(x+1,z)-samplePoisonRiverHeight(x-1,z))/2;
  const dz=(samplePoisonRiverHeight(x,z+1)-samplePoisonRiverHeight(x,z-1))/2;
  max=Math.max(max,Math.hypot(dx,dz));
 }
 assert.ok(max<=.48,'maximum terrain grade was '+max);
});
test('complete A/B objective footprints remain level',()=>{
 const spread=(cx,cz,w,d)=>{let lo=Infinity,hi=-Infinity;for(let x=cx-w/2;x<=cx+w/2+.001;x++)for(let z=cz-d/2;z<=cz+d/2+.001;z++){const h=samplePoisonRiverHeight(x,z);lo=Math.min(lo,h);hi=Math.max(hi,h);}return hi-lo;};
 assert.ok(spread(-42,35,17,13)<=.03);
 assert.ok(spread(42,-35,17,13)<=.03);
});
test('walk heights match the concrete bridge and collector crossings in authored coordinates',()=>{
 const bridge=poisonRiverChannelToLocal(0,-44),collector=poisonRiverChannelToLocal(0,41.4);
 assert.equal(samplePoisonRiverLocalWalkHeight(bridge.x,bridge.z),1.2);
 assert.equal(samplePoisonRiverLocalWalkHeight(collector.x,collector.z),1.2);
 const bridgeWorld=poisonRiverChannelToWorld(0,-44),collectorWorld=poisonRiverChannelToWorld(0,41.4);
 assert.equal(samplePoisonRiverWalkHeight(bridgeWorld.x,bridgeWorld.z),1.2);
 assert.equal(samplePoisonRiverWalkHeight(collectorWorld.x,collectorWorld.z),1.2);
 const bridgeApproach=poisonRiverChannelToLocal(-14,-44),collectorApproach=poisonRiverChannelToLocal(-14,41.4);
 assert.ok(samplePoisonRiverLocalWalkHeight(bridgeApproach.x,bridgeApproach.z)>samplePoisonRiverHeight(bridgeApproach.x,bridgeApproach.z));
 assert.ok(samplePoisonRiverLocalWalkHeight(collectorApproach.x,collectorApproach.z)>samplePoisonRiverHeight(collectorApproach.x,collectorApproach.z));

 const jumpStart=poisonRiverChannelToLocal(-10.5,0);
 assert.ok(Math.abs(samplePoisonRiverLocalWalkHeight(jumpStart.x,jumpStart.z)-.24)<1e-9);
 assert.ok(Math.abs(samplePoisonRiverLocalWalkHeight(-28,-12)-8.4)<1e-9);
 assert.ok(Math.abs(samplePoisonRiverLocalWalkHeight(28,13)-4.1)<1e-9);
 assert.ok(Math.abs(samplePoisonRiverLocalWalkHeight(-33.2,-12)-8.4)<1e-9);
 assert.ok(Math.abs(samplePoisonRiverLocalWalkHeight(22.8,13)-4.1)<1e-9);
});
test('world landmarks, spawn markers and jump route share one non-mirrored local-to-world transform',()=>{
 assert.deepEqual(poisonRiverLocalToWorld(-42,35),{x:35,z:42});
 assert.deepEqual(poisonRiverLocalToWorld(42,-35),{x:-35,z:-42});
 assert.deepEqual(poisonRiverLocalToWorld(-22,-68),{x:-68,z:22});
 assert.deepEqual(poisonRiverLocalToWorld(22,68),{x:68,z:-22});
 assert.deepEqual(poisonRiverWorldToLocal(35,42),{x:-42,z:35});
 assert.deepEqual(poisonRiverWorldToLocal(-35,-42),{x:42,z:-35});
 assert.deepEqual(POISON_RIVER_JUMP_PLATFORMS.map(p=>[p.x,p.z]),POISON_RIVER_LOCAL_JUMP_PLATFORMS.map(p=>{const w=poisonRiverLocalToWorld(p.x,p.z);return[w.x,w.z]}));
 assert.deepEqual(POISON_RIVER_JUMP_LINKS[0][0],poisonRiverChannelToWorld(-10.5,0));
 assert.deepEqual(POISON_RIVER_JUMP_LINKS.at(-1)[1],poisonRiverChannelToWorld(10.5,0));
});
test('Long, Short and Mid routes are explicit authored tactical lanes',async()=>{
 const lanes=POISON_RIVER_SPEC.tacticalLanes;
 assert.equal(lanes.coordinateFrame,'diagonal-map-local');
 assert.deepEqual(lanes.long.map(x=>x.id),['T-to-B','CT-to-A']);
 assert.deepEqual(lanes.short.map(x=>x.id),['T-to-A','CT-to-B']);
 assert.equal(lanes.long[0].crossing,'left-bridge');
 assert.equal(lanes.long[1].crossing,'dry-concrete-collector');
 assert.ok(lanes.short.every(x=>x.crossing===null));
 assert.deepEqual(lanes.mid.sequence,['diagonal-left','diagonal-right','diagonal-right','diagonal-right','diagonal-left']);
 assert.equal(lanes.mid.bypassAllowed,false);
 const source=await readFile(new URL('./poison-river-map.mjs',import.meta.url),'utf8');
 for(const name of ['PR lane Long T-to-B','PR lane Long CT-to-A','PR lane Short T-to-A','PR lane Short CT-to-B'])assert.ok(source.includes(name),name);
});
test('four stationary central containers form the required diagonal zig-zag route',()=>{
 assert.equal(POISON_RIVER_LOCAL_JUMP_PLATFORMS.length,4);
 const channelJumps=[[-5.4,-2.5],[-1.8,2.5],[1.8,-2.5],[5.4,2.5]];
 assert.deepEqual(POISON_RIVER_LOCAL_JUMP_PLATFORMS.map(p=>[p.x,p.z]),channelJumps.map(([x,z])=>{const p=poisonRiverChannelToLocal(x,z);return[p.x,p.z]}));
 assert.deepEqual(POISON_RIVER_JUMP_PLATFORMS.map(p=>[p.x,p.z]),POISON_RIVER_LOCAL_JUMP_PLATFORMS.map(p=>{const w=poisonRiverLocalToWorld(p.x,p.z);return[w.x,w.z]}));
 for(const p of POISON_RIVER_JUMP_PLATFORMS)assert.equal(samplePoisonRiverWalkHeight(p.x,p.z),1.45);
});
test('navigation grid links both diagonal river banks through all four jump platforms',()=>{
 const pads=POISON_RIVER_JUMP_PLATFORMS;
 const colliders=pads.map((p,i)=>({name:'jump-cube-'+(i+1),minX:p.x-1.8,maxX:p.x+1.8,minZ:p.z-1.8,maxZ:p.z+1.8,minY:.05,maxY:1.45}));
 const walkable=(x,z)=>isPoisonRiverWalkableAt(x,z);
 const links=POISON_RIVER_JUMP_LINKS;
 const grid=buildNavigationGrid(colliders,.38,1.5,{minX:-12,maxX:12,minZ:-12,maxZ:12,groundHeightAt:samplePoisonRiverWalkHeight,isWalkableAt:walkable,jumpLinks:links});
 const path=findPathAStar(POISON_RIVER_JUMP_LINKS[0][0],POISON_RIVER_JUMP_LINKS.at(-1)[1],grid,.38,1.5);
 const navNodes=POISON_RIVER_JUMP_LINKS.flat().map(p=>{const x=Math.round((p.x-grid.minX)/grid.cellSize),z=Math.round((p.z-grid.minZ)/grid.cellSize);return{p,cell:{x,z},walkable:grid.walkable[z*grid.width+x]===1};});
 assert.ok(navNodes.every(n=>n.walkable),JSON.stringify(navNodes));
 assert.ok(path.length>=5,JSON.stringify({path,navNodes}));
 for(const p of pads)assert.ok(path.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<=2.2));
});
test('Poison River uses a textured heightfield and a diagonal meandering river ribbon',async()=>{
 const source=await readFile(new URL('./poison-river-map.mjs',import.meta.url),'utf8');
 assert.ok(source.includes("makeStrip('PR toxic river'"));
 assert.ok(source.includes("role:'natural-meandering-river'"));
 assert.ok(source.includes("PR natural gravel river bank"));
 assert.ok(source.includes("PR terrain microtexture"));
 assert.ok(!source.includes("ground('PR toxic river'"));
 assert.ok(!source.includes("PR river bank retaining edge"));
});
test('layout audit requires the new concrete collector, sniper nests, forests and diagonal root',async()=>{
 const result=validatePoisonRiverLayout({meshes:[]});
 assert.equal(result.valid,false);
 assert.ok(result.missing.includes('PR right collector shell'));
 assert.equal(auditPoisonRiverGeometry({meshes:[]}).passed,false);
 const source=await readFile(new URL('./poison-river-map.mjs',import.meta.url),'utf8');
 for(const marker of ['PR diagonal map root','mapRotationDegrees:90','dry-concrete-collector','PR collector portal ring','firing wall left','firing wall right','PR forest trunk collider','thinInstanceSetBuffer','PR bridge west approach ramp','PR collector west approach ramp'])assert.ok(source.includes(marker),marker);
 assert.ok(source.includes('clearHeight:collectorClearHeight'));
 assert.ok(source.includes('collectorClearHeight=2.6'));
 assert.ok(source.includes("crossing:'dry-concrete-collector'"));
 assert.ok(source.includes("moulded plastic crossing cubes"));
 assert.ok(source.includes("materialClass:'moulded-plastic'"));
 assert.ok(source.includes("'#398a46'"));
 assert.ok(source.includes('instanceCount:count*3'));
});
test('runtime, workbench and mobile game keep Poison River selectable',async()=>{
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 const workbench=await readFile(new URL('./poison-river-workbench.html',import.meta.url),'utf8');
 const map=await readFile(new URL('./poison-river-map.mjs',import.meta.url),'utf8');
 assert.match(engine,/buildPoisonRiverMap/);
 assert.match(engine,/samplePoisonRiverWalkHeight/);
 assert.match(map,/orientation:'diagonal-southwest-northeast'/);
 assert.match(engine,/isPoisonRiverWalkableAt/);
 assert.match(engine,/isPoisonRiverCollectorAt/);
 assert.match(engine,/jumpLinks:POISON_RIVER_JUMP_LINKS/);
 assert.match(html,/data-map-choice="poison-river"/);
 assert.match(html,/id="jumpButton"/);
 assert.match(workbench,/__POISON_RIVER_PREVIEW__/);
 assert.match(workbench,/validatePoisonRiverLayout/);
 assert.match(workbench,/id="top"/);
 assert.match(workbench,/id="orbit"/);
 assert.match(workbench,/id="fit"/);
 assert.match(workbench,/id="hill"/);
 assert.match(workbench,/mountainRidge/);
 assert.match(workbench,/g\.collector\.sealed/);
 assert.match(workbench,/publishUserBlueprintReference/);
 assert.match(workbench,/getLatestUserBlueprintReferences/);
 assert.match(workbench,/id="blueprintImport"/);
 assert.match(workbench,/window\.__POISON_RIVER_BLUEPRINTS__/);
 assert.doesNotMatch(workbench,/g\.tunnel/);
});

test('toxic water exposure applies the exact five-second damage ramp',async()=>{
 const {advancePoisonRiverExposure}=await import('./poison-river-map.mjs');
 let elapsed=0;const damage=[];
 for(let i=0;i<5;i++){const next=advancePoisonRiverExposure(elapsed,1);elapsed=next.elapsedSeconds;damage.push(...next.ticks.map(t=>t.damage));}
 assert.deepEqual(damage,[12,16,20,24,28]);
 assert.equal(damage.reduce((a,b)=>a+b,0),100);
 assert.equal(advancePoisonRiverExposure(0,4.99).damage,72);
 assert.equal(advancePoisonRiverExposure(0,5).dead,true);
});
test('toxic river hazard follows the rotated world-space channel and exempts raised crossings',async()=>{
 const {isPoisonRiverWaterAt}=await import('./poison-river-map.mjs');
 assert.equal(isPoisonRiverWaterAt(0,0,0),true);
 assert.equal(isPoisonRiverWaterAt(20,-20,0),true);
 assert.equal(isPoisonRiverWaterAt(0,30,0),false);
 assert.equal(isPoisonRiverWaterAt(0,0,1.2),false);
 const bridge=poisonRiverChannelToWorld(0,-44),collector=poisonRiverChannelToWorld(0,43);
 assert.equal(isPoisonRiverWaterAt(bridge.x,bridge.z,1.2),false);
 assert.equal(isPoisonRiverWaterAt(collector.x,collector.z,1.2),false);
});

test('toxic river remains traversable at wading height while all authored crossings stay dry',async()=>{
 const {isPoisonRiverChannelAt,isPoisonRiverWaterAt,samplePoisonRiverWalkHeight}=await import('./poison-river-map.mjs');
 assert.equal(isPoisonRiverChannelAt(0,0),true);
 assert.equal(isPoisonRiverWaterAt(0,0,-.32),true);
 assert.equal(samplePoisonRiverWalkHeight(0,0),-.32);
 const bridge=poisonRiverChannelToWorld(0,-44),collectorA=poisonRiverChannelToWorld(0,41.4),collectorB=poisonRiverChannelToWorld(0,44.6);
 assert.equal(isPoisonRiverChannelAt(bridge.x,bridge.z),false);
 assert.equal(isPoisonRiverChannelAt(collectorA.x,collectorA.z),false);
 assert.equal(isPoisonRiverChannelAt(collectorB.x,collectorB.z),false);
 assert.equal(isPoisonRiverChannelAt(0,30),false);
 for(const p of POISON_RIVER_JUMP_PLATFORMS)assert.equal(isPoisonRiverChannelAt(p.x,p.z),false);
 assert.equal(isPoisonRiverWaterAt(0,0,1.45),false);
});

test('Poison River geometry audit tracks the overcast sky mesh name',async()=>{const source=await import('node:fs/promises').then(fs=>fs.readFile(new URL('./poison-river-map.mjs',import.meta.url),'utf8'));assert.match(source,/m\.name==='PR overcast sky'/);});
test('Poison River navigation has a connected route across safe bridge, collector or jump-pad crossings',()=>{
 assert.equal(isPoisonRiverWalkableAt(-68,22),true);
 assert.equal(isPoisonRiverWalkableAt(68,-22),true);
 assert.equal(isPoisonRiverWalkableAt(0,0),false);
 const bridge=poisonRiverChannelToWorld(0,-44),collector=poisonRiverChannelToWorld(0,43);
 assert.equal(isPoisonRiverWalkableAt(bridge.x,bridge.z),true);
 assert.equal(isPoisonRiverWalkableAt(collector.x,collector.z),true);
 for(const pad of POISON_RIVER_JUMP_PLATFORMS)assert.equal(isPoisonRiverWalkableAt(pad.x,pad.z),true);
 const grid=buildNavigationGrid([],0.38,1.5,{minX:-74,maxX:74,minZ:-88,maxZ:88,groundHeightAt:samplePoisonRiverWalkHeight,isWalkableAt:isPoisonRiverWalkableAt,jumpLinks:POISON_RIVER_JUMP_LINKS});
 const path=findPathAStar({x:-68,z:22},{x:68,z:-22},grid,0.38,1.5);
 assert.ok(path.length>1,'T and CT spawn banks must be connected through authored crossings');
 assert.ok(path.some(point=>Math.abs(point.x+point.z)<12.5),'the route must cross the diagonal river channel at a safe crossing');
});
