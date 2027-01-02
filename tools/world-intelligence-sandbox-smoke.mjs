import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";

const url = process.env.SOLO_INTELLIGENCE_SANDBOX_URL || "http://127.0.0.1:4173/engine/v2/world-intelligence-sandbox.html";
const out = "artifacts/poison-river-visualizer";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--enable-webgl", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const errors = [], failedRequests = [];
page.on("pageerror", error => errors.push(String(error?.stack || error)));
page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
page.on("requestfailed", request => failedRequests.push({ url: request.url(), error: request.failure()?.errorText }));
page.on("response", response => { if (response.status() >= 400 && !response.url().endsWith("/favicon.ico")) errors.push("HTTP " + response.status() + " " + response.url()); });

async function diagnostics() {
  return page.evaluate(() => ({
    title: document.title,
    readyState: document.readyState,
    sandboxGlobal: Boolean(window.__SOLO_TACTICAL_SANDBOX__),
    agentElements: document.querySelectorAll("#agentList .agent").length,
    bodyText: document.body?.innerText?.slice(0, 2500) || "",
    moduleScripts: [...document.querySelectorAll('script[type="module"]')].map(s => s.src || "inline module"),
    globals: Object.keys(window).filter(k => k.startsWith("__SOLO_")),
  })).catch(error => ({ diagnosticError: String(error) }));
}

