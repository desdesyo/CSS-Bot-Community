import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const out=join(process.cwd(),'artifacts/poison-river-published-game');
await mkdir(out,{recursive:true});
const url=process.env.SOLO_POISON_RIVER_URL||'https://desdesyo.github.io/CSS-Bot-Community/engine/v2/index.html?map=poison-river-stage1&qa=1';
const rootUrl='https://desdesyo.github.io/CSS-Bot-Community/';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
const errors=[];
page.on('pageerror',error=>errors.push(String(error?.stack||error)));
async function capturePublishedScreenshot(page,file){
 const dataUrl=await page.evaluate(()=>window.__SOLO_CAPTURE_QA_SCREENSHOT__?.({mimeType:'image/png'}));
 const prefix='data:image/png;base64,';
 if(typeof dataUrl!=='string'||!dataUrl.startsWith(prefix))throw new Error('Published QA canvas screenshot missing for '+file);
 const bytes=Buffer.from(dataUrl.slice(prefix.length),'base64');
 if(bytes.length<4096||bytes[0]!==137||bytes[1]!==80||bytes[2]!==78||bytes[3]!==71)throw new Error('Published QA canvas screenshot invalid for '+file);
 await writeFile(file,bytes);
}

try{
  const rootResponse=await page.goto(rootUrl,{waitUntil:'domcontentloaded',timeout:30000});
  if(!rootResponse?.ok())throw new Error('Published Pages root returned HTTP '+rootResponse?.status());
  await page.waitForFunction(()=>location.pathname.endsWith('/engine/v2/index.html')&&new URLSearchParams(location.search).get('map')==='poison-river-stage1',null,{timeout:15000});
  const rootEntry=page.url();
  const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
  if(!response?.ok())throw new Error('Published game returned HTTP '+response?.status());
  await page.waitForFunction(()=>!!window.__SOLO_MAP_STATS__&&!!window.__SOLO_RUNTIME_AUDIT__&&!!window.__SOLO_SET_QA_CAMERA__,null,{timeout:180000});
  const state=await page.evaluate(()=>({mapMode:window.__SOLO_MAP_MODE__,mapStats:window.__SOLO_MAP_STATS__,runtime:window.__SOLO_RUNTIME_AUDIT__()}));
  if(state.mapMode!=='poison-river-stage1'||state.mapStats?.mapId!=='poison-river-stage1')throw new Error('Published URL did not load the expected active Poison River map: '+JSON.stringify({mapMode:state.mapMode,mapId:state.mapStats?.mapId}));
  const stream=state.mapStats.sourceStream;
  if(!(stream?.source?.y>22&&stream?.outlet?.y>stream?.riverJoin?.y+9&&stream?.drop>9))throw new Error('Published game is missing the mountain source stream/waterfall: '+JSON.stringify(stream));
  const forest=state.mapStats.forest;
  if(!forest?.instanced||forest.treeCount!==460||forest.shrubCount!==160||forest.rockCount!==80||forest.rockColliderCount!==80||forest.style!=='mixed-autumn-forest'||forest.placementClearance?.spawn!==14||forest.placementClearance?.site!==16||!forest.colliders||forest.colliderCount!==forest.treeCount||state.runtime.collision?.stage1UnpickableColliderCount<forest.treeCount||!(forest.renderTotals?.treeInstances>=forest.treeCount*2)||!(forest.renderTotals?.shrubInstances>=forest.shrubCount*3)||!(forest.renderTotals?.rockInstances>=forest.rockCount)||!(forest.renderTotals?.visibleMeshes>0)||!forest.renderAudit?.every(m=>m.visible&&m.instances>0&&m.vertices>0&&m.bounds))throw new Error('Published game is missing the active Stage 1 forest geometry: '+JSON.stringify(forest));
  const storyProps=state.mapStats.storyProps;
  if(!storyProps?.anchoredToSpawnZones||storyProps.T?.vehicleCount!==1||!storyProps.T?.barrier||!storyProps.T?.evidenceTable||storyProps.CT?.vehicleCount!==1||!storyProps.CT?.operationBoard||storyProps.collisionProxyCount<9)throw new Error('Published game is missing T/CT spawn story props: '+JSON.stringify(storyProps));
  const startBox=await page.locator('#start').boundingBox();
  if(!startBox)throw new Error('Published START button has no visible hitbox');
  await page.mouse.click(startBox.x+startBox.width/2,startBox.y+startBox.height/2);
  await page.waitForFunction(()=>window.__SOLO_RUNTIME_AUDIT__?.()?.gameplay?.started===true,null,{timeout:30000});
  await page.waitForFunction(()=>typeof window.__SOLO_FLASHLIGHT_AUDIT__==='function',null,{timeout:5000});
  const flashlightInitial=await page.evaluate(()=>window.__SOLO_FLASHLIGHT_AUDIT__());
  if(flashlightInitial.enabled){await page.keyboard.press('f');await page.waitForFunction(()=>window.__SOLO_FLASHLIGHT_AUDIT__?.()?.enabled===false,null,{timeout:5000});}
  await page.keyboard.press('f');
  await page.waitForFunction(()=>window.__SOLO_FLASHLIGHT_AUDIT__?.()?.enabled===true,null,{timeout:5000});
  const flashlightOn=await page.evaluate(()=>window.__SOLO_FLASHLIGHT_AUDIT__?.()||null);
  if(!(flashlightOn?.intensity>0)||flashlightOn.tunnelMeshes.length<2)throw new Error('Published flashlight is not wired to the tunnel surfaces: '+JSON.stringify(flashlightOn));
  const flashlightButton=await page.locator('#flashlightButton').boundingBox();
  if(!flashlightButton)throw new Error('Published flashlight touch button is missing');
  // While the game holds pointer lock, mouse clicks land on the canvas; the on-screen button is for touch.
  await page.evaluate(()=>document.exitPointerLock?.());
  await page.waitForFunction(()=>!document.pointerLockElement,null,{timeout:5000});
  await page.mouse.click(flashlightButton.x+flashlightButton.width/2,flashlightButton.y+flashlightButton.height/2);
  await page.waitForFunction(()=>window.__SOLO_FLASHLIGHT_AUDIT__?.()?.enabled===false,null,{timeout:5000});
  await page.waitForFunction(()=>{
    const status=window.__SOLO_BOT_TEST_HOOK__?.botWeaponStatus?.();
    return Array.isArray(status)&&status.length>0&&status.every(bot=>bot.weaponModel==='ak74-classic-01.glb'&&bot.meshCount>=2&&bot.rightHand&&bot.leftHand&&Number.isFinite(bot.handDistance)&&bot.handDistance<.25&&Number.isFinite(bot.muzzleDistance)&&bot.muzzleDistance<1.5&&bot.muzzleForwardDot>.85);
  },null,{polling:100,timeout:30000});
  const botWeaponStatus=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.botWeaponStatus());
  await capturePublishedScreenshot(page,join(out,'published-poison-river-bot-ak74.png'));
  const ragdollAcceptance=[];
  for(const headshot of [false,true]){
    const death=await page.evaluate(value=>window.__SOLO_BOT_TEST_HOOK__.testBotDeath(value),headshot);
    if(!death.ragdoll)throw new Error('Published bot did not enter ragdoll state: '+JSON.stringify({headshot,death}));
    const statuses=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.botDeathStatus(4,true));
    const corpse=statuses.find(item=>item.id===death.id);
    if(!corpse||!corpse.asleep||corpse.seconds<.8)throw new Error('Published bot ragdoll did not settle: '+JSON.stringify({headshot,death,corpse}));
    ragdollAcceptance.push({headshot,id:death.id,settled:corpse.asleep,simulationSeconds:corpse.seconds});
    await capturePublishedScreenshot(page,join(out,headshot?'published-poison-river-headshot-ragdoll.png':'published-poison-river-ragdoll.png'));
    await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.testNextRound());
    await page.waitForFunction(()=>window.__SOLO_RUNTIME_AUDIT__?.()?.gameplay?.started===true,null,{polling:100,timeout:30000});
    await page.waitForFunction(()=>{
      const status=window.__SOLO_BOT_TEST_HOOK__?.botWeaponStatus?.();
      return Array.isArray(status)&&status.length>0&&status.every(bot=>bot.weaponModel==='ak74-classic-01.glb'&&bot.meshCount>=2&&bot.rightHand&&bot.leftHand);
    },null,{polling:100,timeout:20000});
  }
  const view=await page.evaluate(()=>{
    const p=window.__SOLO_MAP_STATS__.sourceStream,target={x:(p.source.x+p.riverJoin.x)/2,y:(p.source.y+p.riverJoin.y)/2,z:(p.source.z+p.riverJoin.z)/2};
    const camera={x:p.source.x-24,y:p.source.y+22,z:p.source.z-40},dx=target.x-camera.x,dy=target.y-camera.y,dz=target.z-camera.z;
    window.__SOLO_SET_QA_CAMERA__({...camera,pitch:Math.atan2(-dy,Math.hypot(dx,dz)),yaw:Math.atan2(dx,dz)});
    return{camera,target,source:p.source,outlet:p.outlet,riverJoin:p.riverJoin,drop:p.drop};
  });
  await page.waitForTimeout(900);
  await capturePublishedScreenshot(page,join(out,'published-poison-river-source-stream.png'));
  const forestSample=forest.sampleTrees?.[0];
  if(forestSample){await page.evaluate(p=>{const target={x:p.x,y:p.y+4,z:p.z},camera={x:p.x+(p.x>0?-28:28),y:p.y+16,z:p.z+(p.z>0?-28:28)},dx=target.x-camera.x,dy=target.y-camera.y,dz=target.z-camera.z;window.__SOLO_SET_QA_CAMERA__({...camera,pitch:Math.atan2(-dy,Math.hypot(dx,dz)),yaw:Math.atan2(dx,dz)});},forestSample);await page.waitForTimeout(900);await capturePublishedScreenshot(page,join(out,'published-poison-river-forest.png'));}
  const rockSample=forest.sampleRocks?.[0];
  if(rockSample){await page.evaluate(p=>{const target={x:p.x,y:p.y+p.scale*.6,z:p.z},camera={x:p.x+(p.x>0?-18:18),y:p.y+10,z:p.z+(p.z>0?-18:18)},dx=target.x-camera.x,dy=target.y-camera.y,dz=target.z-camera.z;window.__SOLO_SET_QA_CAMERA__({...camera,pitch:Math.atan2(-dy,Math.hypot(dx,dz)),yaw:Math.atan2(dx,dz)});},rockSample);await page.waitForTimeout(700);await capturePublishedScreenshot(page,join(out,'published-poison-river-forest-rocks.png'));}
  const tStory=storyProps.samplePositions?.T,ctStory=storyProps.samplePositions?.CT,boardStory=storyProps.samplePositions?.board;
  if(tStory){await page.evaluate(p=>{const target={x:p.x,y:p.y+2,z:p.z},camera={x:p.x-12,y:p.y+8,z:p.z+12},dx=target.x-camera.x,dy=target.y-camera.y,dz=target.z-camera.z;window.__SOLO_SET_QA_CAMERA__({...camera,pitch:Math.atan2(-dy,Math.hypot(dx,dz)),yaw:Math.atan2(dx,dz)});},tStory);await page.waitForTimeout(700);await capturePublishedScreenshot(page,join(out,'published-poison-river-t-spawn-story.png'));}
  if(ctStory){await page.evaluate(p=>{const target={x:p.x,y:p.y+2,z:p.z},camera={x:p.x+8,y:p.y+8,z:p.z-12},dx=target.x-camera.x,dy=target.y-camera.y,dz=target.z-camera.z;window.__SOLO_SET_QA_CAMERA__({...camera,pitch:Math.atan2(-dy,Math.hypot(dx,dz)),yaw:Math.atan2(dx,dz)});},ctStory);await page.waitForTimeout(700);await capturePublishedScreenshot(page,join(out,'published-poison-river-ct-spawn-story.png'));}
  if(boardStory){await page.evaluate(p=>{const target={x:p.x,y:p.y+2,z:p.z},camera={x:p.x+10,y:p.y+8,z:p.z-12},dx=target.x-camera.x,dy=target.y-camera.y,dz=target.z-camera.z;window.__SOLO_SET_QA_CAMERA__({...camera,pitch:Math.atan2(-dy,Math.hypot(dx,dz)),yaw:Math.atan2(dx,dz)});},boardStory);await page.waitForTimeout(700);await capturePublishedScreenshot(page,join(out,'published-poison-river-ct-operation-board.png'));}
  if(errors.length)throw new Error('Published game emitted browser errors: '+errors.join('\n'));
  await writeFile(join(out,'published-poison-river-report.json'),JSON.stringify({url,rootUrl,rootEntry,rootStatus:rootResponse.status(),status:response.status(),mapMode:state.mapMode,mapId:state.mapStats.mapId,sourceStream:stream,forest,forestSample,rockSample,storyProps,botWeaponStatus,ragdollAcceptance,view,errors},null,2)+'\n');
}catch(error){
  await capturePublishedScreenshot(page,join(out,'published-poison-river-failure.png')).catch(()=>{});
  await writeFile(join(out,'published-poison-river-failure.json'),JSON.stringify({url,error:String(error?.stack||error),errors},null,2)+'\n');
  throw error;
}finally{await browser.close();}
