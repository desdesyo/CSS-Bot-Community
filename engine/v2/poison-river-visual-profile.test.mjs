import test from 'node:test';
import assert from 'node:assert/strict';
import { getPoisonRiverVisualTier, POISON_RIVER_VISUAL_PROFILE } from './poison-river-visual-profile.mjs';

test('Poison River visibility is bounded to approximately one quarter of the playable map length', () => {
  assert.equal(POISON_RIVER_VISUAL_PROFILE.renderDistance, 96);
  assert.ok(POISON_RIVER_VISUAL_PROFILE.renderDistance >= 80 && POISON_RIVER_VISUAL_PROFILE.renderDistance <= 110);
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
