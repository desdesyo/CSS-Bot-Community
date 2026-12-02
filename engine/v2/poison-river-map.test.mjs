// Regression contract for the integrated playable Poison River runtime and standalone workbench.
// Menu markup and runtime query selection are checked as separate interfaces.
// Workbench regression checks follow the current top/orbit/fit controls and validation panel.
// Obsolete preview-only camera/cutaway APIs are intentionally not part of this workbench.
// The wireframe toggle is bound through its local element reference.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildNavigationGrid, findPathAStar } from './engine-core.mjs';
import {
  POISON_RIVER_SPEC,
  POISON_RIVER_HILL_STREAM_SPEC,
  samplePoisonRiverHeight,
  samplePoisonRiverWalkHeight,
  samplePoisonRiverLocalWalkHeight,
  POISON_RIVER_JUMP_PLATFORMS,
  auditPoisonRiverGeometry,
  validatePoisonRiverLayout
} from './poison-river-map.mjs';

test('Poison River retains the approved map dimensions, objectives and three crossings',()=>{
  assert.equal(POISON_RIVER_SPEC.id,'poison-river');\n  assert.equal(POISON_RIVER_SPEC.orientation,'east-west');\n  assert.equal(POISON_RIVER_SPEC.mapRotationDegrees,90);
  assert.deepEqual(POISON_RIVER_SPEC.bounds,{width:176,depth:132});
  assert.equal(POISON_RIVER_SPEC.objectives.A.elevation,5.2);
  assert.equal(POISON_RIVER_SPEC.objectives.B.elevation,-1.35);
  assert.equal(POISON_RIVER_SPEC.river.depth,2.4);
  assert.deepEqual(POISON_RIVER_SPEC.crossings.map(x=>x.type),['bridge','underwater-tunnel','high-risk-jump']);
  assert.equal(POISON_RIVER_SPEC.forestTreeCount,192);
});

test('west natural hill carries a broad toxic stream in a carved crown channel',async()=>{
  assert.equal(POISON_RIVER_HILL_STREAM_SPEC.id,'west-natural-hill-stream');
  assert.equal(POISON_RIVER_HILL_STREAM_SPEC.naturalTerrain,true);
  assert.equal(POISON_RIVER_HILL_STREAM_SPEC.concreteStructures,false);
  assert.ok(POISON_RIVER_HILL_STREAM_SPEC.hill.shoulderHeight>POISON_RIVER_HILL_STREAM_SPEC.channel.depth);
  assert.ok(POISON_RIVER_HILL_STREAM_SPEC.hill.halfWidth>=40,'the mound must read at full-map scale');
  assert.ok(POISON_RIVER_HILL_STREAM_SPEC.hill.halfLength>=35,'the mound must have a long natural footprint');
  assert.ok(POISON_RIVER_HILL_STREAM_SPEC.channel.transition>=9,'the channel shoulder must remain gradual under the 0.48 grade cap');
  const source=await readFile(new URL('./poison-river-map.mjs',import.meta.url),'utf8');
  for(const marker of ['PR hilltop toxic stream','PR hill stream bank left','PR hill stream bank right','channelCarvedIntoTerrain','natural-hill-stream-bank'])assert.ok(source.includes(marker),marker);
  assert.ok(!source.includes('PR collector headwall lintel'),'the mistaken concrete collector must be removed');
  assert.ok(!source.includes('PR collector pipe 1 interior'),'the mistaken pipe outlets must be removed');
  const center=samplePoisonRiverHeight(POISON_RIVER_HILL_STREAM_SPEC.center.x,POISON_RIVER_HILL_STREAM_SPEC.center.z);
  const leftShoulder=samplePoisonRiverHeight(POISON_RIVER_HILL_STREAM_SPEC.center.x-8,POISON_RIVER_HILL_STREAM_SPEC.center.z);
  const rightShoulder=samplePoisonRiverHeight(POISON_RIVER_HILL_STREAM_SPEC.center.x+8,POISON_RIVER_HILL_STREAM_SPEC.center.z);
  assert.ok(Math.min(leftShoulder,rightShoulder)>center+1.2,'the channel floor must sit visibly below both natural hill shoulders');
  const outerSlope=samplePoisonRiverHeight(POISON_RIVER_HILL_STREAM_SPEC.center.x+40,POISON_RIVER_HILL_STREAM_SPEC.center.z);
  assert.ok(Math.min(leftShoulder,rightShoulder)>outerSlope+.8,'both hill shoulders must rise clearly above the surrounding terrain rather than forming a flat strip');
  assert.ok(POISON_RIVER_HILL_STREAM_SPEC.water.width>POISON_RIVER_HILL_STREAM_SPEC.channel.halfWidth*2,'the stream must fill the recessed channel without exceeding its shoulders');
});

