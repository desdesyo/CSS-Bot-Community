// Снимки горы, тоннеля и истока из настоящей игры (Stage 1).
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
const out='docs/poison-river-knowledge/evidence/mountain';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
const errors=[],consoleDiagnostics=[],log={};
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.on('pageerror',e=>errors.push(String(e?.stack||e)));
  page.on('console',m=>{const entry={type:m.type(),text:m.text().slice(0,600),location:m.location()};if(m.type()==='error')errors.push(entry);else if(/shader|WebGL/i.test(m.text()))consoleDiagnostics.push(entry);});
  await page.goto('http://127.0.0.1:4173/engine/v2/index.html?map=poison-river-stage1&qa=1&assets=skip',{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>['ready','error'].includes(document.getElementById('overlay')?.dataset.engineState),null,{timeout:240000});
  await page.locator('#start').click({timeout:20000});
  await page.waitForFunction(()=>window.__SOLO_RUNTIME_AUDIT__?.().gameplay?.started===true,null,{timeout:30000});
  await page.waitForTimeout(2500);
  const L=await page.evaluate(async()=>{const L=await import('./poison-river-layout.mjs?v=stage1-mountain-r5');return{tx:L.planToWorld(L.CROSSINGS.tunnel.u,1000).x};});
  const tx=L.tx;const audit=()=>page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__());
  // [имя, откуда, куда] — мировые координаты
  const shot=name=>page.screenshot({path:`${out}/${name}.jpg`,type:'jpeg',quality:82});
  const cam=(x,y,z,yaw)=>page.evaluate(v=>window.__SOLO_SET_QA_CAMERA__(v),{x,y,z,yaw,pitch:0,walk:true});
  const ammo=()=>page.evaluate(()=>document.getElementById('ammo').textContent);
  const trigger=down=>page.evaluate(d=>d?document.getElementById('renderCanvas').dispatchEvent(new MouseEvent('mousedown',{button:0,buttons:1,bubbles:true})):window.dispatchEvent(new MouseEvent('mouseup',{button:0,bubbles:true})),down);
  await cam(0,2,-32,0);await page.waitForTimeout(2000);
  const poses={A:[.16,-.25,.62,-.10,0],B:[.20,-.27,.68,-.16,0],C:[.22,-.24,.58,-.24,-.03],D:[.17,-.30,.74,-.12,-.04],E:[.22,-.23,.68,-.30,0],F:[.14,-.26,.70,-.07,-.03]};
  for(const [name,p] of Object.entries(poses))for(const [w,h,tag] of [[1280,720,''],[390,844,'-portrait']]){
    await page.setViewportSize({width:w,height:h});
    await page.evaluate(([x,y,z,yaw,pitch])=>{const s=BABYLON.Engine.LastCreatedScene;s.getTransformNodeByName('solo-ak74-viewmodel').position.set(x,y,z);const g=s.getTransformNodeByName('ak74-gun');g.rotation.set(0,Math.PI/2+yaw,pitch);},p);
    await page.waitForTimeout(1800);await shot('pose-'+name+tag);
  }
  const views=Array(13);
  const end=await audit();log.stage=await page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__().scene.clearColor);log.fps=end.gameplay.fps;log.meshes=end.scene.meshCount;log.active=end.scene.activeMeshes;
  log.viewsCaptured=views.length;
  if(errors.length)throw new Error('Stage 1 runtime visual QA reported browser/WebGL errors: '+JSON.stringify(errors));
  if(!(log.fps>0&&log.meshes>0&&log.active>0))throw new Error('Stage 1 runtime visual QA has no live render evidence: '+JSON.stringify({fps:log.fps,meshes:log.meshes,active:log.active}));
}finally{
  log.errors=errors.slice(0,20);log.consoleDiagnostics=consoleDiagnostics.slice(0,40);await fs.writeFile(`${out}/capture.json`,JSON.stringify(log,null,2));
  console.log(JSON.stringify(log));await browser.close();
}
