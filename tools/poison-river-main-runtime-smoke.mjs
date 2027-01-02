import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const root=process.cwd();
const mobileSmoke=process.env.SOLO_POISON_RIVER_MOBILE==='1';
const out=join(root,mobileSmoke?'artifacts/poison-river-runtime-mobile':'artifacts/poison-river-runtime');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage(mobileSmoke
  ?{viewport:{width:844,height:390},deviceScaleFactor:1,isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36'}
  :{viewport:{width:1440,height:900},deviceScaleFactor:1});
const pageErrors=[],consoleErrors=[];
page.on('pageerror',error=>pageErrors.push(String(error?.stack||error)));
page.on('console',message=>{if(message.type()==='error')consoleErrors.push(message.text());});

async function captureRuntimeScreenshot(page,file,mimeType='image/png'){
 const dataUrl=await page.evaluate(async type=>window.__SOLO_CAPTURE_QA_SCREENSHOT__?.({mimeType:type}),mimeType);
 const prefix='data:'+mimeType+';base64,';
 if(typeof dataUrl!=='string'||!dataUrl.startsWith(prefix))throw new Error('Babylon RenderTarget screenshot returned no '+mimeType+' for '+file);
 const bytes=Buffer.from(dataUrl.slice(prefix.length),'base64');
 const valid=mimeType==='image/png'?bytes.length>4096&&bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71:bytes.length>4096&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes[bytes.length-2]===0xff&&bytes[bytes.length-1]===0xd9;
 if(!valid)throw new Error('Babylon RenderTarget returned invalid image bytes for '+file+': '+bytes.length);
 await writeFile(file,bytes);
}

async function runTraversalBatches(page,statusName,maxBatches=4){
 let steps=0,status=null,lastPosition=null,stagnantBatches=0;
 for(let batch=0;batch<maxBatches;batch++){
  const stepped=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.step(240,.05));
  steps+=stepped.advanced;
  const bot=stepped.bots?.[0];
  if(bot&&lastPosition){const moved=Math.hypot(bot.x-lastPosition.x,bot.z-lastPosition.z);stagnantBatches=moved<.05?stagnantBatches+1:0;}
  if(bot)lastPosition={x:bot.x,z:bot.z};
  status=await page.evaluate(name=>window.__SOLO_BOT_TEST_HOOK__[name](),statusName);
  if(status?.finished||stagnantBatches>=2)break;
 }
 return {steps,status,stagnantBatches};
}

