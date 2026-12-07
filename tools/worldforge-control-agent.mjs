import { chromium } from "playwright";
import { readFile, writeFile, mkdir, access } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { validateWorldForgeControlTask } from "../engine/v2/worldforge-control-contract.mjs";

const taskPath = resolve(process.env.WORLDFORGE_CONTROL_TASK || "worldforge-control/inbox/task.json");
const outputRoot = resolve(process.env.WORLDFORGE_CONTROL_OUTPUT || "worldforge-control/results");
const statePath = resolve(process.env.WORLDFORGE_CONTROL_STATE || "engine/v2/generated/worldforge-control/latest.glb");
const stateMetadataPath = resolve(process.env.WORLDFORGE_CONTROL_STATE_METADATA || "engine/v2/generated/worldforge-control/latest-state.json");
const pageUrl = process.env.WORLDFORGE_MODEL_URL || "https://desdesyo.github.io/CSS-Bot-Community/engine/v2/worldforge-reference.html";
const task = validateWorldForgeControlTask(JSON.parse(await readFile(taskPath, "utf8")));
await mkdir(outputRoot, { recursive: true });
await mkdir(dirname(statePath), { recursive: true });
const reportPath = resolve(outputRoot, task.id + ".json");
const previewPath = resolve(outputRoot, task.id + "-preview.png");
const errors = [];
const results = [];
let browser;
let page;
let exportedBytes = 0;
let failure = null;

try {
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--enable-webgl", "--ignore-gpu-blocklist"] });
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  await page.goto(pageUrl + (pageUrl.includes("?") ? "&" : "?") + "controlJob=" + encodeURIComponent(task.id), { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForFunction(() => !!window.__WORLDFORGE_WORKSPACE__?.execute && !!window.BABYLON?.GLTF2Export?.GLBAsync, null, { timeout: 90000 });

  if (!task.resetState) {
    try {
      await access(statePath);
      const saved = await readFile(statePath);
      if (saved.length > 1000 && saved.toString("ascii", 0, 4) === "glTF") {
        const base64 = saved.toString("base64");
        let metadata = {};
        try { metadata = JSON.parse(await readFile(stateMetadataPath, "utf8")); } catch (error) { if (error.code !== "ENOENT") throw error; }
        const restored = await page.evaluate(({ base64, name, metadata }) => window.__WORLDFORGE_WORKSPACE__.importGLBBase64(base64, name, metadata), { base64, name: metadata.modelName || "WorldForge persistent remote project", metadata });
        results.push({ op: "restore_state", ok: true, result: restored, metadataRestored: !!Object.keys(metadata).length });
      }
    } catch (error) {
      if (error.code !== "ENOENT") throw new Error("Could not restore previous project state: " + error.message);
    }
  }

  for (let index = 0; index < task.commands.length; index++) {
    const command = task.commands[index];
    try {
      const result = await page.evaluate(commandValue => window.__WORLDFORGE_WORKSPACE__.execute(commandValue), command);
      if (!result || result.ok === false) throw new Error(result?.message || "Control API did not confirm success.");
      results.push({ index, op: command.op, ok: true, result });
    } catch (error) {
      results.push({ index, op: command.op, ok: false, error: String(error?.message || error).slice(0, 2000) });
      throw new Error("Command " + (index + 1) + " (" + command.op + ") failed: " + (error?.message || error));
    }
  }

  await page.waitForTimeout(500);
  await page.screenshot({ path: previewPath, fullPage: true });
  if (task.export !== false) {
    const active = await page.evaluate(() => window.__WORLDFORGE_WORKSPACE__.activeModel);
    if (active) {
      const exported = await page.evaluate(() => window.__WORLDFORGE_WORKSPACE__.exportGLBBase64());
      const bytes = Buffer.from(exported.base64, "base64");
      if (bytes.length !== exported.byteLength || bytes.length < 1000 || bytes.toString("ascii", 0, 4) !== "glTF") throw new Error("GLB persistence export failed integrity checks.");
      await writeFile(statePath, bytes);
      const stateMetadata = await page.evaluate(() => window.__WORLDFORGE_WORKSPACE__.getRemoteStateMetadata());
      await writeFile(stateMetadataPath, JSON.stringify(stateMetadata, null, 2), "utf8");
      exportedBytes = bytes.length;
    }
  }
} catch (error) {
  failure = String(error?.stack || error).slice(0, 6000);
  if (page) {
    try { await page.screenshot({ path: previewPath, fullPage: true }); } catch {}
  }
} finally {
  if (browser) await browser.close();
}

const report = {
  schema: "solo.worldforge.control-result/v1",
  taskId: task.id,
  status: failure ? "failed" : "completed",
  pageUrl,
  commands: results,
  error: failure,
  browserErrors: errors,
  persistedGLB: exportedBytes ? { path: statePath, bytes: exportedBytes, magic: "glTF" } : null,
  persistedStateMetadata: exportedBytes ? stateMetadataPath : null,
  preview: previewPath,
  completedAt: new Date().toISOString()
};
await writeFile(reportPath, JSON.stringify(report, null, 2), "utf8");
console.log(JSON.stringify(report, null, 2));
if (failure) process.exitCode = 1;
