import { chromium } from "playwright";

const base=process.env.SOLO_BASE_URL||"http://127.0.0.1:4173";
const browser=await chromium.launch({headless:true,args:["--no-sandbox","--enable-webgl","--ignore-gpu-blocklist"]});
const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
const errors=[];
try{
 const modeler=await context.newPage();
 modeler.on("pageerror",error=>errors.push("modeler: "+error.message));
 await modeler.goto(base+"/engine/v2/worldforge-reference.html",{waitUntil:"domcontentloaded",timeout:45000});
 await modeler.waitForFunction(()=>Boolean(window.__WORLDFORGE_REFERENCE__?.scene)&&document.documentElement.classList.contains("picker-only"),null,{timeout:30000});
 // Keep the published URL locked to the canonical picker. Only this isolated QA page
 // temporarily reveals the authoring controls so the hidden generation/GLB bridge
 // can be exercised without creating a public legacy-editor route.
 await modeler.evaluate(()=>document.documentElement.classList.remove("picker-only"));
 await modeler.locator("#drawerHeader").click();
 await modeler.waitForFunction(()=>document.querySelector("#toolDrawer")?.classList.contains("open")&&document.querySelector("#drawerHeader")?.getAttribute("aria-expanded")==="true",null,{timeout:10000}).catch(async error=>{
  const state=await modeler.evaluate(()=>({drawer:document.querySelector("#toolDrawer")?.className,expanded:document.querySelector("#drawerHeader")?.getAttribute("aria-expanded"),headerRect:(()=>{const r=document.querySelector("#drawerHeader")?.getBoundingClientRect();return r?{x:r.x,y:r.y,w:r.width,h:r.height}:null})(),body:document.body.innerText.slice(0,500)}));
  throw new Error("Modeler drawer did not open: "+JSON.stringify(state)+"; "+error.message);
 });
 await modeler.locator("#modelAssetCategory").selectOption("grass");
 await modeler.locator("#naturalAssetSeed").fill("71");
 await modeler.locator("#naturalAssetSize").fill("1");
 await modeler.locator("#generateNaturalAsset").click();
 await modeler.waitForFunction(()=>!!window.__WORLDFORGE_REFERENCE__?.activeModelRoot,null,{timeout:15000}).catch(async error=>{
  const state=await modeler.evaluate(()=>({category:document.querySelector("#modelAssetCategory")?.value,assetStatus:document.querySelector("#assetLibraryStatus")?.textContent,sculptStatus:document.querySelector("#modelSculptStatus")?.textContent,activeRoot:!!window.__WORLDFORGE_REFERENCE__?.activeModelRoot,drawer:document.querySelector("#toolDrawer")?.className}));
  throw new Error("Natural asset generation did not create an active model: "+JSON.stringify(state)+"; "+error.message);
 });
 const generated=await modeler.evaluate(()=>({category:window.__WORLDFORGE_REFERENCE__?.activeModelRoot?.metadata?.worldForgeCategory,version:window.__WORLDFORGE_REFERENCE__?.activeModelRoot?.metadata?.worldForgeNaturalAssetVersion,status:document.querySelector("#assetLibraryStatus")?.textContent||""}));
 if(generated.category!=="grass"||generated.version!==1)throw new Error("Modeler created an asset with incorrect metadata: "+JSON.stringify(generated));
 await modeler.locator("#sendToCartographer").click();
 await modeler.waitForFunction(()=>document.querySelector("#sendToCartographer")?.textContent.includes("ПЕРЕДАНО КАРТОГРАФУ"),null,{timeout:240000}).catch(async error=>{
  const state=await modeler.evaluate(()=>({buttonText:document.querySelector("#sendToCartographer")?.textContent,buttonDisabled:document.querySelector("#sendToCartographer")?.disabled,visualQaProgress:window.__WORLDFORGE_VISUAL_QA_PROGRESS__||null,status:document.querySelector("#status")?.textContent,assetStatus:document.querySelector("#assetLibraryStatus")?.textContent,sculptStatus:document.querySelector("#modelSculptStatus")?.textContent,activeModelId:window.__WORLDFORGE_REFERENCE__?.activeModelId,rootMeshes:window.__WORLDFORGE_REFERENCE__?.activeModelRoot?.getChildMeshes?.(false)?.length||0,exporter:!!window.BABYLON?.GLTF2Export?.GLBAsync}));
  throw new Error("GLB handoff did not complete: "+JSON.stringify(state)+"; "+error.message);
 });
 const modelerReport=await modeler.locator("#status").innerText();
 if(!modelerReport.includes("Модель передана картографу"))throw new Error("Modeler did not confirm GLB handoff: "+modelerReport);
 const cartographer=await context.newPage();
 cartographer.on("pageerror",error=>errors.push("cartographer: "+error.message));
 await cartographer.goto(base+"/engine/v2/worldforge.html",{waitUntil:"domcontentloaded",timeout:45000});
 await cartographer.waitForFunction(()=>Boolean(window.__WORLDFORGE__?.placeAssetAtPoint),null,{timeout:30000});
 await cartographer.waitForFunction(()=>window.__WORLDFORGE__?.pendingBridgeAsset?.metadata?.category==="grass"&&(window.__WORLDFORGE__?.pendingBridgeAsset?.blob?.size||0)>0,null,{timeout:45000});
 const received=await cartographer.evaluate(()=>({category:window.__WORLDFORGE__?.pendingBridgeAsset?.metadata?.category,bytes:window.__WORLDFORGE__?.pendingBridgeAsset?.blob?.size,source:window.__WORLDFORGE__?.pendingBridgeAsset?.metadata?.source}));
 if(received.category!=="grass"||received.bytes<1000)throw new Error("Bridge lost natural asset category or GLB bytes: "+JSON.stringify(received));
 await cartographer.evaluate(()=>window.__WORLDFORGE__.placeAssetAtPoint(0,0,0));
 await cartographer.waitForFunction(()=>window.__WORLDFORGE__?.activeAsset?.root?.metadata?.worldForgeCategory==="grass",null,{timeout:30000});
 const placed=await cartographer.evaluate(()=>({category:window.__WORLDFORGE__?.activeAsset?.root?.metadata?.worldForgeCategory,assetId:window.__WORLDFORGE__?.activeAsset?.root?.metadata?.worldForgeAssetId,meshes:window.__WORLDFORGE__?.activeAsset?.meshes?.length||0,source:window.__WORLDFORGE__?.activeAsset?.root?.metadata?.worldForgeGeneratedAsset}));
 if(placed.category!=="grass"||!placed.assetId||placed.meshes<1)throw new Error("Cartographer did not preserve the natural category on the placed model: "+JSON.stringify(placed));
 if(errors.length)throw new Error("Browser errors: "+errors.join(" | "));
 console.log(JSON.stringify({ok:true,generated,received,placed,modelerReport},null,2));
}catch(error){console.error(error);if(errors.length)console.error("Browser errors:",errors);process.exitCode=1;}
finally{await browser.close();}
