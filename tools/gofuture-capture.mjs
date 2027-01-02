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
report.info=await page.evaluate(()=>{const s=window.BABYLON.EngineStore.LastCreatedScene,e=s.getEngine();return{version:window.BABYLON.Engine.Version,size:[e.getRenderWidth(),e.getRenderHeight()],post:s.postProcesses.map(p=>p.name),lights:s.lights.map(l=>({name:l.name,enabled:l.isEnabled(),casters:l.getShadowGenerator?.()?.getShadowMap()?.renderList?.length??null})),
  receiving:s.meshes.filter(m=>m.receiveShadows).length,pbr:s.materials.filter(m=>m.getClassName()==='PBRMaterial').map(m=>m.name+':'+m.maxSimultaneousLights),standard:s.materials.filter(m=>m.getClassName()==='StandardMaterial').length};});
const views={down:{x:0,y:1,z:-60,pitch:.55,yaw:0},level:{x:0,y:1,z:-60,pitch:.05,yaw:0},sky:{x:0,y:1,z:-60,pitch:-1.2,yaw:0}};
const measure=frames=>page.evaluate(async frames=>{
  const s=window.BABYLON.EngineStore.LastCreatedScene,e=s.getEngine(),gl=e._gl,px=new Uint8Array(4);
  const draw=()=>{e.beginFrame();s.render();e.endFrame();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);};
  for(let i=0;i<3;i++)draw();
  const times=[];for(let i=0;i<frames;i++){const t=performance.now();draw();times.push(performance.now()-t);}
  times.sort((a,b)=>a-b);
  return{ms:+times[times.length>>1].toFixed(1),active:s.getActiveMeshes().length};
},frames);
await page.evaluate(()=>window.__SOLO_SET_QA_CAMERA__({x:0,y:1,z:-60,pitch:.55,yaw:0}));
await page.evaluate(()=>{const s=window.BABYLON.EngineStore.LastCreatedScene;s.getEngine().stopRenderLoop();});
await page.waitForTimeout(1000);await measure(3);
report.base=await measure(9);
report.activeByMaterial=await page.evaluate(()=>{const s=window.BABYLON.EngineStore.LastCreatedScene,g={};for(const m of s.getActiveMeshes().data.slice(0,s.getActiveMeshes().length)){const k=(m.material?.name||'none').replace(/[-\s]?\d+$/,'');const e=g[k]||={meshes:0,tris:0};e.meshes++;e.tris+=Math.round(m.getTotalIndices()/3*(m.thinInstanceCount||1));}return Object.entries(g).sort((a,b)=>b[1].meshes-a[1].meshes);});
// Hide one group at a time: the saving is what that group costs.
const groups=['^PR ground grass','^PR ground pebbles','^PR forest understory','^PR forest instanced','^PR outer','^PR forest rock','^PR gate','backdrop|mountain','^PR natural ground|terrain|ground','water','bridge','tank','tunnel','soldier|bot','fence'];
report.hide={};
for(const pattern of groups){
  report.hide[pattern]=await page.evaluate(p=>{const s=window.BABYLON.EngineStore.LastCreatedScene,re=new RegExp(p,'i'),set=s.meshes.filter(m=>m.isVisible&&(re.test(m.name)||re.test(m.material?.name||'')));for(const m of set)m.isVisible=false;window.__hidden=set;return{count:set.length,names:[...new Set(set.map(m=>m.name.replace(/[-\s]?-?\d.*$/,'')))].slice(0,5)};},pattern);
  Object.assign(report.hide[pattern],await measure(7));
  await page.evaluate(()=>{for(const m of window.__hidden)m.isVisible=true;});
  await writeFile(`${out}/report.json`,JSON.stringify(report));
}
await page.evaluate(()=>{const s=window.BABYLON.EngineStore.LastCreatedScene;s.getEngine().setHardwareScalingLevel(s.getEngine().getHardwareScalingLevel()*2);});
report.quarterPixels=await measure(7);
await writeFile(`${out}/report.json`,JSON.stringify(report));
await browser.close();
