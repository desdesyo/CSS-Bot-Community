import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const root=process.cwd();
const out=join(root,'artifacts/poison-river-runtime');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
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
  await page.locator('#start').click();
  await page.waitForFunction(()=>window.__SOLO_RUNTIME_AUDIT__?.().gameplay?.started===true,null,{timeout:15000});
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
  if(!jumpTraversal?.finished||jumpTraversal.landedPads?.length!==4||jumpTraversal.landedPads.some((pad,index)=>pad!==index)||!jumpTraversal.grounded||jumpTraversal.airborne)throw new Error('Live bot failed to land on all four containers and reach the far bank: '+JSON.stringify({jumpTest,simulatedSteps,jumpTraversal}));
  const tunnelTest=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.testTunnelTraversal());
  let tunnelSteps=0,tunnelTraversal=null;
  for(let batch=0;batch<8;batch++){
    const stepped=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.step(240,.05));
    tunnelSteps+=stepped.advanced;
    tunnelTraversal=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.tunnelTraversalStatus());
    if(tunnelTraversal?.finished)break;
  }
  if(!tunnelTraversal?.finished)throw new Error('Live bot failed to traverse the underwater tunnel ramp: '+JSON.stringify({tunnelTest,tunnelSteps,tunnelTraversal}));
  const fpsSamples=await page.evaluate(async()=>{const samples=[];for(let i=0;i<90;i++){await new Promise(resolve=>requestAnimationFrame(resolve));const a=window.__SOLO_RUNTIME_AUDIT__?.();if(Number.isFinite(a?.gameplay?.fps)&&a.gameplay.fps>0)samples.push(a.gameplay.fps);}const sorted=[...samples].sort((a,b)=>a-b);const percentile=p=>sorted.length?sorted[Math.min(sorted.length-1,Math.floor((sorted.length-1)*p))]:null;return{samples:samples.length,medianFps:percentile(.5),p05Fps:percentile(.05),p95FrameMs:percentile(.95)===null?null:+(1000/percentile(.05)).toFixed(2),medianFrameMs:percentile(.5)===null?null:+(1000/percentile(.5)).toFixed(2)};});
  const after=await page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__());
  if(pageErrors.length)throw new Error('Browser runtime errors: '+pageErrors.join('\\n'));
  await page.screenshot({path:join(out,'poison-river-live-gameplay.png'),fullPage:false});
  const report={createdAt:new Date().toISOString(),url,mapMode:before.runtime.mapMode,botCount:before.runtime.bots.length,initial:before.runtime,jumpTest,simulatedSteps,jumpTraversal,tunnelTest,tunnelSteps,tunnelTraversal,fpsSamples,after,errors:pageErrors};
  await writeFile(join(out,'poison-river-runtime-report.json'),JSON.stringify(report,null,2)+'\\n');
  console.log(JSON.stringify({ok:true,botCount:report.botCount,simulatedSteps,jumpTraversal,tunnelSteps,tunnelTraversal,fpsSamples,report:join(out,'poison-river-runtime-report.json')},null,2));
}catch(error){
  const diagnostic=await page.evaluate(()=>({title:document.title,body:(document.body?.innerText||'').slice(0,1800),loadState:document.querySelector('#loadState')?.textContent||null,mapMode:window.__SOLO_MAP_MODE__||null,runtime:window.__SOLO_RUNTIME_AUDIT__?.()||null})).catch(()=>null);
  await page.screenshot({path:join(out,'poison-river-runtime-failure.png'),fullPage:false}).catch(()=>{});
  await writeFile(join(out,'poison-river-runtime-failure.json'),JSON.stringify({error:String(error?.stack||error),diagnostic,pageErrors},null,2)+'\\n');
  throw error;
}finally{await browser.close();}
