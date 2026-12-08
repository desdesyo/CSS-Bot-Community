import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";

const base=process.env.SOLO_BASE_URL||"http://127.0.0.1:4173";
const output="artifacts/ui-audit";
await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true,args:["--no-sandbox","--enable-webgl","--ignore-gpu-blocklist"]});
const context=await browser.newContext({viewport:{width:1440,height:1000},deviceScaleFactor:1});
const page=await context.newPage(),errors=[];
page.on("pageerror",error=>errors.push(error.message));
try{
 await page.goto(base+"/engine/v2/worldforge-reference.html?view=picker&wfui=1.0&asset=cottage",{waitUntil:"domcontentloaded",timeout:45000});
 await page.waitForSelector("#status",{state:"attached",timeout:30000});
 await page.waitForFunction(()=>Boolean(window.BABYLON?.Engine),null,{timeout:30000});
 const pickerOnly=await page.evaluate(()=>document.documentElement.classList.contains("picker-only"));
 if(!pickerOnly)throw new Error("Canonical WorldForge picker-only mode was not retained.");
 const canvas=await page.locator("#view").evaluate(el=>({width:el.width,height:el.height,rect:el.getBoundingClientRect().toJSON()}));
 if(canvas.width<640||canvas.height<400)throw new Error("WorldForge viewport is too small: "+JSON.stringify(canvas));
 const button=page.locator("#runAutonomousCottage");
 const buttonState=await button.evaluate(el=>({exists:!!el,disabled:!!el?.disabled}));
 if(!buttonState.exists||buttonState.disabled)throw new Error("Native cottage workflow control is unavailable: "+JSON.stringify(buttonState));
 await page.evaluate(()=>document.querySelector("#runAutonomousCottage").click());
 const deadline=Date.now()+180000;let last="";
 while(Date.now()<deadline){
  const state=await page.evaluate(()=>({status:document.querySelector("#status")?.textContent||"",button:document.querySelector("#runAutonomousCottage")?.textContent||"",progress:window.__WORLDFORGE_VISUAL_QA_PROGRESS__||null}));
  if(state.status!==last){console.log("[WorldForge cottage] "+state.status.slice(-220));last=state.status;}
  if(state.status.includes("✓ КОТТЕДЖ СОЗДАН ШТАТНЫМ WORLDFORGE"))break;
  if(state.status.includes("СОЗДАНИЕ КОТТЕДЖА ОСТАНОВЛЕНО"))throw new Error(state.status);
  await page.waitForTimeout(1500);
 }
 const report=await page.locator("#status").evaluate(el=>el.textContent||"");
 if(!report.includes("✓ КОТТЕДЖ СОЗДАН ШТАТНЫМ WORLDFORGE"))throw new Error("Cottage workflow timed out: "+report);
 const buttonLabel=await button.evaluate(el=>el.textContent||"");
 if(!buttonLabel.includes("КОТТЕДЖ СОЗДАН И ПЕРЕДАН"))throw new Error("Cottage pipeline did not reach accepted state: "+buttonLabel);
 const visual=await page.evaluate(()=>window.__WORLDFORGE_LAST_VISUAL_QA__||null);
 if(!visual||visual.passed!==true||visual.viewCount!==14||visual.requiredViewCount!==14)throw new Error("Cottage 14-view visual QA failed: "+JSON.stringify({passed:visual?.passed,views:visual?.viewCount,blockers:visual?.blockers}));
 if(!visual.environmentReady)throw new Error("WorldForge PBR environment was not ready during cottage QA.");
 const geometry=await page.evaluate(()=>({metrics:document.querySelector("#metrics")?.textContent||"",root:window.__WORLDFORGE_ACTIVE_MODEL_QA__||null,active:window.__WORLDFORGE_LAST_VISUAL_QA__?.bounds||null}));
 const sheet=visual.contactSheet;
 if(typeof sheet!=="string"||!sheet.startsWith("data:image/png;base64,"))throw new Error("Cottage 14-view contact sheet was not generated.");
 await writeFile(output+"/worldforge-cottage-14-view-qa.png",Buffer.from(sheet.slice(sheet.indexOf(",")+1),"base64"));
 await writeFile(output+"/worldforge-cottage-visual-qa.json",JSON.stringify({...visual,contactSheet:undefined},null,2));
 await page.screenshot({path:output+"/worldforge-cottage-modeler.png",fullPage:true});
 const stored=await page.evaluate(async()=>{
  const {getLatestGeneratedAsset}=await import("./worldforge-bridge.mjs");
  const asset=await getLatestGeneratedAsset();
  if(!asset?.blob)return null;
  const bytes=new Uint8Array(await asset.blob.arrayBuffer());let binary="";
  for(let offset=0;offset<bytes.length;offset+=0x8000)binary+=String.fromCharCode(...bytes.subarray(offset,offset+0x8000));
  return {id:asset.id,name:asset.name,byteLength:asset.blob.size,metadata:asset.metadata||{},base64:btoa(binary)};
 });
 if(!stored?.id||stored.byteLength<1000||!stored.base64)throw new Error("Cottage GLB was not persisted to the WorldForge bridge: "+JSON.stringify({...stored,base64:undefined}));
 const glbBytes=Buffer.from(stored.base64,"base64");delete stored.base64;
 if(glbBytes.toString("ascii",0,4)!=="glTF"||glbBytes.length!==stored.byteLength)throw new Error("Cottage GLB bytes are invalid or truncated.");
 await mkdir("engine/v2/generated",{recursive:true});
 await writeFile("engine/v2/generated/solo-cottage.glb",glbBytes);
 await writeFile(output+"/worldforge-cottage.glb",glbBytes);
 const cartographer=await context.newPage();
 cartographer.on("pageerror",error=>errors.push("cartographer: "+error.message));
 await cartographer.goto(base+"/engine/v2/worldforge.html",{waitUntil:"domcontentloaded",timeout:45000});
 await cartographer.waitForFunction(()=>Boolean(window.__WORLDFORGE__?.placeAssetAtPoint),null,{timeout:30000});
 await cartographer.waitForFunction(()=>Boolean(window.__WORLDFORGE__?.pendingBridgeAsset?.blob?.size),null,{timeout:30000});
 const received=await cartographer.evaluate(()=>({name:window.__WORLDFORGE__?.pendingBridgeAsset?.name,bytes:window.__WORLDFORGE__?.pendingBridgeAsset?.blob?.size}));
 if(received.bytes!==stored.byteLength)throw new Error("Cartographer received a different asset size: "+JSON.stringify({stored,received}));
 await cartographer.evaluate(()=>window.__WORLDFORGE__.placeAssetAtPoint(0,0,0));
 await cartographer.waitForFunction(()=>Boolean(window.__WORLDFORGE__?.activeAsset?.asset?.id),null,{timeout:30000});
 const project=await cartographer.evaluate(async()=>await window.__WORLDFORGE__.saveProject());
 if(project.version!==2||project.embeddedAssets?.length!==1||typeof project.embeddedAssets[0].base64!=="string"||project.embeddedAssets[0].base64.length<1000)throw new Error("Cottage GLB was not embedded into the cartographer project: "+JSON.stringify({version:project.version,assets:project.embeddedAssets?.map(asset=>({id:asset.id,byteLength:asset.byteLength,base64Length:asset.base64?.length}))}));
 await cartographer.locator("#projectFile").setInputFiles({name:"worldforge-project.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(project))});
 await cartographer.waitForFunction(()=>document.querySelector("#status")?.textContent.includes("Проект восстановлен: 1 GLB-моделей"),null,{timeout:45000});
 const restored=await cartographer.evaluate(()=>({id:window.__WORLDFORGE__?.activeAsset?.asset?.id,rootId:window.__WORLDFORGE__?.activeAsset?.root?.metadata?.worldForgeAssetId,meshes:window.__WORLDFORGE__?.activeAsset?.meshes?.length||0}));
 if(!restored.id||restored.rootId!==restored.id||restored.meshes<1)throw new Error("Restored cottage project lost its GLB asset: "+JSON.stringify(restored));
 await cartographer.screenshot({path:output+"/worldforge-cottage-cartographer.png",fullPage:true});
 if(errors.length)throw new Error("Browser errors: "+errors.join(" | "));
 const evidence={ok:true,pickerOnly:true,model:"WorldForge native parametric cottage",components:report.match(/(\d+) компонентов/)?.[1]||null,geometry:report,metrics:geometry.metrics,visualViews:visual.viewCount,triangles:visual.learning?.geometryReport?.triangles||null,materials:visual.materialReport.materialCount,environmentReady:visual.environmentReady,glb:stored,cartographerReceived:received,projectVersion:project.version,embeddedAssets:project.embeddedAssets.length,restored,repoAsset:"engine/v2/generated/solo-cottage.glb",screenshots:[output+"/worldforge-cottage-modeler.png",output+"/worldforge-cottage-14-view-qa.png",output+"/worldforge-cottage-cartographer.png"]};
 await writeFile(output+"/worldforge-cottage-acceptance.json",JSON.stringify(evidence,null,2));
 console.log(JSON.stringify(evidence,null,2));
}catch(error){
 await page.screenshot({path:output+"/worldforge-cottage-failure.png",fullPage:true}).catch(()=>{});
 console.error(error);
 if(errors.length)console.error("Browser errors:",errors);
 process.exitCode=1;
}finally{await browser.close();}
