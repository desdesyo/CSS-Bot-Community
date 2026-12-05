import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const root=process.cwd();
const out=join(root,'artifacts/poison-river-runtime');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
// The traversal smoke validates the real menu click and match startup, not Chromium's
// platform-specific pointer-lock implementation. Keep the click genuine; isolate only
// the Pointer Lock API so headless capture cannot retain the click's mouse sequence.
await page.addInitScript(() => {
  const prototype = HTMLCanvasElement.prototype;
  const nativeRequestPointerLock = prototype.requestPointerLock;
  window.__SOLO_POINTER_LOCK_TEST__ = { requests: 0, nativeAvailable: typeof nativeRequestPointerLock === 'function' };
  prototype.requestPointerLock = function () {
    window.__SOLO_POINTER_LOCK_TEST__.requests += 1;
    return Promise.resolve();
  };
});
const pageErrors=[];
page.on('pageerror',error=>pageErrors.push(String(error?.stack||error)));
try{
  const url='http://127.0.0.1:4173/engine/v2/index.html?map=poison-river&qa=1';
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>!!window.__SOLO_RUNTIME_AUDIT__&&!!window.__SOLO_BOT_TEST_HOOK__,null,{timeout:180000});
  const before=await page.evaluate(()=>({runtime:window.__SOLO_RUNTIME_AUDIT__(),mapStats:window.__SOLO_MAP_STATS__||null}));
  if(before.runtime.mapMode!=='poison-river')throw new Error('Poison River was not selected: '+JSON.stringify(before.runtime.mapMode));
  if(before.runtime.bots.length!==11)throw new Error('Expected exactly 11 AI bots: '+before.runtime.bots.length);
  if(!before.mapStats?.geometry?.ramps?.passed)throw new Error('Walkable Poison River ramps still appear in the solid collision audit: '+JSON.stringify(before.mapStats?.geometry?.ramps));
  if(!before.mapStats?.geometry?.sky?.passed||!before.runtime.sky?.exists)throw new Error('Poison River dusk sky is missing from the live scene: '+JSON.stringify({geometry:before.mapStats?.geometry?.sky,runtime:before.runtime.sky}));
  const startButton=page.locator('#start');
  const startHit=await startButton.evaluate(el=>{
    const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,hit=document.elementFromPoint(x,y);
    return {disabled:el.disabled,rect:{x:r.x,y:r.y,width:r.width,height:r.height},hitIsButton:hit===el||el.contains(hit),hitTag:hit?.tagName||null,hitId:hit?.id||null,hitClass:typeof hit?.className==='string'?hit.className:null,engineState:document.querySelector('#overlay')?.dataset.engineState||null};
  });
  if(startHit.disabled||!startHit.hitIsButton)throw new Error('START button is not the real pointer hit-target: '+JSON.stringify(startHit));
  // This remains a genuine Playwright pointer click; only the browser Pointer Lock API
  // is isolated above so the headless test can observe the click's resulting game state.
  await startButton.click({timeout:15000});
  await page.waitForFunction(()=>window.__SOLO_RUNTIME_AUDIT__?.().gameplay?.started===true,null,{timeout:15000});
  const pointerLockTest=await page.evaluate(()=>window.__SOLO_POINTER_LOCK_TEST__);
  if(pointerLockTest?.requests!==1)throw new Error('START did not request desktop pointer lock exactly once: '+JSON.stringify(pointerLockTest));
  const jumpTest=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.testJumpTraversal());
  // Advance in bounded chunks and poll the live bot after each chunk. A fixed 12-second
  // budget could stop just after the final take-off, even though the traversal is active.
  let simulatedSteps=0,jumpTraversal=null;
  for(let batch=0;batch<8;batch++){
    const stepped=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.step(240,.05));
    simulatedSteps+=stepped.advanced;
    jumpTraversal=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.jumpTraversalStatus());
    if(jumpTraversal?.finished)break;
  }
  if(!jumpTraversal?.finished||jumpTraversal.landings<4)throw new Error('Live bot failed to cross the four cubes: '+JSON.stringify({jumpTest,simulatedSteps,jumpTraversal}));
  const collectorTest=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.testCollectorTraversal());
  let collectorSteps=0,collectorTraversal=null;
  for(let batch=0;batch<8;batch++){
    const stepped=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.step(240,.05));
    collectorSteps+=stepped.advanced;
    collectorTraversal=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.collectorTraversalStatus());
    if(collectorTraversal?.finished)break;
  }
  if(!collectorTraversal?.finished)throw new Error('Live bot failed to traverse the dry concrete collector ramp: '+JSON.stringify({collectorTest,collectorSteps,collectorTraversal}));
  const after=await page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__());
  if(pageErrors.length)throw new Error('Browser runtime errors: '+pageErrors.join('\\n'));
  await page.screenshot({path:join(out,'poison-river-live-gameplay.png'),fullPage:false});
  const report={createdAt:new Date().toISOString(),url,mapMode:before.runtime.mapMode,botCount:before.runtime.bots.length,initial:before.runtime,jumpTest,simulatedSteps,jumpTraversal,collectorTest,collectorSteps,collectorTraversal,after,errors:pageErrors};
  await writeFile(join(out,'poison-river-runtime-report.json'),JSON.stringify(report,null,2)+'\\n');
  console.log(JSON.stringify({ok:true,botCount:report.botCount,simulatedSteps,jumpTraversal,collectorSteps,collectorTraversal,report:join(out,'poison-river-runtime-report.json')},null,2));
}catch(error){
  const diagnostic=await page.evaluate(()=>({title:document.title,body:(document.body?.innerText||'').slice(0,1800),loadState:document.querySelector('#loadState')?.textContent||null,mapMode:window.__SOLO_MAP_MODE__||null,runtime:window.__SOLO_RUNTIME_AUDIT__?.()||null})).catch(()=>null);
  await page.screenshot({path:join(out,'poison-river-runtime-failure.png'),fullPage:false}).catch(()=>{});
  await writeFile(join(out,'poison-river-runtime-failure.json'),JSON.stringify({error:String(error?.stack||error),diagnostic,pageErrors},null,2)+'\\n');
  throw error;
}finally{await browser.close();}
