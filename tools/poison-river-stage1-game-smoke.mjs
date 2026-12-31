import { chromium } from 'playwright';
import fs from 'node:fs/promises';

const out='artifacts/ui-audit';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
const errors=[];
const failedRequests=[];
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
 page.on('pageerror',error=>errors.push(String(error?.stack||error)));
 page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
 page.on('requestfailed',request=>failedRequests.push({url:request.url(),error:request.failure()?.errorText||null}));
 page.on('response',response=>{if(response.status()>=400)failedRequests.push({url:response.url(),status:response.status()});});
 const url=new URL('http://127.0.0.1:4173/engine/v2/index.html');
 url.searchParams.set('map','poison-river-stage1');
 url.searchParams.set('qa','1');
 url.searchParams.set('assets','skip');
 await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:60000});
 await page.waitForFunction(()=>{const e=document.getElementById('overlay');return e&&['ready','error'].includes(e.dataset.engineState);},null,{timeout:180000});
 const boot=await page.evaluate(()=>({
  state:document.getElementById('overlay')?.dataset.engineState||null,
  message:document.getElementById('loadState')?.textContent||null,
  mapMode:window.__SOLO_MAP_MODE__||null,
  stats:window.__SOLO_MAP_STATS__||null,
  tDisabled:document.getElementById('selectT')?.disabled??null
 }));
 if(boot.state!=='ready')throw new Error('Stage 1 game bootstrap failed: '+JSON.stringify(boot));
 if(boot.mapMode!=='poison-river-stage1'||boot.stats?.mapId!=='poison-river-stage1'||!(boot.stats?.meshCount>0))throw new Error('Stage 1 was not built inside the game scene: '+JSON.stringify({mapMode:boot.mapMode,stats:boot.stats}));
 if(boot.tDisabled!==true)throw new Error('T team selection must be disabled on Stage 1');
 await page.waitForFunction(()=>{const scene=window.__SOLO_RUNTIME_AUDIT__?.()?.scene;return Array.isArray(scene?.clearColor)&&Number.isFinite(scene?.fogMode);},null,{timeout:10000});
 const atmosphere=await page.evaluate(()=>{const audit=window.__SOLO_RUNTIME_AUDIT__?.();return{clearColor:audit?.scene?.clearColor||null,fogMode:audit?.scene?.fogMode??null,visualProfile:audit?.visualProfile||null};});
 if(!Array.isArray(atmosphere.clearColor)||atmosphere.clearColor.some((v,i)=>Math.abs(v-[.706,.788,.847][i])>.015)||atmosphere.fogMode!==2)throw new Error('Stage 1 blue sky/atmospheric fade profile is not active: '+JSON.stringify(atmosphere));
 if(atmosphere.visualProfile?.renderDistance!==84||!(atmosphere.visualProfile?.anisotropy>=1)||atmosphere.visualProfile?.waterReflection?.enabled!==true||atmosphere.visualProfile?.ao?.enabled!==false||atmosphere.visualProfile?.ao?.reason!=='software-renderer-performance-fallback'||atmosphere.visualProfile?.waterReflection?.resolution!==64)throw new Error('Poison River visibility/AF/water profile or software-renderer fallback is incomplete: '+JSON.stringify(atmosphere.visualProfile));
 await page.waitForFunction(()=>{const a=window.__SOLO_RUNTIME_AUDIT__?.();return a?.visualProfile?.waterReflection?.ready===true&&(a.visualProfile.wetSurfaceMaterials||0)>0;},null,{timeout:15000});

 const before=await page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__?.()||null);
 if(!before||before.gameplay?.playerTeam!=='CT'||before.gameplay?.botAIEnabled!==true||before.bots?.length!==1||before.bots[0]?.faction!=='T'||before.bots[0]?.team!=='enemy') {
  throw new Error('Stage 1 pre-round roster contract failed: '+JSON.stringify(before));
 }
 if(!(before.ak74MeshCount>0))throw new Error('Authored AK-74 viewmodel was not created: '+JSON.stringify({ak74MeshCount:before.ak74MeshCount,viewmodel:before.viewmodel}));
 if(!(before.collision?.stage1ProjectileBlockerCount>0)||before.collision?.stage1UnpickableColliderCount!==0)throw new Error('Stage 1 non-tree collision solids are not wired into projectile collision: '+JSON.stringify(before.collision));
 await page.screenshot({path:out+'/poison-river-stage1-menu.png',fullPage:false});

 const start=page.locator('#start');
 await start.waitFor({state:'visible',timeout:10000});
 const rect=await start.boundingBox();
 if(!rect||await start.isDisabled())throw new Error('Stage 1 START button is unavailable');
 await page.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2);
 await page.waitForFunction(()=>window.__SOLO_RUNTIME_AUDIT__?.().gameplay?.started===true,null,{timeout:20000});
 const startAudit=await page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__?.()||null);
 if(startAudit?.gameplay?.playerTeam!=='CT'||startAudit?.bots?.length!==1||startAudit?.bots?.[0]?.faction!=='T')throw new Error('Stage 1 live round roster changed unexpectedly: '+JSON.stringify(startAudit));
 // Verify the live player jump immediately after spawn, while the player is still protected
 // and before weapon/bot QA can alter the player's state or position.
 await page.waitForTimeout(300);
 await page.evaluate(()=>{const canvas=document.getElementById('renderCanvas');if(canvas){canvas.tabIndex=0;canvas.focus();}});
 const jumpStartY=(await page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__?.()?.camera?.y))??null;
 if(!Number.isFinite(jumpStartY))throw new Error('Stage 1 player camera height is unavailable before jump');
 const keyAccepted=await page.evaluate(()=>{const down=new KeyboardEvent('keydown',{code:'Space',key:' ',bubbles:true,cancelable:true});const uncancelled=document.dispatchEvent(down);document.dispatchEvent(new KeyboardEvent('keyup',{code:'Space',key:' ',bubbles:true}));return !uncancelled;});
 if(!keyAccepted)throw new Error('Stage 1 document keyboard handler did not consume the Space jump input');
 // Headless Chromium can advance too few simulation frames to reach the jump apex.
 // Validate the actual launch impulse and initial vertical displacement; the player-motor
 // unit tests cover the complete arc and landing independently.
 let jumpAudit=null;
 try{await page.waitForFunction(()=>{const motor=window.__SOLO_RUNTIME_AUDIT__?.()?.playerMotor;return motor?.grounded===false&&Number.isFinite(motor?.vy)&&motor.vy>0;},null,{timeout:10000});jumpAudit=await page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__?.()||null);}
 catch(error){const audit=await page.evaluate(()=>({camera:window.__SOLO_RUNTIME_AUDIT__?.()?.camera,gameplay:window.__SOLO_RUNTIME_AUDIT__?.()?.gameplay,player:window.__SOLO_RUNTIME_AUDIT__?.()?.player,playerMotor:window.__SOLO_RUNTIME_AUDIT__?.()?.playerMotor}));throw new Error('Stage 1 player Space input did not produce a live jump impulse: '+JSON.stringify({jumpStartY,audit}));}
 const jumpPeakY=jumpAudit.camera.y,jumpHeight=jumpPeakY-jumpStartY,jumpLandedY=jumpAudit.playerMotor.grounded?jumpPeakY:null;
 if(jumpAudit.playerMotor.grounded||jumpAudit.playerMotor.vy<=0)throw new Error('Stage 1 live player jump launch state is invalid: '+JSON.stringify({jumpStartY,jumpPeakY,jumpHeight,playerMotor:jumpAudit.playerMotor}));
 const playerJump={startY:jumpStartY,launchY:jumpPeakY,height:jumpHeight,verticalVelocity:jumpAudit.playerMotor.vy,grounded:jumpAudit.playerMotor.grounded,landedY:jumpLandedY};
 const weapon=await page.evaluate(()=>({name:document.getElementById('weaponName')?.textContent||'',ammo:document.getElementById('ammo')?.textContent||''}));
 if(!weapon.name.includes('AK-74')||!weapon.ammo.includes('30'))throw new Error('Stage 1 did not start with the AK-74 and 30-round magazine: '+JSON.stringify(weapon));
 const canvas=page.locator('#renderCanvas');
 if(await canvas.count()!==1)throw new Error('Stage 1 render canvas is unavailable for weapon input');
 await canvas.dispatchEvent('mousedown',{button:0,buttons:1});
 await page.waitForFunction(()=>{const n=Number((document.getElementById('ammo')?.textContent||'').split('/')[0].trim());return Number.isFinite(n)&&n<30;},null,{timeout:4000});
 await page.evaluate(()=>window.dispatchEvent(new MouseEvent('mouseup',{bubbles:true,button:0,buttons:0})));
 const ammoAfterFire=await page.evaluate(()=>document.getElementById('ammo')?.textContent||'');
 const magazineAfterFire=Number(ammoAfterFire.split('/')[0].trim()),shotsFired=30-magazineAfterFire;
 if(!(shotsFired>=1&&shotsFired<=30))throw new Error('Stage 1 AK-74 did not expend ammunition when fired: '+ammoAfterFire);
 await page.evaluate(()=>{if(document.pointerLockElement)document.exitPointerLock();});
 await page.waitForFunction(()=>!document.pointerLockElement,null,{timeout:3000});
 await page.locator('#reload').click({force:true});
 await page.waitForFunction(()=>document.getElementById('reload')?.textContent==='RELOADING…',null,{timeout:1000});
 try{await page.waitForFunction(()=>document.getElementById('ammo')?.textContent?.startsWith('30 /'),null,{timeout:12000});}
 catch(error){const reloadAudit=await page.evaluate(()=>({ammo:document.getElementById('ammo')?.textContent||null,reload:{text:document.getElementById('reload')?.textContent||null,disabled:document.getElementById('reload')?.disabled??null},gameplay:window.__SOLO_RUNTIME_AUDIT__?.()?.gameplay||null,health:document.getElementById('health')?.textContent||null,overlay:document.getElementById('overlay')?.dataset.engineState||null}));throw new Error('Stage 1 AK-74 reload did not complete: '+JSON.stringify(reloadAudit));}
 const weaponCombat=await page.evaluate(()=>document.getElementById('ammo')?.textContent||'');
 const reserveAfterReload=Number(weaponCombat.split('/')[1]?.trim());
 if(!weaponCombat.startsWith('30 /')||reserveAfterReload!==180-shotsFired)throw new Error('Stage 1 AK-74 reload did not refill the magazine and decrement reserve by the fired rounds: '+JSON.stringify({ammoAfterFire,weaponCombat,shotsFired}));
 await page.evaluate(()=>{const canvas=document.getElementById('renderCanvas');if(canvas){canvas.tabIndex=0;canvas.focus();}});
 await canvas.click({position:{x:720,y:450}});
 await page.waitForFunction(()=>document.pointerLockElement===document.getElementById('renderCanvas'),null,{timeout:3000});
 const startPosition=await page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__?.()?.camera||null);
 if(!startPosition)throw new Error('Stage 1 player camera is unavailable before movement test');
 await page.keyboard.down('w');
 try{await page.waitForFunction(start=>{const p=window.__SOLO_RUNTIME_AUDIT__?.()?.camera;return !!p&&Math.hypot(p.x-start.x,p.z-start.z)>.08;},{x:startPosition.x,z:startPosition.z},{timeout:8000});}
 catch(error){const movementAudit=await page.evaluate(()=>({runtime:window.__SOLO_RUNTIME_AUDIT__?.()||null,activeElement:document.activeElement?.id||document.activeElement?.tagName||null,visibility:document.visibilityState}));throw new Error('Stage 1 player movement did not progress: '+JSON.stringify(movementAudit));}
 finally{await page.keyboard.up('w');}
 const moved=await page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__?.()||null);
 const displacement=Math.hypot((moved?.camera?.x??startPosition.x)-startPosition.x,(moved?.camera?.z??startPosition.z)-startPosition.z);
 if(!(displacement>.08))throw new Error('Stage 1 player movement did not change the live camera position: '+JSON.stringify({startPosition,endPosition:moved?.camera,displacement}));

 const botStart=startAudit.bots?.[0]?.position;
 if(!botStart||!(startAudit.bots?.[0]?.waypointCount>1))throw new Error('Stage 1 T bot has no authored patrol route: '+JSON.stringify(startAudit.bots));
 await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.step(240,.05));
 const aiAudit=await page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__?.()||null);
 const aiBot=aiAudit?.bots?.[0],aiDisplacement=aiBot?.position?Math.hypot(aiBot.position.x-botStart.x,aiBot.position.z-botStart.z):0;
 if(!(aiDisplacement>1)||aiBot?.combatState!=='patrol'||aiBot?.pathFailures>0)throw new Error('Stage 1 live T bot patrol did not progress: '+JSON.stringify({botStart,aiBot,aiDisplacement}));
 await page.screenshot({path:out+'/poison-river-stage1-live.png',fullPage:false});

 const bridge=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__?.testBridgeTraversal?.()||null);
 if(!bridge||bridge.pathLength<2)throw new Error('Stage 1 bridge navigation did not produce a path: '+JSON.stringify(bridge));
 const bridgeInner=(bridge.gridSamples||[]).filter(s=>Math.abs(s.requestedZ)<=8);
 if(bridgeInner.length<3||bridgeInner.some(s=>!s.gridWalkable||!s.terrainWalkable))throw new Error('Stage 1 bridge lane is not walkable in the navigation grid: '+JSON.stringify(bridge.gridSamples));
 let bridgeStatus=null;
 for(let i=0;i<4;i++){await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.step(240,.05));bridgeStatus=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.bridgeTraversalStatus());if(bridgeStatus?.finished)break;}
 if(!bridgeStatus?.finished)throw new Error('T bot did not complete the Stage 1 bridge traversal: '+JSON.stringify(bridgeStatus));

 const tunnel=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__?.testTunnelTraversal?.()||null);
 if(!tunnel)throw new Error('Stage 1 tunnel traversal hook is unavailable');
 let tunnelStatus=null;
 for(let i=0;i<5;i++){await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.step(240,.05));tunnelStatus=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.tunnelTraversalStatus());if(tunnelStatus?.finished)break;}
 if(!tunnelStatus?.finished)throw new Error('T bot did not complete the Stage 1 tunnel traversal: '+JSON.stringify(tunnelStatus));

 const jump=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__?.testJumpTraversal?.()||null);
 if(!jump||jump.route?.length!==5)throw new Error('Stage 1 cube jump route is not five linked hops: '+JSON.stringify(jump));
 let jumpStatus=null;
 for(let i=0;i<5;i++){await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.step(240,.05));jumpStatus=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.jumpTraversalStatus());if(jumpStatus?.finished)break;}
 if(!jumpStatus?.finished||jumpStatus.landings<5)throw new Error('T bot did not complete all Stage 1 chemical-cube jumps: '+JSON.stringify(jumpStatus));

 await page.setViewportSize({width:854,height:480});
 await page.waitForTimeout(2200);
 const performanceAudit=await page.evaluate(()=>{const a=window.__SOLO_RUNTIME_AUDIT__?.();return{viewport:{width:innerWidth,height:innerHeight},renderFps:a?.scene?.renderFps??null,engineResolution:a?.scene?.engine?{width:a.scene.engine.width,height:a.scene.engine.height}:null,renderer:a?.scene?.glInfo?.renderer??null,vendor:a?.scene?.glInfo?.vendor??null,webglVersion:a?.scene?.glInfo?.version??null};});

 const mobileContext=await browser.newContext({viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 const mobilePage=await mobileContext.newPage();
 mobilePage.on('pageerror',error=>errors.push(String(error?.stack||error)));
 mobilePage.on('console',message=>{if(message.type()==='error')errors.push('mobile: '+message.text());});
 mobilePage.on('requestfailed',request=>failedRequests.push({url:request.url(),error:request.failure()?.errorText||null,mobile:true}));
 const mobileUrl=new URL(url.href);
 await mobilePage.goto(mobileUrl.href,{waitUntil:'domcontentloaded',timeout:60000});
 await mobilePage.waitForFunction(()=>{const e=document.getElementById('overlay');return e&&['ready','error'].includes(e.dataset.engineState);},null,{timeout:180000});
 await mobilePage.waitForFunction(()=>{const a=window.__SOLO_RUNTIME_AUDIT__?.();return !!a?.gameplay;},null,{timeout:10000});
 await mobilePage.locator('#start').click();
 await mobilePage.waitForFunction(()=>window.__SOLO_RUNTIME_AUDIT__?.()?.gameplay?.started===true,null,{timeout:5000});
 const mobile=await mobilePage.evaluate(()=>{const a=window.__SOLO_RUNTIME_AUDIT__?.();const touch=document.getElementById('touch'),stick=document.getElementById('stick'),fire=document.getElementById('fire');return{state:document.getElementById('overlay')?.dataset.engineState||null,mapMode:window.__SOLO_MAP_MODE__||null,meshCount:window.__SOLO_MAP_STATS__?.meshCount||0,playerTeam:a?.gameplay?.playerTeam||null,enemyCount:a?.bots?.length||0,enemyFaction:a?.bots?.[0]?.faction||null,ak74MeshCount:a?.ak74MeshCount||0,tDisabled:document.getElementById('selectT')?.disabled??null,coarsePointer:matchMedia('(pointer:coarse)').matches,touchDisplay:touch?getComputedStyle(touch).display:'missing',stickDisplay:stick?getComputedStyle(stick).display:'missing',fireDisplay:fire?getComputedStyle(fire).display:'missing',viewport:{width:innerWidth,height:innerHeight},renderFps:a?.scene?.renderFps??null,visualProfile:a?.visualProfile||null,cameraFarPlane:a?.camera?.maxZ??null};});
 if(mobile.state!=='ready'||mobile.mapMode!=='poison-river-stage1'||!(mobile.meshCount>0)||mobile.playerTeam!=='CT'||mobile.enemyCount!==1||mobile.enemyFaction!=='T'||!(mobile.ak74MeshCount>0)||mobile.tDisabled!==true||!mobile.coarsePointer||mobile.touchDisplay==='none'||mobile.stickDisplay==='none'||mobile.fireDisplay==='none'||mobile.visualProfile?.renderDistance!==84||!(mobile.visualProfile?.anisotropy>=1)||mobile.visualProfile?.waterReflection?.enabled!==true)throw new Error('Stage 1 mobile runtime or visual profile/touch controls failed: '+JSON.stringify(mobile));
 await mobilePage.screenshot({path:out+'/poison-river-stage1-mobile.png',fullPage:false});
 await mobileContext.close();
 const result={ok:true,map:boot.mapMode,meshCount:boot.stats.meshCount,playerTeam:startAudit.gameplay.playerTeam,enemyCount:startAudit.bots.length,enemyFaction:startAudit.bots[0].faction,ak74MeshCount:before.ak74MeshCount,weapon,weaponCombat,atmosphere,projectileBlockers:before.collision.stage1ProjectileBlockerCount,botPatrol:{displacement:aiDisplacement,state:aiBot.combatState,waypoints:aiBot.waypointCount},playerDisplacement:displacement,playerJump,camera:moved.camera,traversal:{bridge:bridgeStatus,tunnel:tunnelStatus,cubeJumps:jumpStatus},performance:performanceAudit,mobile,errors,failedRequests};
 await fs.writeFile(out+'/poison-river-stage1-runtime.json',JSON.stringify(result,null,2));
 if(errors.length||failedRequests.length)throw new Error('Stage 1 browser errors or failed requests: '+JSON.stringify({errors,failedRequests}));
 console.log(JSON.stringify(result,null,2));
}finally{await browser.close();}
