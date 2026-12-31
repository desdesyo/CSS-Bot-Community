import test from 'node:test';
import assert from 'node:assert/strict';
import { getPoisonRiverVisualTier, POISON_RIVER_VISUAL_PROFILE } from './poison-river-visual-profile.mjs';

test('Poison River visibility is bounded to approximately one quarter of the playable map length', () => {
  assert.equal(POISON_RIVER_VISUAL_PROFILE.renderDistance, 84);
  assert.ok(POISON_RIVER_VISUAL_PROFILE.renderDistance >= 75 && POISON_RIVER_VISUAL_PROFILE.renderDistance <= 90);
});

test('anisotropic filtering respects mobile/desktop budgets and actual device capability', () => {
  assert.equal(getPoisonRiverVisualTier({ mobile: true, maxAnisotropy: 16 }).anisotropy, 8);
  assert.equal(getPoisonRiverVisualTier({ mobile: false, maxAnisotropy: 16 }).anisotropy, 16);
  assert.equal(getPoisonRiverVisualTier({ mobile: false, maxAnisotropy: 4 }).anisotropy, 4);
  assert.equal(getPoisonRiverVisualTier({ mobile: true, maxAnisotropy: 2 }).anisotropy, 2);
});

test('mobile AO uses a reduced-resolution low-sample quality tier', () => {
  const mobile = getPoisonRiverVisualTier({ mobile: true }).ao;
  const desktop = getPoisonRiverVisualTier({ mobile: false }).ao;
  assert.ok(mobile.ratio < desktop.ratio);
  assert.ok(mobile.samples < desktop.samples);
  assert.ok(mobile.strength < 0.5);
});

import { readFile } from 'node:fs/promises';

test('Poison River shader keeps the river natural, animated, reflective and subtly refractive', async () => {
  const source = await readFile(new URL('./poison-river-stage1.mjs', import.meta.url), 'utf8');
  assert.match(source, /prRiverWaterFragmentShader/);
  assert.match(source, /textureCube\(reflectionSampler/);
  assert.match(source, /refract\(-viewDir/);
  assert.match(source, /time\*1\.15/);
  assert.match(source, /deepWater=vec3\(0\.035,0\.20,0\.23\)/);
  assert.match(source, /PR wet mountain rock surface/);
  assert.match(source, /exposedRock\?rockIndices:indices/);
  assert.doesNotMatch(source, /colors\.push\(\.34\*flow,\.27\*flow,\.012/);
});

test('Poison River sky is blue with sparse animated cloud forms, not volumetric cloud rendering', async () => {
  const source = await readFile(new URL('./poison-river-stage1.mjs', import.meta.url), 'utf8');
  assert.match(source, /procedural-blue-sky-sparse-moving-clouds/);
  assert.match(source, /PR sparse cloud texture/);
  assert.match(source, /texture2D\(cloudTexture/);
  assert.doesNotMatch(source, /cloudNoise/);
  assert.match(source, /diameter:160/);
  assert.match(source, /time\*0\.0018/);
  assert.doesNotMatch(source, /VolumetricLightScatteringPostProcess|CloudProceduralTexture/);
});

test('mobile performance sheds Poison River AO before shadows and dynamic resolution', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  const start = engine.indexOf('const aoShedThisSample=');
  const shadows = engine.indexOf("const fallbackAction=mobile&&!aoShedThisSample", start);
  const resolution = engine.indexOf('!aoShedThisSample){const scale=nextRenderScale', shadows);
  assert.ok(start >= 0 && shadows > start && resolution > shadows);
  assert.match(engine.slice(start, resolution), /adaptive-ao-fallback/);
});

test('software renderers skip SSAO and use a smaller one-shot reflection capture', async () => {
  const source = await readFile(new URL('./poison-river-visual-profile.mjs', import.meta.url), 'utf8');
  assert.match(source, /swiftshader\|llvmpipe\|software/);
  assert.match(source, /softwareRenderer \? 64 : 128/);
  assert.match(source, /!softwareRenderer && typeof B\.SSAO2RenderingPipeline/);
});

test('short Poison River view distance keeps thin-instanced forest bounds accurate', async () => {
  const forest = await readFile(new URL('./poison-river-stage1-forest.mjs', import.meta.url), 'utf8');
  assert.equal((forest.match(/thinInstanceRefreshBoundingInfo\?\./g) || []).length, 3);
});

test('reflection capture excludes malformed material objects before Babylon render dispatch', async () => {
  const source = await readFile(new URL('./poison-river-visual-profile.mjs', import.meta.url), 'utf8');
  assert.match(source, /typeof material\.needAlphaBlending !== 'function'/);
  assert.match(source, /typeof material\.needAlphaTesting !== 'function'/);
});

test('river ShaderMaterial keeps Babylon alpha-blending method intact', async () => {
  const stage1 = await readFile(new URL('./poison-river-stage1.mjs', import.meta.url), 'utf8');
  assert.match(stage1, /material\.alpha=1/);
  assert.doesNotMatch(stage1, /needAlphaBlending\s*=/);
});
