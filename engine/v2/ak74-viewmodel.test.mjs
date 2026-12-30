import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const assetUrl = new URL('./assets/weapons/ak74-classic-01.glb', import.meta.url);
const viewmodelUrl = new URL('./ak74-viewmodel.mjs', import.meta.url);

test('AK-74 viewmodel uses the exported WorldForge GLB directly', async () => {
  const [glb, source] = await Promise.all([
    readFile(assetUrl),
    readFile(viewmodelUrl, 'utf8')
  ]);
  assert.equal(glb.toString('ascii', 0, 4), 'glTF');
  assert.equal(glb.readUInt32LE(8), glb.length);
  assert.match(source, /ImportMeshAsync\(null,\s*['"]\.\/assets\/weapons\/['"],\s*['"]ak74-classic-01\.glb['"]/);
  assert.doesNotMatch(source, /createAK74Model/);

  const jsonLength = glb.readUInt32LE(12);
  const document = JSON.parse(glb.subarray(20, 20 + jsonLength).toString('utf8'));
  const names = new Set((document.nodes || []).map(node => node.name));
  assert.ok(names.has('receiver'));
  assert.ok(names.has('buttstock'));
  assert.ok(names.has('muzzle_brake'));
  assert.ok(names.has('magazine_body'));
  assert.ok(names.has('charging_handle'));
  assert.ok(names.has('charging_handle_knob'));
});

test('AK-74 reload pivots use the authored magazine and charging handle meshes', async () => {
  const source = await readFile(viewmodelUrl, 'utf8');
  assert.match(source, /magazine_\(body\|rib_\|front_lip\|rear_spine\|floorplate\)/);
  assert.match(source, /charging_handle\(_knob\)\?/);
  assert.match(source, /magazine\.rotation\.z=p\.magAngle/);
  assert.match(source, /handle\.position\.x=/);
});
