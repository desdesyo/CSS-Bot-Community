import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const out=join(process.cwd(),'artifacts/poison-river-published-game');
await mkdir(out,{recursive:true});
const url=process.env.SOLO_POISON_RIVER_URL||'https://desdesyo.github.io/CSS-Bot-Community/engine/v2/index.html?map=poison-river&qa=1';
const rootUrl='https://desdesyo.github.io/CSS-Bot-Community/';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
const errors=[];
page.on('pageerror',error=>errors.push(String(error?.stack||error)));
try{
  const rootResponse=await page.goto(rootUrl,{waitUntil:'domcontentloaded',timeout:30000});
  if(!rootResponse?.ok())throw new Error('Published Pages root returned HTTP '+rootResponse?.status());
  await page.waitForFunction(()=>location.pathname.endsWith('/engine/v2/index.html')&&new URLSearchParams(location.search).get('map')==='poison-river',null,{timeout:15000});
  const rootEntry=page.url();
  const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
  if(!response?.ok())throw new Error('Published game returned HTTP '+response?.status());
  await page.waitForFunction(()=>!!window.__SOLO_MAP_STATS__&&!!window.__SOLO_RUNTIME_AUDIT__&&!!window.__SOLO_SET_QA_CAMERA__,null,{timeout:180000});
  const state=await page.evaluate(()=>({mapMode:window.__SOLO_MAP_MODE__,mapStats:window.__SOLO_MAP_STATS__,runtime:window.__SOLO_RUNTIME_AUDIT__()}));
  if(state.mapMode!=='poison-river'||state.mapStats?.mapId!=='poison-river-stage1')throw new Error('Published URL did not load the expected active Poison River map: '+JSON.stringify({mapMode:state.mapMode,mapId:state.mapStats?.mapId}));
  const stream=state.mapStats.sourceStream;
  if(!(stream?.source?.y>35&&stream?.outlet?.y>stream?.riverJoin?.y+20&&stream?.drop>12))throw new Error('Published game is missing the mountain source stream/waterfall: '+JSON.stringify(stream));
  const forest=state.mapStats.forest;
  if(!forest?.instanced||forest.treeCount!==460||forest.shrubCount!==160||forest.rockCount!==80||forest.rockColliderCount!==80||forest.style!=='dense-layered-spruce'||!forest.colliders||forest.colliderCount!==forest.treeCount||state.runtime.collision?.stage1ForestColliderCount!==forest.treeCount||state.runtime.collision?.stage1UnpickableNonForestColliderCount!==0)throw new Error('Published game is missing the active Stage 1 forest: '+JSON.stringify(forest));
  const storyProps=state.mapStats.storyProps;
  if(!storyProps?.anchoredToSpawnZones||storyProps.T?.vehicleCount!==1||!storyProps.T?.barrier||!storyProps.T?.evidenceTable||storyProps.CT?.vehicleCount!==1||!storyProps.CT?.operationBoard||storyProps.collisionProxyCount<9)throw new Error('Published game is missing T/CT spawn story props: '+JSON.stringify(storyProps));
  await page.locator('#start').click({timeout:30000});
  await page.waitForFunction(()=>window.__SOLO_RUNTIME_AUDIT__?.()?.gameplay?.started===true,null,{timeout:30000});
  const view=await page.evaluate(()=>{
    const p=window.__SOLO_MAP_STATS__.sourceStream,target={x:(p.source.x+p.riverJoin.x)/2,y:(p.source.y+p.riverJoin.y)/2,z:(p.source.z+p.riverJoin.z)/2};
    const camera={x:p.source.x+15,y:p.source.y+18,z:p.source.z-32},dx=target.x-camera.x,dy=target.y-camera.y,dz=target.z-camera.z;
    window.__SOLO_SET_QA_CAMERA__({...camera,pitch:Math.atan2(-dy,Math.hypot(dx,dz)),yaw:Math.atan2(dx,dz)});
    return{camera,target,source:p.source,outlet:p.outlet,riverJoin:p.riverJoin,drop:p.drop};
  });
  await page.waitForTimeout(900);
  await page.screenshot({path:join(out,'published-poison-river-source-stream.png'),fullPage:false});
  const forestSample=forest.sampleTrees?.[0];
  if(forestSample){await page.evaluate(p=>{const target={x:p.x,y:p.y+4,z:p.z},camera={x:p.x+14,y:p.y+8,z:p.z+14},dx=target.x-camera.x,dy=target.y-camera.y,dz=target.z-camera.z;window.__SOLO_SET_QA_CAMERA__({...camera,pitch:Math.atan2(-dy,Math.hypot(dx,dz)),yaw:Math.atan2(dx,dz)});},forestSample);await page.waitForTimeout(900);await page.screenshot({path:join(out,'published-poison-river-forest.png'),fullPage:false});}
  const rockSample=forest.sampleRocks?.[0];
  if(rockSample){await page.evaluate(p=>{const target={x:p.x,y:p.y+p.scale*.6,z:p.z},camera={x:p.x+8,y:p.y+5,z:p.z+8},dx=target.x-camera.x,dy=target.y-camera.y,dz=target.z-camera.z;window.__SOLO_SET_QA_CAMERA__({...camera,pitch:Math.atan2(-dy,Math.hypot(dx,dz)),yaw:Math.atan2(dx,dz)});},rockSample);await page.waitForTimeout(700);await page.screenshot({path:join(out,'published-poison-river-forest-rocks.png'),fullPage:false});}
  const tStory=storyProps.samplePositions?.T,ctStory=storyProps.samplePositions?.CT,boardStory=storyProps.samplePositions?.board;
  if(tStory){await page.evaluate(p=>{const target={x:p.x,y:p.y+2,z:p.z},camera={x:p.x-12,y:p.y+8,z:p.z+12},dx=target.x-camera.x,dy=target.y-camera.y,dz=target.z-camera.z;window.__SOLO_SET_QA_CAMERA__({...camera,pitch:Math.atan2(-dy,Math.hypot(dx,dz)),yaw:Math.atan2(dx,dz)});},tStory);await page.waitForTimeout(700);await page.screenshot({path:join(out,'published-poison-river-t-spawn-story.png'),fullPage:false});}
  if(ctStory){await page.evaluate(p=>{const target={x:p.x,y:p.y+2,z:p.z},camera={x:p.x+8,y:p.y+8,z:p.z-12},dx=target.x-camera.x,dy=target.y-camera.y,dz=target.z-camera.z;window.__SOLO_SET_QA_CAMERA__({...camera,pitch:Math.atan2(-dy,Math.hypot(dx,dz)),yaw:Math.atan2(dx,dz)});},ctStory);await page.waitForTimeout(700);await page.screenshot({path:join(out,'published-poison-river-ct-spawn-story.png'),fullPage:false});}
  if(boardStory){await page.evaluate(p=>{const target={x:p.x,y:p.y+2,z:p.z},camera={x:p.x+10,y:p.y+8,z:p.z-12},dx=target.x-camera.x,dy=target.y-camera.y,dz=target.z-camera.z;window.__SOLO_SET_QA_CAMERA__({...camera,pitch:Math.atan2(-dy,Math.hypot(dx,dz)),yaw:Math.atan2(dx,dz)});},boardStory);await page.waitForTimeout(700);await page.screenshot({path:join(out,'published-poison-river-ct-operation-board.png'),fullPage:false});}
  if(errors.length)throw new Error('Published game emitted browser errors: '+errors.join('\n'));
  await writeFile(join(out,'published-poison-river-report.json'),JSON.stringify({url,rootUrl,rootEntry,rootStatus:rootResponse.status(),status:response.status(),mapMode:state.mapMode,mapId:state.mapStats.mapId,sourceStream:stream,forest,forestSample,rockSample,storyProps,view,errors},null,2)+'\n');
}catch(error){
  await page.screenshot({path:join(out,'published-poison-river-failure.png'),fullPage:false}).catch(()=>{});
  await writeFile(join(out,'published-poison-river-failure.json'),JSON.stringify({url,error:String(error?.stack||error),errors},null,2)+'\n');
  throw error;
}finally{await browser.close();}
