import { chromium } from "playwright";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const base = process.env.SOLO_BASE_URL || "http://127.0.0.1:4173";
const release = process.env.SOLO_RELEASE || "";
const modelerParams = new URLSearchParams({ view: "picker", wfui: "1.0", asset: "cat-figurine" });
if (release) modelerParams.set("release", release);
const modelerQuery = "?" + modelerParams.toString();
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
  await page.goto(base + "/engine/v2/worldforge-reference.html" + modelerQuery, { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForSelector("#status", { state: "attached", timeout: 30000 });
  await page.waitForFunction(() => Boolean(window.BABYLON?.Engine), null, { timeout: 30000 });
  const pickerOnly = await page.evaluate(() => document.documentElement.classList.contains("picker-only"));
  if (!pickerOnly) throw new Error("Canonical WorldForge picker-only mode was not retained.");
  const canvas = await page.locator("#view").evaluate(element => ({ width: element.width, height: element.height, rect: element.getBoundingClientRect().toJSON() }));
  if (canvas.width < 320 || canvas.height < 240 || canvas.rect.width < 320 || canvas.rect.height < 240) throw new Error("WorldForge canvas did not initialize at a usable size: " + JSON.stringify(canvas));
  await page.waitForFunction(() => window.__WORLDFORGE_WORKSPACE__ && window.worldForgeCommandCenter?.execute, null, { timeout: 30000 });
  const modelingOperationsSmoke = await page.evaluate(async () => {
    const workspace=window.__WORLDFORGE_WORKSPACE__;
    if(!workspace||!window.worldForgeCommandCenter?.execute)throw new Error("WorldForge workspace or typed command center is unavailable.");
    const groupId="modeling-operations-test";
    const testRoot=new window.BABYLON.TransformNode("WF_GROUP:"+groupId,workspace.scene);
    testRoot.parent=workspace.ensureRoot();
    testRoot.position.set(8,8,8);
    const positions=[-1,-1,-1,1,-1,-1,1,1,-1,-1,1,-1,-1,-1,1,1,-1,1,1,1,1,-1,1,1];
    const indices=[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,3,7,6,3,6,2,0,4,7,0,7,3,1,2,6,1,6,5];
    const bridgeIndices=indices.slice(0,12),editOps=await import(new URL("./worldforge-mfg-edit-ops.mjs?v=2-bridge-loops",location.href).href),bridgeLoops=editOps.findBoundaryLoops(positions,bridgeIndices).loops;
    const cases=[
      {name:"voxel",source:"WF_TEMP_VOXEL_CUBE",command:{op:"GEOMETRY.REMESH",target:"WF_TEMP_VOXEL_CUBE",method:"voxel",resolution:12},expectedMesh:"WF_TEMP_VOXEL_CUBE · VOXEL-REMESH"},
      {name:"sdf",source:"WF_TEMP_SDF_CUBE",command:{op:"GEOMETRY.REMESH",target:"WF_TEMP_SDF_CUBE",method:"sdf",resolution:12},expectedMesh:"WF_TEMP_SDF_CUBE · SDF-REMESH"},
      {name:"qem",source:"WF_TEMP_QEM_CUBE",command:{op:"GEOMETRY.DECIMATE",target:"WF_TEMP_QEM_CUBE",targetRatio:.8,preserveBoundary:true,preserveHardEdges:false},expectedMesh:"WF_TEMP_QEM_CUBE · QEM-DECIMATE"},
      {name:"quad",source:"WF_TEMP_QUAD_CUBE",command:{op:"GEOMETRY.QUAD_REMESH",target:"WF_TEMP_QUAD_CUBE",maxQuads:240000},expectedMesh:"WF_TEMP_QUAD_CUBE · QUAD-REMESH"},
      {name:"boolean",source:"WF_TEMP_BOOLEAN_SOURCE",operand:"WF_TEMP_BOOLEAN_OPERAND",operandPositions:positions.map((value,index)=>value+(index%3===0?.5:0)),command:{op:"GEOMETRY.BOOLEAN",target:"WF_TEMP_BOOLEAN_SOURCE",operand:"WF_TEMP_BOOLEAN_OPERAND",operation:"difference"},expectedMesh:"WF_TEMP_BOOLEAN_SOURCE · BOOLEAN DIFFERENCE"},
      {name:"extrude",source:"WF_TEMP_EXTRUDE_CUBE",command:{op:"GEOMETRY.EXTRUDE_INSET",target:"WF_TEMP_EXTRUDE_CUBE",faceIndices:[2,3],distance:.5,inset:.05},expectedMesh:"WF_TEMP_EXTRUDE_CUBE · EXTRUDE/INSET"},
      {name:"bridge",source:"WF_TEMP_BRIDGE_CUBE",indices:bridgeIndices,command:{op:"GEOMETRY.BRIDGE_LOOPS",target:"WF_TEMP_BRIDGE_CUBE",loopA:bridgeLoops[0],loopB:bridgeLoops[1]},expectedMesh:"WF_TEMP_BRIDGE_CUBE · BRIDGE EDGE LOOPS"}
    ];
    const results=[];
    try{
      for(const item of cases){
        let source=null,operand=null;
        try{
          source=workspace.createMeshFromGeometry({name:item.source,positions,indices:item.indices||indices,groupId});
          if(item.operand)operand=workspace.createMeshFromGeometry({name:item.operand,positions:item.operandPositions||positions,indices,groupId});
          const result=await window.worldForgeCommandCenter.execute(item.command);
          const meshes=workspace.inspect().meshes,sourceState=meshes.find(mesh=>mesh.id===source.id),operandState=operand?meshes.find(mesh=>mesh.id===operand.id):null,outputState=meshes.find(mesh=>mesh.name===item.expectedMesh);
          if(result.command!==item.command.op||!(result.triangles>0)||!sourceState||sourceState.visible!==false||(operand&&(!operandState||operandState.visible!==false))||!outputState||outputState.visible!==true)throw new Error(item.name+" browser acceptance incomplete: "+JSON.stringify({result,sourceState,operandState,outputState}));
          if(item.name==="qem"&&!(result.collapsedEdges>0))throw new Error("QEM did not report an actual edge collapse: "+JSON.stringify(result));
          if(item.name==="quad"&&!(result.quadCount>0))throw new Error("Quad Remesh did not report quad faces: "+JSON.stringify(result));
          if(item.name==="extrude"&&(!(result.selectedFaces===2)||!(result.boundaryEdges===4)))throw new Error("Extrude / Inset did not process the selected face region: "+JSON.stringify(result));
          if(item.name==="bridge"&&(!(result.bridgedEdges===4)||!(result.loopVertexCount===4)))throw new Error("Bridge Edge Loops did not connect both temporary boundaries: "+JSON.stringify(result));
          results.push({name:item.name,ok:true,command:result.command,operation:result.operation,method:result.method||null,vertices:result.vertices,triangles:result.triangles,quadCount:result.quadCount??null,collapsedEdges:result.collapsedEdges??null,sourcePreservedHidden:sourceState.visible===false,separateOutputVisible:outputState.visible===true});
        }finally{
          workspace.clearGeometryVariants();
          if(source)workspace.removeMesh(source.id);
          if(operand)workspace.removeMesh(operand.id);
        }
      }
      return {ok:true,sourceModel:"isolated temporary cube only",operations:results};
    }finally{workspace.clearGeometryVariants();testRoot.dispose(false,true);}
  });
  await writeFile(output+"/worldforge-modeling-operations-smoke.json",JSON.stringify(modelingOperationsSmoke,null,2));
  const autonomousButton = page.locator("#runAutonomousCat");
  const autonomousState = await autonomousButton.evaluate(element => ({ exists: !!element, disabled: !!element?.disabled }));
  if (!autonomousState.exists || autonomousState.disabled) throw new Error("Autonomous cat production control is unavailable: " + JSON.stringify(autonomousState));
  await page.evaluate(() => document.querySelector("#runAutonomousCat").click());
  await page.waitForFunction(() => document.querySelector("#status")?.textContent.includes("АВТОНОМНЫЙ ЦИКЛ КОШКИ ЗАВЕРШЁН"), null, { timeout: 90000 });
  const report = await page.locator("#status").evaluate(element => element.textContent || "");
  const buttonLabel = await autonomousButton.evaluate(element => element.textContent || "");
  if (!buttonLabel.includes("КОШКА СОЗДАНА И ПЕРЕДАНА")) throw new Error("Autonomous pipeline did not reach its final accepted state: " + buttonLabel);
  if (!/компонентов/.test(report) || !/Повторный импорт/.test(report) || !/Передача картографу подтверждена/.test(report)) throw new Error("Autonomous pipeline omitted production evidence: " + report);
  if (!/GLB/.test(report)) throw new Error("Autonomous pipeline did not report a GLB artifact: " + report);
  let batch=null;
  if(process.env.WORLDFORGE_BATCH_QA==="1"){
  const batchButton=page.locator("#batchModelQA");
  const batchState=await batchButton.evaluate(element=>({exists:!!element,disabled:!!element?.disabled}));
  if(!batchState.exists||batchState.disabled)throw new Error("Batch model QA control is unavailable: "+JSON.stringify(batchState));
  await page.evaluate(()=>document.querySelector("#batchModelQA").click());
  const batchDeadline=Date.now()+900000;let lastProgress="";
  while(Date.now()<batchDeadline){
   const progress=await page.evaluate(()=>({batch:window.__WORLDFORGE_BATCH_MODEL_QA__||null,view:window.__WORLDFORGE_VISUAL_QA_PROGRESS__||null,status:document.querySelector("#status")?.textContent||""}));
   const signature=(progress.batch?.completed||0)+"/"+(progress.batch?.total||0)+" "+(progress.batch?.currentModelId||"ожидание")+" · "+(progress.view?.view||0)+"/"+(progress.view?.totalViews||14)+" · "+(progress.view?.stage||progress.batch?.stage||"запуск");
   if(signature!==lastProgress){console.log("[WorldForge batch QA] "+signature);lastProgress=signature;}
   if(progress.batch?.complete||progress.status.includes("ПАКЕТНЫЙ QA ПРЕРВАН")){batch=progress.batch;break;}
   await page.waitForTimeout(10000);
  }
  if(!batch)throw new Error("Batch QA timed out after 15 minutes; last progress: "+lastProgress);
  batch=await page.evaluate(()=>window.__WORLDFORGE_BATCH_MODEL_QA__||null);
  const contactSheetIds=new Set();
  if(batch){for(const model of batch.models||[]){const data=model.visual?.contactSheet;if(typeof data==="string"&&data.startsWith("data:image/png;base64,")){await writeFile(output+"/worldforge-"+model.id+"-14-view-qa.png",Buffer.from(data.slice(data.indexOf(",")+1),"base64"));contactSheetIds.add(model.id);}if(model.visual)delete model.visual.contactSheet;}await writeFile(output+"/worldforge-batch-model-qa.json",JSON.stringify(batch,null,2));}
  const expectedModelCount=Number(batch?.total||0);
  if(!batch||!batch.complete||!Number.isInteger(expectedModelCount)||expectedModelCount<1||batch.completed!==expectedModelCount||batch.models.length!==expectedModelCount)throw new Error("Batch QA did not finish all catalog models ("+(batch?.completed||0)+"/"+expectedModelCount+"): "+(batch?.error||await page.locator("#status").evaluate(element => element.textContent || "")));
  const incomplete=batch.models.filter(x=>x.visual.viewCount!==14||x.visual.requiredViewCount!==14||!contactSheetIds.has(x.id));
  const blocked=batch.models.filter(x=>x.geometry.blockers.length||x.visual.blockers.length);
  const missingEnvironment=batch.models.filter(x=>x.visual.environmentReady!==true);
  if(missingEnvironment.length)throw new Error("PBR environment map was not ready for: "+missingEnvironment.map(x=>x.id).join(", "));
  if(incomplete.length)throw new Error("Some models did not complete 14-view QA: "+incomplete.map(x=>x.id).join(", "));
  if(blocked.length)throw new Error("Model library QA found blocking defects: "+blocked.map(x=>x.id+": "+[...x.geometry.blockers,...x.visual.blockers].join("; ")).join(" | "));
  }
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

  if (pageErrors.length) throw new Error("Browser page errors: " + pageErrors.join(" | "));
  console.log(JSON.stringify({ ok: true, pickerOnly: true, mode: "autonomous-cat-orchestrator-plus-4-modeling-operations-plus-10-model-batch-qa", buttonLabel, canvas, metrics: await page.locator("#metrics").evaluate(element => element.textContent || ""), report, modelingOperationsSmoke, batchModels: batch?.models?.map(x=>({id:x.id,geometryScore:x.geometry.score,viewCount:x.visual.viewCount,transparentOverlapCount:x.visual.transparentOverlapCount}))||[], projectVersion: project.version, embeddedGLBBytes: project.embeddedAssets[0].byteLength, restored, screenshots: [output + "/worldforge-offline-cat.png", output + "/worldforge-cartographer-glb-restored.png"] }, null, 2));
} catch (error) {
  await page.screenshot({ path: output + "/worldforge-offline-cat-failure.png", fullPage: true }).catch(() => {});
  console.error(error);
  if (pageErrors.length) console.error("Browser page errors:", pageErrors);
  process.exitCode = 1;
} finally {
  await browser.close();
}
