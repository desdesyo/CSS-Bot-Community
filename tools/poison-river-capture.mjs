import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const root=process.env.POISON_RIVER_ARTIFACT_DIR||'artifacts/poison-river-visual-audit';
const url=process.env.POISON_RIVER_URL||'http://127.0.0.1:4173/engine/v2/poison-river-workbench.html?capture=1';
await mkdir(root,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader']});
const errors=[];
try{
 const page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1});
 page.on('pageerror',error=>errors.push('page: '+String(error?.stack||error)));
 page.on('console',message=>{if(message.type()==='error')errors.push('console: '+message.text());});
 page.on('requestfailed',request=>errors.push('request: '+request.url()+' '+request.failure()?.errorText));
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:90000});
 try{await page.waitForFunction(()=>!!window.__POISON_RIVER_PREVIEW__,null,{timeout:60000});}catch(error){const diagnostics=await page.evaluate(()=>({error:document.getElementById('error')?.textContent,loading:document.getElementById('loading')?.textContent,body:document.body.innerText}));throw new Error('Workbench initialization failed: '+JSON.stringify({diagnostics,errors}));}
 await page.waitForTimeout(1200);
 const initial=await page.evaluate(()=>({result:window.__POISON_RIVER_PREVIEW__.result,metrics:window.__POISON_RIVER_PREVIEW__.metrics()}));
 const views=['top','perspective','lab','server','bridge','tunnel','forest'];
 const viewMetrics={};
 for(const view of views){
  await page.evaluate(name=>window.__POISON_RIVER_PREVIEW__.setView(name),view);
  await page.waitForTimeout(400);
  await page.locator('#view').screenshot({path:join(root,view+'.png')});
  viewMetrics[view]=await page.evaluate(()=>window.__POISON_RIVER_PREVIEW__.metrics());
 }
 const desktopAudit=await page.evaluate(()=>window.__POISON_RIVER_PREVIEW__.audit());
 const mobile=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 mobile.on('pageerror',error=>errors.push('mobile page: '+String(error?.stack||error)));
 mobile.on('console',message=>{if(message.type()==='error')errors.push('mobile console: '+message.text());});
 await mobile.goto(url,{waitUntil:'domcontentloaded',timeout:90000});
 try{await mobile.waitForFunction(()=>!!window.__POISON_RIVER_PREVIEW__,null,{timeout:60000});}catch(error){const diagnostics=await mobile.evaluate(()=>({error:document.getElementById('error')?.textContent,loading:document.getElementById('loading')?.textContent,body:document.body.innerText}));throw new Error('Mobile workbench initialization failed: '+JSON.stringify({diagnostics,errors}));}
 await mobile.waitForTimeout(700);
 await mobile.evaluate(()=>window.__POISON_RIVER_PREVIEW__.setView('perspective'));
 await mobile.waitForTimeout(400);
 await mobile.locator('#view').screenshot({path:join(root,'mobile-perspective.png')});
 const mobileMetrics=await mobile.evaluate(()=>window.__POISON_RIVER_PREVIEW__.metrics());
 const report={createdAt:new Date().toISOString(),url,desktop:initial.metrics,viewMetrics,desktopAudit,mobile:mobileMetrics,buildResult:{valid:initial.result.valid,meshCount:initial.result.meshCount},screenshots:[...views.map(x=>x+'.png'),'mobile-perspective.png'],pageErrors:errors};
 await writeFile(join(root,'report.json'),JSON.stringify(report,null,2)+'\n');
 if(!initial.result.valid||!desktopAudit.passed||!mobileMetrics.geometry.passed||errors.length)throw new Error('Poison River visual QA failed: '+JSON.stringify({valid:initial.result.valid,desktopAudit,mobileAudit:mobileMetrics.geometry,pageErrors:errors}));
 console.log(JSON.stringify(report,null,2));
}finally{await browser.close();}
