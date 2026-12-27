import { createServer } from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";
import { validateWorldForgeRemoteTask } from "../engine/v2/worldforge-remote-task-contract.mjs";

const taskPrefix = "engine/v2/remote-tasks/";
const changed = execFileSync("git", ["diff-tree", "--no-commit-id", "--name-only", "-r", "HEAD"], { encoding: "utf8" })
  .split(/\r?\n/).filter(file => file.startsWith(taskPrefix) && file.endsWith(".json") && !file.includes("/_"));
const requestedPath = process.env.WORLDFORGE_REMOTE_TASK_PATH;
const taskPath = requestedPath || (changed.length === 1 ? changed[0] : null);
if (!taskPath || !taskPath.startsWith(taskPrefix) || !taskPath.endsWith(".json")) {
  throw new Error("Push must change exactly one engine/v2/remote-tasks/<id>.json file, or set WORLDFORGE_REMOTE_TASK_PATH.");
}
if (changed.length > 1 && !requestedPath) throw new Error("One remote task per commit is required; found: " + changed.join(", "));
const taskFile = path.resolve(taskPath);
if (!taskFile.startsWith(path.resolve(taskPrefix) + path.sep) || !existsSync(taskFile)) throw new Error("Remote task path is invalid or missing.");
const expectedId = path.basename(taskPath, ".json");
const task = validateWorldForgeRemoteTask(JSON.parse(await readFile(taskFile, "utf8")), { expectedId });
const outputDir = path.resolve("worldforge-remote-output", task.id);
const persistentDir = path.resolve("engine/v2/generated/worldforge-remote/current");
const persistentGlbFile = path.join(persistentDir, "model.glb");
const persistentMetadataFile = path.join(persistentDir, "state.json");
let restoredSession = null;
if (task.sessionMode === "continue" && existsSync(persistentGlbFile) && existsSync(persistentMetadataFile)) {
  const metadata = JSON.parse(await readFile(persistentMetadataFile, "utf8"));
  restoredSession = { metadata, glbBase64: (await readFile(persistentGlbFile)).toString("base64") };
}
await mkdir(outputDir, { recursive: true });

