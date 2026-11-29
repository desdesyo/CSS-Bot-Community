import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { getWG2ModelRenderDistance, shouldRenderWG2Model } from './wg2-model-library.mjs';

test('a stalled local model import times out so it cannot block the loading screen forever', async () => {
  const source=await readFile(new URL('./wg2-model-library.mjs',import.meta.url),'utf8');
  assert.match(source,/Promise\.race\(/);
  assert.match(source,/setTimeout\s*\(\s*\(\s*\)\s*=>\s*\{/);
  assert.match(source,/WG2 model import timed out after 10000 ms/);
  assert.match(source,/if\s*\(!importTimedOut\)\s*return/);
  assert.match(source,/lateResult\.meshes/);
});
test('WG2 model library imports CC0 glTF models locally and records runtime availability', async () => {
  const source=await readFile(new URL('./wg2-model-library.mjs',import.meta.url),'utf8');
  assert.match(source,/assets\/wg2-models\/manifest\.json/);
  assert.match(source,/SceneLoader\.ImportMeshAsync/);
  assert.match(source,/sourceRoot\.clone/);
  assert.match(source,/instanceCount/);
  assert.match(source,/Imported model/);
  assert.match(source,/onProgress\(\{phase:'model',id,index:position\+1,total:wanted.length,status:'loading'\}\)/);
});
test('mobile GLB manifest loading excludes assets unused by the mobile scene', async () => {
  const source=await readFile(new URL('./wg2-model-library.mjs',import.meta.url),'utf8');
  assert.match(source,/\?\s*\['family_sedan', 'estate_car', 'european_beech', 'aspen', 'waste_bin'\]/);
  assert.match(source,/Do not fetch, decode, or upload those assets on mobile/);
  assert.doesNotMatch(source,/\?\s*\[[^\]]*'modular_street_seating'/);
  assert.doesNotMatch(source,/\?\s*\[[^\]]*'apartment_block'/);
  assert.doesNotMatch(source,/\?\s*\[[^\]]*'factory_hall'/);
});

test('mobile scene replaces high-poly imported street lamps and transformer poles with merged procedural fallbacks', async () => {
  const map=await readFile(new URL('./wg2-map.mjs',import.meta.url),'utf8');
  assert.match(map,/if\(!mobile\)\{[\s\S]*?WG2 imported Poly Haven street lamp/);
  assert.match(map,/const importedPole=!mobile\?/);
  assert.match(map,/mobileStreetLampMode:mobile\?'procedural-low-poly'/);
  assert.match(map,/mobileUtilityPoleMode:mobile\?'procedural-low-poly'/);
  assert.match(map,/staticBatchCellSize=36/);
});

test('WG2 map uses imported environment models for street furniture, trees, cars and lamps without unanchored facade overlays', async () => {
  const map=await readFile(new URL('./wg2-map.mjs',import.meta.url),'utf8');
  for(const id of ['street_lamp_01','modular_street_seating','family_sedan','estate_car','european_beech','aspen','transformer_utility_pole','apartment_block','factory_hall','waste_bin']) assert.ok(map.includes(id),id);
  assert.doesNotMatch(map,/modular_urban_apartments_facade/);
  assert.doesNotMatch(map,/modular_factory_facade/);
  assert.match(map,/importedModelAssets/);
  assert.match(map,/loadWG2ModelLibrary/);
  assert.match(map,/importedUtilityPoles/);
  assert.match(map,/importedCityBuildings/);
  assert.match(map,/importedCars:importedCarCount/);
  assert.match(map,/importedTrees:importedTreeCount/);
  assert.match(map,/importedWasteBins:importedWasteBinCount/);
  assert.match(map,/tevy-european-beech-aspen-glb/);
});
test('WG2 asset fetcher pins Poly Haven CC0 assets and verifies download checksums', async () => {
  const script=await readFile(new URL('../../tools/fetch-wg2-models.py',import.meta.url),'utf8');
  assert.match(script,/api\.polyhaven\.com\/files/);
  assert.match(script,/CC0 1\.0/);
  assert.match(script,/MD5 mismatch/);
  assert.match(script,/MAX_FILE_BYTES/);
  assert.ok(script.includes("assault-rifle") && script.includes("lod1.glb"));
  for(const id of ['family_sedan','estate_car','european_beech','aspen','transformer_utility_pole','apartment_block','factory_hall','waste_bin']) assert.ok(script.includes(id),id);
});

test('WG2 surrounding Detroit city blocks have dimensional window reveals, projecting sills and fire escapes', async () => {
  const map=await readFile(new URL('./wg2-map.mjs',import.meta.url),'utf8');
  assert.match(map,/WG2 distant city recessed window reveal/);
  assert.match(map,/WG2 distant city projecting stone window sill/);
  assert.match(map,/WG2 distant city fire escape landing/);
  assert.match(map,/WG2 distant city fire escape ladder rung/);
  assert.match(map,/cityWindowDepth:true/);
  assert.match(map,/cityFireEscapeCount/);
});
test('WG2 imported meshes retain frustum culling and freeze after static placement', async () => {
  const source=await readFile(new URL('./wg2-model-library.mjs',import.meta.url),'utf8');
  assert.match(source,/mesh\.alwaysSelectAsActiveMesh=false/);
  assert.doesNotMatch(source,/alwaysSelectAsActiveMesh=true/);
  assert.match(source,/mesh\.receiveShadows=!mobile/);
  assert.match(source,/mesh\.freezeWorldMatrix\(\)/);
});

test('mobile imported city props use distance LOD without reducing native render resolution',()=>{
 assert.equal(getWG2ModelRenderDistance('waste_bin',true),38);assert.equal(getWG2ModelRenderDistance('apartment_block',true),150);
 assert.equal(shouldRenderWG2Model('waste_bin',30,true),true);assert.equal(shouldRenderWG2Model('waste_bin',45,true),false);assert.equal(shouldRenderWG2Model('waste_bin',500,false),true);
});
test('mobile model LOD follows the active report camera when a 30-view capture is running',async()=>{
 const source=await readFile(new URL('./wg2-model-library.mjs',import.meta.url),'utf8');
 assert.match(source,/scene\.metadata\?\.wg2CaptureCamera\|\|scene\.activeCamera/);assert.match(source,/mobileLodInstances/);
 const map=await readFile(new URL('./wg2-map.mjs',import.meta.url),'utf8');assert.match(map,/wg2-mobile-lowpoly-props-20261130-r7/);
});

test('WG2 residential and commercial rear/side elevations are no longer blank slabs',async()=>{
 const map=await readFile(new URL('./wg2-map.mjs',import.meta.url),'utf8');
 assert.match(map,/rear elevation recessed window/);assert.match(map,/side elevation recessed window/);assert.match(map,/commercial rear recessed window/);
 assert.match(map,/rearElevationWindowCount/);assert.match(map,/sideElevationWindowCount/);
});
test('WG2 mobile asphalt, cobble and puddle materials do not compile clear-coat shader features',async()=>{
 const map=await readFile(new URL('./wg2-map.mjs',import.meta.url),'utf8');
 assert.match(map,/if\(!mobile&&asphalt\.clearCoat\)/);
 assert.match(map,/if\(!mobile&&cobble\.clearCoat\)/);
 assert.match(map,/if\(!mobile&&puddleMat\.clearCoat\)/);
 assert.doesNotMatch(map,/asphalt\.clearCoat\.intensity=mobile\?/);
 assert.doesNotMatch(map,/puddleMat\.clearCoat\.intensity=mobile\?/);
});
