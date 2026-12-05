import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
const out='artifacts/poison-river-visualizer';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
const pageErrors=[];page.on('pageerror',error=>pageErrors.push(String(error?.stack||error)));
try{
 await page.goto(process.env.SOLO_POISON_RIVER_URL||'http://127.0.0.1:4173/engine/v2/poison-river-workbench.html',{waitUntil:'domcontentloaded',timeout:60000});
 await page.waitForFunction(()=>!!window.__POISON_RIVER_PREVIEW__||!!document.querySelector('#error')?.textContent,null,{timeout:90000});
 const report=await page.evaluate(()=>{const p=window.__POISON_RIVER_PREVIEW__;if(!p)return{ready:false,error:document.querySelector('#error')?.textContent||'visualizer did not initialize'};const r=p.result,rect=document.querySelector('#view')?.getBoundingClientRect();return{ready:true,mapId:r.mapId,mapVersion:r.mapVersion,valid:r.valid,meshCount:r.meshCount,terrain:r.geometry?.terrain,forest:r.geometry?.forest,water:r.geometry?.water,sky:r.geometry?.sky,crossings:r.geometry?.crossings,mountainProfile:r.geometry?.mountainProfile,objectives:r.objectives,canvas:{width:rect?.width||0,height:rect?.height||0},sceneMeshes:p.scene.meshes.length,referenceImages:[...document.querySelectorAll('#referencePanel img')].map(i=>({alt:i.alt,loaded:i.complete&&i.naturalWidth>0}))}});
 await writeFile(out+'/report.json',JSON.stringify(report,null,2)+'\n');
 if(!report.ready||report.mapId!=='poison-river'||report.valid!==true)throw new Error('Map layout validation failed: '+JSON.stringify(report));
 if(!(report.canvas.width>=600&&report.canvas.height>=400))throw new Error('Map canvas is not visible: '+JSON.stringify(report.canvas));
 if(!(report.terrain?.visible&&report.terrain?.vertexCount>0))throw new Error('Authored terrain missing: '+JSON.stringify(report.terrain));
 if(!(report.forest?.passed&&report.forest?.treeCount===280))throw new Error('Authored forest validation failed: '+JSON.stringify(report.forest));
 if(!(report.crossings?.allLevelZero&&report.crossings?.bridgeDeckLevelZero&&report.crossings?.bridgeApproachesWalkable))throw new Error('Three level-zero passages validation failed: '+JSON.stringify(report.crossings));
 const m=report.mountainProfile;if(!(m?.leftGorge < -5&&m?.midSaddle < 0&&m?.rightMassif > 15))throw new Error('Mountain profile validation failed: '+JSON.stringify(m));
 if(!(report.sky?.passed||report.sky?.cityV3Atmosphere))throw new Error('Overcast sky missing: '+JSON.stringify(report.sky));
 if(pageErrors.length)throw new Error('Visualizer browser errors: '+pageErrors.join(' | '));
 // A screenshot is intentionally omitted: Chromium's full-page compositor can hang on this WebGL workbench.
 // The browser still opens the actual visualizer and validates its live scene and map geometry.

 console.log('Poison River visualizer inspection passed: '+JSON.stringify(report));
}finally{await browser.close();}