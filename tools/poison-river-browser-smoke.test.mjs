import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const root=new URL('../',import.meta.url);
const runtimeSmoke=readFileSync(new URL('tools/poison-river-main-runtime-smoke.mjs',root),'utf8');
const publishedSmoke=readFileSync(new URL('tools/poison-river-published-game-smoke.mjs',root),'utf8');
const previewCapture=readFileSync(new URL('tools/poison-river-preview-capture.mjs',root),'utf8');
const workbench=readFileSync(new URL('engine/v2/poison-river-workbench.html',root),'utf8');
const uiSmoke=readFileSync(new URL('tools/ui-smoke.mjs',root),'utf8');
const engineSource=readFileSync(new URL('engine/v2/engine.js',root),'utf8');
const releaseWorkflow=readFileSync(new URL('.github/workflows/publish-solo-engine-v2.yml',root),'utf8');
const sandboxWorkflow=readFileSync(new URL('.github/workflows/world-intelligence-core.yml',root),'utf8');
const mapSource=readFileSync(new URL('../engine/v2/poison-river-worldforge.mjs',import.meta.url),'utf8');
const workbenchSmoke=readFileSync(new URL('tools/poison-river-workbench-smoke.mjs',root),'utf8');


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
  assert.doesNotMatch(previewCapture,/requestAnimationFrame/);
  assert.match(previewCapture,/const dataUrl=await page\.evaluate\(\(\)=>/);
  assert.match(previewCapture,/waitForTimeout\(120\)/);
  assert.doesNotMatch(previewCapture,/scene\.render\(\)/);
  assert.match(previewCapture,/canvas\.toDataURL\('image\/png'\)/);
  assert.match(previewCapture,/const bytes=Buffer\.from\(dataUrl\.slice\(prefix\.length\),'base64'\)/);
  assert.match(previewCapture,/bytes\[0\]!==137/);
  assert.doesNotMatch(previewCapture,/page\.screenshot\(/);
  assert.doesNotMatch(previewCapture,/pngDataUrl/);
  assert.doesNotMatch(previewCapture,/locator\('#view'\)\.screenshot\(/);
  assert.match(previewCapture,/Captured '\+captures\.length\+'\/\'\+views\.length/);
  assert.match(previewCapture,/captures\.push\(\{label:view\.label/);
  assert.match(previewCapture,/requiredViews:30/);
  assert.match(previewCapture,/pending-human-review/);
  assert.match(previewCapture,/30-laboratory-interior/);
});


test('Stage 1 visual evidence is exactly 8 overview views plus at most 3 targeted local views',()=>{
  const mountainCapture=readFileSync(new URL('tools/mountain-capture.mjs',root),'utf8');
  assert.match(mountainCapture,/const coreViews=\[/);
  assert.match(mountainCapture,/coreViews\.length!==8/);
  assert.match(mountainCapture,/log\.coreViewsCaptured=coreViews\.length/);
  assert.match(mountainCapture,/log\.focusViewsCaptured=focusViews\.length/);
  assert.match(mountainCapture,/At most 3 targeted local capture views/);
  assert.match(mountainCapture,/const views=\[\.\.\.coreViews,\.\.\.focusViews\]/);
  assert.match(mountainCapture,/canvas\.toDataURL\('image\/jpeg',\.78\)/);
  assert.match(mountainCapture,/timeout:60000/);
  assert.match(mountainCapture,/page\.setDefaultTimeout\(15000\)/);
  assert.match(mountainCapture,/page\.setDefaultNavigationTimeout\(60000\)/);
  assert.match(mountainCapture,/withTimeout/);
  assert.doesNotMatch(mountainCapture,/timeout:240000/);
  assert.doesNotMatch(mountainCapture,/page\.screenshot\(/);
  const mapWorkflow=readFileSync(new URL('.github/workflows/poison-river-map-tests.yml',root),'utf8');
  assert.match(mapWorkflow,/node tools\/mountain-capture\.mjs/);
  assert.match(mapWorkflow,/POISON_RIVER_CAPTURE_FOCUS/);
  assert.doesNotMatch(mapWorkflow,/poison-river-quick-visual-capture\.mjs|poison-river-preview-capture\.mjs/);
  const uiWorkflow=readFileSync(new URL('.github/workflows/solo-ui-acceptance.yml',root),'utf8');
  assert.doesNotMatch(uiWorkflow,/mountain-capture\.mjs|poison-river-preview-capture\.mjs/);
  assert.doesNotMatch(runtimeSmoke,/await setView\(/);
  assert.doesNotMatch(runtimeSmoke,/poison-river-live-gameplay\.png/);
  assert.match(runtimeSmoke,/poison-river-runtime-failure\.png/);
  assert.match(mapWorkflow,/node tools\/poison-river-main-runtime-smoke\.mjs/);
  assert.match(runtimeSmoke,/timeout:60000/);
  assert.match(runtimeSmoke,/page\.setDefaultTimeout\(15000\)/);
  assert.match(runtimeSmoke,/page\.setDefaultNavigationTimeout\(60000\)/);
  assert.doesNotMatch(runtimeSmoke,/timeout:180000/);
  assert.match(uiSmoke,/locator\('#cameraExport'\)\.dispatchEvent\('click'\)/);
  assert.match(uiSmoke,/locator\('#cameraStepLeft'\)\.evaluate\(el=>el\.click\(\)\)/);
  assert.match(uiSmoke,/locator\('#cameraGoTo'\)\.evaluate\(el=>el\.click\(\)\)/);
  assert.match(uiSmoke,/cameraGoToBefore/);
  assert.match(uiSmoke,/Go To did not close the camera panel/);
  assert.match(uiSmoke,/canvas\.toDataURL\('image\/jpeg',\.72\)/);
  assert.match(uiSmoke,/fs\.rm\(out,\{recursive:true,force:true\}\)/);
  assert.match(uiSmoke,/settingsLogsWorkbench=await withTimeout\(auditSettingsLogsAndToolSeparation\(page\),90000/);
  assert.equal((uiSmoke.match(/browser\.newContext\(/g)||[]).length,1,'UI smoke must reuse its existing desktop context for settings, logs and Workbench');
  assert.equal((uiSmoke.match(/context\.newPage\(/g)||[]).length,1,'UI smoke must reuse the desktop page rather than create a second page');
  assert.match(uiSmoke,/settingsUrl\.searchParams\.set\('assets','skip'\)/);
  assert.match(uiSmoke,/await page\.goto\(workbenchUrl/);
  assert.match(uiSmoke,/#logsDownload/);
  assert.doesNotMatch(uiSmoke,/await auditSettingsLogsAndToolSeparation\(\)/);
  assert.doesNotMatch(uiSmoke,/settings-logs-tool-separation/);
  assert.doesNotMatch(uiSmoke,/01-loading\.jpg/);
});

test('Stage 1 overview capture covers playable forest, river, waterfall, tunnel and CT views',()=>{
 const mountainCapture=readFileSync(new URL('tools/mountain-capture.mjs',root),'utf8');
 for(const view of ['01-map-overview','02-map-top','03-main-trails','04-forest','05-river','06-waterfall','07-tunnel','08-ct-and-buildings'])assert.ok(mountainCapture.includes(view),'Missing overview view '+view);
 assert.match(mountainCapture,/coreViews\.length!==8/);
 assert.match(publishedSmoke,/p\.source\.x-24/);
 assert.match(publishedSmoke,/p\.x>0\?-28:28/);
 assert.match(publishedSmoke,/p\.x>0\?-18:18/);
});
test('published game verification uses QA canvas capture, mouse start, forest geometry and flashlight checks',()=>{
 assert.match(publishedSmoke,/capturePublishedScreenshot/);
 assert.match(publishedSmoke,/canvas screenshot missing/);
 assert.doesNotMatch(publishedSmoke,/page\.screenshot\(/);
 assert.match(publishedSmoke,/page\.mouse\.click/);
 assert.doesNotMatch(publishedSmoke,/locator\('#start'\)\.click/);
 assert.match(publishedSmoke,/forest\.renderTotals/);
 assert.match(publishedSmoke,/__SOLO_FLASHLIGHT_AUDIT__/);
 assert.match(publishedSmoke,/flashlightInitial\.enabled/);
 assert.match(publishedSmoke,/flashlightButton/);
 assert.match(publishedSmoke,/page\.mouse\.click\(flashlightButton/);
});

test('Poison River Stage 1 ground, forest, spring and collider QA stays in the dedicated runtime audit',()=>{
  assert.match(engineSource,/function activeMapWalkHeight\(x,z\)\{return POISON_RIVER_STAGE1_MODE\?sampleStage1WalkHeight\(x,z\):samplePoisonRiverWalkHeight\(x,z\);\}/);
  assert.match(runtimeSmoke,/forest\.placementClearance\?\.spawn!==14/);
  assert.match(runtimeSmoke,/forest\.placementClearance\?\.site!==16/);
  assert.match(runtimeSmoke,/stream\?\.renderAudit\?\.length===3/);
  assert.match(runtimeSmoke,/stage1UnpickableColliderCount<forest\.treeCount/);
  assert.match(runtimeSmoke,/forest\.colliderCount!==forest\.treeCount/);
  assert.match(runtimeSmoke,/before\.runtime\.sky\?\.exists/);
  assert.doesNotMatch(uiSmoke,/auditPoisonRiverRuntime/);
});

test('bots must finish the current jump and land before advancing to the next river waypoint',()=>{
  assert.match(engineSource,/if\(Math\.hypot\(goal\.x-bot\.root\.position\.x,goal\.z-bot\.root\.position\.z\)<\.55&&bot\.jumpOffset<=0\)bot\.navIndex\+\+/);
});

test('active Poison River Stage 1 uses blue-green water, mixed autumn woodland and the authored dusk environment',()=>{
  const stage1=readFileSync(new URL('../engine/v2/poison-river-stage1.mjs',import.meta.url),'utf8');
  const forest=readFileSync(new URL('../engine/v2/poison-river-stage1-forest.mjs',import.meta.url),'utf8');
  const environment=readFileSync(new URL('../engine/v2/poison-river-stage1-environment.mjs',import.meta.url),'utf8');
  const audio=readFileSync(new URL('../engine/v2/poison-river-stage1-audio.mjs',import.meta.url),'utf8');
  const runtime=readFileSync(new URL('../engine/v2/poison-river-stage1-runtime.mjs',import.meta.url),'utf8');
  assert.match(stage1,/colors\.push\(\.012\*flow,\.105\*flow,\.11\*flow,1\)/);
  assert.match(stage1,/albedoColor=new B\.Color3\(\.36,\.62,\.66\)/);
  assert.match(stage1,/vec3 top=vec3\(0?\.13,0?\.18,0?\.32\)/);
  assert.match(forest,/TREE_SPECIES=Object\.freeze\(\['spruce','pine','birch','aspen','maple','oak','linden'\]\)/);
  assert.match(forest,/style:'mixed-autumn-forest'/);
  assert.match(environment,/PR perimeter chain-link mesh/);
  assert.match(environment,/PR perimeter barbed wire/);
  assert.match(environment,/flashlightButton/);
  assert.match(audio,/crickets/);
  assert.match(runtime,/buildStage1Environment\(B,scene,mobile\)/);
  assert.match(runtime,/setupTunnelAndFlashlight\(B,scene\)/);
  assert.match(runtime,/installStage1Ambience\(scene\)/);
  assert.match(runtimeSmoke,/forest\.style!=='mixed-autumn-forest'/);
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

test('Poison River game runtime audit resolves the actual Stage 1 overcast sky mesh',()=>{
  assert.match(engineSource,/scene\.getMeshByName\('PR overcast sky'\)/);
  assert.match(runtimeSmoke,/before\.runtime\.sky\?\.exists/);
  assert.doesNotMatch(uiSmoke,/auditPoisonRiverRuntime/);
});