async function clickStart(page){
  try{
    await page.waitForFunction(()=>{
      const overlay=document.querySelector('#overlay'),button=document.querySelector('#start');
      if(!overlay||!button||overlay.dataset.engineState!=='ready'||button.disabled)return false;
      const rect=button.getBoundingClientRect(),style=getComputedStyle(button);
      return rect.width>0&&rect.height>0&&style.display!=='none'&&style.visibility!=='hidden';
    },null,{timeout:60000});
  }catch(error){
    const state=await page.evaluate(()=>{
      const overlay=document.querySelector('#overlay'),button=document.querySelector('#start');
      const rect=button?.getBoundingClientRect(),style=button?getComputedStyle(button):null;
      return{engineState:overlay?.dataset.engineState||null,overlayClass:overlay?.className||null,
        loadState:document.querySelector('#loadState')?.textContent||null,
        startExists:!!button,startDisabled:button?.disabled??null,
        startDisplay:style?.display||null,startVisibility:style?.visibility||null,
        startRect:rect?{width:rect.width,height:rect.height}:null};
    }).catch(()=>null);
    throw new Error('START menu did not reach ready state: '+JSON.stringify(state)+'; '+String(error?.message||error));
  }
  const startButton=page.locator('#start');
  const startHit=await startButton.evaluate(el=>{
    const r=el.getBoundingClientRect(),style=getComputedStyle(el);
    const top=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
    return{visible:r.width>0&&r.height>0&&style.display!=='none'&&style.visibility!=='hidden',
      enabled:!el.disabled,hitIsButton:!!top&&(top===el||el.contains(top)),
      topTag:top?.tagName||null,topId:top?.id||null,
      rect:{left:r.left,top:r.top,width:r.width,height:r.height}};
  });
  if(!startHit.visible||!startHit.enabled||!startHit.hitIsButton)throw new Error('START button is not visible, enabled and topmost: '+JSON.stringify(startHit));
  await page.mouse.click(startHit.rect.left+startHit.rect.width/2,startHit.rect.top+startHit.rect.height/2);
}
try{
  const url=process.env.SOLO_POISON_RIVER_URL||'http://127.0.0.1:4173/engine/v2/index.html?map=poison-river-stage1&qa=1';
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>{
    const ready=!!window.__SOLO_RUNTIME_AUDIT__&&!!window.__SOLO_BOT_TEST_HOOK__;
    const failed=document.querySelector('#overlay')?.dataset.engineState==='error';
    return ready||failed;
  },null,{timeout:180000});
  const startup=await page.evaluate(()=>({ready:!!window.__SOLO_RUNTIME_AUDIT__&&!!window.__SOLO_BOT_TEST_HOOK__,engineState:document.querySelector('#overlay')?.dataset.engineState||'',loadState:document.querySelector('#loadState')?.textContent||'',quality:document.querySelector('#quality')?.textContent||''}));
  if(!startup.ready)throw new Error('Poison River engine bootstrap failed: '+JSON.stringify(startup)+'; pageErrors='+pageErrors.join('\\n'));
  let before;try{before=await page.evaluate(()=>({runtime:window.__SOLO_RUNTIME_AUDIT__(),mapStats:window.__SOLO_MAP_STATS__||null}));}catch(error){throw new Error('Runtime audit snapshot failed; pageErrors='+pageErrors.join(' | ')+'; cause='+String(error?.stack||error));}
  if(before.runtime.mapMode!=='poison-river-stage1')throw new Error('Poison River was not selected: '+JSON.stringify(before.runtime.mapMode));
  const claudeStage1=before.mapStats?.mapId==='poison-river-stage1';
   const forest=before.mapStats?.forest||null;
   const storyProps=before.mapStats?.storyProps||null;
  const expectedBotCount=claudeStage1?1:11; // Stage 1 deliberately keeps one hostile test bot until the map stages are complete.
  if(before.runtime.bots.length!==expectedBotCount)throw new Error('Unexpected Poison River bot count: expected '+expectedBotCount+', received '+before.runtime.bots.length);
  if(claudeStage1){
    if(!before.mapStats.ready||!(before.mapStats.meshCount>0)||before.mapStats.terrain!=='PR terrain'||before.mapStats.water!=='PR toxic river')throw new Error('Claude Stage 1 map did not build its terrain and toxic river in the live game: '+JSON.stringify(before.mapStats));
    if(!before.mapStats.spawnAnchors?.T||!before.mapStats.spawnAnchors?.CT||!before.mapStats.objectives?.A||!before.mapStats.objectives?.B||!Array.isArray(before.mapStats.routes)||before.mapStats.routes.length<3)throw new Error('Claude Stage 1 map is missing its authored spawns, objectives or connected routes: '+JSON.stringify(before.mapStats));
    const stream=before.mapStats.sourceStream;
    if(!(stream?.source?.y>22&&stream?.outlet?.y>stream?.riverJoin?.y+9&&stream?.drop>9&&stream?.meshes?.includes('PR mountain source spring pool')&&stream?.meshes?.includes('PR mountain source stream')&&stream?.meshes?.includes('PR mountain source waterfall')&&stream?.renderAudit?.length===3&&stream.renderAudit.every(m=>m.visible&&m.visibility>0&&m.vertices>0&&m.max.y>m.min.y)))throw new Error('The mountain spring is not integrated into the active game scene or does not reach the toxic river: '+JSON.stringify(stream));
    if(!before.runtime.sky?.exists)throw new Error('Poison River atmosphere is missing from the live scene: '+JSON.stringify(before.runtime.sky));
     
     if(!forest?.instanced||!(forest.treeCount>0)||!(forest.shrubCount>0)||!(forest.rockCount>0)||forest.rockColliderCount!==forest.rockCount||forest.style!=='mixed-autumn-forest'||forest.placementClearance?.spawn!==14||forest.placementClearance?.site!==16||!forest.colliders||forest.colliderCount!==forest.treeCount||before.runtime.collision?.stage1UnpickableColliderCount<forest.treeCount||!(forest.renderTotals?.treeInstances>=forest.treeCount*2)||!(forest.renderTotals?.shrubInstances>=forest.shrubCount*3)||!(forest.renderTotals?.rockInstances>=forest.rockCount)||!(forest.renderTotals?.visibleMeshes>0)||!forest.renderAudit?.every(m=>m.visible&&m.instances>0&&m.vertices>0&&m.bounds))throw new Error('Stage 1 forest geometry or collider audit is incomplete: '+JSON.stringify({forest:forest&&{treeCount:forest.treeCount,shrubCount:forest.shrubCount,rockCount:forest.rockCount,renderTotals:forest.renderTotals,renderAudit:forest.renderAudit?.filter(m=>!m.visible||!m.instances||!m.vertices||!m.bounds)},colliderAudit:before.runtime.collision?.stage1UnpickableColliderCount}));
     if(!storyProps?.anchoredToSpawnZones||storyProps.T?.vehicleCount!==1||!storyProps.T?.barrier||!storyProps.T?.evidenceTable||storyProps.CT?.vehicleCount!==1||!storyProps.CT?.operationBoard||storyProps.collisionProxyCount<9)throw new Error('T/CT spawn story props are missing from the active game scene: '+JSON.stringify(storyProps));
  }else{
    if(!before.mapStats?.geometry?.terrain?.visible)throw new Error('Poison River terrain surface is not visible in the live scene: '+JSON.stringify(before.mapStats?.geometry?.terrain));
    if(!before.mapStats?.geometry?.ramps?.passed)throw new Error('Walkable Poison River ramps still appear in the solid collision audit: '+JSON.stringify(before.mapStats?.geometry?.ramps));
    if(!before.mapStats?.geometry?.crossings?.allLevelZero||!before.mapStats?.geometry?.crossings?.bridgeDeckLevelZero||!before.mapStats?.geometry?.crossings?.bridgeApproachesWalkable)throw new Error('The bridge deck/approaches, four MID containers and right tunnel do not share the authored walkable geometry: '+JSON.stringify(before.mapStats?.geometry?.crossings));
    const terrain=before.mapStats?.geometry?.terrainProfile;if(!(terrain?.laboratoryRise>2&&terrain?.laboratoryRise<3&&terrain?.serverGround>0&&terrain?.serverGround<1&&terrain?.smallTunnelBerm>1&&terrain?.smallTunnelBerm<5))throw new Error('Poison River must use a mostly-flat forest floor, 2–3m lab rise and one small tunnel berm: '+JSON.stringify(terrain));
    const fence=before.mapStats?.geometry?.perimeterFence;if(!(fence?.continuousSides===4&&fence?.barbedWire===true&&fence?.chainLink===true&&fence?.gateOpeningWidth===15))throw new Error('Perimeter chain-link fence/barbed wire is missing: '+JSON.stringify(fence));
    if(!before.mapStats?.geometry?.sky?.passed||!before.runtime.sky?.exists)throw new Error('City V3 atmosphere is missing from the live scene: '+JSON.stringify({geometry:before.mapStats?.geometry?.sky,runtime:before.runtime.sky}));
    if(!before.mapStats?.geometry?.forest?.passed||before.mapStats.geometry.forest.treeCount!==280||before.mapStats.geometry.forest.grassCount<1800)throw new Error('Poison River WorldForge forest is incomplete: '+JSON.stringify(before.mapStats?.geometry?.forest));
  }
  await clickStart(page);
  const startedImmediately=await page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__?.()?.gameplay?.started===true);
  if(!startedImmediately)await page.waitForFunction(()=>{const audit=window.__SOLO_RUNTIME_AUDIT__;return typeof audit==='function'&&audit()?.gameplay?.started===true;},null,{polling:100,timeout:30000});
  await page.waitForFunction(()=>{
    const hook=window.__SOLO_BOT_TEST_HOOK__,status=hook?.botWeaponStatus?.();
    return typeof hook?.botWeaponStatus==='function'&&Array.isArray(status)&&status.length>0;
  },null,{polling:100,timeout:20000});
  const botWeaponStatus=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.botWeaponStatus());
  const botWeaponFailures=botWeaponStatus.map(bot=>({id:bot.id,failures:[
    ...(bot.weaponModel!=='ak74-classic-01.glb'?['wrong weapon model']:[]),
    ...(bot.meshCount<2?['weapon mesh count < 2']:[]),
    ...(!bot.rightHand?['right hand node missing']:[]),
    ...(!bot.leftHand?['left hand node missing']:[]),
    ...(!bot.supportHandIK?['support-arm IK did not converge']:[]),
    ...(!(Number.isFinite(bot.handDistance)&&bot.handDistance<.18)?['grip distance >= 0.18m']:[]),
    ...(!(Number.isFinite(bot.supportHandDistance)&&bot.supportHandDistance<.25)?['support-hand distance >= 0.25m']:[]),
    ...(!(Number.isFinite(bot.muzzleDistance)&&bot.muzzleDistance<1.5)?['muzzle distance >= 1.5m']:[]),
    ...(!(bot.muzzleForwardDot>.85)?['muzzle axis is not facing bot forward']:[])
  ],measurements:bot}));
  if(botWeaponFailures.some(bot=>bot.failures.length))throw new Error('Bot AK-74 alignment failed by bot ID: '+JSON.stringify(botWeaponFailures.filter(bot=>bot.failures.length)));
  const hazardStart=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.testPlayerToxicWater());
  // Run the five-second hazard sequence in one browser task. Yielding between
  // seconds lets the independent bot/round loop end the round before the player
  // death handler runs, which turns a valid death into a false-negative smoke.
  const damageSequence=await page.evaluate(()=>{
    const samples=[];
    for(const expectedHp of [88,72,52,28,0]){
      window.__SOLO_BOT_TEST_HOOK__.advancePlayerToxicWater(22,.05);
      const vitals=window.__SOLO_RUNTIME_AUDIT__().player;
      samples.push({hp:vitals.hp,dead:vitals.dead,roundEnding:vitals.roundEnding,healthText:vitals.healthText,exposureSeconds:vitals.poisonExposureSeconds});
    }
    return samples;
  });
  for(let i=0;i<damageSequence.length;i++){
    const expectedHp=[88,72,52,28,0][i],vitals=damageSequence[i],expectedLabel=expectedHp===0?'DEAD':'HP '+expectedHp;
    if(vitals.hp!==expectedHp||vitals.healthText!==expectedLabel)throw new Error('Live toxic-water health/HUD mismatch: expected '+JSON.stringify({hp:expectedHp,healthText:expectedLabel})+', received '+JSON.stringify(vitals));
  }
  const death=damageSequence[4];
  if(!(death.dead||(death.roundEnding&&death.healthText==='DEAD')))throw new Error('Toxic-water lethal tick did not reach player-death or round-end state: '+JSON.stringify(death));
  await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.restorePlayerAfterHazard());
  const exposureReset=await page.evaluate(water=>{
    const hook=window.__SOLO_BOT_TEST_HOOK__,spawn=window.__SOLO_RUNTIME_AUDIT__().camera;
    const setPosition=position=>window.__SOLO_SET_QA_CAMERA__({...position,walk:true});
    setPosition({x:water.position.x,y:water.footY+1.72,z:water.position.z});
    hook.advancePlayerToxicWater(44,.05);
    const beforeExit=window.__SOLO_RUNTIME_AUDIT__().player;
    setPosition(spawn);
    hook.advancePlayerToxicWater(1,.05);
    const afterExit=window.__SOLO_RUNTIME_AUDIT__().player;
    setPosition({x:water.position.x,y:water.footY+1.72,z:water.position.z});
    hook.advancePlayerToxicWater(22,.05);
    const afterReentry=window.__SOLO_RUNTIME_AUDIT__().player;
    hook.restorePlayerAfterHazard();
    return{beforeExit,afterExit,afterReentry};
  },hazardStart);
  if(exposureReset.beforeExit.hp!==72||exposureReset.beforeExit.poisonExposureSeconds<2)throw new Error('Toxic-water exposure did not accumulate before exit: '+JSON.stringify(exposureReset));
  if(exposureReset.afterExit.poisonExposureSeconds!==0||exposureReset.afterExit.hp!==72)throw new Error('Leaving toxic water did not reset exposure without healing: '+JSON.stringify(exposureReset));
  if(exposureReset.afterReentry.hp!==60||exposureReset.afterReentry.poisonExposureSeconds<1)throw new Error('Re-entering toxic water did not restart damage at 12 HP per first second: '+JSON.stringify(exposureReset));
  if(claudeStage1){
    await page.keyboard.press('f');
    await page.waitForTimeout(120);
    const flashlight=await page.evaluate(()=>window.__SOLO_FLASHLIGHT_AUDIT__?.()||null);
    if(!flashlight?.enabled||!(flashlight.intensity>0)||flashlight.includedMeshCount<1||flashlight.tunnelMeshes.length<2)throw new Error('Stage 1 flashlight does not illuminate the authored tunnel surfaces: '+JSON.stringify(flashlight));
    await page.keyboard.press('f');
    await page.waitForTimeout(120);
    const flashlightOff=await page.evaluate(()=>window.__SOLO_FLASHLIGHT_AUDIT__?.()||null);
    if(flashlightOff?.enabled)throw new Error('Stage 1 flashlight did not switch off: '+JSON.stringify(flashlightOff));
    const original=before.runtime.camera;
    const setView=async(camera,file)=>{
      await page.evaluate(view=>window.__SOLO_SET_QA_CAMERA__(view),camera);
      await page.waitForTimeout(500);
      await captureRuntimeScreenshot(page,join(out,file),'image/png');
    };
    const stream=before.mapStats.sourceStream,target={x:(stream.source.x+stream.outlet.x)/2,y:(stream.source.y+stream.outlet.y)/2,z:(stream.source.z+stream.outlet.z)/2};
    const northPosition={x:stream.source.x-24,y:stream.source.y+22,z:stream.source.z-40},northDx=target.x-northPosition.x,northDy=target.y-northPosition.y,northDz=target.z-northPosition.z,northCamera={...northPosition,pitch:Math.atan2(-northDy,Math.hypot(northDx,northDz)),yaw:Math.atan2(northDx,northDz)};
    await setView(northCamera,'poison-river-mountain-source-stream.png');
    const fallTarget={x:(stream.outlet.x+stream.riverJoin.x)/2,y:(stream.outlet.y+stream.riverJoin.y)/2,z:(stream.outlet.z+stream.riverJoin.z)/2};
    const westCamera={x:stream.riverJoin.x-18,y:stream.outlet.y*.48,z:stream.riverJoin.z-9};
    const fallDx=fallTarget.x-westCamera.x,fallDy=fallTarget.y-westCamera.y,fallDz=fallTarget.z-westCamera.z;
    await setView({...westCamera,pitch:Math.atan2(-fallDy,Math.hypot(fallDx,fallDz)),yaw:Math.atan2(fallDx,fallDz)},'poison-river-waterfall-river-join.png');
     const tree=forest.sampleTrees?.[0];
     if(tree){const tx=tree.x,ty=tree.y+4,tz=tree.z,fx=tx+(tx>0?-28:28),fy=tree.y+16,fz=tz+(tz>0?-28:28),dx=tx-fx,dy=ty-fy,dz=tz-fz;await setView({x:fx,y:fy,z:fz,pitch:Math.atan2(-dy,Math.hypot(dx,dz)),yaw:Math.atan2(dx,dz)},'poison-river-forest-overview.png');}
     const rock=forest.sampleRocks?.[0];
     if(rock){const tx=rock.x,ty=rock.y+rock.scale*.6,tz=rock.z,fx=tx+(tx>0?-18:18),fy=ty+10,fz=tz+(tz>0?-18:18),dx=tx-fx,dy=ty-fy,dz=tz-fz;await setView({x:fx,y:fy,z:fz,pitch:Math.atan2(-dy,Math.hypot(dx,dz)),yaw:Math.atan2(dx,dz)},'poison-river-forest-rocks.png');}
     const tStory=storyProps.samplePositions?.T,ctStory=storyProps.samplePositions?.CT,boardStory=storyProps.samplePositions?.board;
     if(tStory){const tx=tStory.x,ty=tStory.y+2,tz=tStory.z,fx=tx-12,fy=ty+8,fz=tz+12,dx=tx-fx,dy=ty-fy,dz=tz-fz;await setView({x:fx,y:fy,z:fz,pitch:Math.atan2(-dy,Math.hypot(dx,dz)),yaw:Math.atan2(dx,dz)},'poison-river-t-spawn-story.png');}
     if(ctStory){const tx=ctStory.x,ty=ctStory.y+2,tz=ctStory.z,fx=tx+8,fy=ty+8,fz=tz-12,dx=tx-fx,dy=ty-fy,dz=tz-fz;await setView({x:fx,y:fy,z:fz,pitch:Math.atan2(-dy,Math.hypot(dx,dz)),yaw:Math.atan2(dx,dz)},'poison-river-ct-spawn-story.png');}
     if(boardStory){const tx=boardStory.x,ty=boardStory.y+2,tz=boardStory.z,fx=tx+10,fy=ty+8,fz=tz-12,dx=tx-fx,dy=ty-fy,dz=tz-fz;await setView({x:fx,y:fy,z:fz,pitch:Math.atan2(-dy,Math.hypot(dx,dz)),yaw:Math.atan2(dx,dz)},'poison-river-ct-operation-board.png');}
    await page.evaluate(view=>window.__SOLO_SET_QA_CAMERA__({...view,walk:true}),{x:original.x,y:original.y,z:original.z,pitch:original.rotation?.x||0,yaw:original.rotation?.y||0});
  }
  const shadowCoordination=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.testWorldIntelligenceShadow());
  const shadowTasks=new Set(shadowCoordination.assignments.map(item=>item.task));
  const shadowTargets=new Set(shadowCoordination.assignments.map(item=>item.target.x.toFixed(2)+":"+item.target.z.toFixed(2)));
  const legacySamples=shadowCoordination.assignments.filter(item=>Number.isFinite(item.legacyNavAlignment));
  shadowCoordination.parity={
    meanDistanceToAssignedTarget:+(shadowCoordination.assignments.reduce((sum,item)=>sum+item.distanceToAssignedTarget,0)/Math.max(1,shadowCoordination.assignments.length)).toFixed(2),
    meanLegacyNavAlignment:legacySamples.length?+(legacySamples.reduce((sum,item)=>sum+item.legacyNavAlignment,0)/legacySamples.length).toFixed(2):null,
    legacyGoalSamples:legacySamples.length
  };
  if(!shadowCoordination.leaderId||shadowCoordination.assignments.length<3||shadowTasks.size<3||shadowTargets.size<3)throw new Error('Live Babylon shadow team coordination did not produce separated leader/role targets: '+JSON.stringify(shadowCoordination));
  const movementStart=await page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__().camera);
  await page.keyboard.down('w');
  let movementDuring=null,movementEnd=movementStart,movementDistance=0;
  const movementDeadline=Date.now()+12000;
  // Headless SwiftShader can render slowly; measure actual in-game displacement instead
  // of assuming that 1.1 seconds of wall time equals 1.1 seconds of simulation time.
  while(Date.now()<movementDeadline&&movementDistance<1){
    await page.waitForTimeout(200);
    movementDuring=await page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__());
    movementEnd=movementDuring.camera;
    movementDistance=Math.hypot(movementEnd.x-movementStart.x,movementEnd.z-movementStart.z);
  }
  await page.keyboard.up('w');
  const movementAudit=await page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__());
  const playerMovementAcceptance={distance:+movementDistance.toFixed(2),start:movementStart,end:movementEnd,inputKeysDuring:movementDuring?.inputKeys||[],lastMoveDuring:movementDuring?.lastMove||null,lastMoveAfter:movementAudit.lastMove};
  if(!movementDuring.inputKeys?.includes('KeyW'))throw new Error('W movement input did not reach the game runtime: '+JSON.stringify(playerMovementAcceptance));
  if(playerMovementAcceptance.distance<.5||!movementDuring.lastMove||Math.hypot(movementDuring.lastMove.actual?.x||0,movementDuring.lastMove.actual?.z||0)<.05||movementDuring.lastMove.blockedX||movementDuring.lastMove.blockedZ)throw new Error('Normal player movement is blocked at the CT spawn: '+JSON.stringify(playerMovementAcceptance));
  await page.keyboard.press('F3'); // keyboard shortcut works even when the optional quick-camera button is hidden
  const cameraBefore=await page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__());
  if(cameraBefore.camera.mode!=='noclip')throw new Error('Free camera did not activate: '+JSON.stringify(cameraBefore.camera));
  await page.keyboard.down('w');await page.keyboard.down('Space');
  await page.waitForTimeout(320);
  await page.keyboard.up('w');await page.keyboard.up('Space');
  const cameraDuring=await page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__());
  const cameraTravel=Math.hypot(cameraDuring.camera.x-cameraBefore.camera.x,cameraDuring.camera.z-cameraBefore.camera.z);
  const cameraRise=cameraDuring.camera.y-cameraBefore.camera.y;
  // A 320 ms input window can yield about 0.5 units of horizontal travel at low CI frame rates; require real movement without assuming a full second of travel.
   if(cameraDuring.camera.mode!=='noclip'||cameraTravel<.35||cameraRise<.7)throw new Error('Noclip did not move freely in horizontal and vertical axes: '+JSON.stringify({cameraBefore:cameraBefore.camera,cameraDuring:cameraDuring.camera,cameraTravel,cameraRise}));
  await page.keyboard.press('F3');
  const cameraAfter=await page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__());
  if(cameraAfter.camera.mode!=='player')throw new Error('Free camera did not return to player collision mode: '+JSON.stringify(cameraAfter.camera));
  const noclipAcceptance={passed:true,cameraTravel:+cameraTravel.toFixed(2),cameraRise:+cameraRise.toFixed(2),returnedToPlayerMode:cameraAfter.camera.mode==='player'};
  // Advance in bounded chunks and poll the live bot after each chunk. A fixed 12-second
  // budget could stop just after the final take-off, even though the traversal is active.
  const bridgeTest=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.testBridgeTraversal());
  if(!(bridgeTest.pathLength>0&&(claudeStage1||bridgeTest.navigation?.bridgeOpenedCells>0)))throw new Error('Bridge A* corridor is missing walkable cells: '+JSON.stringify(bridgeTest));
  const bridgeRun=await runTraversalBatches(page,'bridgeTraversalStatus'),bridgeTraversal=bridgeRun.status;
  if(!bridgeTraversal?.finished)throw new Error('Live bot failed to cross the timber bridge: '+JSON.stringify({bridgeTest,bridgeSteps:bridgeRun.steps,bridgeTraversal,stagnantBatches:bridgeRun.stagnantBatches}));
  const after=await page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__());
  if(pageErrors.length)throw new Error('Browser runtime errors: '+pageErrors.join('\\n'));
  const shaderErrors=consoleErrors.filter(message=>/shader|program link|WebGL.*(?:error|invalid)|GL_INVALID/i.test(message));
  if(shaderErrors.length)throw new Error('Ground/material shader compilation errors: '+shaderErrors.join('\\n'));
  await captureRuntimeScreenshot(page,join(out,'poison-river-live-gameplay.png'),'image/png');
  const ragdollAcceptance=[];
  for(const headshot of [false,true]){
    const death=await page.evaluate(value=>window.__SOLO_BOT_TEST_HOOK__.testBotDeath(value),headshot);
    if(death.hpAfterFirstHit!==40||death.hpAfterLethalHit!==0||death.alive)throw new Error('Bot did not die after exactly 100 cumulative damage: '+JSON.stringify({headshot,death}));
    if(!death.ragdoll)throw new Error('Bot death did not enter ragdoll state after 100 cumulative damage: '+JSON.stringify({headshot,death}));
    const statuses=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.botDeathStatus(4,true));
    const corpse=statuses.find(item=>item.id===death.id);
    if(!corpse||!corpse.asleep||corpse.seconds<.8)throw new Error('Bot ragdoll did not settle: '+JSON.stringify({headshot,death,corpse}));
    ragdollAcceptance.push({headshot,id:death.id,settled:corpse.asleep,simulationSeconds:corpse.seconds});
    await captureRuntimeScreenshot(page,join(out,headshot?'poison-river-bot-headshot-ragdoll.png':'poison-river-bot-ragdoll.png'),'image/png');
    const roundTransition=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.testNextRound());
    await page.waitForFunction(expectedRound=>{const game=window.__SOLO_RUNTIME_AUDIT__?.()?.gameplay;return game?.started===true&&game.round>=expectedRound&&game.roundEnding===false;},roundTransition.expectedRound,{polling:100,timeout:30000});
    await page.waitForFunction(()=>{
      const status=window.__SOLO_BOT_TEST_HOOK__?.botWeaponStatus?.();
      return Array.isArray(status)&&status.length>0&&status.every(bot=>bot.weaponModel==='ak74-classic-01.glb'&&bot.meshCount>=2&&bot.rightHand&&bot.leftHand);
    },null,{polling:100,timeout:20000});
  }
  let sourceStreamView=null;
  if(claudeStage1){
    sourceStreamView=before.mapStats.sourceStream;
  }
  const report={schema:'poison-river-runtime-v5',createdAt:new Date().toISOString(),url,mapMode:before.runtime.mapMode,botCount:before.runtime.bots.length,initial:before.runtime,sourceStreamView,shadowCoordination,playerMovementAcceptance,noclipAcceptance,botWeaponStatus,bridgeTest,bridgeSteps:bridgeRun.steps,bridgeTraversal,ragdollAcceptance,after,hazardStart,damageSequence,errors:pageErrors};
  await writeFile(join(out,'poison-river-runtime-report.json'),JSON.stringify(report,null,2)+'\\n');
  console.log(JSON.stringify({ok:true,botCount:report.botCount,shadowCoordination,playerMovementAcceptance,noclipAcceptance,bridgeSteps:bridgeRun.steps,bridgeTraversal,damageSequence,report:join(out,'poison-river-runtime-report.json')},null,2));
}catch(error){
  const diagnostic=await page.evaluate(errors=>({title:document.title,body:(document.body?.innerText||'').slice(0,1800),loadState:document.querySelector('#loadState')?.textContent||null,mapMode:window.__SOLO_MAP_MODE__||null,runtime:window.__SOLO_RUNTIME_AUDIT__?.()||null,botWeaponStatus:window.__SOLO_BOT_TEST_HOOK__?.botWeaponStatus?.()||null,consoleErrors:errors}),consoleErrors).catch(()=>null);
  await captureRuntimeScreenshot(page,join(out,'poison-river-runtime-failure.png'),'image/png').catch(()=>{});
  await writeFile(join(out,'poison-river-runtime-failure.json'),JSON.stringify({error:String(error?.stack||error),diagnostic,pageErrors},null,2)+'\\n');
  throw error;
}finally{await browser.close();}
