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


test('visible procedural FPS arms remain active until imported GLB is calibrated', async () => {
  const source = await readFile(new URL('./weapon-viewmodel.mjs', import.meta.url), 'utf8');
  assert.match(source, /arms\.setEnabled\(true\)/, 'procedural arms remain enabled');
  assert.match(source, /procedural-arms-active/, 'uncalibrated GLB cannot replace visible hands');
  assert.doesNotMatch(source, /arms\.setEnabled\(false\)/, 'loader must not hide the working arms');
  assert.match(source, /leftArm\.rotation\.x=/, 'left arm animation is driven by update');
  assert.match(source, /rightArm\.rotation\.x=/, 'right arm animation is driven by update');
});
