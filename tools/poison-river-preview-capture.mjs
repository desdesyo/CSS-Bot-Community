import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const out='artifacts/poison-river-preview';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:854,height:480},deviceScaleFactor:1});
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
 await page.evaluate(()=>{const reflection=window.__POISON_RIVER_PREVIEW__?.scene?.textures?.find(texture=>texture.name==='PR live river surface reflection');if(reflection)reflection.refreshRate=0;});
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
  {label:'01-map-top-down',alpha:-Math.PI/2,beta:.035,radius:168,target:[0,1.4,0]},
  {label:'02-map-overview',alpha:-Math.PI/2,beta:1.08,radius:145,target:[0,1.4,0]},
  {label:'03-left-gorge-under-bridge',alpha:-Math.PI/4,beta:1.08,radius:38,target:[-58,-5,0]},
  {label:'04-mid-low-saddle',alpha:Math.PI/4,beta:1.08,radius:34,target:[0,-4,0]},
  {label:'05-right-high-massif',alpha:-3*Math.PI/4,beta:1.08,radius:46,target:[78,18,0]},
  {label:'06-mountain-profile-overview',alpha:3*Math.PI/4,beta:1.08,radius:52,target:[0,10,0]},
  {label:'07-server-approach',alpha:-Math.PI/2,beta:1.12,radius:28,target:[-35,-2,42]},
  {label:'08-server-exterior',alpha:Math.PI/2,beta:1.02,radius:24,target:[-35,-3,42]},
  {label:'09-server-interior',alpha:-Math.PI/2,beta:1.2,radius:13,target:[-35,-1,42]},
  {label:'10-server-racks',alpha:0,beta:1.22,radius:10,target:[-35,-1,42]},
  {label:'11-ct-base-overview',alpha:Math.PI/2,beta:1.1,radius:32,target:[60,1,65]},
  {label:'12-ct-swat-vehicles',alpha:0,beta:1.15,radius:18,target:[68,1,62]},
  {label:'13-ct-operation-board',alpha:-Math.PI/2,beta:1.2,radius:13,target:[78,1,52]},
  {label:'14-ct-to-a-long-tunnel-route',alpha:Math.PI/2,beta:1.0,radius:46,target:[58,2,28]},
  {label:'15-right-tunnel-north-approach',alpha:Math.PI,beta:1.08,radius:24,target:[58,2,18]},
  {label:'16-right-tunnel-portal-and-interior',alpha:0,beta:1.2,radius:14,target:[58,2,0]},
  {label:'17-right-tunnel-south-exit',alpha:0,beta:1.08,radius:24,target:[58,2,-18]},
  {label:'18-left-bridge-north-approach',alpha:-Math.PI/2,beta:1.18,radius:24,target:[-58,0,18]},
  {label:'19-left-bridge-deck-over-gorge',alpha:Math.PI/2,beta:1.18,radius:18,target:[-58,0,0]},
  {label:'20-left-bridge-south-exit',alpha:Math.PI/2,beta:1.18,radius:24,target:[-58,0,-18]},
  {label:'21-toxic-river-upstream',alpha:-Math.PI/2,beta:1.16,radius:30,target:[0,-1,55]},
  {label:'22-toxic-river-midstream',alpha:Math.PI/2,beta:1.16,radius:28,target:[0,-1,0]},
  {label:'23-toxic-river-downstream',alpha:-Math.PI/2,beta:1.12,radius:30,target:[0,-1,-55]},
  {label:'24-four-chemical-cube-mid-crossing',alpha:Math.PI/2,beta:1.12,radius:17,target:[0,0,0]},
  {label:'25-t-base-overview',alpha:-Math.PI/2,beta:1.1,radius:30,target:[-60,1,-70]},
  {label:'26-t-equipment-table',alpha:0,beta:1.2,radius:12,target:[-79,2,-82]},
  {label:'27-t-to-a-slope',alpha:-Math.PI/2,beta:1.08,radius:44,target:[-12,5,-34]},
  {label:'28-laboratory-approach',alpha:Math.PI/2,beta:1.08,radius:28,target:[35,8,-42]},
  {label:'29-laboratory-exterior',alpha:-Math.PI/2,beta:1.02,radius:24,target:[35,8,-42]},
  {label:'30-laboratory-interior',alpha:0,beta:1.18,radius:13,target:[35,10,-42]}
 ];
 async function capturePreviewPng(file){
  const dataUrl=await page.evaluate(async()=>{
   const preview=window.__POISON_RIVER_PREVIEW__,capture=window.BABYLON?.Tools?.CreateScreenshotUsingRenderTargetAsync;
   if(!preview?.engine||!preview?.camera||typeof capture!=='function')throw new Error('Workbench Babylon RenderTarget capture API is unavailable');
   return Promise.race([capture(preview.engine,preview.camera,{width:960,height:540},'image/png'),new Promise((_,reject)=>setTimeout(()=>reject(new Error('Workbench RenderTarget screenshot timed out after 30000ms')),30000))]);
  });
  const prefix='data:image/png;base64,';
  if(typeof dataUrl!=='string'||!dataUrl.startsWith(prefix))throw new Error('Workbench RenderTarget returned no PNG for '+file);
  const bytes=Buffer.from(dataUrl.slice(prefix.length),'base64');
  if(bytes.length<4096||bytes[0]!==137||bytes[1]!==80||bytes[2]!==78||bytes[3]!==71)throw new Error('Workbench RenderTarget returned invalid PNG for '+file+': '+bytes.length);
  await fs.writeFile(file,bytes);
  return bytes.length;
 }
 const captures=[];
 for(const view of views){
  await page.evaluate(v=>{
   const c=window.__POISON_RIVER_PREVIEW__.camera;
   c.alpha=v.alpha;c.beta=v.beta;c.radius=v.radius;c.target.set(...v.target);
  },view);
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const file=path.join(out,view.label+'.png');
  const bytes=await capturePreviewPng(file);
  captures.push({label:view.label,path:file,bytes,camera:view});
  console.log('Captured '+captures.length+'/'+views.length+': '+view.label+' ('+bytes+' bytes)');
 }
 const report={schema:'poison-river-visual-review-v3',structuralAudit:{water:initial.geometry?.water,sky:initial.geometry?.sky,forest:initial.geometry?.forest,terrain:initial.geometry?.terrain},visualAcceptance:{status:'pending-human-review',requiredViews:30,capturedViews:captures.length,automatedCapturesDoNotReplaceUser30CameraReport:true},createdAt:new Date().toISOString(),branch:process.env.GITHUB_REF_NAME||null,commit:process.env.GITHUB_SHA||null,initial,captures,consoleErrors,pageErrors,failedRequests,gate:initial.valid&&consoleErrors.length===0&&pageErrors.length===0?'captured-review-required':'needs-review'};
 await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,2));
 if(!initial.valid)throw new Error('Poison River geometry validator did not pass: '+JSON.stringify(initial));
 if(pageErrors.length)throw new Error('Browser page errors detected.');
}finally{await browser.close();}
