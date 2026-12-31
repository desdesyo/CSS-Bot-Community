// Снимки горы, тоннеля и истока из настоящей игры (Stage 1) и проход тоннеля пешком.
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
const out='docs/poison-river-knowledge/evidence/mountain';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
const errors=[],consoleDiagnostics=[],log={walk:[]};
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
  const views=[
    ['m-overview',[-45,45,-55],[40,12,5]],['top-map',[0,240,-1],[0,0,0]],
    ['trail-t',[-58,-8.2,-118],[-58,-9,-80]],['mid-trail',[0,2.2,-32],[8,1,0]],['forest-west',[-52,3,-50],[-75,3,-20]],
    ['river',[-20,5,-18],[5,-2,2]],['river-low',[-30,1.5,-7],[10,-2,2]],['waterfall',[24,6,-3],[44,8,2]],
    ['fence-south',[-48,-6,-138],[-66,-8,-152]],['gate-ct',[56,14,136],[63,11,152]],['fence-west',[-66,3,30],[-78,2,55]],
    ['cubes',[-6,3,-16],[4,0,3]],['bridge',[-52,3,-20],[-48,0,5]],['tunnel-mouth',[tx,3,-25],[tx,3,-9]],['tunnel-inside',[tx,1.7,-4],[tx,1.6,16]],
  ];
  for(const [name,from,to] of views){
    const dx=to[0]-from[0],dy=to[1]-from[1],dz=to[2]-from[2];
    await page.evaluate(v=>window.__SOLO_SET_QA_CAMERA__(v),{x:from[0],y:from[1],z:from[2],yaw:Math.atan2(dx,dz),pitch:-Math.atan2(dy,Math.hypot(dx,dz))});
    await page.waitForTimeout(1500);
    await page.screenshot({path:`${out}/${name}.jpg`,type:'jpeg',quality:78});
  }
  // проход пешком насквозь в обе стороны
  for(const [name,z0,z1,direction] of [['south-to-north',-18,19.5,'north'],['north-to-south',24,-12.5,'south']]){
    const yaw=direction==='north'?0:Math.PI;
    await page.evaluate(v=>window.__SOLO_SET_QA_CAMERA__(v),{walk:true,x:tx,y:1.72,z:z0,yaw});
    const movement=await page.evaluate(({direction})=>{
      if(typeof window.__SOLO_ADVANCE_QA_PLAYER__!=='function')throw new Error('Deterministic Stage 1 player motor QA hook is unavailable');
      return window.__SOLO_ADVANCE_QA_PLAYER__(direction,10);
    },{direction});
    const p=movement.end,passed=direction==='north'?p.z>=z1:p.z<=z1;
    log.walk.push({name,...movement,passed});
  }
  const end=await audit();log.stage=await page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__().scene.clearColor);log.fps=end.gameplay.fps;log.meshes=end.scene.meshCount;log.active=end.scene.activeMeshes;
  log.viewsCaptured=views.length;
  if(log.walk.length!==2||log.walk.some(item=>!item.passed))throw new Error('Stage 1 tunnel traversal visual QA failed: '+JSON.stringify(log.walk));
  if(errors.length)throw new Error('Stage 1 runtime visual QA reported browser/WebGL errors: '+JSON.stringify(errors));
  if(!(log.fps>0&&log.meshes>0&&log.active>0))throw new Error('Stage 1 runtime visual QA has no live render evidence: '+JSON.stringify({fps:log.fps,meshes:log.meshes,active:log.active}));
}finally{
  log.errors=errors.slice(0,20);log.consoleDiagnostics=consoleDiagnostics.slice(0,40);await fs.writeFile(`${out}/capture.json`,JSON.stringify(log,null,2));
  console.log(JSON.stringify(log));await browser.close();
}
