import { chromium } from "playwright";
import { readFile, writeFile, mkdir, access } from "node:fs/promises";
import { dirname, resolve, extname, sep } from "node:path";
import { createServer } from "node:http";
import { validateWorldForgeControlTask, validateWorldForgeProjectTaskPolicy, WORLDFORGE_LOCKED_PROJECT_ID, WORLDFORGE_LOCKED_MODEL_ID } from "../engine/v2/worldforge-control-contract.mjs";

const taskPath = resolve(process.env.WORLDFORGE_CONTROL_TASK || "worldforge-control/inbox/task.json");
const outputRoot = resolve(process.env.WORLDFORGE_CONTROL_OUTPUT || "worldforge-control/results");
const statePath = resolve(process.env.WORLDFORGE_CONTROL_STATE || "engine/v2/generated/worldforge-control/latest.glb");
const stateMetadataPath = resolve(process.env.WORLDFORGE_CONTROL_STATE_METADATA || "engine/v2/generated/worldforge-control/latest-state.json");
const repoRoot = resolve(".");
let pageUrl = process.env.WORLDFORGE_MODEL_URL || null;
let staticServer = null;
const task = validateWorldForgeProjectTaskPolicy(validateWorldForgeControlTask(JSON.parse(await readFile(taskPath, "utf8"))));
if (task.projectId !== WORLDFORGE_LOCKED_PROJECT_ID) throw new Error("Hard project lock rejected task before browser launch.");
await mkdir(outputRoot, { recursive: true });
await mkdir(dirname(statePath), { recursive: true });
const reportPath = resolve(outputRoot, task.id + ".json");
const previewPath = resolve(outputRoot, task.id + "-preview.png");
const errors = [];
const results = [];
let browser;
let page;
let exportedBytes = 0;
let renderDiagnostics = null;
let failure = null;

