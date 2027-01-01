// Temporary: real-Babylon evidence for the forest fix (removed before merge).
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { planStage1Forest } from '../engine/v2/poison-river-stage1-forest.mjs';
import * as L from '../engine/v2/poison-river-layout.mjs';

const out='docs/evidence/gofuture';
await mkdir(out,{recursive:true});
const plan=planStage1Forest({mobile:true});
// Dense spot of each kind, away from the map edge so the camera stays inside the fence.
const pick=species=>plan.trees.filter(p=>p.species===species&&Math.abs(p.x)<70&&Math.abs(p.z)<140)[0];
const look=(cam,target)=>{const dx=target.x-cam.x,dy=target.y-cam.y,dz=target.z-cam.z;return{...cam,pitch:Math.atan2(-dy,Math.hypot(dx,dz)),yaw:Math.atan2(dx,dz)};};
const near=(p,dist,up,lookUp)=>{const sx=p.x>0?-1:1;return look({x:p.x+sx*dist,y:p.y+up,z:p.z+dist*.4},{x:p.x,y:p.y+lookUp,z:p.z});};
const views={
  overview:look({x:0,y:120,z:-200},{x:0,y:0,z:-30}),
  birch:near(pick('birch'),11,3,4),
  pine:near(pick('pine'),13,3,5),
  spruce:near(pick('spruce'),11,3,4),
  maple:near(pick('maple'),11,3,4),
  rock:near(plan.rocks.find(p=>Math.abs(p.x)<70&&Math.abs(p.z)<140),6,2.5,.6),
  outer:look({x:-68,y:L.walkHeight(-68,20)+9,z:20},{x:-120,y:0,z:35}),
  woods:look({x:50,y:L.walkHeight(50,60)+1.72,z:60},{x:75,y:3,z:100}),
};
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const report={};
for(const [label,port] of [['before',4100],['after',4200]]){
  const context=await browser.newContext({viewport:{width:873,height:393},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  const row=report[label]={errors,views:{}};
  try{
    await page.goto(`http://127.0.0.1:${port}/engine/v2/index.html?map=poison-river-stage1&qa=1`,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.__SOLO_MAP_STATS__&&window.__SOLO_SET_QA_CAMERA__&&window.__SOLO_CAPTURE_QA_SCREENSHOT__&&document.querySelector('#overlay')?.dataset.engineState==='ready',null,{timeout:240000});
    row.babylon=await page.evaluate(()=>window.BABYLON.Engine.Version);
    for(const [name,view] of Object.entries(views)){
      await page.evaluate(v=>window.__SOLO_SET_QA_CAMERA__(v),view);
      await page.waitForTimeout(2500);
      row.views[name]=await page.evaluate(async()=>{
        const scene=window.BABYLON.EngineStore.LastCreatedScene,engine=scene.getEngine();
        const frame=()=>new Promise(done=>scene.onAfterRenderObservable.addOnce(done));
        await frame();const from=engine._drawCalls.current,started=performance.now();
        for(let i=0;i<8;i++)await frame();
        const frameMs=Math.round((performance.now()-started)/8),drawCalls=Math.round((engine._drawCalls.current-from)/8);
        const outer=scene.meshes.filter(m=>m.metadata?.soloSpatialInstances?.kind?.startsWith('outer-forest')).reduce((n,m)=>n+m.thinInstanceCount,0);
        return{triangles:Math.round(scene.getActiveIndices()/3),drawCalls,frameMsSwiftShader:frameMs,outerTrees:outer,activeMeshes:scene.getActiveMeshes().length,
          heapMB:performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):null};
      });
      const data=await page.evaluate(()=>window.__SOLO_CAPTURE_QA_SCREENSHOT__({mimeType:'image/jpeg'}));
      await writeFile(`${out}/${label}-${name}.jpg`,Buffer.from(data.split(',')[1],'base64'));
    }
  }catch(error){row.failure=String(error?.stack||error);}
  await context.close();
  await writeFile(`${out}/report.json`,JSON.stringify(report,null,1));
}
await browser.close();
