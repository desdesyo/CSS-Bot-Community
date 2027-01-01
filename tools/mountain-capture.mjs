// Снимки горы, тоннеля и истока из настоящей игры (Stage 1).
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
const out='docs/poison-river-knowledge/evidence/mountain';await fs.rm(out,{recursive:true,force:true});await fs.mkdir(out,{recursive:true});
async function withTimeout(promise,ms,label){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(label+' timed out after '+ms+'ms')),ms);})]);}finally{clearTimeout(timer);}}
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
const errors=[],consoleDiagnostics=[],log={};
try{
  const page=await browser.newPage({viewport:{width:854,height:480},deviceScaleFactor:1});
  page.setDefaultTimeout(15000);page.setDefaultNavigationTimeout(60000);
  page.on('pageerror',e=>errors.push(String(e?.stack||e)));
  page.on('console',m=>{const entry={type:m.type(),text:m.text().slice(0,600),location:m.location()};if(m.type()==='error')errors.push(entry);else if(/shader|WebGL/i.test(m.text()))consoleDiagnostics.push(entry);});
  await page.goto('http://127.0.0.1:4173/engine/v2/index.html?map=poison-river-stage1&qa=1&assets=skip&bots=off',{waitUntil:'domcontentloaded',timeout:60000});
  try{await page.waitForFunction(()=>['ready','error'].includes(document.getElementById('overlay')?.dataset.engineState),null,{timeout:60000,polling:100});}
  catch(error){const state=await page.evaluate(()=>({engineState:document.getElementById('overlay')?.dataset.engineState||null,loadState:document.getElementById('loadState')?.textContent||null,quality:document.getElementById('quality')?.textContent||null})).catch(()=>null);throw new Error('Stage 1 startup did not reach ready/error within 60s: '+JSON.stringify(state)+'; '+String(error?.message||error));}
  const startup=await page.evaluate(()=>({engineState:document.getElementById('overlay')?.dataset.engineState||null,runtimeReady:!!window.__SOLO_RUNTIME_AUDIT__,botHookReady:!!window.__SOLO_BOT_TEST_HOOK__,loadState:document.getElementById('loadState')?.textContent||null}));
  if(startup.engineState!=='ready'||!startup.runtimeReady||!startup.botHookReady)throw new Error('Stage 1 did not become runtime-ready: '+JSON.stringify(startup));
  await page.locator('#start').click({timeout:15000});
  await page.waitForFunction(()=>window.__SOLO_RUNTIME_AUDIT__?.().gameplay?.started===true,null,{timeout:20000,polling:100});
  await page.waitForTimeout(2500);
  const L=await withTimeout(page.evaluate(async()=>{const L=await import('./poison-river-layout.mjs?v=stage1-mountain-r5');return{tx:L.planToWorld(L.CROSSINGS.tunnel.u,1000).x};}),10000,'Stage 1 layout import');
  const tx=L.tx;const audit=()=>page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__());
  // [имя, откуда, куда] — мировые координаты
  const coreViews=[
    ['01-map-overview',[-45,45,-55],[40,12,5]],['02-map-top',[0,240,-1],[0,0,0]],
    ['03-main-trails',[-58,-8.2,-118],[-8,-1,-30]],['04-forest',[-52,3,-50],[-75,3,-20]],
    ['05-river',[-20,5,-18],[5,-2,2]],['06-waterfall',[24,6,-3],[44,8,2]],
    ['07-tunnel',[tx,3,-25],[tx,1.6,16]],['08-ct-and-buildings',[56,14,136],[20,3,75]]
  ];
  if(coreViews.length!==8)throw new Error('Exactly 8 overview views are required; received '+coreViews.length);
  const focusViewsByName={river:[['focus-river-source',[-30,8,-35],[0,-1,-2]]],forest:[['focus-forest-detail',[-52,3,-50],[-75,3,-20]]],tunnel:[['focus-tunnel-interior',[tx,1.7,-4],[tx,1.6,16]]],waterfall:[['focus-waterfall-detail',[24,6,-3],[44,8,2]]],bridge:[['focus-bridge-detail',[-52,3,-20],[-48,0,5]]],ct:[['focus-ct-entry',[56,14,136],[63,11,152]]]};
  const focusNames=[...new Set((process.env.POISON_RIVER_CAPTURE_FOCUS||'').split(',').map(x=>x.trim()).filter(Boolean))];
  if(focusNames.length>3)throw new Error('At most 3 targeted local capture views may be requested.');
  const focusViews=focusNames.flatMap(name=>focusViewsByName[name]||[]);
  if(focusNames.some(name=>!focusViewsByName[name]))throw new Error('Unknown POISON_RIVER_CAPTURE_FOCUS value: '+focusNames.filter(name=>!focusViewsByName[name]).join(','));
  const views=[...coreViews,...focusViews];
  for(const [name,from,to] of views){
    const dx=to[0]-from[0],dy=to[1]-from[1],dz=to[2]-from[2];
    await withTimeout(page.evaluate(v=>window.__SOLO_SET_QA_CAMERA__(v),{x:from[0],y:from[1],z:from[2],yaw:Math.atan2(dx,dz),pitch:-Math.atan2(dy,Math.hypot(dx,dz))}),10000,'Camera positioning for '+name);
    await page.waitForTimeout(250);
    const dataUrl=await withTimeout(page.evaluate(()=>{
      const canvas=document.getElementById('renderCanvas');
      if(!canvas||canvas.width<2||canvas.height<2)throw new Error('Game render canvas is unavailable.');
      return canvas.toDataURL('image/jpeg',.78);
    }),15000,'Canvas capture '+name);
    const prefix='data:image/jpeg;base64,';
    if(typeof dataUrl!=='string'||!dataUrl.startsWith(prefix))throw new Error('Game canvas JPEG capture unavailable for '+name);
    const bytes=Buffer.from(dataUrl.slice(prefix.length),'base64');
    if(bytes.length<8192||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)throw new Error('Invalid or empty fresh JPEG for '+name);
    await fs.writeFile(`${out}/${name}.jpg`,bytes);
  }
  const end=await audit();log.stage=await page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__().scene.clearColor);log.fps=end.gameplay.fps;log.meshes=end.scene.meshCount;log.active=end.scene.activeMeshes;
  log.viewsCaptured=views.length;log.coreViewsCaptured=coreViews.length;log.focusViewsCaptured=focusViews.length;log.captureMethod='renderCanvas.toDataURL';
  if(errors.length)throw new Error('Stage 1 runtime visual QA reported browser/WebGL errors: '+JSON.stringify(errors));
  if(!(log.fps>0&&log.meshes>0&&log.active>0))throw new Error('Stage 1 runtime visual QA has no live render evidence: '+JSON.stringify({fps:log.fps,meshes:log.meshes,active:log.active}));
}finally{
  log.errors=errors.slice(0,20);log.consoleDiagnostics=consoleDiagnostics.slice(0,40);await fs.writeFile(`${out}/capture.json`,JSON.stringify(log,null,2));
  console.log(JSON.stringify(log));await browser.close();
}
