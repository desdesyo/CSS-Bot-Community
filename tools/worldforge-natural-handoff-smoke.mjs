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
 // Keep the canonical picker class active for the entire test. Exercise the
 // internal authoring handlers through the isolated test page without exposing
 // the hidden authoring drawer or navigating to any legacy editor route.
 await modeler.evaluate(()=>{
  const set=(id,value)=>{const node=document.querySelector("#"+id);if(!node)throw new Error("Missing test control: "+id);node.value=value;node.dispatchEvent(new Event("change",{bubbles:true}));};
  set("modelAssetCategory","grass");set("naturalAssetSeed","71");set("naturalAssetSize","1");
  document.querySelector("#generateNaturalAsset").click();
 });
 if(!(await modeler.evaluate(()=>document.documentElement.classList.contains("picker-only"))))throw new Error("Canonical picker UI was not preserved during the smoke test.");
 await modeler.waitForFunction(()=>!!window.__WORLDFORGE_REFERENCE__?.activeModelRoot,null,{timeout:15000}).catch(async error=>{
  const state=await modeler.evaluate(()=>({category:document.querySelector("#modelAssetCategory")?.value,assetStatus:document.querySelector("#assetLibraryStatus")?.textContent,sculptStatus:document.querySelector("#modelSculptStatus")?.textContent,activeRoot:!!window.__WORLDFORGE_REFERENCE__?.activeModelRoot,drawer:document.querySelector("#toolDrawer")?.className}));
  throw new Error("Natural asset generation did not create an active model: "+JSON.stringify(state)+"; "+error.message);
 });
 const generated=await modeler.evaluate(()=>({category:window.__WORLDFORGE_REFERENCE__?.activeModelRoot?.metadata?.worldForgeCategory,version:window.__WORLDFORGE_REFERENCE__?.activeModelRoot?.metadata?.worldForgeNaturalAssetVersion,status:document.querySelector("#assetLibraryStatus")?.textContent||""}));
 if(generated.category!=="grass"||generated.version!==1)throw new Error("Modeler created an asset with incorrect metadata: "+JSON.stringify(generated));
 await modeler.evaluate(()=>document.querySelector("#sendToCartographer").click());
 await modeler.waitForFunction(()=>document.querySelector("#sendToCartographer")?.textContent.includes("ПЕРЕДАНО КАРТОГРАФУ"),null,{timeout:240000}).catch(async error=>{
  const state=await modeler.evaluate(()=>{const root=window.__WORLDFORGE_REFERENCE__?.activeModelRoot,mesh=root?.getChildMeshes?.(false)?.[0];return{pickerOnly:document.documentElement.classList.contains("picker-only"),buttonText:document.querySelector("#sendToCartographer")?.textContent,buttonDisabled:document.querySelector("#sendToCartographer")?.disabled,visualQaProgress:window.__WORLDFORGE_VISUAL_QA_PROGRESS__||null,status:document.querySelector("#status")?.textContent,assetStatus:document.querySelector("#assetLibraryStatus")?.textContent,sculptStatus:document.querySelector("#modelSculptStatus")?.textContent,activeModelId:window.__WORLDFORGE_REFERENCE__?.activeModelId,rootCategory:root?.metadata?.worldForgeCategory||null,meshCategory:mesh?.metadata?.worldForgeCategory||null,parentCategory:mesh?.parent?.metadata?.worldForgeCategory||null,rootMeshes:root?.getChildMeshes?.(false)?.length||0,exporter:!!window.BABYLON?.GLTF2Export?.GLBAsync};});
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
