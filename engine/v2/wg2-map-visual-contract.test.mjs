import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('./wg2-map.mjs', import.meta.url), 'utf8');

test('WG2 side elevations have multi-bay, multi-floor architectural articulation', () => {
  assert.match(source, /const sideWindowYs=\[2\.55,Math\.min\(height-1\.05,5\.35\)\]/);
  assert.match(source, /const sideWindowXs=\[-3\.05,0,3\.05\]/);
  assert.match(source, /side elevation recessed masonry reveal/);
  assert.match(source, /side elevation deep window shadow/);
  assert.match(source, /side elevation projecting limestone sill/);
  assert.match(source, /side elevation stone lintel/);
  assert.match(source, /side elevation shutter left/);
});

test('WG2 side elevations retain restrained service details and warm practical light', () => {
  assert.match(source, /side elevation basement service vent/);
  assert.match(source, /side elevation vent louvre/);
  assert.match(source, /side elevation wall lantern housing/);
  assert.match(source, /side elevation warm lantern glass/);
});

test('WG2 visual changes do not introduce automatic camera pose replacement', () => {
  assert.doesNotMatch(source, /auto(?:matically)?(?:Move|Rotate|Reframe)Camera/);
  assert.doesNotMatch(source, /cameraPose\s*=\s*optimi[sz]e/);
});