try {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  try {
    await page.waitForFunction(
      () => Boolean(window.__SOLO_TACTICAL_SANDBOX__) && document.querySelectorAll("#agentList .agent").length === 12,
      null,
      { timeout: 20000 }
    );
  } catch (error) {
    const state = await diagnostics();
    await page.screenshot({ path: out + "/intelligence-sandbox-failure.png", fullPage: true }).catch(() => {});
    throw new Error("Unified training sandbox did not become ready: " + JSON.stringify({ state, errors, failedRequests, cause: String(error) }));
  }

  const initial = await page.evaluate(() => {
    const sim = window.__SOLO_TACTICAL_SANDBOX__, s = sim.snapshot(), rect = document.querySelector("#map").getBoundingClientRect();
    return {
      agents: s.agents.length,
      alive: s.agents.filter(a => a.alive).length,
      teams: { T: s.agents.filter(a => a.team === "T").length, CT: s.agents.filter(a => a.team === "CT").length },
      roles: [...new Set(s.agents.map(a => a.role))],
      weapons: [...new Set(s.agents.map(a => a.weapon))],
      width: sim.width, height: sim.height,
      obstacles: s.world.obstacles.length, objectives: s.world.objectives.map(o => o.id).sort(),
      canvas: { width: rect.width, height: rect.height },
      paused: !s.running, round: s.round, score: s.score,
      scoreboard: { t: document.querySelector("#scoreT")?.textContent, ct: document.querySelector("#scoreCT")?.textContent, waveform: Boolean(document.querySelector("#teamWaveform")), victoryHidden: document.querySelector("#teamVictoryBanner")?.hidden }, roundClock: document.querySelector("#roundClock")?.textContent,
      scenarioId: sim.scenarioId,
      renderMode: window.__SOLO_SANDBOX_RENDER_MODE__ ?? null,
      renderDiagnostics: window.__SOLO_SANDBOX_RENDER__ ?? null,
      no3dCanvas: document.querySelector("#map3d") === null,
      mapOpacity: getComputedStyle(document.querySelector("#map")).opacity,
      seed: sim.seed,
      loaded: document.querySelector("#events")?.textContent.includes("scenario-loaded") || s.events.some(e => e.type === "scenario-loaded"),
    };
  });
  if (initial.agents !== 12 || initial.alive !== 12 || initial.teams.T !== 6 || initial.teams.CT !== 6 ||
      initial.width !== 180 || initial.height !== 110 || initial.obstacles < 20 ||
      initial.objectives.join(",") !== "A,B" || initial.canvas.width < 500 || initial.canvas.height < 300 ||
      !initial.paused || !initial.round || !["A", "B"].includes(initial.round.siteId) ||
      initial.scenarioId !== "subterranean-blacksite-v2" || initial.renderMode !== "top-down-2d" || !initial.no3dCanvas || initial.mapOpacity !== "1" || initial.renderDiagnostics?.agentMarkers !== 12 || initial.renderDiagnostics?.halos !== false || initial.renderDiagnostics?.zoom !== 1 || !initial.loaded || !initial.score || initial.score.T !== 0 || initial.score.CT !== 0 || initial.scoreboard.t !== "0" || initial.scoreboard.ct !== "0" || !initial.scoreboard.waveform || !initial.scoreboard.victoryHidden || Math.abs((initial.round.roundTimeRemaining??0)-115)>.01 || initial.roundClock!=="1:55") {
    throw new Error("Unified training world initial state is incomplete: " + JSON.stringify(initial));
  }

  const overlayLayout=await page.evaluate(()=>{
    const stage=document.querySelector(".stage"),legend=document.querySelector(".legend"),r=legend.getBoundingClientRect(),s=stage.getBoundingClientRect();
    const ids=["halos","flashlights","objectiveRings","viewCone","healthZones","bombCarrier","healthBars","paths"];
    return {insideStage:stage.contains(legend),legendHeight:r.height,legendWidth:r.width,legendBelowMap:r.top>=s.bottom-1,controls:ids.map(id=>({id,visible:(()=>{const el=document.getElementById(id),box=el.getBoundingClientRect();return box.width>0&&box.height>0&&getComputedStyle(el).display!=="none";})()}))};
  });
  if(overlayLayout.insideStage||overlayLayout.legendHeight<24||overlayLayout.legendWidth<250||!overlayLayout.legendBelowMap||overlayLayout.controls.some(item=>!item.visible)) {
    throw new Error("Independent monitoring controls are clipped or not visible: "+JSON.stringify(overlayLayout));
  }
  await page.locator("#reset").click();
  const reset = await page.evaluate(() => ({ seed: window.__SOLO_TACTICAL_SANDBOX__.seed, agents: window.__SOLO_TACTICAL_SANDBOX__.snapshot().agents.length }));
  if (reset.seed !== initial.seed + 1 || reset.agents !== 12) throw new Error("Reset did not rebuild the 12-agent training world: " + JSON.stringify(reset));

  const clickWorld = async (x, z) => {
    const point = await page.locator("#map").evaluate((el, p) => {
      const r = el.getBoundingClientRect(), w = el.width, h = el.height;
      // Match the orthographic top-down world-to-screen transform.
      const screenX = w * .5 + (p.x - 90) * w / 180;
      const screenY = h * .5 + (p.z - 55) * h / 110;
      return { x: r.left + screenX / w * r.width, y: r.top + screenY / h * r.height };
    }, { x, z });
    await page.mouse.click(point.x, point.y);
  };
  await page.locator("#editorTool").selectOption("ally");
  await clickWorld(20, 55);
  await page.locator("#editorTool").selectOption("move");
  await clickWorld(24, 55);
  await page.locator("#editorTool").selectOption("cover");
  await clickWorld(35, 55);
  await page.locator("#editorTool").selectOption("objective");
  await clickWorld(70, 50);
  await page.locator("#exportScenario").click();
  const exported = JSON.parse(await page.locator("#scenarioJson").inputValue());
  if (exported.width !== 180 || exported.height !== 110 || exported.agents.length !== 13 ||
      exported.obstacles.length !== initial.obstacles + 1 || exported.objectives.length !== 3 ||
      !exported.agents.some(a => a.id === "custom-agent-1" && Math.abs(a.position.x - 24) < .25 && Math.abs(a.position.z - 55) < .35)) {
    throw new Error("Training-ground editor export lost edits: " + JSON.stringify({
      width: exported.width, height: exported.height, agents: exported.agents.length,
      obstacles: exported.obstacles.length, objectives: exported.objectives.length,
      customAgent: exported.agents.find(a => a.id === "custom-agent-1"),
    }));
  }
  await page.locator("#importScenario").click();
  const imported = await page.evaluate(() => {
    const sim = window.__SOLO_TACTICAL_SANDBOX__, s = sim.snapshot();
    return { width: sim.width, height: sim.height, agents: s.agents.length, obstacles: s.world.obstacles.length,
      objectives: s.world.objectives.length, roundMode: sim.roundMode, custom: sim.agents.get("custom-agent-1")?.position };
  });
  if (imported.width !== 180 || imported.height !== 110 || imported.agents !== 13 ||
      imported.obstacles !== initial.obstacles + 1 || imported.objectives !== 3 ||
      imported.roundMode !== "demolition" || Math.abs((imported.custom?.x ?? 0) - 24) > .25 || Math.abs((imported.custom?.z ?? 0) - 55) > .35) {
    throw new Error("Training-ground JSON import failed: " + JSON.stringify(imported));
  }

  const before = await page.evaluate(() => window.__SOLO_TACTICAL_SANDBOX__.snapshot());
  await page.locator("#start").click();
  await page.waitForFunction(() => window.__SOLO_TACTICAL_SANDBOX__?.snapshot().time >= .5, null, { timeout: 10000 });
  await page.locator("#pause").click();
  const moved = await page.evaluate(() => {
    const s = window.__SOLO_TACTICAL_SANDBOX__.snapshot();
    return { time: s.time, tick: s.tick, running: s.running, agents: s.agents.length };
  });
  if (moved.running || Number.parseFloat(String(moved.time)) < .5 || moved.tick < 5) {
    throw new Error("Simulation controls did not advance and pause the live world: " + JSON.stringify(moved));
  }

  await page.locator("#speed").evaluate(el => { el.value = "1"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.locator("#start").click();
  await page.waitForTimeout(1200);
  await page.locator("#pause").click();
  const performance = await page.evaluate(() => window.__SOLO_SANDBOX_PERF__ || null);
  if (!performance || performance.renderFps < 12 || performance.tick < moved.tick + 5 ||
      performance.simTime < Number(moved.time) + .5 || !Number.isFinite(performance.interpolationAlpha)) {
    throw new Error("1x sandbox playback did not sustain smooth rendering and simulation progress: " + JSON.stringify({ moved, performance }));
  }

  // Inject a traceable sound beside the T spawn, then verify perception, radio relay and a subsequent bot decision.
  const eventReactionStart = await page.evaluate(() => {
    const sim=window.__SOLO_TACTICAL_SANDBOX__;
    const tick=sim.tick;
    sim.trigger("sound-event",{soundType:"gunshot",position:{x:12,z:55},radius:36});
    return {tick,eventCount:sim.events.length};
  });
  await page.locator("#start").click();
  await page.waitForFunction((startTick) => window.__SOLO_TACTICAL_SANDBOX__?.tick >= startTick + 8, eventReactionStart.tick, {timeout:10000});
  await page.locator("#pause").click();
  const eventReaction = await page.evaluate(() => {
    const sim=window.__SOLO_TACTICAL_SANDBOX__,snap=sim.snapshot(),events=sim.events;
    const heard=events.find(e=>e.type==="noise-heard"&&e.data.soundType==="gunshot");
    const sent=events.find(e=>e.type==="team-sound-report-sent");
    const received=events.find(e=>e.type==="team-sound-report-received");
    const recipient=received&&sim.getAgent(received.data.recipientId);
    const recipientDecision=received&&events.find(e=>e.type==="agent-decision"&&e.data.agentId===received.data.recipientId&&e.tick>=received.tick);
    return {
      heard:Boolean(heard),sent:Boolean(sent),received:Boolean(received),
      recipientId:received?.data?.recipientId??null,
      recipientKnowsSound:Boolean(recipient?.perception?.knownEvidence?.some(e=>e.kind==="sound-contact"&&e.claim==="possible-combat-nearby")),
      recipientDecisionAfterReport:Boolean(recipientDecision),
      reactionAction:recipientDecision?.data?.intent?.action??null,
      tick:snap.tick
    };
  });
  const noise = eventReaction.heard && eventReaction.sent && eventReaction.received &&
    eventReaction.recipientKnowsSound && eventReaction.recipientDecisionAfterReport;
  if (!noise) throw new Error("Sound event did not produce a verified bot perception/radio/decision reaction: " + JSON.stringify(eventReaction));
  await page.locator("#spawn").click();
  const spawned = await page.evaluate(() => window.__SOLO_TACTICAL_SANDBOX__.snapshot().agents.length);
  const gate = await page.evaluate(() => window.__SOLO_TACTICAL_SANDBOX__.obstacles.find(o => o.kind === "gate")?.id);
  await page.locator("#gateOpen").click();
  const gateOpen = await page.evaluate(() => window.__SOLO_TACTICAL_SANDBOX__.obstacles.find(o => o.kind === "gate")?.open === true);
  await page.locator("#gateClose").click();
  const gateClosed = await page.evaluate(() => window.__SOLO_TACTICAL_SANDBOX__.obstacles.find(o => o.kind === "gate")?.open === false);
  await page.locator("#block").click();
  const blocked = await page.evaluate(() => window.__SOLO_TACTICAL_SANDBOX__.obstacles.find(o => o.id === "custom-obstacle-2")?.active === true);
  await page.locator("#unblock").click();
  const unblocked = await page.evaluate(() => window.__SOLO_TACTICAL_SANDBOX__.obstacles.find(o => o.id === "custom-obstacle-2")?.active === false);
  const mapEventMarkers=await page.evaluate(()=>window.__SOLO_SANDBOX_RENDER__?.eventMarkers??0);
  if (!noise || mapEventMarkers!==0 || spawned !== 14 || !gate || !gateOpen || !gateClosed || !blocked || !unblocked) {
    throw new Error("Live training-ground triggers or marker-disable check failed: " + JSON.stringify({ noise, mapEventMarkers, spawned, gate, gateOpen, gateClosed, blocked, unblocked }));
  }

  await page.locator("#agentList .agent").first().click();
  const inspector = await page.locator("#inspector").innerText();
  if (!inspector.includes("Личная модель мира") || !inspector.includes("Знания агента")) {
    throw new Error("Agent inspector did not expose the individual world model and knowledge: " + inspector.slice(0, 1200));
  }
  for (const id of ["halos","paths","intentVisibility","flashlights","viewCone","healthZones","bombCarrier","agentGlow","contacts","objectiveRings","effects","labels","healthBars"]) {
    const control=page.locator("#"+id);
    if(await control.count()!==1)throw new Error("Missing independent overlay toggle: "+id);
    await control.uncheck().catch(async()=>{if(await control.isChecked())await control.click();});
  }
  const overlaysOff=await page.evaluate(()=>["halos","paths","intentVisibility","flashlights","viewCone","healthZones","bombCarrier","agentGlow","contacts","objectiveRings","effects","labels","healthBars"].every(id=>!document.getElementById(id).checked));
  if(!overlaysOff)throw new Error("One or more optional visual overlays remained enabled");
  await page.screenshot({ path: out + "/intelligence-sandbox-inspector.png", fullPage: true });
  await page.locator("#map").screenshot({ path: out + "/intelligence-sandbox-2d-canvas.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  const mobile = await page.evaluate(() => {
    const r = document.querySelector("#map").getBoundingClientRect();
    return { width: r.width, height: r.height, bodyWidth: document.body.scrollWidth, viewport: innerWidth };
  });
  if (mobile.width < 320 || mobile.height < 250 || mobile.bodyWidth > mobile.viewport + 2) {
    throw new Error("Mobile unified sandbox layout overflow: " + JSON.stringify(mobile));
  }
  await page.evaluate(() => { const sim=window.__SOLO_TACTICAL_SANDBOX__;sim.autoRestartRounds=false;sim.roundController.phase="eliminated";sim.roundController.winner="T";sim.roundController.reason="test-victory-banner"; });
  // Use the visible single-step control: it advances the authoritative result, pauses, and synchronously renders the final HUD state.
  await page.locator("#step").click();
  await page.waitForFunction(() => document.querySelector("#teamVictoryBanner")?.hidden === false && document.querySelector("#victoryTitle")?.textContent.includes("ТЕРРОРИСТОВ") && document.querySelector("#scoreT")?.textContent === "1", null, { timeout: 5000 });
  const victory = await page.evaluate(() => ({ title: document.querySelector("#victoryTitle")?.textContent, scoreT: document.querySelector("#scoreT")?.textContent, bannerVisible: !document.querySelector("#teamVictoryBanner")?.hidden }));
  if (!victory.bannerVisible || victory.scoreT !== "1") throw new Error("Authoritative victory HUD did not update: " + JSON.stringify(victory));
  if (errors.length || failedRequests.length) throw new Error("Browser errors or failed requests: " + JSON.stringify({ errors, failedRequests }));
  await page.screenshot({ path: out + "/intelligence-sandbox-mobile.png", fullPage: true });
  const report = { ok: true, url, initial, victory, reset, performance, exported: { agents: exported.agents.length, obstacles: exported.obstacles.length, objectives: exported.objectives.length },
    imported, moved, noise, eventReaction, mapEventMarkers, overlaysOff, spawned, gateOpen, gateClosed, blocked, unblocked, mobile, browserErrors: errors, failedRequests };
  await writeFile(out + "/intelligence-sandbox-report.json", JSON.stringify(report, null, 2) + "\n");
  console.log("SOLO unified tactical training sandbox browser acceptance passed: " + JSON.stringify(report));
} catch (error) {
  const state = await diagnostics();
  await page.screenshot({ path: out + "/intelligence-sandbox-failure.png", fullPage: true }).catch(() => {});
  console.error(error);
  console.error("Browser diagnostics:", JSON.stringify({ state, errors, failedRequests }));
  process.exitCode = 1;
} finally {
  await browser.close();
}
