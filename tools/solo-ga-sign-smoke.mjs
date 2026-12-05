import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";

const base = process.env.SOLO_GA_SIGN_URL || "http://127.0.0.1:4173/engine/v2/solo-ga-modeler.html";
const outDir = "artifacts/solo-ga-sign-audit";
await fs.mkdir(outDir, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
try {
  for (const profile of [
    { name: "desktop", viewport: { width: 1280, height: 720 } },
    { name: "mobile", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
  ]) {
    const failures = [];
    const context = await browser.newContext({ viewport: profile.viewport, isMobile: !!profile.isMobile, hasTouch: !!profile.hasTouch, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on("pageerror", e => failures.push("pageerror: " + (e.stack || e.message)));
    page.on("console", m => { if (m.type() === "error") failures.push("console: " + m.text()); });
    const response = await page.goto(base, { waitUntil: "domcontentloaded", timeout: 45000 });
    assert.equal(response?.status(), 200, profile.name + ": legacy modeler URL must remain reachable");
    await page.waitForTimeout(6000);
    const info = await page.evaluate(() => {
      const api = window.__WORLDFORGE__, pen = window.__SOLO_GA_PEN__;
      return { penError: window.__SOLO_GA_PEN_ERROR__ || "",
        url: location.href,
        title: document.title,
        brand: document.querySelector("#brand")?.textContent,
        apiReady: !!api, loadingHidden: document.querySelector("#loading")?.hidden, statusText: document.querySelector("#status")?.textContent, engine: typeof window.BABYLON?.Engine,
        canvas: [document.querySelector("#view").width, document.querySelector("#view").height],
        penMeshes: pen?.meshes?.length || 0,
        components: pen?.components || [],
        rootRegistered: !!pen?.root && !!api?.scene?.transformNodes?.includes(pen.root),
        rootMetadata: pen?.root?.metadata?.worldForgeAssetRoot,
        selected: api?.selectedMesh?.name,
        objectOptions: [...document.querySelectorAll("#objectList option")].map(x => x.textContent),
        cameraRadius: api?.camera?.radius,
        state: document.querySelector("#status")?.textContent,
        sceneMeshCount: api?.scene?.meshes?.length || 0
      };
    });
    console.log(JSON.stringify({ profile: profile.name, diagnostics: info }));
    assert.equal(info.apiReady, true, profile.name + ": WorldForge initialization failed; status=" + info.statusText + "; console=" + failures.join("; "));
    assert.equal(info.loadingHidden, true, profile.name + ": loading overlay must be hidden");
    assert.equal(info.penError, "", profile.name + ": pen startup error: " + info.penError);
    assert.ok(info.url.includes("worldforge.html?soloPen=1"), profile.name + ": old modeler URL must redirect to the unified WorldForge modeler");
    assert.ok(info.title.includes("WorldForge"), profile.name + ": new modeler title must be active");
    assert.ok(info.brand.includes("РУЧКА"), profile.name + ": pen mode must be clearly identified");
    assert.equal(info.engine, "function", profile.name + ": Babylon runtime must exist");
    assert.ok(info.canvas[0] > 0 && info.canvas[1] > 0, profile.name + ": canvas must have a drawing buffer");
    assert.ok(info.penMeshes >= 20, profile.name + ": authored pen must contain its detailed subassemblies");
    assert.ok(info.components.includes("formed pocket clip"), profile.name + ": pocket clip component must be present");
    assert.ok(info.components.includes("micro ballpoint tip"), profile.name + ": ballpoint tip must be present");
    assert.equal(info.rootRegistered, true, profile.name + ": pen root must be registered in the scene");
    assert.equal(info.rootMetadata, true, profile.name + ": pen root must be selectable by the editor");
    assert.ok(info.objectOptions.some(x => x.includes("pen asset root")), profile.name + ": pen root must appear in scene hierarchy");
    assert.ok(info.cameraRadius >= 3 && info.cameraRadius < 10, profile.name + ": camera must frame the pen closely");
    assert.ok(await page.getByRole("button", { name: /СОЗДАТЬ РЕАЛИСТИЧНУЮ РУЧКУ/ }).count(), profile.name + ": create pen control must exist");
    assert.ok(await page.getByRole("button", { name: /ЭКСПОРТИРОВАТЬ СЦЕНУ В GLB/ }).count(), profile.name + ": new modeler export control must exist");
    assert.ok(await page.getByRole("button", { name: /＋ РЕФЕРЕНС/ }).count(), profile.name + ": reference import control must exist");
    await page.screenshot({ path: outDir + "/solo-ga-new-modeler-" + profile.name + ".png", fullPage: true });
    const before = info.sceneMeshCount;
    await page.getByRole("button", { name: /СОЗДАТЬ РЕАЛИСТИЧНУЮ РУЧКУ/ }).click();
    await page.waitForFunction(() => document.querySelector("#status")?.textContent.includes("выбрана существующая модель"));
    assert.equal(await page.evaluate(() => window.__WORLDFORGE__.scene.meshes.length), before, profile.name + ": create button must reuse, not duplicate, the pen asset");
    await page.locator("#autocartographerBrief").fill("Training map: river, forest, bridge, laboratory A and server B, concrete collector, roads");
    await page.locator("#runAutonomousCartographer").click();
    try {
      await page.waitForFunction(() => {
        const status = document.querySelector("#autocartographerStatus")?.textContent || "";
        return window.__WORLDFORGE_NAV_AUDIT__?.routesConnected === true || status.includes("АВТОПОСТРОЕНИЕ ОСТАНОВЛЕНО");
      }, null, { timeout: 45000 });
    } catch (error) {
      const state = await page.evaluate(() => ({status:document.querySelector("#autocartographerStatus")?.textContent||"",qa:window.__WORLDFORGE_AUTOCARTOGRAPHY__?.qa||null,nav:window.__WORLDFORGE_NAV_AUDIT__||null}));
      throw new Error(profile.name + ": autonomous cartography timed out: " + JSON.stringify(state) + "; " + error.message);
    }
    const mapAcceptance = await page.evaluate(() => {
      const scene = window.__WORLDFORGE__?.scene, plan = window.__WORLDFORGE_AUTOCARTOGRAPHY__;
      return { qa: plan?.qa?.passed === true, connected: plan?.routes?.attackerToDefender?.found === true,
        routePathLength: plan?.routes?.attackerToDefender?.path?.length || 0,
        routeAuditConnected: plan?.routeAudit?.routesConnected === true,
        navConnected: window.__WORLDFORGE_NAV_AUDIT__?.routesConnected === true,
        published: !!window.__WORLDFORGE_RUNTIME_HANDOFF__,
        status: document.querySelector("#autocartographerStatus")?.textContent || "",
        plots: plan?.buildingPlots?.length || 0, assetSlots: plan?.assetSlots?.length || 0,
        roads: scene?.meshes?.filter(mesh => mesh.name.startsWith("WorldForge authored road")).length || 0,
        water: !!scene?.getMeshByName("WorldForge water surface"),
        bridge: !!scene?.getTransformNodeByName("WorldForge bridge assembly"),
        terrain: !!scene?.getMeshByName("Autonomous WorldForge terrain") };
    });
    assert.equal(mapAcceptance.qa, true, profile.name + ": autonomous cartography QA must pass: " + mapAcceptance.status);
    assert.equal(mapAcceptance.published, true, profile.name + ": generic cartography plan must be published: " + mapAcceptance.status);
    assert.equal(mapAcceptance.navConnected, true, profile.name + ": published navigation audit must connect routes: " + mapAcceptance.status);
    assert.equal(mapAcceptance.connected, true, profile.name + ": T-to-CT navigation must connect: " + JSON.stringify(mapAcceptance));
    assert.ok(mapAcceptance.routePathLength>1, profile.name + ": T-to-CT route path must be present: " + JSON.stringify(mapAcceptance));
    assert.equal(mapAcceptance.routeAuditConnected, true, profile.name + ": route audit must match the plan: " + JSON.stringify(mapAcceptance));
    assert.ok(mapAcceptance.plots >= 2, profile.name + ": objective building plots must be generated");
    assert.ok(mapAcceptance.assetSlots >= 2, profile.name + ": authored asset slots must be reserved");
    assert.ok(mapAcceptance.roads >= 1, profile.name + ": road surfaces must be built");
    assert.equal(mapAcceptance.water, true, profile.name + ": water surface must be built");
    assert.equal(mapAcceptance.bridge, true, profile.name + ": bridge assembly must be built");
    assert.equal(mapAcceptance.terrain, true, profile.name + ": terrain mesh must be built");
    await page.screenshot({ path: outDir + "/autonomous-cartographer-" + profile.name + ".png", fullPage: true });

    assert.equal(failures.length, 0, profile.name + ": no browser runtime errors: " + failures.join("; "));
    console.log(JSON.stringify({ profile: profile.name, result: "passed", newInterface: true, penPreloaded: true, duplicateCreation: true }));
    await context.close();
  }
} finally {
  await browser.close();
}
