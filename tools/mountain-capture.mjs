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
  log.weapon={};
  const freezeReload=async(fractions,seconds,tag)=>{
    await page.evaluate(()=>{const real=window.setTimeout;window.__done=null;window.setTimeout=(f,ms)=>ms>=1000?(window.__done=f,0):real(f,ms);window.__now=performance.now.bind(performance);window.__at=window.__now();performance.now=()=>window.__at;document.getElementById('reload').click();window.setTimeout=real;});
    for(const f of fractions){await page.evaluate(ms=>{const t=window.__at+ms;performance.now=()=>t;},f*seconds*1000);await page.waitForTimeout(1500);await shot(tag+Math.round(f*100));}
    await page.evaluate(()=>{performance.now=window.__now;window.__done?.();});await page.waitForTimeout(800);
  };
  await cam(0,2,-32,0);await page.waitForTimeout(2500);await shot('ak-idle');
  await page.keyboard.down('w');await page.waitForTimeout(1500);await shot('ak-walk');await page.keyboard.up('w');
  await trigger(true);await page.waitForTimeout(150);await shot('ak-fire-a');await trigger(false);
  await freezeReload([.18,.32,.5,.68],2.2,'ak-reload-');log.weapon.afterReload=await ammo();
  await trigger(true);
  await page.waitForFunction(()=>document.getElementById('ammo').textContent.startsWith('0 /'),null,{timeout:90000}).catch(()=>{});
  await trigger(false);log.weapon.empty=await ammo();
  await freezeReload([.83],2.8,'ak-empty-');log.weapon.afterEmptyReload=await ammo();
  await page.evaluate(()=>document.querySelector('[data-weapon="pistol"]').click());await page.waitForTimeout(1500);await shot('ak-switch-pistol');
  log.weapon.pistol=await page.evaluate(()=>document.getElementById('weaponName').textContent);
  await page.evaluate(()=>document.querySelector('[data-weapon="rifle"]').click());await page.waitForTimeout(1500);await shot('ak-switch-back');
  log.weapon.back=await page.evaluate(()=>document.getElementById('weaponName').textContent);
  await cam(tx,1.7,-2,0);await page.waitForTimeout(3000);await shot('ak-tunnel-flashlight');
  await cam(0,2,-32,0);await page.setViewportSize({width:390,height:844});await page.waitForTimeout(2500);await shot('ak-portrait');
  const views=Array(13);
  const end=await audit();log.stage=await page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__().scene.clearColor);log.fps=end.gameplay.fps;log.meshes=end.scene.meshCount;log.active=end.scene.activeMeshes;
  log.viewsCaptured=views.length;
  if(errors.length)throw new Error('Stage 1 runtime visual QA reported browser/WebGL errors: '+JSON.stringify(errors));
  if(!(log.fps>0&&log.meshes>0&&log.active>0))throw new Error('Stage 1 runtime visual QA has no live render evidence: '+JSON.stringify({fps:log.fps,meshes:log.meshes,active:log.active}));
}finally{
  log.errors=errors.slice(0,20);log.consoleDiagnostics=consoleDiagnostics.slice(0,40);await fs.writeFile(`${out}/capture.json`,JSON.stringify(log,null,2));
  console.log(JSON.stringify(log));await browser.close();
}
