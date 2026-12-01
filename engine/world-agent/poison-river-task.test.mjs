import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const agent=await readFile(new URL('./agent.js',import.meta.url),'utf8');
const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
const task=await readFile(new URL('./tasks/POISON_RIVER_TEST.md',import.meta.url),'utf8');

test('WAA builds the full Poison River bounds and sculpted heightfield',()=>{
 assert.match(agent,/buildTerrain\(176,132,132,99,poisonHeight\)/);
 assert.match(agent,/function poisonHeight/);
 assert.match(agent,/const channel=1-smoothstep\(0,10\.5,Math\.abs\(x\)\)/);
 assert.match(agent,/westObjectiveElevation:5\.2/);
 assert.match(agent,/eastObjectiveElevation:-1\.35/);
 assert.match(agent,/riverBed:-2\.35/);
});

test('T and CT spawn markers are placed on opposite dry banks',()=>{
 assert.match(agent,/addSpawnSet\('T',-22,-59/);
 assert.match(agent,/addSpawnSet\('CT',22,59/);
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
 assert.match(agent,/scene\.fog=new THREE\.Fog\(0x879397,105,245\)/);
 assert.match(agent,/sun\.intensity=\.82/);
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
