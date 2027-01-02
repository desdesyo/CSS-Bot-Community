// Temporary: what does a frame cost when looking at the ground? (removed before merge)
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
const out='docs/evidence/pass';await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const context=await browser.newContext({viewport:{width:873,height:393},deviceScaleFactor:2,isMobile:true,hasTouch:true}),page=await context.newPage(),report={errors:[]};
page.on('pageerror',e=>report.errors.push(String(e)));
await page.goto('http://127.0.0.1:4200/engine/v2/index.html?map=poison-river-stage1&qa=1&res=native',{waitUntil:'domcontentloaded',timeout:120000});
await page.waitForFunction(()=>window.__SOLO_SET_QA_CAMERA__&&document.querySelector('#overlay')?.dataset.engineState==='ready',null,{timeout:240000});
const b=await page.locator('#start').boundingBox();await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
await page.waitForTimeout(5000);
report.info=await page.evaluate(()=>{const s=window.BABYLON.EngineStore.LastCreatedScene,e=s.getEngine();return{version:window.BABYLON.Engine.Version,size:[e.getRenderWidth(),e.getRenderHeight()],post:s.postProcesses.map(p=>p.name),shadows:s.lights.map(l=>({name:l.name,enabled:l.isEnabled(),casters:l.getShadowGenerator?.()?.getShadowMap()?.renderList?.length??null})),
  receiving:s.meshes.filter(m=>m.receiveShadows).length,pbr:s.materials.filter(m=>m.getClassName()==='PBRMaterial').map(m=>m.name+':'+(m.maxSimultaneousLights)),standard:s.materials.filter(m=>m.getClassName()==='StandardMaterial').length};});
const views={down:{x:0,y:1,z:-60,pitch:.55,yaw:0},level:{x:0,y:1,z:-60,pitch:.05,yaw:0},sky:{x:0,y:1,z:-60,pitch:-1.2,yaw:0}};
const measure=(frames)=>page.evaluate(async frames=>{
  const s=window.BABYLON.EngineStore.LastCreatedScene,e=s.getEngine(),gl=e._gl,px=new Uint8Array(4);
  const draw=()=>{e.beginFrame();s.render();e.endFrame();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);};
  for(let i=0;i<4;i++)draw();
  const times=[];for(let i=0;i<frames;i++){const t=performance.now();draw();times.push(performance.now()-t);}
  times.sort((a,b)=>a-b);
  return{ms:+times[times.length>>1].toFixed(1),active:s.getActiveMeshes().length,ready:s.isReady()};
},frames);
const variants={
  base:()=>{},
  noFlashlight:s=>s.getLightByName('PR flashlight').setEnabled(false),
  noShadows:s=>{s.shadowsEnabled=false;},
  noFxaa:s=>{for(const p of [...s.activeCamera._postProcesses])if(p)s.activeCamera.detachPostProcess(p);},
  noFillLight:s=>s.lights[2].setEnabled(false),
  unlitPbr:s=>{for(const m of s.materials)if(m.getClassName()==='PBRMaterial')m.unlit=true;},
  noFog:s=>{s.fogEnabled=false;}
};
// Variants are cumulative in this order, so each row shows what the next step adds.
for(const [name,apply] of Object.entries(variants)){
  await page.evaluate(code=>{const s=window.BABYLON.EngineStore.LastCreatedScene;s.getEngine().stopRenderLoop();for(const m of s.materials)m.unfreeze?.();eval('('+code+')')(s);s.markAllMaterialsAsDirty(63);},apply.toString());
  report[name]={};
  for(const [view,camera] of Object.entries(views)){
    await page.evaluate(v=>window.__SOLO_SET_QA_CAMERA__(v),camera);
    await measure(3);await page.waitForTimeout(1500);
    report[name][view]=await measure(12);
    if(view!=='sky'){const url=await page.evaluate(()=>{const s=window.BABYLON.EngineStore.LastCreatedScene,e=s.getEngine();e.beginFrame();s.render();e.endFrame();return e.getRenderingCanvas().toDataURL('image/png');});await writeFile(`${out}/${name}-${view}.png`,Buffer.from(url.split(',')[1],'base64'));}
  }
  await writeFile(`${out}/report.json`,JSON.stringify(report));
}
await browser.close();
