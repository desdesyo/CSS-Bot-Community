import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";

const base=process.env.SOLO_BASE_URL||"http://127.0.0.1:4173";
const output="artifacts/ui-audit";
await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true,args:["--no-sandbox","--enable-webgl","--ignore-gpu-blocklist"]});
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
const errors=[];
page.on("pageerror",error=>errors.push(error.message));
page.on("console",message=>{if(message.type()==="error")errors.push(message.text());});
page.on("response",response=>{if(response.status()>=400&&!response.url().endsWith("/favicon.ico"))errors.push("HTTP "+response.status()+" "+response.url());});
try{
 await page.goto(base+"/engine/v2/worldforge-control-project.html",{waitUntil:"domcontentloaded",timeout:45000});
 await page.waitForFunction(()=>Boolean(window.__WORLDFORGE_CONTROL_QA__?.performance),null,{timeout:45000});
 await page.waitForFunction(()=>/FPS:/.test(document.querySelector("#stats")?.textContent||""),null,{timeout:20000});
 await page.waitForTimeout(4500);
 const evidence=await page.evaluate(()=>{
  const project=window.__WORLDFORGE_CONTROL_PROJECT__,qa=window.__WORLDFORGE_CONTROL_QA__,scene=window.__WORLDFORGE_CONTROL_SCENE__;
  return {qa,stats:document.querySelector("#stats")?.textContent||"",state:document.querySelector("#state")?.textContent||"",canvas:{width:document.querySelector("#renderCanvas")?.width,height:document.querySelector("#renderCanvas")?.height},scene:{activeMeshes:scene?.getActiveMeshes?.().length||0,totalVertices:scene?.getTotalVertices?.()||0},categories:project?.assets?.map(asset=>({category:asset.category,vertices:asset.geometry.positions.length/3,triangles:asset.geometry.indices.length/3}))||[]};
 });
 if(!evidence.qa?.passed||!evidence.qa?.performance?.withinBudget)throw new Error("Control landscape QA or mobile geometry budget failed: "+JSON.stringify(evidence.qa));
 const required=["grass","forest-litter","stone","root","branch","moss","lichen","small-vegetation","rubble"];
 for(const category of required)if(!evidence.qa.scatter.categoryCounts[category])throw new Error("Control landscape has no placements for "+category);
 if(evidence.canvas.width<320||evidence.canvas.height<240)throw new Error("Control landscape canvas did not initialize: "+JSON.stringify(evidence.canvas));
 if(!/FPS:/.test(evidence.stats))throw new Error("Live FPS telemetry was not rendered.");
 if(errors.length)throw new Error("Control landscape browser errors: "+errors.join(" | "));
 await page.screenshot({path:output+"/worldforge-control-project-mobile.png",fullPage:true});
 await writeFile(output+"/worldforge-control-project-mobile-qa.json",JSON.stringify({...evidence,browserErrors:errors},null,2));
 console.log(JSON.stringify({ok:true,viewport:{width:390,height:844},...evidence,screenshot:output+"/worldforge-control-project-mobile.png"},null,2));
}catch(error){
 await page.screenshot({path:output+"/worldforge-control-project-failure.png",fullPage:true}).catch(()=>{});
 console.error(error);
 if(errors.length)console.error("Browser errors:",errors);
 process.exitCode=1;
}finally{await browser.close();}
