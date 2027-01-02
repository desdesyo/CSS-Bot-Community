import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('FPS arms GLB is a skinned, animated Babylon-ready glTF 2 asset', async () => {
  const bytes = await readFile(new URL('./assets/fps-arms-rigged.glb', import.meta.url));
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF', 'GLB magic header');
  assert.equal(bytes.readUInt32LE(4), 2, 'glTF 2.0 version');
  assert.equal(bytes.readUInt32LE(8), bytes.length, 'GLB declared length');
  const jsonLength = bytes.readUInt32LE(12);
  const jsonType = bytes.readUInt32LE(16);
  assert.equal(jsonType, 0x4e4f534a, 'first chunk is JSON');
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength));
  assert.ok(gltf.meshes?.length, 'renderable arm meshes exist');
  assert.ok(gltf.skins?.length, 'armature skin exists');
  assert.ok(gltf.skins[0].joints.length >= 40, 'full arms and finger skeleton is preserved');
  assert.ok(gltf.animations?.some(animation => animation.channels?.length), '55-frame source animation is preserved');
  const materials = (gltf.materials || []).map(material => material.name || '');
  assert.ok(materials.some(name => name.includes('olive combat sleeve')), 'olive military sleeve material exists');
  assert.ok(materials.some(name => name.includes('tactical gloves')), 'dark tactical glove material exists');
  assert.ok(materials.some(name => name.includes('reinforced glove cuff')), 'reinforced cuff material exists');
});

test('rigged FPS arms are the default and procedural hands remain an explicit fallback override',async()=>{
 const source=await readFile(new URL('./weapon-viewmodel.mjs',import.meta.url),'utf8');
 assert.ok(source.includes("new URLSearchParams(location.search).get('viewmodel')!=='procedural'"));
 assert.ok(source.includes("if(!useRiggedArms){arms.setEnabled(true);return 'procedural-articulated';}"));
 assert.ok(source.includes("mode:useRiggedArms?'rigged':'procedural-articulated'"));
 assert.ok(source.includes('proceduralArmsEnabled:arms.isEnabled()'));
 assert.ok(source.includes('riggedArmsLoaded'));
});


test('AK-74 is the only rifle viewmodel; secondary viewmodel has no legacy rifle meshes',async()=>{
 const source=await readFile(new URL('./weapon-viewmodel.mjs',import.meta.url),'utf8');
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 assert.ok(!/MP5|R4|fourview|worldforge-mp5a3/i.test(source));
 assert.ok(source.includes("weapon:'secondary-viewmodel'"));
 assert.ok(source.includes('weaponMeshes:0'));
 assert.ok(engine.includes('ak74Viewmodel=createAK74Viewmodel(BABYLON,scene,camera)'));
 assert.ok(engine.includes("'AK-74 · 5.45×39'"));
 assert.ok(!/MP5/i.test(engine));
 assert.ok(!engine.includes('AK74_DIAGNOSTIC_OFF'));
 await assert.rejects(readFile(new URL('./worldforge-mp5a3-r4.mjs',import.meta.url)),{code:'ENOENT'});
});
