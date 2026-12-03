import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";

const base = process.env.SOLO_GA_SIGN_URL || "http://127.0.0.1:4173/engine/v2/solo-ga-modeler.html";
const outDir = "artifacts/solo-ga-sign-audit";
await fs.mkdir(outDir, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
const failures = [];
try {
  for (const profile of [
    { name: "desktop", viewport: { width: 1280, height: 720 } },
    { name: "mobile", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
  ]) {
    const context = await browser.newContext({ viewport: profile.viewport, isMobile: !!profile.isMobile, hasTouch: !!profile.hasTouch, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on("pageerror", e => failures.push(profile.name + " pageerror: " + e.message));
    page.on("console", m => { if (m.type() === "error") failures.push(profile.name + " console: " + m.text()); });
    page.on("requestfailed", r => { if (["script", "stylesheet", "image"].includes(r.resourceType())) failures.push(profile.name + " request failed: " + r.url() + " " + (r.failure()?.errorText || "")); });
    const response = await page.goto(base, { waitUntil: "networkidle", timeout: 45000 });
    assert.equal(response?.status(), 200, profile.name + ": viewer page must return HTTP 200");
    await page.waitForFunction(() => window.__WORLDFORGE_SOLO_GA_SIGN__ && document.querySelector("#state")?.textContent.includes("Сцена готова"), undefined, { timeout: 20000 });
    const info = await page.evaluate(() => {
      const api = window.__WORLDFORGE_SOLO_GA_SIGN__;
      const { scene, engine, camera, root, signCoreMeshes } = api;
      const children = root.getChildMeshes();
      const foreign = scene.meshes.filter(m => m !== scene.getMeshByName("Dark club wall/floor stage") && m.parent !== root);
      return {
        engine: typeof window.BABYLON?.Engine,
        canvas: [document.querySelector("#view").width, document.querySelector("#view").height],
        coreStrokes: signCoreMeshes.length,
        haloStrokes: api.tubes.filter(m => m.name.endsWith("glow")).length,
        childMeshes: children.length,
        visibleChildren: children.filter(m => m.isVisible && m.isEnabled() && m.getTotalVertices() > 0 && scene.getActiveMeshes().data.includes(m)).length,
        foreignMeshes: foreign.map(m => m.name),
        meshNames: scene.meshes.map(m => m.name),
        cameraRadius: camera.radius,
        fittedRadius: api.fittedRadius(),
        state: document.querySelector("#state").textContent,
        error: document.querySelector("#error").textContent
      };
    });
    console.log(JSON.stringify({ profile: profile.name, diagnostics: info }));
    assert.equal(info.engine, "function", profile.name + ": Babylon Engine constructor must exist");
    assert.ok(info.canvas[0] > 0 && info.canvas[1] > 0, profile.name + ": canvas must have a drawing buffer");
    assert.ok(info.cameraRadius + 0.1 >= info.fittedRadius, profile.name + ": camera must use the aspect-ratio fitted radius");
    if (profile.name === "mobile") assert.ok(info.cameraRadius > 20, "mobile portrait must zoom out enough to fit the full sign width");
    assert.equal(info.coreStrokes, 7, profile.name + ": all seven SOLO GA neon core strokes must exist");
    assert.equal(info.haloStrokes, 7, profile.name + ": all seven neon halos must exist");
    assert.ok(info.visibleChildren >= 20, profile.name + ": dimensional sign meshes must be visible in camera frustum");
    assert.deepEqual(info.foreignMeshes, [], profile.name + ": foreign/default/fish meshes must never enter the scene");
    assert.equal(info.error, "", profile.name + ": no startup error");
    await page.screenshot({ path: outDir + "/solo-ga-" + profile.name + ".png", fullPage: true });
    const canvas = page.locator("#view");
    const box = await canvas.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    const alphaBefore = await page.evaluate(() => window.__WORLDFORGE_SOLO_GA_SIGN__.camera.alpha);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 90, box.y + box.height / 2 + 12, { steps: 6 });
    await page.mouse.up();
    const alphaAfter = await page.evaluate(() => window.__WORLDFORGE_SOLO_GA_SIGN__.camera.alpha);
    assert.notEqual(alphaAfter, alphaBefore, profile.name + ": pointer drag must orbit the sign");
    await page.getByRole("button", { name: "Спереди" }).click();
    const front = await page.evaluate(() => window.__WORLDFORGE_SOLO_GA_SIGN__.camera.alpha);
    assert.ok(Math.abs(front + Math.PI / 2) < 0.02, profile.name + ": front view must set the expected camera angle");
    await page.getByRole("button", { name: "Под углом" }).click();
    const angled = await page.evaluate(() => window.__WORLDFORGE_SOLO_GA_SIGN__.camera.alpha);
    assert.ok(Math.abs(angled - front) > 0.2, profile.name + ": angled view must change camera angle");
    await page.getByRole("button", { name: "Вращение" }).click();
    assert.equal(await page.locator("#spin").getAttribute("aria-pressed"), "true", profile.name + ": spin control must enable");
    await page.getByRole("button", { name: "Свечение" }).click();
    assert.equal(await page.locator("#glow").getAttribute("aria-pressed"), "false", profile.name + ": glow control must toggle");
    assert.ok(await page.getByRole("button", { name: /ОТПРАВИТЬ В GITHUB/ }).count(), profile.name + ": screenshot upload control must exist");
    assert.ok(await page.getByRole("button", { name: /РЕФЕРЕНС/ }).count(), profile.name + ": reference import control must exist");
    assert.equal(failures.length, 0, profile.name + ": browser must have no console, page or network errors: " + failures.join("; "));
    console.log(JSON.stringify({ profile: profile.name, result: "passed", dragChangedCamera: true, frontAndAngled: true, spin: true, glow: true }));
    await context.close();
  }
} finally {
  await browser.close();
}
