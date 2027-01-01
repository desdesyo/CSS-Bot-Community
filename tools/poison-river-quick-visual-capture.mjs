import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const out='artifacts/poison-river-quick-review';
await fs.rm(out,{recursive:true,force:true});
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:854,height:480},deviceScaleFactor:1});
const pageErrors=[];
page.on('pageerror',error=>pageErrors.push(String(error?.stack||error)));
try{
  const response=await page.goto('http://127.0.0.1:4173/engine/v2/poison-river-workbench.html',{waitUntil:'commit',timeout:30000});
  if(!response?.ok())throw new Error('Workbench HTTP status: '+response?.status());
  await page.waitForFunction(()=>!!window.__POISON_RIVER_PREVIEW__||document.getElementById('error')?.style.display==='block',null,{timeout:45000,polling:100});
  const initial=await page.evaluate(()=>({
    ready:!!window.__POISON_RIVER_PREVIEW__,
    error:document.getElementById('error')?.textContent||null,
    valid:window.__POISON_RIVER_PREVIEW__?.result?.valid??false,
    mapId:window.__POISON_RIVER_PREVIEW__?.result?.mapId??null,
    geometry:window.__POISON_RIVER_PREVIEW__?.result?.geometry??null,
    meshCount:window.__POISON_RIVER_PREVIEW__?.result?.meshCount??0
  }));
  if(!initial.ready||!initial.valid)throw new Error('Quick visual review scene failed validation: '+JSON.stringify(initial));
  const views=[
    {label:'01-map-overview',alpha:-Math.PI/2,beta:1.08,radius:145,target:[0,1.4,0]},
    {label:'02-mountain-profile',alpha:3*Math.PI/4,beta:1.08,radius:52,target:[0,10,0]},
    {label:'03-gorge-and-bridge',alpha:-Math.PI/4,beta:1.08,radius:38,target:[-58,-5,0]},
    {label:'04-toxic-river-midstream',alpha:Math.PI/2,beta:1.16,radius:28,target:[0,-1,0]},
    {label:'05-tunnel-portal',alpha:0,beta:1.2,radius:14,target:[58,2,0]},
    {label:'06-ct-base-and-board',alpha:Math.PI/2,beta:1.1,radius:32,target:[60,1,65]},
    {label:'07-server-interior',alpha:-Math.PI/2,beta:1.2,radius:13,target:[-35,-1,42]},
    {label:'08-laboratory-interior',alpha:0,beta:1.18,radius:13,target:[35,10,-42]}
  ];
  const captures=[];
  for(const view of views){
    await page.evaluate(v=>{
      const camera=window.__POISON_RIVER_PREVIEW__.camera;
      camera.alpha=v.alpha;camera.beta=v.beta;camera.radius=v.radius;camera.target.set(...v.target);
    },view);
    // Avoid waiting on RAF: headless SwiftShader can stall compositor callbacks while the canvas remains readable.
    await page.waitForTimeout(120);
    const dataUrl=await page.evaluate(()=>{
      const canvas=document.querySelector('#view');
      if(!canvas?.toDataURL)throw new Error('Workbench canvas capture unavailable');
      return canvas.toDataURL('image/png');
    });
    const prefix='data:image/png;base64,';
    if(typeof dataUrl!=='string'||!dataUrl.startsWith(prefix))throw new Error('No PNG returned for '+view.label);
    const bytes=Buffer.from(dataUrl.slice(prefix.length),'base64');
    if(bytes.length<4096||bytes[0]!==137||bytes[1]!==80||bytes[2]!==78||bytes[3]!==71)throw new Error('Invalid PNG for '+view.label);
    const file=path.join(out,view.label+'.png');
    await fs.writeFile(file,bytes);
    captures.push({label:view.label,path:file,bytes:bytes.length});
  }
  const report={schema:'poison-river-quick-visual-review-v1',createdAt:new Date().toISOString(),initial,requiredViews:8,capturedViews:captures.length,captures,pageErrors};
  await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report,null,2));
  if(pageErrors.length)throw new Error('Workbench page errors: '+pageErrors.join(' | '));
}finally{await browser.close();}