try {
  if (!pageUrl) {
    const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".glb": "model/gltf-binary", ".bin": "application/octet-stream", ".wasm": "application/wasm" };
    staticServer = createServer(async (request, response) => {
      try {
        const requestUrl = new URL(request.url, "http://127.0.0.1");
        if(requestUrl.pathname==="/__worldforge-reference"){
          const sources={
            "tec9-original-left":[
              {url:"https://www.hyattshootingcomplex.com/images/D/1358814-IMG_1112.jpg",referer:"https://www.hyattshootingcomplex.com/intratec-tec-9-9mm-pistol-collectible.html"},
              {url:"https://images.guns.com/prod/2021/02/15/58-TEC-9-12712-1.jpg?imwidth=700",referer:"https://www.guns.com/search?keyword=tec+9"}
            ],
            "tec9-original-right":[
              {url:"https://image.invaluable.com/housePhotos/bradfordsauction/35/715335/H22021-L275871354_original.jpg",referer:"https://www.bradfordsauction.com/auction-lot/intratec-model-tec-9-semi-auto-9mm-pistol_cbf4be9968"},
              {url:"https://www.hyattshootingcomplex.com/images/D/1358814-IMG_1111.jpg",referer:"https://www.hyattshootingcomplex.com/intratec-tec-9-9mm-pistol-collectible.html"},
              {url:"https://cdn.rockislandauction.com/dev_cdn/2064/326.jpg?cachebust=2022-09-14T15%3A35%3A58.000Z",referer:"https://www.rockislandauction.com/detail/2064/326/intratec-tec9-semiautomatic-pistol"}
            ]
          };
          const candidates=sources[requestUrl.searchParams.get("source")];
          if(!candidates){response.writeHead(400);response.end("Unknown reference source");return;}
          let upstream=null,selectedUrl=null,lastStatus=502;
          for(const candidate of candidates){
            try{
              const attempt=await fetch(candidate.url,{redirect:"follow",headers:{Accept:"image/jpeg,image/*;q=0.9","User-Agent":"Mozilla/5.0 (compatible; WorldForgeReferenceBot/1.0)","Referer":candidate.referer}});
              if(attempt.ok&&(attempt.headers.get("content-type")||"").startsWith("image/")){upstream=attempt;selectedUrl=candidate.url;break;}
              lastStatus=attempt.status;
            }catch(error){lastStatus=502;}
          }
          if(!upstream){response.writeHead(lastStatus);response.end("No approved TEC-9 reference source was reachable");return;}
          const contentType=upstream.headers.get("content-type")||"";
          const bytes=Buffer.from(await upstream.arrayBuffer());
          if(!contentType.startsWith("image/")||bytes.length<1000||bytes.length>15*1024*1024){response.writeHead(415);response.end("Invalid reference image");return;}
          response.writeHead(200,{"Content-Type":contentType,"X-WorldForge-Source-Url":selectedUrl,"Cache-Control":"no-store","Content-Length":bytes.length});
          response.end(bytes);return;
        }
        const pathname = decodeURIComponent(requestUrl.pathname);
        const filePath = resolve(repoRoot, "." + pathname);
        if (filePath !== repoRoot && !filePath.startsWith(repoRoot + sep)) { response.writeHead(403); response.end("Forbidden"); return; }
        const bytes = await readFile(filePath);
        response.writeHead(200, { "Content-Type": mime[extname(filePath).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-store", "Content-Length": bytes.length });
        response.end(bytes);
      } catch (error) {
        response.writeHead(error.code === "ENOENT" ? 404 : 500);
        response.end(error.code === "ENOENT" ? "Not found" : "Static modeler server error");
      }
    });
    await new Promise((resolveListen, reject) => {
      staticServer.once("error", reject);
      staticServer.listen(0, "127.0.0.1", resolveListen);
    });
    const address = staticServer.address();
    pageUrl = "http://127.0.0.1:" + address.port + "/engine/v2/worldforge-reference.html";
  }
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--enable-webgl", "--ignore-gpu-blocklist"] });
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  await page.goto(pageUrl + (pageUrl.includes("?") ? "&" : "?") + "controlJob=" + encodeURIComponent(task.id), { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForFunction(() => !!window.__WORLDFORGE_WORKSPACE__?.execute && !!window.BABYLON?.GLTF2Export?.GLBAsync, null, { timeout: 90000 });

  if (!task.resetState) {
    try {
      let saved, metadata = {}, sourcePath = statePath;
      if (task.projectId) {
        const sourceProjectId = task.projectId;
        const projectDir = resolve("engine/v2/generated/worldforge-projects", sourceProjectId);
        if (!projectDir.startsWith(resolve("engine/v2/generated/worldforge-projects") + sep)) throw new Error("Unsafe source project id path.");
        sourcePath = resolve(projectDir, "model.glb");
        saved = await readFile(sourcePath);
        try { metadata = JSON.parse(await readFile(resolve(projectDir, "metadata.json"), "utf8")); } catch (error) { if (error.code !== "ENOENT") throw error; }
        if (metadata.id !== WORLDFORGE_LOCKED_PROJECT_ID || metadata.modelId !== WORLDFORGE_LOCKED_MODEL_ID || metadata.metadata?.modelId !== WORLDFORGE_LOCKED_MODEL_ID) {
          throw new Error("Locked project/model identity mismatch; refusing to import or mutate another model.");
        }
      } else {
        await access(statePath);
        saved = await readFile(statePath);
        try { metadata = JSON.parse(await readFile(stateMetadataPath, "utf8")); } catch (error) { if (error.code !== "ENOENT") throw error; }
      }
      if (saved.length > 1000 && saved.toString("ascii", 0, 4) === "glTF") {
        const base64 = saved.toString("base64");
        const modelMetadata = metadata.metadata || metadata;
        const restored = await page.evaluate(({ base64, name, metadata }) => window.__WORLDFORGE_WORKSPACE__.importGLBBase64(base64, name, metadata), { base64, name: metadata.name || metadata.modelName || task.projectName || "WorldForge persistent remote project", metadata: modelMetadata });
        results.push({ op: "restore_state", ok: true, projectId: task.projectId || null, sourcePath, result: restored, metadataRestored: !!Object.keys(metadata).length });
      } else throw new Error("Saved project is not a valid GLB.");
    } catch (error) {
      if (task.projectId || error.code !== "ENOENT") throw new Error("Could not restore requested project state: " + error.message);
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

  await page.waitForFunction(() => { const scene = window.__WORLDFORGE_REFERENCE__?.scene; return !!scene && !!scene.isReady?.() && (scene.getActiveMeshes?.().length || 0) > 0; }, null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1200);
  renderDiagnostics = await page.evaluate(() => { const scene = window.__WORLDFORGE_REFERENCE__?.scene; const engine = scene?.getEngine?.(); const canvas = engine?.getRenderingCanvas?.(); if (engine && scene) { engine.resize(); scene.render(); scene.render(); } const root = window.__WORLDFORGE_REFERENCE__?.activeModelRoot; const active = scene?.getActiveMeshes?.(); const meshStates = (scene?.meshes || []).filter(m => (m.getTotalVertices?.() || 0) > 0).map(m => { const bb = m.getBoundingInfo?.()?.boundingBox; const min = bb?.minimumWorld, max = bb?.maximumWorld; return { name: m.name, enabled: m.isEnabled?.() ?? null, visible: m.isVisible, visibility: m.visibility, inFrustum: scene?.frustumPlanes ? m.isInFrustum?.(scene.frustumPlanes) ?? null : null, bounds: min && max ? { min: [min.x,min.y,min.z], max: [max.x,max.y,max.z] } : null, material: m.material ? { name: m.material.name, alpha: m.material.alpha, backFaceCulling: m.material.backFaceCulling } : null }; }); return { sceneReady: !!scene?.isReady?.(), activeMeshCount: active?.length ?? 0, activeMeshNames: active?.data?.slice?.(0,20).map(m => m.name) ?? [], totalSceneMeshes: scene?.meshes?.length ?? 0, root: root ? { name: root.name, enabled: root.isEnabled?.() ?? null, position: root.position?.asArray?.(), scaling: root.scaling?.asArray?.() } : null, activeCamera: scene?.activeCamera ? { name: scene.activeCamera.name, position: scene.activeCamera.position?.asArray?.(), target: scene.activeCamera.target?.asArray?.(), fov: scene.activeCamera.fov, minZ: scene.activeCamera.minZ, maxZ: scene.activeCamera.maxZ } : null, meshStates, canvas: canvas ? { width: canvas.width, height: canvas.height, clientWidth: canvas.clientWidth, clientHeight: canvas.clientHeight } : null, webGLVersion: engine?.webGLVersion ?? null, maxTextureSize: engine?.getCaps?.().maxTextureSize ?? null }; });
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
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
      let persistedProject = null;
      if (task.projectId) {
        const projectsRoot = resolve("engine/v2/generated/worldforge-projects");
        const projectDir = resolve(projectsRoot, task.projectId);
        if (!projectDir.startsWith(projectsRoot + sep)) throw new Error("Unsafe project id path.");
        const versionsDir = resolve(projectDir, "versions");
        await mkdir(versionsDir, { recursive: true });
        let previous = {};
        try { previous = JSON.parse(await readFile(resolve(projectDir, "metadata.json"), "utf8")); } catch (error) { if (error.code !== "ENOENT") throw error; }
        const previousVersion = Number(previous.version) || 0;
        if (previousVersion > 0) {
          try {
            const oldAsset = await readFile(resolve(projectDir, "model.glb"));
            await writeFile(resolve(versionsDir, "v" + String(previousVersion).padStart(4, "0") + ".glb"), oldAsset);
            await writeFile(resolve(versionsDir, "v" + String(previousVersion).padStart(4, "0") + ".json"), JSON.stringify(previous, null, 2), "utf8");
          } catch (error) { if (error.code !== "ENOENT") throw error; }
        }
        await writeFile(resolve(projectDir, "model.glb"), bytes);
        const projectMetadata = {
          schema: "solo.worldforge.shared-project/v1",
          id: task.projectId,
          name: task.projectName || previous.name || stateMetadata.modelName || task.projectId,
          modelId: stateMetadata.modelId || previous.modelId || "untitled",
          version: previousVersion + 1,
          createdAt: previous.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          asset: "model.glb",
          metadata: stateMetadata,
          modelingPolicy: { geometry: task.allowBlockout === true ? "explicit-blockout-only" : "assistant-authored-components", placeholderPrimitivesAllowed: task.allowBlockout === true, autonomousProductionAgent: false, acceptanceAuthority: "user" }
        };
        await writeFile(resolve(projectDir, "metadata.json"), JSON.stringify(projectMetadata, null, 2), "utf8");
        const indexPath = resolve(projectsRoot, "index.json");
        let index = { schema: "solo.worldforge.shared-project-index/v1", projects: [] };
        try { index = JSON.parse(await readFile(indexPath, "utf8")); } catch (error) { if (error.code !== "ENOENT") throw error; }
        const entry = { id: task.projectId, name: projectMetadata.name, modelId: projectMetadata.modelId, version: projectMetadata.version, updatedAt: projectMetadata.updatedAt, asset: "./" + task.projectId + "/model.glb" };
        index.projects = [...(Array.isArray(index.projects) ? index.projects : []).filter(item => item.id !== task.projectId), entry].sort((a,b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
        await writeFile(indexPath, JSON.stringify(index, null, 2), "utf8");
        persistedProject = { id: task.projectId, name: projectMetadata.name, version: projectMetadata.version, asset: resolve(projectDir, "model.glb"), metadata: resolve(projectDir, "metadata.json") };
      }
      exportedBytes = bytes.length;
      if (persistedProject) results.push({ op: "persist_shared_project", ok: true, result: persistedProject });
    }
  }
} catch (error) {
  failure = String(error?.stack || error).slice(0, 6000);
  if (page) {
    try { await page.screenshot({ path: previewPath, fullPage: true }); } catch {}
  }
} finally {
  if (browser) await browser.close();
  if (staticServer) await new Promise(resolveClose => staticServer.close(resolveClose));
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
  renderDiagnostics,
  projectId: task.projectId || null,
  modelingPolicy: task.projectId ? { placeholderPrimitivesAllowed: task.allowBlockout === true, autonomousProductionAgent: false, acceptanceAuthority: "user" } : null,
  preview: previewPath,
  completedAt: new Date().toISOString()
};
await writeFile(reportPath, JSON.stringify(report, null, 2), "utf8");
console.log(JSON.stringify(report, null, 2));
if (failure) process.exitCode = 1;