test('continuous terrain has exact A/B/river anchors and dry T/CT spawn anchors',()=>{
  assert.equal(samplePoisonRiverHeight(-42,35),5.2);
  assert.equal(samplePoisonRiverHeight(42,-35),-1.35);
  assert.equal(samplePoisonRiverHeight(0,0),-2.35);
  assert.ok(samplePoisonRiverHeight(-22,-59)>=.25);
  assert.ok(samplePoisonRiverHeight(22,59)>=.25);
  for(const [cx,cz] of [[-22,-59],[22,59]])for(const [dx,dz] of [[0,0],[-3.2,-2.2],[3.2,-2.2],[-3.2,2.2],[3.2,2.2]])assert.ok(samplePoisonRiverHeight(cx+dx,cz+dz)>=.25,'spawn marker must be dry');
  assert.ok(samplePoisonRiverHeight(-70,20)>5.5,'west forest ridge should be visibly raised');
  assert.ok(samplePoisonRiverHeight(70,-20)>1,'east forest ridge should be visibly raised');
  assert.ok(Number.isNaN(samplePoisonRiverHeight(NaN,0)));
});

test('sampled terrain grade never exceeds the agreed 0.48 limit',()=>{
  let maxGrade=0;
  for(let x=-87;x<=87;x+=2)for(let z=-65;z<=65;z+=2){
    const dx=(samplePoisonRiverHeight(x+1,z)-samplePoisonRiverHeight(x-1,z))/2;
    const dz=(samplePoisonRiverHeight(x,z+1)-samplePoisonRiverHeight(x,z-1))/2;
    maxGrade=Math.max(maxGrade,Math.hypot(dx,dz));
  }
  assert.ok(maxGrade<=.48,'maximum sampled grade was '+maxGrade);
});

test('complete laboratory and server building footprints remain level',()=>{
  const range=(cx,cz,w,d)=>{
    const values=[];
    for(let x=cx-w/2;x<=cx+w/2+.001;x+=1)for(let z=cz-d/2;z<=cz+d/2+.001;z+=1)values.push(samplePoisonRiverHeight(x,z));
    return Math.max(...values)-Math.min(...values);
  };
  assert.ok(range(-42,35,17,13)<=.03,'laboratory pad must be level');
  assert.ok(range(42,-35,17,13)<=.03,'server pad must be level');
});

test('layout validation refuses an empty scene and exposes geometry audit failures',()=>{
  const result=validatePoisonRiverLayout({meshes:[]});
  assert.equal(result.valid,false);
  assert.ok(result.missing.includes('PR toxic river'));
  assert.equal(result.geometry.heightfield,false);
  assert.equal(result.geometry.gradePassed,true);
  assert.equal(auditPoisonRiverGeometry({meshes:[]}).passed,false);
});

