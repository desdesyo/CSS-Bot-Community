import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const root=new URL('../',import.meta.url);
const runtimeSmoke=readFileSync(new URL('tools/poison-river-main-runtime-smoke.mjs',root),'utf8');
const previewCapture=readFileSync(new URL('tools/poison-river-preview-capture.mjs',root),'utf8');
const workbench=readFileSync(new URL('engine/v2/poison-river-workbench.html',root),'utf8');
const uiSmoke=readFileSync(new URL('tools/ui-smoke.mjs',root),'utf8');

test('Poison River traversal smoke keeps a genuine Playwright start click',()=>{
  assert.match(runtimeSmoke,/page\.addInitScript\(\(\)\s*=>/);
  assert.match(runtimeSmoke,/prototype\.requestPointerLock\s*=\s*function/);
  assert.match(runtimeSmoke,/elementFromPoint\(x,y\)/);
  assert.match(runtimeSmoke,/await startButton\.click\(\{timeout:15000\}\)/);
  assert.match(runtimeSmoke,/gameplay\?\.started===true/);
  assert.match(runtimeSmoke,/pointerLockTest\?\.requests!==1/);
  assert.doesNotMatch(runtimeSmoke,/\.evaluate\(el\s*=>\s*el\.click\(\)\)|dispatchEvent\(/);
});

test('Poison River preview exports and validates the actual WebGL canvas PNG',()=>{
  assert.match(workbench,/preserveDrawingBuffer:true/);
  assert.match(previewCapture,/canvas=>canvas\.toDataURL\('image\/png'\)/);
  assert.match(previewCapture,/const prefix='data:image\/png;base64,'/);
  assert.match(previewCapture,/startsWith\(prefix\)/);
  assert.match(previewCapture,/pngDataUrl\.slice\(prefix\.length\)/);
  assert.match(previewCapture,/png\[0\]!==137/);
  assert.match(previewCapture,/await fs\.writeFile\(file,png\)/);
  assert.doesNotMatch(previewCapture,/pngDataUrl\.match\(/);
  assert.doesNotMatch(previewCapture,/page\.screenshot\(/);
  assert.match(previewCapture,/captures\.push\(\{label:view\.label/);
});

test('Poison River UI audit validates authored geometry subchecks and ground-relative spawn height',()=>{
  assert.match(uiSmoke,/samplePoisonRiverWalkHeight/);
  assert.match(uiSmoke,/spawnClearance/);
  assert.match(uiSmoke,/geometry\.ramps\?\.passed===true/);
  assert.match(uiSmoke,/geometry\.sky\?\.passed===true/);
  assert.doesNotMatch(uiSmoke,/live\.camera\.y<0/);
  assert.doesNotMatch(uiSmoke,/geometry\?\.passed===true/);
});
