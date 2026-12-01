import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const agent=await readFile(new URL('./agent.js',import.meta.url),'utf8');
const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
const task=await readFile(new URL('./tasks/POISON_RIVER_TEST.md',import.meta.url),'utf8');
const { POISON_RIVER_WAA_SPEC, poisonRiverHeightAt, auditPoisonRiverTerrain } = await import('./poison-river-spec.mjs');

test('WAA builds the full Poison River bounds and sculpted heightfield',()=>{
 assert.match(agent,/buildTerrain\(POISON_RIVER_WAA_SPEC\.bounds\.width,POISON_RIVER_WAA_SPEC\.bounds\.depth,132,99,poisonHeight\)/);
 assert.equal(POISON_RIVER_WAA_SPEC.bounds.width,176);
 assert.equal(POISON_RIVER_WAA_SPEC.bounds.depth,132);
 assert.ok(Math.abs(poisonRiverHeightAt(-42,35)-5.2)<.1);
 assert.ok(Math.abs(poisonRiverHeightAt(42,-35)+1.35)<.05);
 assert.ok(Math.abs(poisonRiverHeightAt(0,0)+2.35)<.1);
 assert.ok(poisonRiverHeightAt(-22,-59)>.2&&poisonRiverHeightAt(22,59)>.2);
});

test('T and CT spawn markers are placed on opposite dry banks',()=>{
 assert.match(agent,/addSpawnSet\('T',POISON_RIVER_WAA_SPEC\.spawns\.T\.x,POISON_RIVER_WAA_SPEC\.spawns\.T\.z/);
 assert.match(agent,/addSpawnSet\('CT',POISON_RIVER_WAA_SPEC\.spawns\.CT\.x,POISON_RIVER_WAA_SPEC\.spawns\.CT\.z/);
 assert.match(agent,/Math\.abs\(x\)<10\.5/);
});

test('river crossings and objective blockout are generated',()=>{
 for(const name of ['PR A laboratory blockout','PR B server room blockout','PR toxic river','PR left bridge crossing','PR right underwater tunnel','PR MID container jump','PR west high sniper perch','PR east low sniper perch'])assert.ok(agent.includes(name),name);
});

test('repeated grass stress test uses shared GPU instances and spatial cells',()=>{
 assert.match(agent,/new THREE\.InstancedMesh\(geo,mat,cell\.items\.length\)/);
 assert.match(agent,/water\.position\.set\(0,\.05,0\)/);
 assert.match(agent,/PR right underwater tunnel/);
 assert.match(agent,/Math\.floor\(\(x\+88\)\/32\)/);
 assert.match(html,/value="10000"/);
 assert.match(agent,/created:/);
});

test('cloudy weather, weak sun and full reset path exist',()=>{
 assert.match(agent,/scene\.fog=new THREE\.Fog\(0x7f8d91,115,270\)/);
 assert.match(agent,/sun\.intensity=\.72/);
 assert.match(agent,/sunDisk=new THREE\.Mesh/);
 assert.match(agent,/function buildPoisonRiverTest/);
 assert.match(agent,/data\.map\?\.id==='poison-river'/);
 assert.match(agent,/terrainGeo\.attributes\.position\.array\.set\(data\.terrain\.positions\)/);
 assert.match(agent,/version:3,map:window\.__WAA_POISON_RIVER__/);
 assert.match(agent,/clearWorld\(\)/);
});

test('editor exposes direct build and repeat-test controls without an agent chat panel',()=>{
 assert.match(html,/id="poisonRiver"/);
 assert.match(html,/id="repeatTest"/);
 assert.doesNotMatch(html,/chat-panel|agent-chat|чат с агентом/i);
});

test('task preserves required authoring sequence and honest integration status',()=>{
 for(const phrase of ['Remove every previously generated scene object','sculpted terrain heightfield','T and CT spawn groups','underwater-tunnel','overcast cloudy weather','GENERATED'])assert.ok(task.includes(phrase),phrase);
});

test('terrain has level objective pads, controlled slopes and dry spawn groups',()=>{
 const audit=auditPoisonRiverTerrain(1);
 assert.equal(audit.nonFiniteSamples,0);
 assert.ok(Math.abs(audit.anchors.A-5.2)<.001);
 assert.ok(Math.abs(audit.anchors.B+1.35)<.001);
 assert.ok(Math.abs(audit.anchors.river+2.35)<.1);
 assert.ok(audit.maxSlope<=.48,'maximum terrain grade '+audit.maxSlope);
 for(const team of ['T','CT']){
  assert.equal(audit.spawnHeights[team].length,5);
  assert.ok(Math.min(...audit.spawnHeights[team])>.2,team+' spawn group must be dry');
 }
 for(const [x,z] of [[-50,29],[-34,29],[-50,41],[-34,41]])assert.ok(Math.abs(poisonRiverHeightAt(x,z)-5.2)<.001,'A pad must be level');
 for(const [x,z] of [[34,-41],[50,-41],[34,-29],[50,-29]])assert.ok(Math.abs(poisonRiverHeightAt(x,z)+1.35)<.001,'B pad must be level');
});

test('bridge and underwater tunnel have continuous terrain-connected approach ramps',()=>{
 const source=agent;
 assert.match(source,/mapRamp\(g,westX,westY,-9\.6,deckTop/);
 assert.match(source,/mapRamp\(g,9\.6,deckTop,eastX,eastY/);
 assert.match(source,/portalWest=-30,portalEast=30/);
 assert.match(source,/mapRamp\(g,portalWest,westY,innerWest,floorY/);
 assert.match(source,/mapRamp\(g,innerEast,floorY,portalEast,eastY/);
 assert.match(source,/mapRampWall\(g,portalWest,westY,innerWest,floorY/);
});

test('building entrances are real openings and static collision is compound per mesh',()=>{
 assert.match(agent,/group\.traverse\(child=>/);
 assert.match(agent,/colliders\.push\(\{object:group,mesh:child,box\}\)/);
 assert.match(agent,/const wall=\.35,doorW=2\.1,doorH=2\.3/);
 assert.match(agent,/mapBox\(g,x-\(doorW\+sideW\)\/2/);
 assert.match(agent,/mapBox\(g,x\+\(doorW\+sideW\)\/2/);
 assert.doesNotMatch(agent,/mapBox\(g,x,baseY\+h\/2,z,w,h,d\*\.12,material\)/);
});

test('Three.js import map resolves OrbitControls bare module imports',()=>{
 assert.match(html,/<script type="importmap">/);
 assert.match(html,/"three":"https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.160\.0\/build\/three\.module\.js"/);
});

test('Poison River preview has terrain-following instanced forest and unobstructed map framing',()=>{
 assert.equal(POISON_RIVER_WAA_SPEC.forest.defaultTrees,128);
 assert.equal(POISON_RIVER_WAA_SPEC.forest.cellSize,32);
 assert.match(agent,/function buildPoisonRiverForest\(\)/);
 assert.match(agent,/makeTreeBatch\(positions.length,positions,poisonHeight\)/);
 assert.match(agent,/const forestCount=buildPoisonRiverForest\(\)/);
 assert.match(agent,/baseY=heightFn\?heightFn\(p.x,p.z\):0/);
 assert.match(agent,/const c=new THREE.Color\(y<-1\?/);
 assert.match(agent,/Math\.cos\(a\)\*220/);
 assert.match(agent,/opacity:\.34/);
 assert.match(html,/#stats\{top:58px/);
});
