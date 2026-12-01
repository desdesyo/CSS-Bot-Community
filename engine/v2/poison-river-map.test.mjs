import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { POISON_RIVER_SPEC, validatePoisonRiverLayout } from './poison-river-map.mjs';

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

test('Poison River stays in an isolated visual workbench until map acceptance',async()=>{
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 const page=await readFile(new URL('./poison-river-workbench.html',import.meta.url),'utf8');
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 assert.doesNotMatch(engine,/buildPoisonRiverMap|POISON_RIVER_MODE|poison-river/);
 assert.match(engine,/const MAP_OPTIONS=\['city-v3','stable-wg2'\]/);
 assert.match(engine,/function selectMap/);
 assert.match(engine,/solo_selected_map_v1/);
 assert.match(page,/buildPoisonRiverMap/);
 assert.ok(page.includes('<script src="https://cdn.babylonjs.com/babylon.js"></script>'));
 assert.ok(page.includes('const BABYLON=window.BABYLON;'));
 assert.doesNotMatch(page,/import \\* as BABYLON from/);
 assert.match(page,/poison-river-geometry-r2/);
 assert.match(page,/id="collisions"/);
 assert.match(page,/getDiagnostics/);
 assert.match(page,/P95/);
 assert.match(html,/data-menu-tab="maps"/);
 assert.match(html,/data-map-choice="city-v3"/);
 assert.match(html,/data-map-choice="stable-wg2"/);
 assert.match(html,/href="\.\/poison-river-workbench\.html"/);
 assert.doesNotMatch(html,/data-map-choice="poison-river"/);
});


test('Poison River prototype CT apron and barricades share the ground-level elevation',async()=>{
 const source=await readFile(new URL('./poison-river-map.mjs',import.meta.url),'utf8');
 assert.match(source,/ground\('PR CT base apron', 0, 59, 24, 12, materials\.lab, \.04\)/);
 assert.match(source,/box\('PR CT base barricade', x, \.1, 59, \.5, 2\.2, 10, materials\.steel, true\)/);
 assert.doesNotMatch(source,/PR CT base apron[^\n]*5\.12/);
});
