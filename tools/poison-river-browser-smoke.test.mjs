import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const root=new URL('../',import.meta.url);
const runtimeSmoke=readFileSync(new URL('tools/poison-river-main-runtime-smoke.mjs',root),'utf8');
const previewCapture=readFileSync(new URL('tools/poison-river-preview-capture.mjs',root),'utf8');
const workbench=readFileSync(new URL('engine/v2/poison-river-workbench.html',root),'utf8');

test('Poison River traversal smoke keeps a real Playwright start click',()=>{
  assert.match(runtimeSmoke,/page\.addInitScript\(\(\)\s*=>/);
  assert.match(runtimeSmoke,/prototype\.requestPointerLock\s*=\s*function/);
  assert.match(runtimeSmoke,/elementFromPoint\(x,y\)/);
  assert.match(runtimeSmoke,/await startButton\.click\(\{timeout:15000\}\)/);
  assert.match(runtimeSmoke,/gameplay\?\.started===true/);
  assert.match(runtimeSmoke,/pointerLockTest\?\.requests!==1/);
  assert.doesNotMatch(runtimeSmoke,/\.evaluate\(el\s*=>\s*el\.click\(\)\)|dispatchEvent\(/);
});

test('Poison River preview exports actual WebGL canvas PNGs without page compositor screenshots',()=>{
  assert.match(workbench,/preserveDrawingBuffer:true/);
  assert.match(previewCapture,/canvas=>canvas\.toDataURL\('image\/png'\)/);
  assert.match(previewCapture,/png\[0\]!==137/);
  assert.match(previewCapture,/await fs\.writeFile\(file,png\)/);
  assert.doesNotMatch(previewCapture,/page\.screenshot\(/);
  assert.match(previewCapture,/captures\.push\(\{label:view\.label/);
});