test('forest, spawn, crossing and continuous-heightfield implementations are present',async()=>{
  const source=await readFile(new URL('./poison-river-map.mjs',import.meta.url),'utf8');
  for(const marker of ['thinInstanceSetBuffer','sourceOffsetY:-1000','PR forest trunk collider','PR T spawn marker','PR CT spawn marker','PR bridge west approach ramp','PR bridge east approach ramp','PR bridge pier','PR tunnel west approach ramp','PR tunnel east approach ramp','PR west sniper access ramp','PR east sniper access ramp','PR west bank access road','PR east bank access road',"CreateCylinder('PR forest '+label+' canopy instances",'landform(-70,20','bankSegments','blockedBankCrossings','continuous-heightfield'])assert.ok(source.includes(marker),marker);
  assert.ok(source.includes('treeCount===192&&canopyCount===576&&treeColliders===192'),'forest audit must validate all 192 trees and 576 canopy instances');
  assert.ok(source.includes('&&treeCount===192&&canopyCount===576&&treeColliders===192&&!!skybox&&collidableWalkableRamps.length===0&&missingConnections.length===0'),'top-level validity gate must use the same forest counts and require sky/nonblocking ramps');
  assert.ok(source.includes('const tunnelZ=43,tunnelFloor=-3.4') ,'dry concrete passage must have a full-height floor and tunnel geometry');\n  assert.ok(source.includes('const bridgeY=1.2'),'bridge deck must clear the river and expose piers');
  assert.ok(source.includes("new B.StandardMaterial('PR toxic water material'"),'toxic river must use a controlled matte material');
  assert.ok(source.includes("CreateSphere('PR dusk sky'"),'Poison River must render its own dusk sky dome');
  assert.ok(source.includes("m.checkCollisions=false;m.metadata={role:'walkable-ramp-surface',walkableSurface:true}"),'walkable ramps must not enter the solid collision index');
  assert.ok(source.includes('collidableWalkableRamps.length===0'),'map audit must reject collidable walkable ramps');
  assert.ok(source.includes('if(!mobile&&m.clearCoat)'),'mobile map materials must skip expensive clearcoat');
  assert.doesNotMatch(source,/\.createInstance\(/,'forest must not allocate one render mesh per tree part');
});

test('Poison River is registered in the playable runtime while retaining its geometry workbench',async()=>{
  const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
  const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
  const workbench=await readFile(new URL('./poison-river-workbench.html',import.meta.url),'utf8');
  assert.match(engine,/buildPoisonRiverMap/);
  assert.match(engine,/window\.__SOLO_MAP_MODE__=MAP_SELECTION/);
  assert.match(engine,/navigationGrid=POISON_RIVER_MODE\?buildNavigationGrid/);
  assert.match(engine,/jumpLinks:/);
  assert.match(engine,/samplePoisonRiverWalkHeight/);
  assert.match(engine,/solo_manual_camera_layout_['+]?\+?MAP_SELECTION/);
  assert.match(engine,/mapSelection:MAP_SELECTION,mapLabel:ACTIVE_MAP_LABEL/);
  assert.match(engine,/on \$\{ACTIVE_MAP_LABEL\}/);
  assert.match(engine,/getMeshByName\('V3 sunset sky atmosphere'\)\|\|scene\.getMeshByName\('PR dusk sky'\)/);
  assert.match(engine,/const savedMap=Array\.isArray\(data\)\?null:data\?\.map/);
  assert.match(html,/data-map-choice="poison-river"/);
  assert.match(workbench,/__POISON_RIVER_PREVIEW__/);
  assert.match(workbench,/id="top"/);
  assert.match(workbench,/id="orbit"/);
  assert.match(workbench,/id="fit"/);
  assert.match(workbench,/validatePoisonRiverLayout/);
  assert.match(workbench,/id="stats"/);
  assert.match(workbench,/id="audit"/);
  assert.match(workbench,/id="error"/);
  assert.match(workbench,/new BABYLON\.ShadowGenerator/);
  assert.match(workbench,/camera\.attachControl\(canvas,true\)/);
  assert.match(workbench,/document\.getElementById\('top'\)\.onclick=/);
  assert.match(workbench,/document\.getElementById\('fit'\)\.onclick=/);
  assert.match(workbench,/wire\.onclick=/);
  assert.ok(workbench.includes('https://cdn.babylonjs.com/babylon.js'));
});


test('walk surface follows the raised bridge deck and submerged tunnel floor', async () => {
  const { samplePoisonRiverWalkHeight, samplePoisonRiverHeight } = await import('./poison-river-map.mjs');
  assert.equal(samplePoisonRiverWalkHeight(-44,0),1.2);
  assert.equal(samplePoisonRiverWalkHeight(43,0),-3.4);
  assert.equal(samplePoisonRiverWalkHeight(-30,-20),samplePoisonRiverHeight(-30,-20));
  assert.ok(Math.abs(samplePoisonRiverWalkHeight(-17.2,-44)-samplePoisonRiverHeight(-17.2,-44))<1e-9);
  assert.ok(Math.abs(samplePoisonRiverWalkHeight(17.2,-44)-samplePoisonRiverHeight(17.2,-44))<1e-9);
});

test('walkable ramps are surfaces, never solid AABB blockers',async()=>{
  const source=await readFile(new URL('./poison-river-map.mjs',import.meta.url),'utf8');
  const ramp=source.match(/const ramp=\([\s\S]*?return m;\};/);
  assert.ok(ramp,'shared ramp builder must exist');
  assert.match(ramp[0],/m\.checkCollisions=false/);
  assert.match(ramp[0],/walkableSurface:true/);
  assert.ok(Math.abs(samplePoisonRiverLocalWalkHeight(-12.3,0)-(samplePoisonRiverHeight(-15,0)+.12)/2)<1e-9);
  assert.equal(samplePoisonRiverLocalWalkHeight(-9,0),.24);
  assert.ok(Math.abs(samplePoisonRiverLocalWalkHeight(12.3,0)-(.12+samplePoisonRiverHeight(15,0))/2)<1e-9);
});


test('central crossing uses four fixed zig-zag platforms with valid walk tops',()=>{
  assert.equal(POISON_RIVER_JUMP_PLATFORMS.length,4);
  assert.deepEqual(POISON_RIVER_JUMP_PLATFORMS.map(p=>[p.x,p.z]),[[-2.5,5.4],[2.5,1.8],[-2.5,-1.8],[2.5,-5.4]]);
  for(const p of POISON_RIVER_JUMP_PLATFORMS)assert.equal(samplePoisonRiverWalkHeight(p.x,p.z),1.45);
  assert.equal(samplePoisonRiverWalkHeight(0,0),samplePoisonRiverHeight(0,0));
  assert.equal(samplePoisonRiverWalkHeight(0,-9),1.45,'south-bank landing surface must be level with the cargo cubes');
});

test('Poison River runtime has player and bot jump physics plus mobile jump input',async()=>{
  const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
  const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
  assert.match(engine,/player-jump/);
  assert.match(engine,/bot-jump-start/);
  assert.match(engine,/jumpPadAt\(goal\.x,goal\.z\)/);
  assert.match(engine,/bot\.jumpOffset/);
  assert.match(engine,/bot\.jumpBaseHeight/);
  assert.match(engine,/jumpLinks:\[\[/);\n  assert.match(engine,/orientation:'east-west'/);
  assert.match(html,/id="jumpButton"/);
  assert.match(html,/poison-river-ramp-release-r2/);
});


test('navigation grid connects the west shore to the east shore through all four jump platforms',()=>{
  const pads=POISON_RIVER_JUMP_PLATFORMS;
  const colliders=pads.map((p,i)=>({name:'jump-cube-'+(i+1),minX:p.x-1.8,maxX:p.x+1.8,minZ:p.z-1.8,maxZ:p.z+1.8,minY:.05,maxY:1.45}));
  const walkable=(x,z)=>Math.abs(z)>=8.8||pads.some(p=>Math.abs(x-p.x)<=1.42&&Math.abs(z-p.z)<=1.42);
  const jumpLinks=[[{x:0,z:9},{x:-2.5,z:5.4}],[{x:-2.5,z:5.4},{x:2.5,z:1.8}],[{x:2.5,z:1.8},{x:-2.5,z:-1.8}],[{x:-2.5,z:-1.8},{x:2.5,z:-5.4}],[{x:2.5,z:-5.4},{x:0,z:-9}]];
  const grid=buildNavigationGrid(colliders,.38,1.5,{minX:-12,maxX:12,minZ:-12,maxZ:12,groundHeightAt:samplePoisonRiverWalkHeight,isWalkableAt:walkable,jumpLinks});
  const path=findPathAStar({x:0,z:9},{x:0,z:-9},grid,.38,1.5);
  assert.ok(path.length>=5,'the central jump route should link both shores via four platforms: '+JSON.stringify(path));
  for(const pad of pads)assert.ok(path.some(p=>Math.hypot(p.x-pad.x,p.z-pad.z)<=2.2),'route must visit cube near '+pad.x+','+pad.z);
});
