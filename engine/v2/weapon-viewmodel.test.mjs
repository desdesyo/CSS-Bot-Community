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

test('accepted MP5A3 R4 is the default rifle and legacy M4 stays a reversible preview fallback',async()=>{
 const source=await readFile(new URL('./weapon-viewmodel.mjs',import.meta.url),'utf8');
 assert.match(source,/import \{ createMP5A3R4Meshes \} from '\.\/worldforge-mp5a3-r4\.mjs\?v=20261202-mp5a3-r4'/);
 assert.ok(source.includes("mp5.name='MP5A3 R4 in-game viewmodel'"));
 assert.ok(source.includes("mp5.setEnabled(slot === 'rifle' && !realisticRifleLoaded)"));
 assert.ok(source.includes("get('rifle')!=='legacy-m4-preview'"));
 assert.ok(source.includes("weapon:'mp5a3-fourview-r4-20261202'"));
 assert.ok(source.includes('mp5MagazinePivot.position.y=-magOut*.19+magIn*.19'));
});

test('the integrated MP5A3 R4 geometry module is present and passes its closed-shell audit',async()=>{
 const r4=await import('./worldforge-mp5a3-r4.mjs');
 const audit=r4.auditMP5A3R4Geometry(r4.buildMP5A3R4Geometry());
 assert.equal(r4.MP5A3_R4_ID,'mp5a3-fourview-r4-20261202');
 assert.equal(audit.closedShells,true);
 assert.equal(audit.invalid,0);
 assert.equal(audit.degenerateFaces,0);
 assert.ok(audit.vertices>100&&audit.triangles>100);
});
