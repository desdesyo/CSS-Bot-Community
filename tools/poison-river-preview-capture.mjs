import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const out='artifacts/poison-river-preview';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
const consoleErrors=[],pageErrors=[],failedRequests=[];
page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text())});
page.on('pageerror',e=>pageErrors.push(String(e?.stack||e)));
page.on('requestfailed',r=>failedRequests.push({url:r.url(),error:r.failure()?.errorText||'failed'}));
try{
 console.log('Opening Poison River workbench');
 const response=await page.goto('http://127.0.0.1:4173/engine/v2/poison-river-workbench.html',{waitUntil:'commit',timeout:30000});
 console.log('Workbench document committed:',response?.status());
 await page.waitForFunction(()=>!!window.__POISON_RIVER_PREVIEW__||document.getElementById('error')?.style.display==='block',null,{timeout:45000,polling:100});
 console.log('Workbench scene bootstrap completed');
 const boot=await page.evaluate(()=>({ready:!!window.__POISON_RIVER_PREVIEW__,error:document.getElementById('error')?.textContent||null}));
 if(!boot.ready)throw new Error('Poison River workbench failed before scene creation: '+boot.error+'; consoleErrors='+JSON.stringify(consoleErrors)+'; pageErrors='+JSON.stringify(pageErrors));
 await page.waitForTimeout(1800);
 const initial=await page.evaluate(()=>({
  valid:window.__POISON_RIVER_PREVIEW__.result.valid,
  mapId:window.__POISON_RIVER_PREVIEW__.result.mapId,
  mapVersion:window.__POISON_RIVER_PREVIEW__.result.mapVersion,
  missing:window.__POISON_RIVER_PREVIEW__.result.missing,
  geometry:window.__POISON_RIVER_PREVIEW__.result.geometry,
  meshCount:window.__POISON_RIVER_PREVIEW__.result.meshCount,
  renderer:window.__POISON_RIVER_PREVIEW__.engine.webGLVersion,
  canvas:{width:document.querySelector('#view').width,height:document.querySelector('#view').height}
 }));
 const views=[
  {label:'01-top-down',alpha:-Math.PI/2,beta:.035,radius:168,target:[0,1.4,0]},
  {label:'02-overview',alpha:-Math.PI/2,beta:1.08,radius:145,target:[0,1.4,0]},
  {label:'03-bank-left',alpha:-Math.PI/2,beta:1.2,radius:78,target:[18,1,-46]},
  {label:'04-bank-right',alpha:Math.PI/2,beta:1.2,radius:78,target:[46,1,-18]},
  {label:'05-laboratory',alpha:-Math.PI/2,beta:1.05,radius:34,target:[35,8,42]},
  {label:'06-server-room',alpha:Math.PI/2,beta:1.05,radius:34,target:[-35,-3,-42]},
  {label:'07-left-bridge',alpha:0,beta:1.05,radius:25,target:[-50,5.8,50]},
  {label:'08-right-dry-collector',alpha:0,beta:1.05,radius:25,target:[50,7.5,-50]},
  {label:'09-container-jump',alpha:-Math.PI/2,beta:1.05,radius:25,target:[0,0,0]}
 ];
 const captures=[];
 for(const view of views){
  await page.evaluate(v=>{
   const c=window.__POISON_RIVER_PREVIEW__.camera;
   c.alpha=v.alpha;c.beta=v.beta;c.radius=v.radius;c.target.set(...v.target);
  },view);
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const file=path.join(out,view.label+'.png');
  const pngDataUrl=await page.locator('#view').evaluate(canvas=>canvas.toDataURL('image/png'));
  const prefix='data:image/png;base64,';
  if(!pngDataUrl.startsWith(prefix))throw new Error('Workbench canvas did not return a PNG data URL for '+view.label);
  const png=Buffer.from(pngDataUrl.slice(prefix.length),'base64');
  if(png.length<4096||png[0]!==137||png[1]!==80||png[2]!==78||png[3]!==71)throw new Error('Invalid or empty PNG canvas capture for '+view.label+': '+png.length+' bytes');
  await fs.writeFile(file,png);
  captures.push({label:view.label,path:file,bytes:png.length,camera:view});
 }
 const report={schema:'poison-river-visual-review-v2',visualAcceptance:{water:initial.geometry?.water,sky:initial.geometry?.sky,forest:initial.geometry?.forest},createdAt:new Date().toISOString(),branch:process.env.GITHUB_REF_NAME||null,commit:process.env.GITHUB_SHA||null,initial,captures,consoleErrors,pageErrors,failedRequests,gate:initial.valid&&consoleErrors.length===0&&pageErrors.length===0?'captured':'needs-review'};
 await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,2));
 if(!initial.valid)throw new Error('Poison River geometry validator did not pass: '+JSON.stringify(initial));
 if(pageErrors.length)throw new Error('Browser page errors detected.');
}finally{await browser.close();}
