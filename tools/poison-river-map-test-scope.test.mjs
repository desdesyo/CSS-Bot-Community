import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldCapturePoisonRiverVisualReview } from './poison-river-map-test-scope.mjs';

test('map visual review is scoped to authored map and geometry changes',()=>{
  assert.equal(shouldCapturePoisonRiverVisualReview(['engine/v2/engine.js','engine/v2/performance-diagnostics.mjs']),false);
  assert.equal(shouldCapturePoisonRiverVisualReview(['engine/v2/poison-river-stage1-forest.mjs']),true);
  assert.equal(shouldCapturePoisonRiverVisualReview(['engine/v2/poison-river-layout.mjs']),true);
  assert.equal(shouldCapturePoisonRiverVisualReview(['tools/poison-river-preview-capture.mjs']),true);
  assert.equal(shouldCapturePoisonRiverVisualReview(['tools/poison-river-main-runtime-smoke.mjs']),false);
});
