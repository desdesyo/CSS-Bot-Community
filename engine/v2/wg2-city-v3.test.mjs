import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { WG2_CITY_V3_BUILDINGS } from './wg2-city-v3.mjs';
import { WG2_APPROVED_VIEWS } from './wg2-photo-cameras.mjs';

test('city v3 is an isolated new map with open skyline and no minimap markers',async()=>{
 const source=await readFile(new URL('./wg2-city-v3.mjs',import.meta.url),'utf8');
 assert.match(source,/version:'2.3-city-v3-map-refine'/);
 assert.match(source,/perimeterWalls:false/);
 assert.match(source,/minimapMarkers:false/);
 assert.match(source,/cityBackdrop3D:true/);
 assert.match(source,/archPortals:2/);
 assert.doesNotMatch(source,/MirrorTexture|pickWithRay|applyWG2ViewRemediation/);
});
test('city v3 has separate urban blocks, frontage systems and street hierarchy',async()=>{
 const source=await readFile(new URL('./wg2-city-v3.mjs',import.meta.url),'utf8');
 for(const feature of ['main avenue','west connector','east connector','north cross street','south cross street','recessed window bay','return facade window surround','skyline illuminated window','shopfront glass','roof parapet','linear storm drain','irregular rain puddle','parked vehicle','bench seat timber slat'])assert.ok(source.includes(feature),feature);
});
test('map browser keeps City V3 and Stable WG2 playable while Poison River remains preview-only',async()=>{
 const source=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 assert.ok(source.includes("const MAP_OPTIONS=['city-v3','stable-wg2'];"));
 assert.match(source,/const CITY_V3_MODE=MAP_SELECTION==='city-v3'/);
 assert.ok(source.includes('CITY_V3_MODE?await buildWG2CityV3'));
 assert.match(source,/:await buildWG2Map/);
 assert.match(source,/solo_selected_map_v1/);
 assert.doesNotMatch(source,/buildPoisonRiverMap|POISON_RIVER_MODE|poison-river/);
 assert.ok(html.includes('href="./poison-river-workbench.html"'));
 assert.doesNotMatch(html,/data-map-choice="poison-river"/);
});
test('mobile edge smoothing is FXAA only and does not change native scale',async()=>{
 const source=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 assert.match(source,/mobile&&B\.FxaaPostProcess/);
 assert.match(source,/new B\.FxaaPostProcess\('SOLO mobile FXAA',1\.0,camera\)/);
 assert.match(source,/renderScale:1/);
});

test('no approved camera is inside or immediately against a new building footprint',()=>{
 for(const view of WG2_APPROVED_VIEWS)for(const building of WG2_CITY_V3_BUILDINGS){
  const insideX=Math.abs(view.x-building.x)<=building.w/2+1.5;
  const insideZ=Math.abs(view.z-building.z)<=building.d/2+1.5;
  assert.ok(!(insideX&&insideZ),'camera '+view.id+' overlaps '+building.name);
 }
});
test('new building footprints do not overlap each other',()=>{
 for(let i=0;i<WG2_CITY_V3_BUILDINGS.length;i++)for(let j=i+1;j<WG2_CITY_V3_BUILDINGS.length;j++){
  const a=WG2_CITY_V3_BUILDINGS[i],b=WG2_CITY_V3_BUILDINGS[j];
  const overlapX=Math.abs(a.x-b.x)<(a.w+b.w)/2;
  const overlapZ=Math.abs(a.z-b.z)<(a.d+b.d)/2;
  assert.ok(!(overlapX&&overlapZ),a.name+' overlaps '+b.name);
 }
});

test('City V3 sky dome follows the active camera and does not depth-occlude city geometry',async()=>{
 const source=await readFile(new URL('./wg2-city-v3.mjs',import.meta.url),'utf8');
 assert.ok(source.includes("CreateSphere('V3 sunset sky atmosphere',{diameter:420"));
 assert.ok(source.includes('skyMaterial.disableDepthWrite=true'));
 assert.ok(source.includes('skyMaterial.emissiveTexture=skyTexture'));
 assert.ok(source.includes('skyContext.createLinearGradient(0,0,0,512)'));
 assert.ok(source.includes('skyTexture.gammaSpace=true'));
 assert.ok(source.includes('skyMaterial.useVertexColors=false'));
 assert.ok(source.includes('sky.renderingGroupId=0'));
 assert.ok(source.includes('scene.onBeforeRenderObservable.add(followCamera)'));
 assert.ok(source.includes('skyFollowsCamera:true'));
});

test('City V3 map refinement keeps the 30-view layout while improving street assets',async()=>{
 const source=await readFile(new URL('./wg2-city-v3.mjs',import.meta.url),'utf8');
 assert.equal(WG2_APPROVED_VIEWS.length,30);
 assert.match(source,/continuous narrow avenue curb/);
 assert.match(source,/continuous narrow frontage curb/);
 assert.match(source,/door hinge/);
 assert.match(source,/brass door handle/);
 assert.match(source,/vehicle windshield/);
 assert.match(source,/vehicle alloy wheel hub/);
 assert.match(source,/irregular rain puddle/);
 assert.match(source,/puddleGeometry:'irregular-perturbed-disc'/);
 assert.match(source,/sunsetHalo:true/);
 assert.match(source,/sunsetHalo=skyContext\.createRadialGradient/);
 assert.doesNotMatch(source,/block.?stream|chunk.?stream/i);
});
