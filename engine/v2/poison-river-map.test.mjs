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
  samplePoisonRiverHeight,
  samplePoisonRiverWalkHeight,
  POISON_RIVER_JUMP_PLATFORMS,
  POISON_RIVER_JUMP_PHYSICS,
  auditPoisonRiverGeometry,
  validatePoisonRiverLayout
} from './poison-river-map.mjs';

test('Poison River retains the approved map dimensions, objectives and three crossings',()=>{
  assert.equal(POISON_RIVER_SPEC.id,'poison-river');
  assert.deepEqual(POISON_RIVER_SPEC.bounds,{width:176,depth:132});
  assert.equal(POISON_RIVER_SPEC.objectives.A.elevation,5.2);
  assert.equal(POISON_RIVER_SPEC.objectives.B.elevation,-1.35);
  assert.equal(POISON_RIVER_SPEC.river.depth,2.4);
  assert.deepEqual(POISON_RIVER_SPEC.crossings.map(x=>x.type),['bridge','underwater-tunnel','high-risk-jump']);
  assert.equal(POISON_RIVER_SPEC.forestTreeCount,192);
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
  assert.ok(source.includes('&&treeCount===192&&canopyCount===576&&treeColliders===192&&missingConnections.length===0'),'top-level validity gate must use the same forest counts');
  assert.ok(source.includes('const bridgeY=1.2'),'bridge deck must clear the river and expose piers');
  assert.ok(source.includes("new B.StandardMaterial('PR toxic water material'"),'toxic river must use a controlled matte material');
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


test('walk surface follows all eight bridge, tunnel, jump-bank and sniper ramps', () => {
  const ramps=[
    [-13.4,-44,(samplePoisonRiverHeight(-17.2,-44)+1.2)/2],
    [13.4,-44,(1.2+samplePoisonRiverHeight(17.2,-44))/2],
    [-6.5,43,(samplePoisonRiverHeight(-9,43)-2.9)/2],
    [6.5,43,(-2.9+samplePoisonRiverHeight(9,43))/2],
    [-12.3,0,(samplePoisonRiverHeight(-15,0)+.24)/2],
    [12.6,0,(1.45+samplePoisonRiverHeight(15,0))/2],
    [-35.875,-12,(samplePoisonRiverHeight(-40,-12)+8.4)/2],
    [35.875,13,(samplePoisonRiverHeight(40,13)+4.1)/2]
  ];
  for(const [x,z,expected] of ramps)assert.ok(Math.abs(samplePoisonRiverWalkHeight(x,z)-expected)<.02, 'walk height mismatch at '+x+','+z);
  assert.equal(samplePoisonRiverWalkHeight(-31.75,-12),8.4,'west ramp must meet the platform top');
  assert.equal(samplePoisonRiverWalkHeight(31.75,13),4.1,'east ramp must meet the platform top');
  assert.equal(samplePoisonRiverWalkHeight(-31.5,-12),8.4,'west sniper platform must be sampled as a walk surface');
  assert.equal(samplePoisonRiverWalkHeight(-9,0),.24,'west launch pad must be level with its approach ramp');
  assert.equal(samplePoisonRiverWalkHeight(0,43),-2.9,'underwater tunnel floor must match the physical floor collider');
  assert.equal(samplePoisonRiverWalkHeight(31.5,13),4.1,'east sniper platform must be sampled as a walk surface');
});
test('jump arc is lower while retaining enough horizontal range for the four-cube crossing',()=>{
  const flightTime=2*POISON_RIVER_JUMP_PHYSICS.velocity/POISON_RIVER_JUMP_PHYSICS.gravity;
  const peak=POISON_RIVER_JUMP_PHYSICS.velocity**2/(2*POISON_RIVER_JUMP_PHYSICS.gravity);
  const range=flightTime*POISON_RIVER_JUMP_PHYSICS.airSpeed;
  assert.ok(peak<2.5,'jump peak should be below 2.5m: '+peak);
  assert.ok(range>=Math.hypot(3.6,5),'jump range must reach the next diagonal cube: '+range);
  const rise=2.25-.24,firstJumpTime=(POISON_RIVER_JUMP_PHYSICS.velocity+Math.sqrt(POISON_RIVER_JUMP_PHYSICS.velocity**2-2*POISON_RIVER_JUMP_PHYSICS.gravity*rise))/POISON_RIVER_JUMP_PHYSICS.gravity;
  assert.ok(POISON_RIVER_JUMP_PHYSICS.airSpeed*firstJumpTime>=Math.hypot(3.6,2.5),'first jump must reach the raised first cube');
});
test('runtime ramps are visual walk surfaces, never oversized AABB collision blockers',async()=>{
  const source=await readFile(new URL('./poison-river-map.mjs',import.meta.url),'utf8');
  assert.match(source,/m\.checkCollisions=false/);
  assert.match(source,/walkSurface:'samplePoisonRiverWalkHeight'/);
  assert.match(source,/walkablePlatform:true/);
  assert.match(source,/sniperPlatforms\.passed/);
  assert.match(source,/const POISON_RIVER_WALK_RAMPS=Object\.freeze\(\[/);
  assert.match(source,/ramps\.passed/);
  assert.match(source,/createPoisonRiverSky/);
  assert.match(source,/PR dusk sky atmosphere/);
  assert.match(source,/PR plastic jump cube/);
  assert.match(source,/fixed-plastic-jump-cube/);
  assert.match(source,/water\.passed/);
  assert.match(source,/tunnelRoof\.passed/);
  assert.match(source,/PR tunnel west roof panel/);
  assert.match(source,/PR tunnel east roof panel/);
  assert.match(source,/PR tunnel warning lamp emissive material/);
  assert.match(source,/floorAt\+2\.12/);
  assert.match(source,/#0b3826/);
});


test('central crossing uses four fixed zig-zag platforms with valid walk tops',()=>{
  assert.equal(POISON_RIVER_JUMP_PLATFORMS.length,4);
  assert.deepEqual(POISON_RIVER_JUMP_PLATFORMS.map(p=>[p.x,p.z]),[[-5.4,-2.5],[-1.8,2.5],[1.8,-2.5],[5.4,2.5]]);
  for(const p of POISON_RIVER_JUMP_PLATFORMS)assert.equal(samplePoisonRiverWalkHeight(p.x,p.z),2.25);
  assert.equal(samplePoisonRiverWalkHeight(0,0),samplePoisonRiverHeight(0,0));
  assert.equal(samplePoisonRiverWalkHeight(9,0),1.45,'east-bank landing surface must be level with the cargo cubes');
});

test('Poison River runtime has player and bot jump physics plus mobile jump input',async()=>{
  const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
  const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
  assert.match(engine,/player-jump/);
  assert.match(engine,/bot-jump-start/);
  assert.match(engine,/jumpPadAt\(goal\.x,goal\.z\)/);
  assert.match(engine,/bot\.jumpOffset/);
  assert.match(engine,/bot\.jumpBaseHeight/);
  assert.match(engine,/jumpLinks:\[\[/);
  assert.match(html,/id="jumpButton"/);
  assert.match(engine,/poison-river-map\.mjs\?v=20261201-poison-river-audit-r5/);
});


test('navigation grid connects the west shore to the east shore through all four jump platforms',()=>{
  const pads=POISON_RIVER_JUMP_PLATFORMS;
  const colliders=pads.map((p,i)=>({name:'jump-cube-'+(i+1),minX:p.x-1.8,maxX:p.x+1.8,minZ:p.z-1.8,maxZ:p.z+1.8,minY:.05,maxY:2.25}));
  const walkable=(x,z)=>Math.abs(x)>=8.8||pads.some(p=>Math.abs(x-p.x)<=1.42&&Math.abs(z-p.z)<=1.42);
  const jumpLinks=[[{x:-9,z:0},{x:-5.4,z:-2.5}],[{x:-5.4,z:-2.5},{x:-1.8,z:2.5}],[{x:-1.8,z:2.5},{x:1.8,z:-2.5}],[{x:1.8,z:-2.5},{x:5.4,z:2.5}],[{x:5.4,z:2.5},{x:9,z:0}]];
  const grid=buildNavigationGrid(colliders,.38,1.5,{minX:-12,maxX:12,minZ:-9,maxZ:9,groundHeightAt:samplePoisonRiverWalkHeight,isWalkableAt:walkable,jumpLinks});
  const path=findPathAStar({x:-9,z:0},{x:9,z:0},grid,.38,1.5);
  assert.ok(path.length>=5,'the central jump route should link both shores via four platforms: '+JSON.stringify(path));
  for(const pad of pads)assert.ok(path.some(p=>Math.hypot(p.x-pad.x,p.z-pad.z)<=2.2),'route must visit cube near '+pad.x+','+pad.z);
});
