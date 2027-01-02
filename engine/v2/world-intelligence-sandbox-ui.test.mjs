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

test("sandbox exposes experienced captains, staged obedience and post-plant overwatch events",()=>{
 assert.match(moduleScript,/Капитаны и командные приказы/);
 assert.match(moduleScript,/базовое послушание/);
 assert.match(moduleScript,/captain-order-followed/);
 assert.match(moduleScript,/bomb-overwatch-position-selected/);
 assert.match(moduleScript,/a\.captain\?"★ КАПИТАН/);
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
  assert.match(moduleScript, /MAX_CATCH_UP_STEPS=2/);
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


test("round panel exposes captains and staged team obedience",()=>{
  assert.match(moduleScript,/round\.leaders/);
  assert.match(moduleScript,/Капитаны и командные приказы/);
  assert.match(moduleScript,/базовое послушание/);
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


test("sandbox render adapts cadence and canvas quality on constrained devices while preserving desktop settings",()=>{assert.match(moduleScript,/CONSTRAINED_DEVICE/);assert.match(moduleScript,/canvas\.width=720;canvas\.height=462/);assert.match(moduleScript,/FIXED_STEP_SECONDS=\.1/);assert.ok(moduleScript.includes("UI_REFRESH_MS=400"));
 assert.match(moduleScript,/perceptionIntervalSeconds:\.2/);
 assert.match(moduleScript,/decisionIntervalSeconds:\.2/);
 assert.match(moduleScript,/world-intelligence-sandbox-core\.mjs\?v=20270102-6v6-perf-r1/);
 assert.match(moduleScript,/world-intelligence-dark-training-map\.mjs\?v=20270102-6v6-perf-r1/);assert.ok(moduleScript.includes("CANVAS_RENDER_INTERVAL_MS=1000/(CONSTRAINED_DEVICE?30:60)"));assert.ok(moduleScript.includes("MAX_CATCH_UP_STEPS=2"));assert.match(moduleScript,/sim\.step\(FIXED_STEP_SECONDS,\{includeSnapshot:false\}\)/);assert.match(moduleScript,/render\(sim\.snapshot\(\),false\)/);assert.match(moduleScript,/recordSandboxPerformance/);assert.match(moduleScript,/function interpolatedAgentPosition/);assert.doesNotMatch(moduleScript,/CANVAS_REFRESH_MS/);});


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
test("mobile scene always fits viewport and exposes explicit map zoom controls",()=>{
 assert.match(html,/body\{overflow-x:hidden\}/);
 assert.match(html,/\.app\{width:100%;max-width:1600px;min-width:0/);
 assert.match(html,/\.stage\{position:relative;overflow:hidden/);
 assert.match(html,/id="mapZoomIn"/);
 assert.match(html,/id="mapZoomOut"/);
 assert.match(html,/id="mapZoomFit"/);
 assert.match(moduleScript,/let mapZoom=1/);
 assert.match(moduleScript,/mapZoom=Math\.min\(2\.4,mapZoom\+\.15\)/);
});
test("event feed preserves individual events instead of collapsing same-tick triggers",()=>{
 assert.match(moduleScript,/const key=String\(e\.id\|\|e\.tick\+":"\+place\)/);
});


test("public sandbox is top-down 2D with glowing team dots and perception halos",()=>{
 assert.doesNotMatch(html,/map3d|createSandbox3DRenderer|BABYLON_RUNTIME|Babylon\.js/);
 assert.match(moduleScript,/window\.__SOLO_SANDBOX_RENDER_MODE__="top-down-2d"/);
 assert.match(moduleScript,/Top-down tactical marker/);
 assert.match(moduleScript,/createRadialGradient\(p\.x,p\.y/);
 assert.match(moduleScript,/window\.__SOLO_SANDBOX_RENDER__=/);
 assert.match(moduleScript,/if\(\$\("halos"\)\.checked\)/);
 assert.match(moduleScript,/sim\.exportLearningState\(\)/);
});


test("sandbox renderer is strictly orthographic and removes inherited 3D building offsets",()=>{
 assert.match(moduleScript,/Strict orthographic top-down transform/);
 assert.doesNotMatch(moduleScript,/CAMERA\.|helicopter-facing|oblique projection|projected independently/);
 assert.match(moduleScript,/Flat footprint only/);
 assert.match(moduleScript,/Math\.min\(sim\.width,\(screenX-canvas\.width\*\.5\)/);
});
test("all optional visual overlays have independent controls and duplicate agent HUD marks are removed",()=>{
 for(const id of ["halos","paths","intentVisibility","flashlights","viewCone","healthZones","bombCarrier","agentGlow","contacts","objectiveRings","effects","labels","healthBars"])assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(moduleScript,/\$\("agentGlow"\)\.checked/);
 assert.match(moduleScript,/\$\("objectiveRings"\)\.checked/);
 assert.match(moduleScript,/\$\("effects"\)\.checked/);
 assert.match(moduleScript,/\$\("contacts"\)\.checked/);
 assert.match(moduleScript,/\$\("healthBars"\)\.checked/);
 assert.match(moduleScript,/\$\("labels"\)\.checked/);
});
test("monitoring controls live outside the clipped map viewport and sound reactions stay visible",()=>{
 const stage=html.indexOf('<div class="stage">'),legend=html.indexOf('<div class="legend">');
 assert.ok(stage>=0&&legend>stage);
 assert.match(html,/<\/div>\s*<\/div>\s*<div class="legend">/);
 assert.match(moduleScript,/CANVAS_RENDER_INTERVAL_MS=1000\/\(CONSTRAINED_DEVICE\?30:60\)/);
 assert.match(moduleScript,/sound-contact-heard/);
 assert.match(moduleScript,/sound-investigation-started/);
 assert.doesNotMatch(moduleScript,/const eventMarkers=\[\]/);
 assert.match(moduleScript,/flushEvents\(\)/);
});

test("simulation and canvas cadence are bounded to avoid catch-up rendering spikes",()=>{
 assert.match(moduleScript,/FIXED_STEP_SECONDS=\.1/);
 assert.match(moduleScript,/UI_REFRESH_MS=400/);
 assert.match(moduleScript,/CANVAS_RENDER_INTERVAL_MS=1000\/\(CONSTRAINED_DEVICE\?30:60\)/);
 assert.match(moduleScript,/MAX_CATCH_UP_STEPS=2/);
 assert.match(moduleScript,/simulationAccumulator=Math\.min\(\.15/);
});


test("sandbox keeps event telemetry but never draws expensive world-space event markers",()=>{
 for(const id of ["flashlights","objectiveRings","viewCone","healthZones","bombCarrier","healthBars","paths"])assert.match(html,new RegExp('id="'+id+'"'));
 for(const id of ["viewCone","healthZones","bombCarrier"])assert.match(moduleScript,new RegExp('\\$\\("'+id+'"\\)\\.checked'));
 assert.match(moduleScript,/if\(\$\("paths"\)\.checked&&a\.perception\.intent\?\.target\)/);
 assert.match(moduleScript,/if\(\$\("intentVisibility"\)\.checked&&a\.teamTarget\)/);
 assert.doesNotMatch(moduleScript,/const eventMarkers=\[\]/);
 assert.doesNotMatch(moduleScript,/bomb-overwatch-position-selected/);
 assert.doesNotMatch(moduleScript,/objective-captured/);
 assert.match(moduleScript,/flushEvents\(\)/);
 assert.match(moduleScript,/snap\.events/);
});
test("sandbox HUD displays the 115-second round timer and staged 7+3 second transition",()=>{
 assert.match(html,/id="roundClock"/);
 assert.match(moduleScript,/roundTimeRemaining/);
 assert.match(moduleScript,/roundIntermissionPhase==="free-movement"/);
 assert.match(moduleScript,/roundIntermissionPhase==="victory-banner"/);
});