const port = 4173;
const mime = new Map([
  [".html", "text/html; charset=utf-8"], [".js", "text/javascript; charset=utf-8"],
  [".mjs", "text/javascript; charset=utf-8"], [".css", "text/css; charset=utf-8"],
  [".json", "application/json; charset=utf-8"], [".glb", "model/gltf-binary"],
  [".png", "image/png"], [".jpg", "image/jpeg"], [".jpeg", "image/jpeg"],
  [".svg", "image/svg+xml"], [".woff2", "font/woff2"]
]);
const server = createServer(async (req, res) => {
  try {
    const decoded = decodeURIComponent((req.url || "/").split("?")[0]);
    const requested = decoded === "/" ? "/engine/v2/worldforge-reference.html" : decoded;
    const file = path.resolve(process.cwd(), "." + requested);
    if (!file.startsWith(process.cwd() + path.sep)) throw new Error("Blocked path traversal.");
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": mime.get(path.extname(file)) || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(body);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
});
await new Promise(resolve => server.listen(port, "127.0.0.1", resolve));

let browser;
const browserErrors = [];
let finalResult = { schema: "solo.worldforge.remote-result/v1", taskId: task.id, status: "failed" };
try {
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
  const context = await browser.newContext({ viewport: { width: 1600, height: 1100 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on("pageerror", error => browserErrors.push(error.message));
  page.on("console", message => { if (message.type() === "error") browserErrors.push("console: " + message.text()); });
  const url = `http://127.0.0.1:${port}/engine/v2/worldforge-reference.html?remote=1`;
  console.log("Opening the actual WorldForge Modeler browser runtime:", url);
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForFunction(() => !!window.__WORLDFORGE_WORKSPACE__?.execute && !!window.__WORLDFORGE_REFERENCE__?.scene && !!window.BABYLON, null, { timeout: 150000 });
  await page.waitForFunction(() => {
    const scene = window.__WORLDFORGE_REFERENCE__?.scene;
    return !!scene?.activeCamera && scene.isReady?.() !== false;
  }, null, { timeout: 90000 });

  const execution = await page.evaluate(async ({ request, restored }) => {
    const workspace = window.__WORLDFORGE_WORKSPACE__;
    if (restored?.glbBase64) {
      await workspace.importGLBBase64(restored.glbBase64, restored.metadata.modelName || "WorldForge persistent session", restored.metadata);
    }
    if (request.initialModelId) {
      await workspace.execute({ op: "open_model", args: { modelId: request.initialModelId } });
    }
    const steps = [];
    if (request.mode === "production-agent") {
      const result = await workspace.execute({
        op: "run_production_agent",
        args: { prompt: request.prompt, referenceCount: request.referenceCount }
      });
      steps.push({ index: 1, command: "run_production_agent", result });
      return { status: result?.ok ? result.status : "blocked-or-failed", steps, agent: result?.agent || window.__WORLDFORGE_PRODUCTION_AGENT__ || null };
    }
    for (let index = 0; index < request.commands.length; index++) {
      const command = request.commands[index];
      try {
        const result = await workspace.execute(command);
        steps.push({ index: index + 1, command: command.op, status: result?.ok === false ? "rejected" : "ok", result });
        if (result?.ok === false) return { status: "failed", steps, stoppedAt: index + 1 };
      } catch (error) {
        steps.push({ index: index + 1, command: command.op, status: "failed", error: String(error?.message || error) });
        return { status: "failed", steps, stoppedAt: index + 1 };
      }
    }
    return { status: "completed", steps };
  }, { request: task, restored: restoredSession });

  const workspaceState = await page.evaluate(() => {
    const workspace = window.__WORLDFORGE_WORKSPACE__;
    return {
      inspection: workspace.inspect(),
      metadata: workspace.getRemoteStateMetadata(),
      activeModel: workspace.activeModel,
      productionAgent: window.__WORLDFORGE_PRODUCTION_AGENT__ || null
    };
  });
  let glb = null;
  let glbBase64 = null;
  let exportError = null;
  if (task.export.glb && workspaceState.activeModel) {
    try {
      glb = await page.evaluate(() => window.__WORLDFORGE_WORKSPACE__.exportGLBBase64());
      glbBase64 = glb.base64;
      const bytes = Buffer.from(glbBase64, "base64");
      if (bytes.length < 100 || bytes.subarray(0, 4).toString() !== "glTF") throw new Error("GLB header verification failed.");
      await writeFile(path.join(outputDir, "model.glb"), bytes);
      glb = { filename: glb.filename, byteLength: bytes.length, headerVerified: true };
    } catch (error) {
      exportError = String(error?.message || error);
      glb = null;
    }
  }
  let persistedSession = null;
  if (execution.status === "completed" && glbBase64 && workspaceState.activeModel) {
    await mkdir(persistentDir, { recursive: true });
    const modelBytes = Buffer.from(glbBase64, "base64");
    const savedMetadata = { ...(workspaceState.metadata || {}), modelName: workspaceState.activeModel.name, modelId: workspaceState.activeModel.id, savedAt: new Date().toISOString() };
    await writeFile(persistentGlbFile, modelBytes);
    await writeFile(persistentMetadataFile, JSON.stringify(savedMetadata, null, 2) + "\n");
    execFileSync("git", ["config", "user.name", "github-actions[bot]"]);
    execFileSync("git", ["config", "user.email", "41898282+github-actions[bot]@users.noreply.github.com"]);
    execFileSync("git", ["add", persistentGlbFile, persistentMetadataFile]);
    let hasStagedChanges = true;
    try { execFileSync("git", ["diff", "--cached", "--quiet"]); hasStagedChanges = false; } catch {}
    if (hasStagedChanges) {
      execFileSync("git", ["commit", "-m", "WorldForge remote session checkpoint: " + task.id]);
      execFileSync("git", ["push", "origin", "HEAD:main"]);
      persistedSession = { saved: true, modelId: savedMetadata.modelId, modelName: savedMetadata.modelName, path: "engine/v2/generated/worldforge-remote/current", commit: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim() };
    } else {
      persistedSession = { saved: true, unchanged: true, modelId: savedMetadata.modelId, modelName: savedMetadata.modelName, path: "engine/v2/generated/worldforge-remote/current" };
    }
  }
  if (task.export.screenshot) {
    const fitCamera = await page.evaluate(() => {
      const workspace = window.__WORLDFORGE_WORKSPACE__;
      return workspace.activeModel ? workspace.execute({ op: "set_camera", args: { fit: true } }) : null;
    });
    const canvas = page.locator("#view");
    if (await canvas.count()) {
      if (task.export.views && workspaceState.activeModel) {
        const viewDir = path.join(outputDir, "views");
        await mkdir(viewDir, { recursive: true });
        const base = fitCamera || workspaceState.metadata?.camera || { alpha: 0, beta: Math.PI / 2, radius: 5, target: { x: 0, y: 0, z: 0 } };
        const presets = [
          ["front", 0, Math.PI / 2], ["right", Math.PI / 2, Math.PI / 2],
          ["back", Math.PI, Math.PI / 2], ["left", Math.PI * 1.5, Math.PI / 2],
          ["top", 0, 0.12], ["bottom", 0, Math.PI - 0.12],
          ["front-right-upper", Math.PI / 4, Math.PI / 3], ["back-right-upper", Math.PI * 3 / 4, Math.PI / 3],
          ["back-left-upper", Math.PI * 5 / 4, Math.PI / 3], ["front-left-upper", Math.PI * 7 / 4, Math.PI / 3],
          ["front-right-lower", Math.PI / 4, Math.PI * 2 / 3], ["back-right-lower", Math.PI * 3 / 4, Math.PI * 2 / 3],
          ["back-left-lower", Math.PI * 5 / 4, Math.PI * 2 / 3], ["front-left-lower", Math.PI * 7 / 4, Math.PI * 2 / 3]
        ];
        for (const [name, alpha, beta] of presets) {
          await page.evaluate(({ alpha, beta, base }) => window.__WORLDFORGE_WORKSPACE__.execute({
            op: "set_camera", args: { alpha, beta, radius: base.radius, target: base.target }
          }), { alpha, beta, base });
          await page.waitForTimeout(180);
          await canvas.screenshot({ path: path.join(viewDir, name + ".png"), animations: "disabled" });
        }
        await page.evaluate(base => window.__WORLDFORGE_WORKSPACE__.execute({
          op: "set_camera", args: { alpha: 0, beta: Math.PI / 2, radius: base.radius, target: base.target }
        }), base);
      }
      await page.waitForTimeout(350);
      await canvas.screenshot({ path: path.join(outputDir, "viewport.png"), animations: "disabled" });
    } else {
      await page.screenshot({ path: path.join(outputDir, "viewport.png"), fullPage: true, animations: "disabled" });
    }
  }
  finalResult = {
    schema: "solo.worldforge.remote-result/v1",
    taskId: task.id,
    status: execution.status,
    request: { prompt: task.prompt, mode: task.mode, initialModelId: task.initialModelId },
    execution,
    workspace: task.export.state ? workspaceState : undefined,
    glb,
    persistedSession,
    restoredSession: restoredSession ? { modelId: restoredSession.metadata.modelId, modelName: restoredSession.metadata.modelName } : null,
    exportError,
    browserErrors,
    completedAt: new Date().toISOString()
  };
  await writeFile(path.join(outputDir, "result.json"), JSON.stringify(finalResult, null, 2) + "\n");
  console.log("WorldForge remote task result:", JSON.stringify({ taskId: task.id, status: execution.status, activeModel: workspaceState.activeModel, glb, exportError, browserErrors }));
  if (browserErrors.length) console.warn("Browser reported errors:", browserErrors.join(" | "));
  if (execution.status === "failed") process.exitCode = 1;
} catch (error) {
  finalResult = { ...finalResult, status: "failed", error: String(error?.message || error), browserErrors, completedAt: new Date().toISOString() };
  await writeFile(path.join(outputDir, "result.json"), JSON.stringify(finalResult, null, 2) + "\n");
  console.error(error?.stack || error);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
  const summary = process.env.GITHUB_STEP_SUMMARY;
  if (summary) {
    const lines = [
      "# WorldForge remote browser session",
      "",
      `- Task: ${task.id}`,
      `- Status: ${finalResult.status}`,
      `- Mode: ${task.mode}`,
      `- Active model: ${finalResult.workspace?.activeModel?.name || "none"}`,
      `- GLB: ${finalResult.glb?.headerVerified ? "exported and header-verified" : finalResult.exportError || "not requested / no active model"}`,
      `- Persistent session: ${finalResult.persistedSession?.saved ? "saved to MAIN" : "not updated"}`,
      `- Browser errors: ${browserErrors.length ? browserErrors.join("; ") : "none observed"}`,
      "",
      "Artifacts: result.json, viewport.png (when requested), model.glb (when export succeeds)."
    ];
    await writeFile(summary, lines.join("\n") + "\n");
  }
}
