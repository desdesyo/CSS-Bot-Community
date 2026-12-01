import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { POISON_RIVER_SPEC, samplePoisonRiverTerrainHeight, validatePoisonRiverLayout } from './poison-river-map.mjs';

test('Poison River spec preserves the agreed tactical layout',()=>{
 assert.equal(POISON_RIVER_SPEC.id,'poison-river');
 assert.equal(POISON_RIVER_SPEC.objectives.A.name,'LABORATORY');
 assert.equal(POISON_RIVER_SPEC.objectives.B.name,'SERVER ROOM');
 assert.equal(POISON_RIVER_SPEC.river.crossingRisk,'high');
 assert.deepEqual(POISON_RIVER_SPEC.crossings.map(x=>x.type),['bridge','underwater-tunnel','high-risk-jump']);
 assert.equal(POISON_RIVER_SPEC.sniperPositions.length,2);
 assert.notEqual(POISON_RIVER_SPEC.sniperPositions[0].elevation,POISON_RIVER_SPEC.sniperPositions[1].elevation);
 assert.equal(POISON_RIVER_SPEC.river.damage.status,'pending-balance');
 assert.equal(POISON_RIVER_SPEC.status,'geometry-prototype');
});

test('layout validator reports missing required geometry instead of passing silently',()=>{
 const result=validatePoisonRiverLayout({meshes:[]});
 assert.equal(result.valid,false);
 assert.ok(result.missing.includes('PR toxic river'));
 assert.ok(result.missing.includes('PR laboratory main'));
});

test('prototype contains forests, intact and ruined structures, lab props and server support van',async()=>{
 const source=await readFile(new URL('./poison-river-map.mjs',import.meta.url),'utf8');
 for(const feature of ["trees('west'", "trees('east'", "' trunk'", "' canopy'",'PR ruined building west','PR intact building east','PR laboratory chemical tank','PR laboratory chemical barrel','PR server rack','PR Gazelle service truck cargo body'])assert.ok(source.includes(feature),feature);
});

test('all three river crossing geometries are represented and oriented across the channel',async()=>{
 const source=await readFile(new URL('./poison-river-map.mjs',import.meta.url),'utf8');
 assert.match(source,/PR left bridge deck',[^\n]*19\.2, \.48, 5\.6/);
 assert.match(source,/PR right tunnel shell',[^\n]*19\.2, \.38, 5\.2/);
 assert.match(source,/PR jump container upper/);
 assert.match(source,/PR jump container east/);
 assert.match(source,/south wall west segment/);
 assert.match(source,/doorway left frame/);
});

test('Poison River remains isolated in its standalone workbench until visual acceptance',async()=>{
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 const page=await readFile(new URL('./poison-river-workbench.html',import.meta.url),'utf8');
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 assert.doesNotMatch(engine,/buildPoisonRiverMap/);
 assert.match(engine,/const POISON_RIVER_MODE=false/);
 assert.doesNotMatch(engine,/const MAP_OPTIONS=\[[^\]]*poison-river/);
 assert.match(engine,/function selectMap/);
 assert.match(engine,/solo_selected_map_v1/);
 assert.match(engine,/getSelectedMapSpawn/);
 assert.match(page,/buildPoisonRiverMap/);
 assert.match(page,/poison-river-geometry-r5/);
 assert.match(html,/data-menu-tab=\"maps\"/);
 assert.match(html,/data-map-choice=\"city-v3\"/);
 assert.match(html,/data-map-choice=\"stable-wg2\"/);
 assert.doesNotMatch(html,/data-map-choice=\"poison-river\"/);
});


test('mesa, basin and river terrain use continuous world-space elevations',()=>{
 assert.ok(Math.abs(samplePoisonRiverTerrainHeight(-39,34)-5.2)<1e-9);
 assert.ok(Math.abs(samplePoisonRiverTerrainHeight(39,-34)+1.35)<1e-9);
 assert.ok(Math.abs(samplePoisonRiverTerrainHeight(0,0)+.18)<1e-9);
 const transition=samplePoisonRiverTerrainHeight(-15,34);
 assert.ok(transition>-.18&&transition<5.2);
});

test('terrain and service props conform to the new heightfield instead of floating flat patches',async()=>{
 const source=await readFile(new URL('./poison-river-map.mjs',import.meta.url),'utf8');
 assert.match(source,/CreateGround\('PR terrain',[^\n]*subdivisions:mobile\?56:88,updatable:true/);
 assert.match(source,/CreateGround\(name,\{width:w,height:d,subdivisions,updatable:true\}/);
 assert.match(source,/conformingGround\('PR west approach'/);
 assert.match(source,/conformingGround\('PR east approach'/);
 assert.match(source,/const vanGround=samplePoisonRiverTerrainHeight\(25,-19\)/);
 assert.doesNotMatch(source,/ground\('PR west forest floor'/);
 assert.doesNotMatch(source,/ground\('PR east forest floor'/);
});

test('Poison River CT spawn apron and barricades share the ground-level elevation',async()=>{
 const source=await readFile(new URL('./poison-river-map.mjs',import.meta.url),'utf8');
 assert.match(source,/conformingGround\('PR CT base apron',0,59,24,12,materials\.lab/);
 assert.match(source,/box\('PR CT base barricade', x, samplePoisonRiverTerrainHeight\(x,59\), 59, \.5, 2\.2, 10, materials\.steel, true\)/);
 assert.doesNotMatch(source,/PR CT base apron[^\n]*5\.12/);
});
