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
  if(!before.mapStats?.geometry?.ramps?.passed||!before.mapStats?.geometry?.sniperPlatforms?.passed||!before.mapStats?.geometry?.sky?.passed||!before.mapStats?.geometry?.jumpCubes?.passed||!before.mapStats?.geometry?.water?.passed||!before.mapStats?.geometry?.tunnelRoof?.passed)throw new Error('Poison River walk-surface/sky/plastic-cube audit failed: '+JSON.stringify(before.mapStats?.geometry));
  await page.locator('#start').click();
  await page.waitForFunction(()=>window.__SOLO_RUNTIME_AUDIT__?.().gameplay?.started===true,null,{timeout:15000});
  const rampChecks=await page.evaluate(()=>window.__SOLO_PLAYER_TEST_HOOK__.testRampTraversal());
  const rampFailures=rampChecks.filter(item=>item.blocked||!item.walkable||item.moved<.15);
  if(rampFailures.length)throw new Error('Player movement blocked on Poison River ramps/platforms: '+JSON.stringify(rampFailures));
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
  const tunnelTest=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.testTunnelTraversal());
  let tunnelSteps=0,tunnelTraversal=null;
  for(let batch=0;batch<8;batch++){
    const stepped=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.step(240,.05));
    tunnelSteps+=stepped.advanced;
    tunnelTraversal=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.tunnelTraversalStatus());
    if(tunnelTraversal?.finished)break;
  }
  if(!tunnelTraversal?.finished)throw new Error('Live bot failed to traverse the underwater tunnel ramp: '+JSON.stringify({tunnelTest,tunnelSteps,tunnelTraversal}));
  const cameraViews=[
    {id:'t-spawn',x:-22,z:-59,tx:-22,tz:-30},
    {id:'west-bank-road',x:-32,z:-48,tx:-42,tz:-28},
    {id:'west-forest-south',x:-69,z:-48,tx:-62,tz:-28},
    {id:'west-forest-ridge',x:-69,z:18,tx:-54,tz:20},
    {id:'west-forest-north',x:-62,z:48,tx:-48,tz:35},
    {id:'laboratory-approach',x:-42,z:43,tx:-42,tz:35},
    {id:'laboratory-interior',x:-42,z:35,tx:-42,tz:29},
    {id:'ruined-west-entrance',x:-48,z:-21,tx:-48,tz:-28},
    {id:'ruined-west-interior',x:-48,z:-28,tx:-42,tz:-28},
    {id:'guard-house-entrance',x:-48,z:11,tx:-48,tz:5},
    {id:'west-sniper-ramp-base',x:-38.85,z:-13.424,tx:-31.75,tz:-12},
    {id:'west-sniper-ramp-mid',x:-35.875,z:-12,tx:-31.75,tz:-12},
    {id:'west-sniper-platform',x:-31.5,z:-12,tx:-28,tz:-12},
    {id:'bridge-west-ramp',x:-13.4,z:-44,tx:0,tz:-44},
    {id:'bridge-deck',x:0,z:-44,tx:13.4,tz:-44},
    {id:'bridge-east-ramp',x:13.4,z:-44,tx:22,tz:-40},
    {id:'jump-west-bank',x:-12.4,z:0,tx:-5.4,tz:-2.5},
    {id:'jump-cube-1',x:-5.4,z:-2.5,tx:-1.8,tz:2.5},
    {id:'jump-cube-2',x:-1.8,z:2.5,tx:1.8,tz:-2.5},
    {id:'jump-cube-3',x:1.8,z:-2.5,tx:5.4,tz:2.5},
    {id:'jump-cube-4',x:5.4,z:2.5,tx:9,tz:0},
    {id:'jump-east-landing',x:9,z:0,tx:15,tz:0},
    {id:'jump-east-bank',x:12.4,z:0,tx:22,tz:0},
    {id:'tunnel-west-ramp',x:-6.5,z:43,tx:0,tz:43},
    {id:'tunnel-interior',x:0,z:43,tx:6.5,tz:43},
    {id:'tunnel-east-ramp',x:6.5,z:43,tx:15,tz:43},
    {id:'server-room-entrance',x:42,z:-28,tx:42,tz:-35},
    {id:'pump-house-entrance',x:48,z:3,tx:48,tz:-3},
    {id:'east-sniper-ramp',x:35.875,z:13,tx:31.75,tz:13},
    {id:'ct-spawn',x:22,z:59,tx:22,tz:40}
  ];
  const offsets=[[0,0],[.45,0],[-.45,0],[0,.45],[0,-.45],[.9,0],[-.9,0],[0,.9],[0,-.9],[.45,.45],[-.45,-.45]];
  await mkdir(join(out,'map-sweep'),{recursive:true});
  const mapSweep=[];
  for(let i=0;i<cameraViews.length;i++){
    const view=cameraViews[i],yaw=Math.atan2(view.tx-view.x,view.tz-view.z);
    let selected=null;
    for(const [ox,oz] of offsets){
      const probe=await page.evaluate(({x,z,yaw,pitch})=>window.__SOLO_PLAYER_TEST_HOOK__.setCameraPose({x,z,yaw,pitch}),{x:view.x+ox,z:view.z+oz,yaw,pitch:.12});
      if(!selected||!probe.blocked)selected={...probe,offset:{x:ox,z:oz}};
      if(!probe.blocked)break;
    }
    await page.waitForTimeout(120);
    const file='view-'+String(i+1).padStart(2,'0')+'-'+view.id+'.png';
    await page.screenshot({path:join(out,'map-sweep',file),fullPage:false});
    mapSweep.push({index:i+1,id:view.id,...selected,screenshot:'map-sweep/'+file});
  }
  await page.evaluate(({x,z,yaw,pitch})=>window.__SOLO_PLAYER_TEST_HOOK__.setCameraPose({x,z,yaw,pitch}),{x:before.runtime.camera.x,z:before.runtime.camera.z,yaw:before.runtime.camera.rotation.y,pitch:before.runtime.camera.rotation.x});
  const after=await page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__());
  if(pageErrors.length)throw new Error('Browser runtime errors: '+pageErrors.join('\\n'));
  await page.screenshot({path:join(out,'poison-river-live-gameplay.png'),fullPage:false});
  const report={createdAt:new Date().toISOString(),url,mapMode:before.runtime.mapMode,botCount:before.runtime.bots.length,initial:before.runtime,mapStats:before.mapStats,rampChecks,jumpTest,simulatedSteps,jumpTraversal,tunnelTest,tunnelSteps,tunnelTraversal,mapSweep,after,errors:pageErrors};
  await writeFile(join(out,'poison-river-runtime-report.json'),JSON.stringify(report,null,2)+'\\n');
  console.log(JSON.stringify({ok:true,botCount:report.botCount,simulatedSteps,jumpTraversal,tunnelSteps,tunnelTraversal,mapSweepViews:mapSweep.length,report:join(out,'poison-river-runtime-report.json')},null,2));
}catch(error){
  const diagnostic=await page.evaluate(()=>({title:document.title,body:(document.body?.innerText||'').slice(0,1800),loadState:document.querySelector('#loadState')?.textContent||null,mapMode:window.__SOLO_MAP_MODE__||null,runtime:window.__SOLO_RUNTIME_AUDIT__?.()||null})).catch(()=>null);
  await page.screenshot({path:join(out,'poison-river-runtime-failure.png'),fullPage:false}).catch(()=>{});
  await writeFile(join(out,'poison-river-runtime-failure.json'),JSON.stringify({error:String(error?.stack||error),diagnostic,pageErrors},null,2)+'\\n');
  throw error;
}finally{await browser.close();}
