import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const root=new URL('../',import.meta.url);
const runtimeSmoke=readFileSync(new URL('tools/poison-river-main-runtime-smoke.mjs',root),'utf8');
const previewCapture=readFileSync(new URL('tools/poison-river-preview-capture.mjs',root),'utf8');
const workbench=readFileSync(new URL('engine/v2/poison-river-workbench.html',root),'utf8');
const uiSmoke=readFileSync(new URL('tools/ui-smoke.mjs',root),'utf8');
const engineSource=readFileSync(new URL('engine/v2/engine.js',root),'utf8');
const releaseWorkflow=readFileSync(new URL('.github/workflows/publish-solo-engine-v2.yml',root),'utf8');
const sandboxWorkflow=readFileSync(new URL('.github/workflows/world-intelligence-core.yml',root),'utf8');
const mapSource=readFileSync(new URL('../engine/v2/poison-river-worldforge.mjs',import.meta.url),'utf8');
const workbenchSmoke=readFileSync(new URL('tools/poison-river-workbench-smoke.mjs',root),'utf8');

test('Poison River and UI audits use a verified real Playwright START click',()=>{
  assert.match(runtimeSmoke,/async function clickStart\(page\)/);
  assert.match(runtimeSmoke,/startHit\.hitIsButton/);
  assert.match(runtimeSmoke,/await page\.mouse\.click\(startHit\.rect\.left\+startHit\.rect\.width\/2,startHit\.rect\.top\+startHit\.rect\.height\/2\)/);
  assert.match(runtimeSmoke,/gameplay\?\.started===true/);
  assert.match(runtimeSmoke,/testJumpTraversal/);
  assert.match(runtimeSmoke,/testTunnelTraversal/);
  assert.match(runtimeSmoke,/testBridgeTraversal/);
  assert.match(runtimeSmoke,/testPlayerToxicWater/);
  assert.match(runtimeSmoke,/damageSequence/);
  assert.match(runtimeSmoke,/playerMovementAcceptance/);
  assert.doesNotMatch(runtimeSmoke,/startButton\.click\(|page\.locator\('#start'\)\.click\(\)|addInitScript|requestPointerLock|dispatchEvent\(|\.evaluate\(el\s*=>\s*el\.click\(\)/);
  assert.match(uiSmoke,/async function clickStart\(page\)/);
  assert.match(uiSmoke,/await page\.mouse\.click\(hit\.rect\.left\+hit\.rect\.width\/2,hit\.rect\.top\+hit\.rect\.height\/2\)/);
  assert.doesNotMatch(uiSmoke,/button\.click\(|page\.locator\('#start'\)\.click\(\)/);
});

test('the workbench and live game consume the same WorldForge geometry in Babylon world axes',()=>{
  assert.ok(workbench.includes("import {buildPoisonRiverMap} from './poison-river-worldforge"));
  assert.ok(!workbench.includes('poison-river-blueprint-v1'));
  assert.ok(mapSource.includes('worldRoot.rotation.set(0,0,0)'));
  assert.ok(mapSource.includes('worldRoot.scaling.set(mapWidth/176,1,mapLength/176)'));
  assert.ok(engineSource.includes('camera.parent=mapRoot'));
  assert.ok(engineSource.includes('bot.root.parent=mapRoot'));
  assert.ok(engineSource.includes('minimumWorld.x/sx'));
  assert.ok(engineSource.includes('minimumWorld.z/sz'));
});

test('Poison River preview exports and validates the actual WebGL canvas PNG',()=>{
  assert.match(workbench,/preserveDrawingBuffer:true/);
  assert.match(previewCapture,/viewport:\{width:854,height:480\}/);
  assert.match(previewCapture,/requestAnimationFrame\(\(\)=>requestAnimationFrame\(resolve\)\)/);
  assert.doesNotMatch(previewCapture,/scene\.render\(\)/);
  assert.match(previewCapture,/page\.screenshot\(\{path:file,fullPage:false,timeout:20000,animations:'disabled'\}\)/);
  assert.match(previewCapture,/const png=await fs\.readFile\(file\)/);
  assert.match(previewCapture,/png\[0\]!==137/);
  assert.doesNotMatch(previewCapture,/pngDataUrl/);
  assert.doesNotMatch(previewCapture,/locator\('#view'\)\.screenshot\(/);
  assert.match(previewCapture,/Captured '\+captures\.length\+'\/\'\+views\.length/);
  assert.match(previewCapture,/captures\.push\(\{label:view\.label/);
  assert.match(previewCapture,/requiredViews:30/);
  assert.match(previewCapture,/pending-human-review/);
  assert.match(previewCapture,/30-laboratory-interior/);
});

test('Poison River UI audit validates the active Claude Stage 1 inventory and its own ground height',()=>{
  assert.match(uiSmoke,/sampleStage1WalkHeight/);
  assert.match(uiSmoke,/spawnClearance/);
  assert.match(uiSmoke,/mapId==='poison-river-stage1'/);
  assert.match(uiSmoke,/forest\?\.treeCount===460/);
  assert.match(uiSmoke,/sourceStream\?\.renderAudit\?\.length===3/);
  assert.match(uiSmoke,/live\.unpickableColliderCount!==live\.forestColliderCount/);
  assert.doesNotMatch(uiSmoke,/samplePoisonRiverWalkHeight/);
  assert.doesNotMatch(uiSmoke,/geometry\.ramps\?\.passed===true/);
  assert.doesNotMatch(uiSmoke,/geometry\.sky\?\.passed===true/);
});

test('bots must finish the current jump and land before advancing to the next river waypoint',()=>{
  assert.match(engineSource,/if\(Math\.hypot\(goal\.x-bot\.root\.position\.x,goal\.z-bot\.root\.position\.z\)<\.55&&bot\.jumpOffset<=0\)bot\.navIndex\+\+/);
});

test('Poison River visual acceptance requires toxic-yellow water, an overcast sky and authored conifer boughs',()=>{
  const mapSource=readFileSync(new URL('../engine/v2/poison-river-worldforge.mjs',import.meta.url),'utf8');
  assert.match(mapSource,/waterColor:"toxic-yellow"/);
  assert.match(mapSource,/PR toxic yellow water texture/);
  assert.match(mapSource,/PR overcast equirectangular atmosphere/);
  assert.doesNotMatch(mapSource,/PR City V3 sunset equirectangular atmosphere/);
  assert.match(mapSource,/forestStyle:"layered-conifer-boughs"/);
  assert.match(runtimeSmoke,/geometry\?\.forest\?\.passed/);
  assert.match(mapSource,/PR WorldForge authored conifer bough mesh/);
  assert.match(mapSource,/PR WorldForge dense pine needle spray/);
  assert.match(mapSource,/function createGrassTemplate/);
  assert.match(mapSource,/instanced-summer-grass-clumps/);
  assert.match(mapSource,/PR right dry forest-berm tunnel/);
  assert.match(mapSource,/arched-concrete-earth-berm-tunnel/);
  assert.match(mapSource,/openFloor:true/);
  assert.match(mapSource,/new B\.MirrorTexture/);
  assert.match(mapSource,/reflectionReady/);
  assert.doesNotMatch(mapSource,/CreateSphere\("PR WorldForge irregular foliage bough cluster"/);
  assert.doesNotMatch(mapSource,/PR WorldForge needle cluster template/);
});


test('game Pages releases are isolated from sandbox CI and do not cancel active deploys',()=>{
  assert.match(releaseWorkflow,/group:\s*solo-engine-pages-v2/);
  assert.match(releaseWorkflow,/cancel-in-progress:\s*false/);
  assert.doesNotMatch(releaseWorkflow,/if:\s*always\(\)/);
  assert.match(releaseWorkflow,/!cancelled\(\)/);
  assert.match(releaseWorkflow,/timeout-minutes:\s*15/);
  assert.match(releaseWorkflow,/url=\.\/engine\/v2\/index\.html\?map=poison-river/);
  assert.doesNotMatch(releaseWorkflow,/world-intelligence-sandbox|world-intelligence-sandbox-smoke/);
  assert.match(sandboxWorkflow,/world-intelligence-sandbox-core\.test\.mjs/);
  assert.match(sandboxWorkflow,/world-intelligence-sandbox-ui\.test\.mjs/);
  assert.match(sandboxWorkflow,/world-intelligence-sandbox-smoke\.mjs/);
});

test('Poison River uses continuous walkable terrain and exposes a real noclip camera mode',()=>{
 assert.match(engineSource,/cameraMode:false/);
 assert.match(engineSource,/function toggleCameraMode\(/);
 assert.match(engineSource,/cameraMode:'noclip'/);
 assert.match(engineSource,/state\.cameraMode\)\{[\s\S]{0,500}speed=\(fast\?18:10\)/);
 assert.match(engineSource,/camera\.position\.y\+=Math\.max\(-1,Math\.min\(1,up\)\)/);
 assert.match(engineSource,/cameraModeQuick/);
 assert.match(engineSource,/cameraRise/);
 assert.match(engineSource,/cameraDescend/);
 assert.match(mapSource,/smoothValueNoise/);
 assert.match(mapSource,/mostly-flat-forest-floor-with-small-lab-rise-and-local-tunnel-berm/);
 assert.match(mapSource,/PR southern T to A packed-earth trail/);
 assert.match(mapSource,/PR WorldForge understory shrub lobe/);
 assert.doesNotMatch(mapSource,/Math\.floor\(x\*127\.1\)/);
 assert.match(mapSource,/samplePoisonRiverTerrainSlope/);
 assert.match(engineSource,/function activeMapWalkHeight\(x,z\)\{return POISON_RIVER_STAGE1_MODE\?sampleStage1WalkHeight\(x,z\):samplePoisonRiverWalkHeight\(x,z\);\}/);
 assert.match(engineSource,/camera\.position\.y=activeMapWalkHeight\(resolved\.x,resolved\.z\)\+1\.72/);
});

test('Poison River workbench smoke checks the PR overcast sky mesh by its real scene name',()=>{
  assert.match(uiSmoke,/sky:!!p\.scene\.getMeshByName\('PR overcast sky'\)/);
  assert.doesNotMatch(uiSmoke,/getMeshByName\('PR workbench sky'\)/);
});
