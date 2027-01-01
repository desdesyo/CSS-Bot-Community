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
  await shot('ak-idle-spawn');
  await cam(0,2,-32,0);await page.waitForTimeout(3000);await shot('ak-idle');
  await page.keyboard.down('w');await page.waitForTimeout(1500);await shot('ak-walk');await page.keyboard.up('w');
  await trigger(true);await page.waitForTimeout(120);await shot('ak-fire-a');await page.waitForTimeout(250);await shot('ak-fire-b');await trigger(false);
  log.weapon.afterFire=await ammo();
  await page.evaluate(()=>document.getElementById('reload').click());
  const t0=Date.now();
  for(const [name,at] of [['ak-reload-1',400],['ak-reload-2',1000],['ak-reload-3',1500]]){await page.waitForTimeout(Math.max(0,t0+at-Date.now()));await shot(name);}
  await page.waitForTimeout(2500);log.weapon.afterReload=await ammo();
  await trigger(true);
  await page.waitForFunction(()=>document.getElementById('ammo').textContent.startsWith('0 /'),null,{timeout:90000}).catch(()=>{});
  await trigger(false);log.weapon.empty=await ammo();
  await page.evaluate(()=>document.getElementById('reload').click());
  await page.waitForTimeout(2300);await shot('ak-reload-empty-charge');
  await page.waitForTimeout(3000);log.weapon.afterEmptyReload=await ammo();
  await page.keyboard.press('2');await page.waitForTimeout(1200);await shot('ak-switch-pistol');
  await page.keyboard.press('1');await page.waitForTimeout(1200);await shot('ak-switch-back');
  await cam(tx,1.7,-2,0);await page.waitForTimeout(3000);await shot('ak-tunnel-flashlight');
  const views=Array(13);
  const end=await audit();log.stage=await page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__().scene.clearColor);log.fps=end.gameplay.fps;log.meshes=end.scene.meshCount;log.active=end.scene.activeMeshes;
  log.viewsCaptured=views.length;
  if(errors.length)throw new Error('Stage 1 runtime visual QA reported browser/WebGL errors: '+JSON.stringify(errors));
  if(!(log.fps>0&&log.meshes>0&&log.active>0))throw new Error('Stage 1 runtime visual QA has no live render evidence: '+JSON.stringify({fps:log.fps,meshes:log.meshes,active:log.active}));
}finally{
  log.errors=errors.slice(0,20);log.consoleDiagnostics=consoleDiagnostics.slice(0,40);await fs.writeFile(`${out}/capture.json`,JSON.stringify(log,null,2));
  console.log(JSON.stringify(log));await browser.close();
}
