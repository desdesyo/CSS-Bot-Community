import { chromium } from "playwright";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const base = process.env.SOLO_BASE_URL || "http://127.0.0.1:4173";
const release = process.env.SOLO_RELEASE || "";
const releaseQuery = release ? "?release=" + encodeURIComponent(release) : "";
const output = "artifacts/ui-audit";
const stumpSource = await readFile(new URL("../engine/v2/forest-stump-statue-viewer.html", import.meta.url), "utf8");
if (stumpSource.includes("CreateSphere('Moss patch") || !stumpSource.includes("Conformal moss patch") || !stumpSource.includes("grassCount=2200")) throw new Error("Forest stump moss/grass regression: conformal moss patches and even grass distribution are required.");
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--enable-webgl", "--ignore-gpu-blocklist"] });
const context = await browser.newContext({ viewport: { width: 960, height: 720 }, deviceScaleFactor: 1 });
const page = await context.newPage();
const pageErrors = [];
page.on("pageerror", error => pageErrors.push(error.message));
try {
  await page.goto(base + "/engine/v2/worldforge-reference.html" + releaseQuery, { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForSelector("#status", { state: "attached", timeout: 30000 });
  await page.waitForFunction(() => Boolean(window.BABYLON?.Engine), null, { timeout: 30000 });
  await page.locator("#drawerHeader").click();
  await page.waitForFunction(() => document.querySelector("aside")?.classList.contains("open"), null, { timeout: 5000 });
  const canvas = await page.locator("#view").evaluate(element => ({ width: element.width, height: element.height, rect: element.getBoundingClientRect().toJSON() }));
  if (canvas.width < 320 || canvas.height < 240 || canvas.rect.width < 320 || canvas.rect.height < 240) throw new Error("WorldForge canvas did not initialize at a usable size: " + JSON.stringify(canvas));
  const autonomousButton = page.locator("#runAutonomousCat");
  if (!(await autonomousButton.isVisible())) throw new Error("Autonomous cat production control is not visible in the expanded modeler drawer.");
  await autonomousButton.click();
  await page.waitForFunction(() => document.querySelector("#status")?.textContent.includes("АВТОНОМНЫЙ ЦИКЛ КОШКИ ЗАВЕРШЁН"), null, { timeout: 90000 });
  const report = await page.locator("#status").innerText();
  const buttonLabel = await autonomousButton.innerText();
  if (!buttonLabel.includes("КОШКА СОЗДАНА И ПЕРЕДАНА")) throw new Error("Autonomous pipeline did not reach its final accepted state: " + buttonLabel);
  if (!/компонентов/.test(report) || !/Повторный импорт/.test(report) || !/Передача картографу подтверждена/.test(report)) throw new Error("Autonomous pipeline omitted production evidence: " + report);
  if (!/GLB/.test(report)) throw new Error("Autonomous pipeline did not report a GLB artifact: " + report);
  let batch=null;
  if(process.env.WORLDFORGE_BATCH_QA==="1"){
  const batchButton=page.locator("#batchModelQA");
  if(!(await batchButton.isVisible()))throw new Error("Batch model QA control is not visible.");
  await batchButton.click();
  const batchDeadline=Date.now()+900000;let lastProgress="";
  while(Date.now()<batchDeadline){
   const progress=await page.evaluate(()=>({batch:window.__WORLDFORGE_BATCH_MODEL_QA__||null,view:window.__WORLDFORGE_VISUAL_QA_PROGRESS__||null,status:document.querySelector("#status")?.textContent||""}));
   const signature=(progress.batch?.completed||0)+"/"+(progress.batch?.total||11)+" "+(progress.batch?.currentModelId||"ожидание")+" · "+(progress.view?.view||0)+"/"+(progress.view?.totalViews||14)+" · "+(progress.view?.stage||progress.batch?.stage||"запуск");
   if(signature!==lastProgress){console.log("[WorldForge batch QA] "+signature);lastProgress=signature;}
   if(progress.batch?.complete||progress.status.includes("ПАКЕТНЫЙ QA ПРЕРВАН")){batch=progress.batch;break;}
   await page.waitForTimeout(10000);
  }
  if(!batch)throw new Error("Batch QA timed out after 15 minutes; last progress: "+lastProgress);
  batch=await page.evaluate(()=>window.__WORLDFORGE_BATCH_MODEL_QA__||null);
  const contactSheetIds=new Set();
  if(batch){for(const model of batch.models||[]){const data=model.visual?.contactSheet;if(typeof data==="string"&&data.startsWith("data:image/png;base64,")){await writeFile(output+"/worldforge-"+model.id+"-14-view-qa.png",Buffer.from(data.slice(data.indexOf(",")+1),"base64"));contactSheetIds.add(model.id);}if(model.visual)delete model.visual.contactSheet;}
   const evidenceStore=await page.evaluate(async()=>{
    const db=await new Promise((resolve,reject)=>{const request=indexedDB.open('solo-worldforge-visual-qa',1);request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
    try{const records=await new Promise((resolve,reject)=>{const tx=db.transaction('captures','readonly'),request=tx.objectStore('captures').getAll();request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
     const images=records.filter(record=>record?.image instanceof Blob&&record.modelId&&Number.isInteger(record.index));
     const imageItems=await Promise.all(images.map(async record=>{const bytes=new Uint8Array(await record.image.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return {id:record.id,modelId:record.modelId,index:record.index,imageHash:record.imageHash,base64:btoa(binary)};}));
     const manifests=records.filter(record=>typeof record?.id==='string'&&record.id.startsWith('manifest:')).map(record=>({id:record.id,modelId:record.modelId,captureCount:record.captureCount}));
     return {images:imageItems,manifests};
    }finally{db.close();}
   });
   const storedCaptures=evidenceStore.images;
   for(const item of storedCaptures){const bytes=Buffer.from(item.base64,"base64");const actualHash=createHash("sha256").update(bytes).digest("hex");if(actualHash!==item.imageHash)throw new Error("PNG SHA-256 mismatch for "+item.modelId+" view "+item.index);await writeFile(output+"/worldforge-"+item.modelId+"-view-"+String(item.index).padStart(2,"0")+".png",bytes);}
   for(const model of batch.models){const manifest=evidenceStore.manifests.find(item=>item.id===model.visual.evidenceManifestKey&&item.modelId===model.id&&item.captureCount===14);if(!manifest)throw new Error('Visual QA manifest missing or incomplete for '+model.id);const keys=new Set(storedCaptures.filter(item=>item.modelId===model.id).map(item=>item.id));if((model.visual.evidenceCaptureKeys||[]).some(key=>!keys.has(key)))throw new Error('One or more PNG evidence keys are missing for '+model.id);}
   await writeFile(output+"/worldforge-batch-model-qa.json",JSON.stringify({...batch,storedCaptureCount:storedCaptures.length,storedManifestCount:evidenceStore.manifests.length},null,2));
  }
  if(!batch||!batch.complete||batch.models.length!==11)throw new Error("Batch QA did not finish all eleven models ("+(batch?.completed||0)+"/11): "+(batch?.error||await page.locator("#status").innerText()));
  const incomplete=batch.models.filter(x=>x.visual.viewCount!==14||x.visual.requiredViewCount!==14||!contactSheetIds.has(x.id)||x.visual.evidencePersisted!==true||!x.visual.evidenceManifestKey||x.visual.captures?.length!==14||x.visual.captures.some(c=>!c.imageHash||!c.evidenceKey));
  const blocked=batch.models.filter(x=>x.geometry.blockers.length||x.visual.blockers.length);
  const missingEnvironment=batch.models.filter(x=>x.visual.environmentReady!==true);
  if(missingEnvironment.length)throw new Error("PBR environment map was not ready for: "+missingEnvironment.map(x=>x.id).join(", "));
  if(incomplete.length)throw new Error("Some models did not complete 14-view QA: "+incomplete.map(x=>x.id).join(", "));
  if(blocked.length)throw new Error("Model library QA found blocking defects: "+blocked.map(x=>x.id+": "+[...x.geometry.blockers,...x.visual.blockers].join("; ")).join(" | "));
  }
  await page.locator("#drawerHeader").click();
  await page.waitForTimeout(250);
  await page.screenshot({ path: output + "/worldforge-offline-cat.png", fullPage: true });
  const cartographer = await context.newPage();
  cartographer.on("pageerror", error => pageErrors.push("cartographer: " + error.message));
  cartographer.on("response", response => { if (response.status() >= 400 && !response.url().endsWith("/favicon.ico")) pageErrors.push("cartographer HTTP " + response.status() + ": " + response.url()); });
  await cartographer.goto(base + "/engine/v2/worldforge.html" + releaseQuery, { waitUntil: "domcontentloaded", timeout: 45000 });
  await cartographer.waitForFunction(() => Boolean(window.__WORLDFORGE__?.placeAssetAtPoint), null, { timeout: 30000 });
  await cartographer.waitForFunction(() => (window.__WORLDFORGE__?.pendingBridgeAsset?.blob?.size || 0) > 0, null, { timeout: 30000 });
  await cartographer.evaluate(() => window.__WORLDFORGE__.placeAssetAtPoint(0, 0, 0));
  try {
    await cartographer.waitForFunction(() => Boolean(window.__WORLDFORGE__?.activeAsset?.asset?.id), null, { timeout: 30000 });
  } catch (error) {
    const status = await cartographer.locator("#bridgeStatus").innerText().catch(() => "bridge status unavailable");
    throw new Error("Cartographer placement failed: " + status + " | " + error.message);
  }
  const project = await cartographer.evaluate(async () => await window.__WORLDFORGE__.saveProject());
  if (project.version !== 2 || project.embeddedAssets?.length !== 1 || project.embeddedAssets[0].base64.length < 1000) throw new Error("Cartographer project did not embed the transferred GLB geometry.");
  await cartographer.locator("#projectFile").setInputFiles({ name: "worldforge-project.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(project)) });
  await cartographer.waitForFunction(() => document.querySelector("#status")?.textContent.includes("Проект восстановлен: 1 GLB-моделей"), null, { timeout: 45000 });
  const restored = await cartographer.evaluate(() => ({ id: window.__WORLDFORGE__?.activeAsset?.asset?.id, rootId: window.__WORLDFORGE__?.activeAsset?.root?.metadata?.worldForgeAssetId, meshes: window.__WORLDFORGE__?.activeAsset?.meshes?.length || 0 }));
  if (!restored.id || restored.rootId !== restored.id || restored.meshes < 1) throw new Error("Restored WorldForge project lost its GLB model or transform root: " + JSON.stringify(restored));
  await cartographer.screenshot({ path: output + "/worldforge-cartographer-glb-restored.png", fullPage: true });

  const [optimizerPage]=await Promise.all([context.waitForEvent("page"),cartographer.locator("#optimizeAsset").click()]);
  optimizerPage.on("pageerror",error=>pageErrors.push("asset optimizer: "+error.message));
  optimizerPage.on("response",response=>{if(response.status()>=400&&!response.url().endsWith("/favicon.ico"))pageErrors.push("asset optimizer HTTP "+response.status()+": "+response.url());});
  await optimizerPage.waitForURL(/worldforge-asset-optimizer\.html/,{timeout:45000});
  await optimizerPage.waitForFunction(()=>{const button=document.querySelector("#bakeAtlas");return button&&!button.disabled;},null,{timeout:60000});
  await optimizerPage.locator("#bakeAtlas").click();
  await optimizerPage.waitForFunction(()=>{const qa=document.querySelector("#qa")?.textContent||"",status=document.querySelector("#status")?.textContent||"";return qa.includes("Texture Atlas: PASS")||status.includes("Запекание атласа остановлено")||status.includes("Запекание PBR-атласа остановлено")||status.includes("PBR QA остановлен");},null,{timeout:180000});
  const atlasBake=await optimizerPage.evaluate(()=>({qa:document.querySelector("#qa")?.textContent||"",status:document.querySelector("#status")?.textContent||"",exportDisabled:document.querySelector("#export")?.disabled??true,metrics:document.querySelector("#metrics")?.textContent||""}));
  if(!atlasBake.qa.includes("Texture Atlas: PASS")||atlasBake.exportDisabled)throw new Error("Asset Factory atlas bake did not pass its viewport-difference gate: "+JSON.stringify(atlasBake));
  await optimizerPage.screenshot({path:output+"/worldforge-asset-factory-atlas.png",fullPage:true});
  const [optimizedDownload]=await Promise.all([optimizerPage.waitForEvent("download"),optimizerPage.locator("#export").click()]);
  const optimizedPath=output+"/worldforge-asset-factory-optimized.glb";
  await optimizedDownload.saveAs(optimizedPath);
  const optimizedBytes=await readFile(optimizedPath);
  if(optimizedBytes.length<1000||optimizedBytes.toString("ascii",0,4)!=="glTF")throw new Error("Asset Factory export is not a valid GLB file.");
  await optimizerPage.locator("#originalView").click();
  const restoredOriginal=await optimizerPage.locator("#export").isDisabled();
  if(!restoredOriginal)throw new Error("Asset Factory original-view restore did not discard the temporary atlas result.");
  await optimizerPage.close();

  if (pageErrors.length) throw new Error("Browser page errors: " + pageErrors.join(" | "));
  console.log(JSON.stringify({ ok: true, mode: "autonomous-cat-plus-11-model-batch-qa-plus-asset-factory-atlas", buttonLabel, canvas, metrics: await page.locator("#metrics").innerText(), report, batchModels: batch?.models?.map(x=>({id:x.id,geometryScore:x.geometry.score,viewCount:x.visual.viewCount,transparentOverlapCount:x.visual.transparentOverlapCount}))||[], projectVersion: project.version, embeddedGLBBytes: project.embeddedAssets[0].byteLength, restored, atlasBake, optimizedGLBBytes:optimizedBytes.length, screenshots: [output + "/worldforge-offline-cat.png", output + "/worldforge-cartographer-glb-restored.png",output+"/worldforge-asset-factory-atlas.png"] }, null, 2));
} catch (error) {
  await page.screenshot({ path: output + "/worldforge-offline-cat-failure.png", fullPage: true }).catch(() => {});
  console.error(error);
  if (pageErrors.length) console.error("Browser page errors:", pageErrors);
  process.exitCode = 1;
} finally {
  await browser.close();
}
