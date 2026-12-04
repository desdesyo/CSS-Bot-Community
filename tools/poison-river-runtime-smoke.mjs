import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const root=process.env.POISON_RIVER_RUNTIME_ARTIFACT_DIR||'artifacts/poison-river-runtime-smoke';
const url=process.env.POISON_RIVER_RUNTIME_URL||'http://127.0.0.1:4173/engine/v2/index.html?map=poison-river&capture=1';
await mkdir(root,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader']});
const errors=[];
try{
 const page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1});
 page.on('pageerror',error=>errors.push('page: '+String(error?.stack||error)));
 page.on('console',message=>{if(message.type()==='error'&&!/Failed to load resource/.test(message.text()))errors.push('console: '+message.text());});
 page.on('requestfailed',request=>{const u=new URL(request.url());if(u.hostname==='127.0.0.1'&&!u.pathname.endsWith('/fps-arms-rigged.glb'))errors.push('request: '+request.url()+' '+request.failure()?.errorText);});
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:90000});
 try{await page.waitForFunction(()=>!!window.__SOLO_CAPTURE_API__,null,{timeout:90000});}
 catch(error){
  const diagnostic=await page.evaluate(()=>({title:document.title,body:(document.body?.innerText||'').slice(0,1800),loadState:document.querySelector('#loadState')?.textContent||null,overlay:document.querySelector('#overlay')?.dataset?.engineState||null,api:!!window.__SOLO_CAPTURE_API__,mapStats:window.__SOLO_MAP_STATS__||null,assetStatus:window.__SOLO_BOT_ASSET_STATUS__||null,runtimeAudit:window.__SOLO_RUNTIME_AUDIT__?.()||null,scriptErrors:window.__SOLO_BOOT_ERROR__||null}));
  await page.screenshot({path:join(root,'poison-river-boot-failure.png'),fullPage:false}).catch(()=>{});
  await writeFile(join(root,'boot-diagnostic.json'),JSON.stringify({diagnostic,errors},null,2)+'\\n');
  throw new Error('Poison River runtime did not initialize capture API: '+JSON.stringify({diagnostic,errors,lastError:String(error)}));
 }
 const bootstrap=await page.evaluate(()=>({mapId:window.__SOLO_CAPTURE_API__.mapId(),metrics:window.__SOLO_CAPTURE_API__.metrics()}));
 if(bootstrap.mapId!=='poison-river')throw new Error('Wrong map loaded before bot check: '+JSON.stringify(bootstrap));
 await page.waitForFunction(()=>window.__SOLO_CAPTURE_API__?.metrics?.().bots===11,null,{timeout:210000});
 const before=await page.evaluate(()=>({
  mapId:window.__SOLO_CAPTURE_API__.mapId(),
  mapStats:window.__SOLO_CAPTURE_API__.errors().map,
  metrics:window.__SOLO_CAPTURE_API__.metrics(),
  assets:window.__SOLO_CAPTURE_API__.botAssets(),
  roster:window.__SOLO_CAPTURE_API__.botRoster(),
  navigation:window.__SOLO_CAPTURE_API__.navigationAudit(),
  crossings:window.__SOLO_CAPTURE_API__.crossingAudit()
 }));
 if(before.mapId!=='poison-river')throw new Error('Wrong map loaded: '+before.mapId);
 if(before.roster.length!==11)throw new Error('Expected 11 runtime bots, got '+before.roster.length);
 if(before.assets?.models!==6||!['idle','walk','run'].every(name=>before.assets.animations?.includes(name)))throw new Error('The full rigged soldier/animation set did not load: '+JSON.stringify(before.assets));
 if(!before.mapStats?.valid)throw new Error('Poison River geometry validation failed: '+JSON.stringify(before.mapStats));
 if(before.navigation.length!==11||before.navigation.some(bot=>!bot.spawned||!bot.navigation.reachable))throw new Error('One or more bots cannot route to their authored objective: '+JSON.stringify(before.navigation));
 if(!before.crossings['left-bridge']?.passed||!before.crossings['right-underwater-tunnel']?.passed||!before.crossings['mid-container-jump']?.passed)throw new Error('One or more river crossings are blocked in the playable navigation grid: '+JSON.stringify(before.crossings));
 await page.evaluate(()=>window.__SOLO_CAPTURE_API__.start());
 const jumpTest=await page.evaluate(()=>window.__SOLO_CAPTURE_API__.testJumpTraversal());
 await page.waitForTimeout(9000);
 const jumpTraversal=await page.evaluate(()=>window.__SOLO_CAPTURE_API__.jumpTraversalStatus());
 if(!jumpTraversal?.finished||jumpTraversal.landings<4)throw new Error('Bot failed the live four-platform jump traversal: '+JSON.stringify({jumpTest,jumpTraversal}));
 const after=await page.evaluate(()=>({
  metrics:window.__SOLO_CAPTURE_API__.metrics(),
  roster:window.__SOLO_CAPTURE_API__.botRoster(),
  navigation:window.__SOLO_CAPTURE_API__.navigationAudit(),
  crossings:window.__SOLO_CAPTURE_API__.crossingAudit()
 }));
 const moved=after.roster.filter((bot,i)=>Math.hypot(bot.x-before.roster[i].x,bot.z-before.roster[i].z)>.25).length;
 await page.screenshot({path:join(root,'poison-river-runtime.png'),fullPage:false});
 const report={createdAt:new Date().toISOString(),url,mapId:before.mapId,initial:before,jumpTest,jumpTraversal,after,movedBots:moved,pageErrors:errors};
 await writeFile(join(root,'report.json'),JSON.stringify(report,null,2)+'\n');
 if(moved===0)throw new Error('No bots moved during the live runtime smoke test');
 if(errors.length)throw new Error('Browser errors: '+errors.join('\n'));
 console.log(JSON.stringify(report,null,2));
}finally{await browser.close();}
