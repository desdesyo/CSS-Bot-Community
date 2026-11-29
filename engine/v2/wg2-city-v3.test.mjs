import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('city v3 is an isolated new map with open skyline and no minimap markers',async()=>{
 const source=await readFile(new URL('./wg2-city-v3.mjs',import.meta.url),'utf8');
 assert.match(source,/version:'2\.2-city-v3'/);
 assert.match(source,/perimeterWalls:false/);
 assert.match(source,/minimapMarkers:false/);
 assert.match(source,/cityBackdrop3D:true/);
 assert.match(source,/archPortals:2/);
 assert.doesNotMatch(source,/MirrorTexture|pickWithRay|applyWG2ViewRemediation/);
});
test('city v3 has separate urban blocks, frontage systems and street hierarchy',async()=>{
 const source=await readFile(new URL('./wg2-city-v3.mjs',import.meta.url),'utf8');
 for(const feature of ['main avenue','west connector','east connector','north cross street','south cross street','recessed window bay','shopfront glass','roof parapet','linear storm drain','localized rain puddle','parked vehicle','bench seat timber slat'])assert.ok(source.includes(feature),feature);
});
test('the working renderer remains the default and city v3 is opt-in',async()=>{
 const source=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 assert.match(source,/get\('map'\)==='city-v3'/);
 assert.match(source,/CITY_V3_MODE\?await buildWG2CityV3/);
 assert.match(source,/:await buildWG2Map/);
});
test('mobile edge smoothing is FXAA only and does not change native scale',async()=>{
 const source=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 assert.match(source,/mobile&&B\.FxaaPostProcess/);
 assert.match(source,/new B\.FxaaPostProcess\('SOLO mobile FXAA',1\.0,camera\)/);
 assert.match(source,/renderScale:1/);
});
