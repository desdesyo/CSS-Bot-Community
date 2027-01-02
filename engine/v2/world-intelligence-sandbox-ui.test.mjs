import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const html = readFileSync(new URL("./world-intelligence-sandbox.html", import.meta.url), "utf8");
const moduleScript = html.match(/<script type="module">([\s\S]*?)<\/script>/)?.[1];
const mapModule = readFileSync(new URL("./world-intelligence-dark-training-map.mjs", import.meta.url), "utf8");

test("public sandbox page exposes the required simulation controls and panels", () => {
  assert.ok(moduleScript, "module script must exist");
  for (const id of ["start", "pause", "step", "reset", "speed", "map", "flashlights", "agentList", "inspector", "events", "noise", "soundType", "soundEvent", "spawn", "block", "unblock", "gateOpen", "gateClose", "editorTool", "deleteSelected", "exportScenario", "importScenario", "scenarioJson", "editorStatus", "learningSamples", "learningStatus", "githubToken", "githubConnect", "githubDisconnect", "githubTelemetryStatus", "mapZoomIn", "mapZoomOut", "mapZoomFit", "eventAnalyticsStatus", "eventAnalyticsProgress", "eventAnalyticsDetails", "eventAnalyticsCategories"]) {
    assert.match(html, new RegExp('id="' + id + '"'), "missing #" + id);
  }
  assert.match(moduleScript, /import\s*\{\s*SandboxEventAnalytics\s*\}\s*from\s*["\']\.\/world-intelligence-event-analytics\.mjs/);
  assert.match(moduleScript, /import\s*\{\s*TacticalSandbox\s*\}\s*from\s*["']\.\/world-intelligence-sandbox-core\.mjs(?:\?[^"']*)?["']/);
});

test("browser module script parses as an ES module", () => {
  assert.ok(moduleScript, "module script must exist");
  const checked = spawnSync(process.execPath, ["--check", "--input-type=module"], { input: moduleScript, encoding: "utf8" });
  assert.equal(checked.status, 0, checked.stderr || checked.stdout);
});

test("sandbox UI uses the single underground blacksite and perception rendering", () => {
  assert.match(html, /180 × 110/);
  assert.match(mapModule, /width:180,height:110/);
  assert.match(mapModule, /subterranean-blacksite-v2/);
  assert.match(moduleScript, /agents\.length/);
  assert.doesNotMatch(moduleScript, /createPoisonRiverScenario|skirmish|crossfire|presets\[/);
  assert.match(moduleScript, /perception\.knownEvidence/);
  assert.match(moduleScript, /sightRadius/);
  assert.match(moduleScript, /visual-contact/);
  assert.match(moduleScript, /sound-contact/);
  assert.match(moduleScript, /evidence\.position/);
  assert.match(moduleScript, /reasonCodes/);
  assert.match(moduleScript, /intent\.reasonCodes/);
  assert.match(moduleScript, /tacticalRound\?\.device\?\.position/);
  assert.match(moduleScript, /informedCT/);
  assert.match(moduleScript, /roundMode:sim\.roundMode/);
  assert.match(moduleScript, /roundMode:data\.roundMode/);
  assert.match(moduleScript, /roundSeed\+\+/);
  assert.match(moduleScript, /a\.role/);
  assert.match(moduleScript, /a\.health\/a\.maxHealth/);
  assert.match(moduleScript, /a\.weapon/);
  assert.match(moduleScript, /Гранаты HE \/ дым \/ flash \/ зажигательная/);
  assert.match(moduleScript, /a\.ordnance/);
  assert.match(moduleScript, /snap\.ordnance\.effects/);
  assert.match(moduleScript, /snap\.ordnance\.active/);
  assert.match(moduleScript, /grenade\.position/);
  assert.match(moduleScript, /grenade\.height/);
  assert.match(moduleScript, /a\.suppression/);
  assert.match(moduleScript, /ПОПАДАНИЕ/);
  assert.match(moduleScript, /objectiveStatus/);
  assert.match(mapModule, /roundMode:"demolition"/);
  assert.match(moduleScript, /РАУНД/);
  assert.match(moduleScript, /Таймер/);
  assert.match(moduleScript, /ВЫБРАНА/);
  assert.match(mapModule, /roles=\["entry","support","anchor","scout","rifle"\]/);
  assert.match(mapModule, /width:180,height:110/);
  assert.match(moduleScript, /explorationRate:\.28/);
  assert.match(moduleScript, /sim\.step\(FIXED_STEP_SECONDS/);
  assert.match(moduleScript, /interpolatedAgentPosition/);
  assert.match(moduleScript, /MAX_CATCH_UP_STEPS=5/);
  assert.match(moduleScript, /draw\(latestSnapshot,interpolationAlpha\)/);
  assert.match(moduleScript, /sim\.setAgentPosition/);
  assert.match(moduleScript, /sim\.removeObstacle/);
  assert.match(moduleScript, /sim\.removeObjective/);
  assert.match(moduleScript, /JSON\.stringify\(data,null,2\)/);
  assert.match(moduleScript, /JSON\.parse\(\$\("scenarioJson"\)\.value\)/);
});


test("public sandbox exposes typed sound event controls and handlers",()=>{
  assert.match(html,/id="soundType"/);
  assert.match(html,/id="soundEvent"/);
  assert.match(moduleScript,/sim\.trigger\("sound-event"/);
  assert.match(moduleScript,/soundType:\$\("soundType"\)\.value/);
});


test("sandbox inspector and renderer expose incendiary inventory and hazards",()=>{
  assert.match(moduleScript,/incendiary/);
  assert.match(moduleScript,/rgba\(255,92,34,.28\)/);
  assert.match(moduleScript,/ordnance\?\.incendiary/);
});


test("agent inspector exposes navigation progress diagnostics",()=>{
  assert.match(moduleScript,/navStuckTime/);
  assert.match(moduleScript,/navFailureCount/);
});


test("round panel labels elected leaders as diagnostic rather than issuing commands",()=>{
  assert.match(moduleScript,/round\.leaders/);
  assert.match(moduleScript,/Лидеры \(наблюдение, без приказов\)/);
});


test("agent roster reuses existing DOM nodes between periodic UI refreshes",()=>{
  assert.match(moduleScript,/agentButtonCache=new Map\(\)/);
  assert.match(moduleScript,/const agentList=\$\("agentList"\),liveAgentIds=new Set\(\)/);
  assert.match(moduleScript,/b\.dataset\.label!==label/);
  assert.doesNotMatch(moduleScript,/\$\("agentList"\)\.replaceChildren\(\)/);
});

test("sandbox persists the shared policy-learning state between scenario iterations",()=>{
  assert.match(moduleScript,/LEARNING_STORAGE_KEY="solo\.wg\.tactical-learning\.v1"/);
  assert.match(moduleScript,/loadLearningState\(\)/);
  assert.match(moduleScript,/sim\.exportLearningState\(\)/);
  assert.match(moduleScript,/localStorage\.setItem\(LEARNING_STORAGE_KEY/);
  assert.match(moduleScript,/learningState:loadLearningState\(\)/);
  assert.match(moduleScript,/agent-learning-updated/);
  assert.match(moduleScript,/snap\.learning\?\.samples/);
  assert.match(moduleScript,/a\.learning\?\.actions/);
  assert.match(moduleScript,/pagehide/);
});


test("sandbox inspector exposes strategic commitment, plan stage and remembered failures",()=>{
 assert.match(moduleScript,/Стратегическая цель/);
 assert.match(moduleScript,/План \/ этап/);
 assert.match(moduleScript,/Сбои действий/);
 assert.match(moduleScript,/Выученные повторные ошибки/);
 assert.match(moduleScript,/повторных ошибок запомнено/);
 assert.match(moduleScript,/decisionMemory\.failures/);
 assert.match(moduleScript,/plan\.currentStep/);
});


test("sandbox inspector reports strategic goal-switch rate",()=>{
 assert.match(moduleScript,/Смены стратегической цели/);
 assert.match(moduleScript,/decisionMemory\.diagnostics\?\.goalSwitchRate/);
});

test("sandbox inspector exposes the agent-local world model and ranked goal hypotheses",()=>{
  assert.match(moduleScript,/worldModel=a\.perception\.intent\?\.worldModel/);
  assert.match(moduleScript,/goalHypotheses=a\.perception\.intent\?\.goalHypotheses/);
  assert.match(moduleScript,/Личная модель мира/);
  assert.match(moduleScript,/Гипотезы целей/);
});
test("agent roster displays the brain's own strategic goal instead of coordinator task labels",()=>{
  assert.match(moduleScript,/a\.perception\.intent\?\.goalKey/);
  assert.match(moduleScript,/Цель координатора \(диагностика\)/);
});


test("sandbox render adapts cadence and canvas quality on constrained devices while preserving desktop settings",()=>{assert.match(moduleScript,/CONSTRAINED_DEVICE/);assert.match(moduleScript,/canvas\.width=720;canvas\.height=462/);assert.match(moduleScript,/FIXED_STEP_SECONDS=\.05/);assert.match(moduleScript,/UI_REFRESH_MS=400/);assert.match(moduleScript,/CANVAS_RENDER_INTERVAL_MS=1000\\/\\(CONSTRAINED_DEVICE\\?24:30\\)/);assert.match(moduleScript,/MAX_CATCH_UP_STEPS=5/);assert.match(moduleScript,/sim\.step\(FIXED_STEP_SECONDS,\{includeSnapshot:false\}\)/);assert.match(moduleScript,/render\(sim\.snapshot\(\),false\)/);assert.match(moduleScript,/if\(drawCanvas\)\{if\(renderer3D\)/);assert.match(moduleScript,/recordSandboxPerformance/);assert.ok(moduleScript.includes("else if(renderer3D&&latestSnapshot&&now-lastCanvasDraw>=1000/15)"),"3D scene keeps rendering while paused");assert.match(moduleScript,/function interpolatedAgentPosition/);assert.match(moduleScript,/draw\(latestSnapshot,interpolationAlpha\)/);assert.match(moduleScript,/terrainCanvas=document\.createElement\("canvas"\)/);assert.doesNotMatch(moduleScript,/CANVAS_REFRESH_MS/);});


test("sandbox observes emitted events passively and exposes the 50-round novelty threshold",()=>{
 assert.match(moduleScript,/new SandboxEventAnalytics\(\)/);
 assert.match(moduleScript,/eventAnalytics\.ingest\(e\)/);
 assert.match(moduleScript,/eventAnalytics\.ingestLearningExport\(loadLearningState\(\)\)/);
 assert.match(moduleScript,/noNoveltyRounds/);
 assert.match(moduleScript,/ПОЛИГОН ДОСТИГ ПРЕДВАРИТЕЛЬНОГО НАСЫЩЕНИЯ/);
 assert.match(moduleScript,/__SOLO_EVENT_ANALYTICS__/);
 assert.doesNotMatch(moduleScript,/eventAnalytics\.trigger/);
});


test("team balance is one win-percentage sinusoid with T on the left and CT on the right",()=>{
 assert.match(html,/БАЛАНС ПОБЕД · ОДНА СИНУСОИДА/);
 assert.match(html,/id="waveTPercent"/);
 assert.match(html,/id="waveCTPercent"/);
 assert.match(html,/левый конец показывает долю побед T, правый — CT/);
 const draw=moduleScript.match(/function drawTeamWaveform\(snap\)\{([\s\S]*?)\n\}/);
 assert.ok(draw,"single team balance waveform renderer must exist");
 assert.match(draw[1],/tPercent=completed\?winsT\/completed\*100:50/);
 assert.match(draw[1],/yT=center-\(tPercent-50\)\/50\*range/);
 assert.match(draw[1],/yCT=center-\(ctPercent-50\)\/50\*range/);
 assert.match(draw[1],/Math\.sin\(t\*Math\.PI\*2\)/);
 assert.equal((draw[1].match(/Math\.sin\(/g)||[]).length,1,"only one sinusoidal curve is drawn");
 assert.doesNotMatch(draw[1],/aliveT|aliveCT|cycles|frequency|tPower|ctPower/);
 assert.doesNotMatch(html,/T · БАС|CT · ВЫСОКИЕ|НИЗКИЕ ЧАСТОТЫ|ВЫСОКИЕ ЧАСТОТЫ/);
});

test("sandbox contains only the underground blacksite map and renders a narrow flashlight beam smoothly",()=>{
 assert.doesNotMatch(html,/scenarioPreset|ГОРОДСКОЙ · ДНЕВНОЙ|large-tactical-training-ground|\$\(""\)/);
 assert.match(html,/ЕДИНСТВЕННЫЙ ПОЛИГОН · ПОДЗЕМНЫЙ BLACKSITE/);
 assert.match(moduleScript,/createDarkTrainingScenario\(seed\)/);
 assert.match(moduleScript,/20270102-blacksite-v2/);
 assert.match(moduleScript,/a\.flashlight\?\.equipped/);
 assert.match(html,/id="flashlights"/);
 assert.match(html,/id="map3d"/);
 assert.match(moduleScript,/createSandbox3DRenderer/);
 assert.match(moduleScript,/BABYLON_RUNTIME=await loadBabylonRuntime/);
 assert.match(moduleScript,/FIXED_STEP_SECONDS=\.05/);
 assert.match(moduleScript,/CANVAS_RENDER_INTERVAL_MS=1000\\/\\(CONSTRAINED_DEVICE\\?24:30\\)/);
 assert.match(moduleScript,/animationTime=performance\.now\(\)\/1000/);
 assert.match(moduleScript,/Math\.PI\/10/);
});

const renderer3dSource=readFileSync(new URL("./world-intelligence-sandbox-3d.mjs",import.meta.url),"utf8");
test("Babylon renderer builds a volumetric blacksite and articulated flashlight-equipped soldiers",()=>{
 assert.match(renderer3dSource,/new B\.ArcRotateCamera/);
 assert.match(renderer3dSource,/CreateCapsule/);
 assert.match(renderer3dSource,/CreateCylinder/);
 assert.match(renderer3dSource,/CreateBox/);
 assert.match(renderer3dSource,/SpotLight/);
 assert.doesNotMatch(renderer3dSource,/B\.Mesh\.MergeMeshes\(/);
 assert.match(renderer3dSource,/renderScale=headless\?1\.75:1\.0/);assert.match(renderer3dSource,/camera\.mode=B\.Camera\.ORTHOGRAPHIC_CAMERA/);assert.match(renderer3dSource,/Keep per-agent body parts as child meshes/);assert.match(renderer3dSource,/bodyMeshes:\[\.\.\.rigid\.filter\(mesh=>mesh!==beam\),\.\.\.legs,\.\.\.arms\]/);assert.match(renderer3dSource,/rigidMeshes:rigid/);assert.match(renderer3dSource,/b\.alive!==a\.alive/);
 assert.equal((renderer3dSource.match(/new B\.SpotLight/g)||[]).length,1);
 assert.match(renderer3dSource,/Math\.tan/);
 assert.match(renderer3dSource,/b\.legs\[0\]\.rotation\.z/);
});

test("sandbox streams real learning signals and policy snapshots directly to a dedicated GitHub branch",()=>{
 assert.match(moduleScript,/training-signals/);
 assert.match(moduleScript,/solo\.wg\.training-signal-batch\/v1/);
 assert.match(moduleScript,/sim\.exportLearningState\(\)/);
 assert.match(moduleScript,/eventAnalytics\.report\(\)/);
 assert.match(moduleScript,/flushTelemetry\(true\)/);
 assert.match(moduleScript,/telemetryEvents\.push/);
 assert.match(moduleScript,/githubToken/);
 assert.match(moduleScript,/Contents: Read and write/);
 assert.match(moduleScript,/githubDisconnect/);
 assert.doesNotMatch(moduleScript,/localStorage\.setItem\([^,]*githubToken/);
});
test("mobile renderer increases scene detail and camera scale while reducing UI work on constrained hardware",()=>{
 assert.match(renderer3dSource,/renderScale=headless\?1\.75:1\.0/);
 assert.match(renderer3dSource,/camera\.mode=B\.Camera\.ORTHOGRAPHIC_CAMERA/);
 assert.match(moduleScript,/UI_REFRESH_MS=CONSTRAINED_DEVICE\?900:400/);
 assert.match(moduleScript,/MAX_CATCH_UP_STEPS=CONSTRAINED_DEVICE\?3:5/);
});

test("flashlight cone narrows at its source and widens in front of the soldier",()=>{
 assert.match(renderer3dSource,/diameterTop:2\*beamRange\*Math\.tan/);
 assert.match(renderer3dSource,/diameterBottom:\.035/);
 assert.match(renderer3dSource,/activeFlashlight\.direction\.set\(dx,-\.08,dz\)/);
 assert.match(renderer3dSource,/activeFlashlight\.position\.set\(b\.root\.position\.x\+dx\*\.92/);
 assert.match(renderer3dSource,/Math\.cos\(angle\),dz=Math\.sin\(angle\)/);
});
test("mobile scene always fits viewport and exposes explicit map zoom controls",()=>{
 assert.match(html,/body\{overflow-x:hidden\}/);
 assert.match(html,/\.app\{width:100%;max-width:1600px;min-width:0/);
 assert.match(html,/\.stage\{position:relative;overflow:hidden/);
 assert.match(html,/id="mapZoomIn"/);
 assert.match(html,/id="mapZoomOut"/);
 assert.match(html,/id="mapZoomFit"/);
 assert.match(renderer3dSource,/camera\.mode=B\.Camera\.ORTHOGRAPHIC_CAMERA/);
 assert.match(renderer3dSource,/setZoom\(value\)/);
});
test("3D soldiers have readable tactical silhouettes rather than capsule-only mannequins",()=>{
 assert.match(renderer3dSource,/plate-carrier/);
 assert.match(renderer3dSource,/backpack/);
 assert.match(renderer3dSource,/helmet-rim/);
 assert.match(renderer3dSource,/rifle-barrel/);
 assert.match(renderer3dSource,/shoulder/);
});

test("3D soldier front, rifle and flashlight share a forward axis and face movement",()=>{
 assert.match(renderer3dSource,/depth:1\.05/);
 assert.match(renderer3dSource,/beam\.rotation\.x=Math\.PI\/2/);
 assert.match(renderer3dSource,/const yaw=Math\.PI\/2-angle/);
 assert.match(renderer3dSource,/fallbackMotion=previous\?/);assert.match(renderer3dSource,/lastMovementAngle/);
});
test("public sandbox restores an explicit bot-intent visibility toggle in the 3D view",()=>{
 assert.match(html,/id="intentVisibility"/);
 assert.match(moduleScript,/renderer3D\.setShowIntents\(\$\("intentVisibility"\)\?\.checked!==false\)/);
 assert.match(renderer3dSource,/setShowIntents\(value\)/);
 assert.match(renderer3dSource,/CreateLines\("intent-"/);
});
test("event feed preserves individual events instead of collapsing same-tick triggers",()=>{
 assert.match(moduleScript,/const key=String\(e\.id\|\|e\.tick\+":"\+place\)/);
});

test("3D visibility toggles directly control intents and flashlight beams",()=>{
 assert.match(moduleScript,/\$\("intentVisibility"\)\.onchange/);
 assert.match(moduleScript,/renderer3D\.setShowIntents\(\$\("intentVisibility"\)\.checked\)/);
 assert.match(moduleScript,/\$\("flashlights"\)\.onchange/);
 assert.match(moduleScript,/renderer3D\.setShowFlashlights\(\$\("flashlights"\)\.checked\)/);
 assert.match(renderer3dSource,/setShowFlashlights\(value\)/);
 assert.match(renderer3dSource,/showFlashlights&&b\.flashlightActive/);
});
test("3D mobile rendering prioritizes crisp pixels and readable soldier silhouettes",()=>{
 assert.match(renderer3dSource,/antialias:true/);
 assert.match(renderer3dSource,/renderScale=headless\?1\.75:1\.0/);
 assert.match(renderer3dSource,/root\.scaling\.set\(2\.2,2\.2,2\.2\)/);
 assert.match(renderer3dSource,/let zoom=1\.0/);assert.match(renderer3dSource,/getDiagnostics\(\)/);assert.match(renderer3dSource,/B\.Vector3\.Project/);
});
