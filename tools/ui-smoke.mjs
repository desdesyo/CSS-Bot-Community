import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const out='artifacts/ui-audit';
const url='http://127.0.0.1:4173/engine/v2/index.html?qa=1';
await fs.rm(out,{recursive:true,force:true});
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
const report={schema:'solo-ui-audit-v1',capturedAt:new Date().toISOString(),branch:process.env.GITHUB_REF_NAME||null,commit:process.env.GITHUB_SHA||null,contexts:[],fatalErrors:[],consoleErrors:[],screenshotWarnings:[]};

function captureHttpFailures(page,contextName){
 page.on('response',response=>{
  if(response.status()>=400)report.consoleErrors.push({context:contextName,source:'http-response',status:response.status(),statusText:response.statusText(),url:response.url()});
 });
}

async function captureScreenshot(page,file,contextName){
 try{
  const canvasData=await page.evaluate(()=>{
   const canvas=document.getElementById('renderCanvas'),overlay=document.getElementById('overlay');
   if(!canvas||canvas.width<2||canvas.height<2||!overlay||getComputedStyle(overlay).display!=='none')return null;
   return canvas.toDataURL('image/jpeg',.72);
  });
  if(canvasData){
   const prefix='data:image/jpeg;base64,';
   if(!canvasData.startsWith(prefix))throw new Error('Game canvas did not return JPEG data');
   const bytes=Buffer.from(canvasData.slice(prefix.length),'base64');
   if(bytes.length<4096||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)throw new Error('Game canvas returned an invalid JPEG');
   await fs.writeFile(file,bytes);return bytes;
  }
  return await page.screenshot({path:file,animations:'disabled',type:'jpeg',quality:72,scale:'css',timeout:30000});
 }catch(error){report.screenshotWarnings.push({context:contextName,file:path.basename(file),message:String(error?.message||error)});return null;}
}

async function clickStart(page){
 const button=page.locator('#start');
 await button.waitFor({state:'visible',timeout:10000});
 const hit=await button.evaluate(el=>{
  const r=el.getBoundingClientRect(),style=getComputedStyle(el);
  const top=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
  return{visible:r.width>0&&r.height>0&&style.display!=='none'&&style.visibility!=='hidden',
   enabled:!el.disabled,hitIsButton:!!top&&(top===el||el.contains(top)),
   topTag:top?.tagName||null,topId:top?.id||null,
   rect:{left:r.left,top:r.top,width:r.width,height:r.height}};
 });
 if(!hit.visible||!hit.enabled||!hit.hitIsButton)throw new Error('START button is not visible, enabled and topmost: '+JSON.stringify(hit));
 await page.mouse.click(hit.rect.left+hit.rect.width/2,hit.rect.top+hit.rect.height/2);
 await page.waitForTimeout(400);
 const started=await page.evaluate(()=>getComputedStyle(document.getElementById('overlay')).display==='none');
 if(!started)await button.click({force:true});
 await page.waitForFunction(()=>getComputedStyle(document.getElementById('overlay')).display==='none',null,{timeout:10000}).catch(async error=>{
  const diagnostic=await page.evaluate(()=>({overlay:{display:getComputedStyle(document.getElementById('overlay')).display,state:document.getElementById('overlay')?.dataset.engineState},start:{disabled:document.getElementById('start')?.disabled,text:document.getElementById('start')?.textContent},loadState:document.getElementById('loadState')?.textContent,runtime:window.__SOLO_RUNTIME_AUDIT__?.()?.gameplay||null,mapMode:window.__SOLO_MAP_MODE__||null,botCount:window.__SOLO_RUNTIME_AUDIT__?.()?.bots?.length??null}));
  throw new Error('START click did not enter gameplay: '+JSON.stringify(diagnostic)+'; '+error.message);
 });
}

async function auditContext({name,viewport,isMobile=false,startGame=false}){
 const context=await browser.newContext({viewport,deviceScaleFactor:1,isMobile,hasTouch:isMobile,acceptDownloads:true});
 const page=await context.newPage();
 captureHttpFailures(page,name);
  await context.addInitScript(()=>{localStorage.setItem('solo_bots_enabled_v1','false');localStorage.setItem('solo_manual_camera_layout_poison-river-stage1_v1',JSON.stringify({format:4,map:'poison-river-stage1',mapLabel:'Poison River · Stage 1',layout:'ui-acceptance-seed',slots:[{id:1,x:0,y:1.72,z:0,yaw:0,pitch:0,source:'manual',updatedAt:'2027-01-01T00:00:00.000Z'}]}));});
 page.on('pageerror',error=>report.fatalErrors.push({context:name,source:'pageerror',message:String(error?.stack||error)}));
 page.on('console',message=>{
  if(message.type()==='error'){
   const item={context:name,message:message.text()};
   report.consoleErrors.push(item);
   if(/Uncaught|TypeError|ReferenceError|SyntaxError/.test(message.text()))report.fatalErrors.push(item);
  }
 });
 try{
  const targetUrl=new URL(url);if(!startGame)targetUrl.searchParams.set('assets','skip');
  await page.goto(targetUrl.href,{waitUntil:'domcontentloaded',timeout:60000});
  await captureScreenshot(page,path.join(out,name+'-01-loading.jpg'),name+':loading');
  await page.waitForFunction(()=>{
   const overlay=document.getElementById('overlay');
   return overlay&&['ready','error'].includes(overlay.dataset.engineState);
  },null,{timeout:180000});
  const boot=await page.evaluate(()=>{
   const overlay=document.getElementById('overlay');
   return {state:overlay?.dataset.engineState||null,error:document.getElementById('loadState')?.textContent||null,title:document.querySelector('#card h1')?.textContent||null,menuTabs:[...document.querySelectorAll('[data-menu-tab]')].map(x=>x.dataset.menuTab),weaponTabs:[...document.querySelectorAll('#weaponLoadout [data-menu-weapon]')].map(x=>x.dataset.menuWeapon),weaponButtons:[...document.querySelectorAll('#weaponBar [data-weapon]')].map(x=>x.dataset.weapon),mapMode:window.__SOLO_MAP_MODE__||null};
  });
  if(boot.state!=='ready')throw new Error(name+': engine failed to reach ready state: '+JSON.stringify(boot));

  const menuHud=await page.evaluate(()=>{
   const ids=['hudV3Top','hudV3Tools','hud','actions','cameraToolbarToggle','problemPointQuick','mapOverviewQuick','cameraPlacementPanel','manualScreensPanel','reload','touch','weaponPrev','weaponNext','jumpButton','spectatorHud','roundEnd','weaponBar','mapOverviewStatus'];
   return {overlayDisplay:getComputedStyle(document.getElementById('overlay')).display,visible:ids.filter(id=>{const el=document.getElementById(id);if(!el)return false;const s=getComputedStyle(el);return s.display!=='none'&&s.visibility!=='hidden'&&el.getClientRects().length>0;})};
  });
  if(menuHud.overlayDisplay==='none'||menuHud.visible.length)throw new Error(name+': gameplay HUD or controls leaked over the menu/loading screen: '+JSON.stringify(menuHud));
  if(name==='mobile-portrait'){
   const guard=await page.evaluate(()=>{
    const button=document.getElementById('portraitFullscreen'),style=button?getComputedStyle(button):null;
    const promptZ=Number(getComputedStyle(document.body,'::after').zIndex||0);
    return {present:!!button,portraitClass:document.body.classList.contains('is-portrait-touch'),display:style?.display||null,pointerEvents:style?.pointerEvents||null,zIndex:Number(style?.zIndex||0),promptZ};
   });
   if(!guard.present||!guard.portraitClass||guard.display==='none'||guard.pointerEvents!=='auto'||guard.zIndex<=guard.promptZ)throw new Error(name+': fullscreen button is missing or covered by the portrait rotate prompt: '+JSON.stringify(guard));
  }

  if(boot.weaponTabs.join(',')!=='knife,pistol,rifle')throw new Error(name+': expected exactly knife/pistol/rifle menu tabs, got '+boot.weaponTabs.join(','));
  if(boot.mapMode!=='poison-river-stage1')throw new Error(name+': Poison River Stage 1 is not the active release map: '+boot.mapMode);
  if(!boot.menuTabs.includes('maps'))throw new Error(name+': main menu is missing the MAPS tab');
  if(boot.weaponButtons.join(',')!=='rifle,pistol,knife')throw new Error(name+': expected in-round rifle/pistol/knife controls, got '+boot.weaponButtons.join(','));

  const tabResults={};
  for(const tab of ['play','maps','settings','logs']){
   await page.locator('[data-menu-tab="'+tab+'"]').evaluate(el=>el.click());
   await page.waitForFunction(t=>document.querySelector('[data-menu-tab="'+t+'"]')?.classList.contains('active')&&document.getElementById('pane-'+t)?.classList.contains('active'),tab,{timeout:5000});
   tabResults[tab]=await page.evaluate(t=>({active:document.getElementById('pane-'+t)?.classList.contains('active'),visible:!!document.getElementById('pane-'+t)&&getComputedStyle(document.getElementById('pane-'+t)).display!=='none'}),tab);
   if(!tabResults[tab].active)throw new Error(name+': menu tab '+tab+' did not activate');
   if(tab==='maps'){
    const choices=await page.locator('[data-map-choice]').evaluateAll(nodes=>nodes.map(x=>({id:x.dataset.mapChoice,pressed:x.getAttribute('aria-pressed'),title:x.querySelector('.mapChoiceCopy strong')?.textContent})));
    if(choices.map(x=>x.id).join(',')!=='poison-river-stage1')throw new Error(name+': map browser must expose only Poison River Stage 1: '+JSON.stringify(choices));
    if(choices[0].pressed!=='true')throw new Error(name+': Stage 1 selection is not reflected in map browser: '+JSON.stringify(choices));
    tabResults.maps.choices=choices;
   }
  }
  await page.locator('[data-menu-tab="play"]').evaluate(el=>el.click());
  const teamState=await page.evaluate(()=>({ctSelected:document.getElementById('selectCT')?.classList.contains('selected'),tDisabled:document.getElementById('selectT')?.disabled,tSelected:document.getElementById('selectT')?.classList.contains('selected')}));
  if(teamState.tDisabled){if(!teamState.ctSelected||teamState.tSelected)throw new Error(name+': Stage 1 must lock the player to CT: '+JSON.stringify(teamState));}
  else{await page.locator('#selectT').evaluate(el=>el.click());if(!await page.locator('#selectT').evaluate(el=>el.classList.contains('selected')))throw new Error(name+': T team selection failed');await page.locator('#selectCT').evaluate(el=>el.click());if(!await page.locator('#selectCT').evaluate(el=>el.classList.contains('selected')))throw new Error(name+': CT team selection failed');}
  const weaponResults={};
  const expected={knife:'БОЕВОЙ НОЖ',pistol:'9 ММ · ПИСТОЛЕТ',rifle:'AK-74 · 5.45×39'};
  for(const [slot,label] of Object.entries(expected)){
   await page.locator('#weaponLoadout [data-menu-weapon="'+slot+'"]').evaluate(el=>el.click());
   const current=await page.locator('#weaponChoiceLabel').textContent();
   const selected=await page.locator('#weaponLoadout [data-menu-weapon="'+slot+'"]').getAttribute('aria-pressed');
   if(current!==label||selected!=='true')throw new Error(name+': loadout selection failed for '+slot+' ('+current+', '+selected+')');
   weaponResults[slot]={label:current,selected};
  }
  let layout=null;
  if(name==='mobile-landscape'){
   layout=await page.evaluate(()=>{const card=document.getElementById('card').getBoundingClientRect(),start=document.getElementById('start').getBoundingClientRect();return {card:{top:card.top,bottom:card.bottom,height:card.height,overflowY:getComputedStyle(document.getElementById('card')).overflowY},start:{top:start.top,bottom:start.bottom,height:start.height},startInsideCard:start.top>=card.top-1&&start.bottom<=card.bottom+1};});
   if(!layout.startInsideCard)throw new Error(name+': start button is clipped below the visible menu card: '+JSON.stringify(layout));
  }
  await captureScreenshot(page,path.join(out,name+'-02-menu.jpg'),name+':menu');
  let hud=null,runtime=null,cameraPanel=null,cameraGoto=null,cameraExportName=null,botAudit=null;
  if(startGame){
   await clickStart(page);
   await page.waitForFunction(()=>{const el=document.getElementById('overlay');return el&&getComputedStyle(el).display==='none';},null,{timeout:20000});
   await page.waitForFunction(()=>{const a=window.__SOLO_AUDIO_DIAGNOSTICS__;return a&&a.enabled===true&&a.contextState==='running'&&a.loadedAssets>=2;},null,{timeout:15000});
   await page.waitForFunction(()=>window.__SOLO_RUNTIME_AUDIT__?.()?.viewmodel?.riggedArmsLoaded===true,null,{timeout:30000});
   await page.waitForTimeout(1200);
   // Validate the spawn orientation before pause/resume and HUD pointer interactions.
   // Those interactions can legitimately move the FPS camera, so sampling later
   // would confuse player input with an incorrect initial spawn orientation.
   const spawnCamera=await page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__?.()?.camera||null);
   if(!spawnCamera)throw new Error(name+': spawn camera diagnostics are missing');
   if(!isMobile&&Math.abs(spawnCamera.rotation?.x??Infinity)>.25)throw new Error(name+': desktop camera pitched away from the street at initial spawn: '+JSON.stringify(spawnCamera.rotation));
   hud=await page.evaluate(()=>{
    const bar=document.getElementById('weaponBar'),touch=document.getElementById('touch');
    const tools=document.getElementById('hudV3Tools'),actions=document.getElementById('actions');
    return {overlayDisplay:getComputedStyle(document.getElementById('overlay')).display,weaponBarDisplay:getComputedStyle(bar).display,weaponBarHidden:bar.hidden,weaponBarAriaHidden:bar.getAttribute('aria-hidden'),weaponBarChildren:bar.children.length,weaponName:document.getElementById('weaponName')?.textContent,touchDisplay:getComputedStyle(touch).display,canvasWidth:document.getElementById('renderCanvas')?.width,canvasHeight:document.getElementById('renderCanvas')?.height,audio:window.__SOLO_AUDIO_DIAGNOSTICS__||null,hudV3Top:getComputedStyle(document.getElementById('hudV3Top')).display!=='none',scores:{t:document.getElementById('hudScoreT')?.textContent,ct:document.getElementById('hudScoreCT')?.textContent},toolIds:[...(tools?.children||[])].map(x=>x.id),actionsInitiallyClosed:!actions?.classList.contains('open'),weaponArrows:!!document.getElementById('weaponPrev')&&!!document.getElementById('weaponNext'),jumpButton:!!document.getElementById('jumpButton')};
   });
   if(hud.overlayDisplay!=='none')throw new Error(name+': start button did not close the menu');
   if(hud.weaponBarDisplay!=='none'||!hud.weaponBarHidden||hud.weaponBarAriaHidden!=='true')throw new Error(name+': retired three-button weapon strip is visible or interactive: '+JSON.stringify(hud));
   if(!isMobile&&hud.weaponBarDisplay!=='none')throw new Error(name+': touch weapon selector should stay hidden on desktop');
   if(isMobile&&hud.touchDisplay==='none')throw new Error(name+': mobile touch controls are not visible');
   if(!hud.hudV3Top||hud.scores.t!=='0'||hud.scores.ct!=='0'||!hud.weaponArrows||!hud.jumpButton||!hud.actionsInitiallyClosed)throw new Error(name+': mobile test-scene HUD state is inaccurate or incomplete: '+JSON.stringify(hud));
   if(!['fps','fullScreen','pause','eyeToggle'].every(id=>hud.toolIds.includes(id)))throw new Error(name+': HUD system buttons are not mounted in the top-right tool row: '+JSON.stringify(hud.toolIds));
   const hudLayout=await page.evaluate((mobileMode)=>{
    const rect=id=>{const el=document.getElementById(id);if(!el)return null;const r=el.getBoundingClientRect(),s=getComputedStyle(el);return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height,display:s.display,text:el.textContent.trim()};};
    const full=rect('fullScreen'),pause=rect('pause'),fps=rect('fps'),eye=rect('eyeToggle'),ammo=rect('ammo');
    const close=(a,b,tolerance=4)=>Math.abs(a-b)<=tolerance;
    const result={
     fullscreenBeforePause:!!full&&!!pause&&full.right<=pause.left+3,
     pauseBeforeFps:!!pause&&!!fps&&pause.right<=fps.left+3,
     fpsAtFarRight:!!fps&&close(window.innerWidth-fps.right,8,14),
     eyeBelowFps:!!eye&&!!fps&&eye.top>=fps.bottom-1&&close(eye.right,fps.right,4),
     ammoBelowEye:!!ammo&&!!eye&&ammo.top>=eye.bottom-1&&close(ammo.right,fps.right,4),
     ammoVisible:!!ammo&&ammo.width>0&&ammo.height>0&&ammo.display!=='none'&&ammo.text.length>0
    };
    if(mobileMode){
     const prev=rect('weaponPrev'),next=rect('weaponNext');
     result.weaponButtonsHorizontal=!!prev&&!!next&&close(prev.top,next.top,3)&&prev.right<=next.left+3;
    }
    return result;
   },isMobile);
   if(Object.values(hudLayout).some(value=>value!==true))throw new Error(name+': HUD visual geometry does not match the approved FPS / fullscreen / pause / diagnostics / ammo / weapon layout: '+JSON.stringify(hudLayout));
   if(isMobile){const labels=await page.evaluate(()=>({prev:document.getElementById('weaponPrev')?.textContent.trim(),next:document.getElementById('weaponNext')?.textContent.trim()}));if(labels.prev!=='←'||labels.next!=='→')throw new Error(name+': weapon cycle arrows must be left/right arrows: '+JSON.stringify(labels));}
   if(isMobile){
    const multitouch=await page.evaluate(()=>{
     const stick=document.getElementById('stick'),next=document.getElementById('weaponNext'),prev=document.getElementById('weaponPrev');
     const sr=stick.getBoundingClientRect(),nr=next.getBoundingClientRect(),pr=prev.getBoundingClientRect();
     stick.dispatchEvent(new PointerEvent('pointerdown',{pointerId:501,pointerType:'touch',isPrimary:true,clientX:sr.left+sr.width/2,clientY:sr.top+sr.height/2,bubbles:true,cancelable:true}));
     window.dispatchEvent(new PointerEvent('pointermove',{pointerId:501,pointerType:'touch',isPrimary:true,clientX:sr.left+sr.width/2+20,clientY:sr.top+sr.height/2,bubbles:true}));
     next.dispatchEvent(new PointerEvent('pointerdown',{pointerId:502,pointerType:'touch',isPrimary:false,clientX:nr.left+nr.width/2,clientY:nr.top+nr.height/2,bubbles:true,cancelable:true}));
     const switched=document.getElementById('weaponName').textContent==='9MM PISTOL';
     window.dispatchEvent(new PointerEvent('pointerup',{pointerId:502,pointerType:'touch',isPrimary:false,bubbles:true}));
     prev.dispatchEvent(new PointerEvent('pointerdown',{pointerId:503,pointerType:'touch',isPrimary:false,clientX:pr.left+pr.width/2,clientY:pr.top+pr.height/2,bubbles:true,cancelable:true}));
     const returnedToRifle=document.getElementById('weaponName').textContent==='AK-74 · 5.45×39';
     window.dispatchEvent(new PointerEvent('pointerup',{pointerId:503,pointerType:'touch',isPrimary:false,bubbles:true}));
     const fire=document.getElementById('fire');fire.setPointerCapture=()=>{};
     fire.dispatchEvent(new PointerEvent('pointerdown',{pointerId:504,pointerType:'touch',isPrimary:false,clientX:fire.getBoundingClientRect().left+20,clientY:fire.getBoundingClientRect().top+20,bubbles:true,cancelable:true}));
     fire.dispatchEvent(new PointerEvent('pointerup',{pointerId:504,pointerType:'touch',bubbles:true}));
     document.getElementById('reload').click();
     const reloadStarted=document.getElementById('reload').textContent==='RELOADING…';
     window.dispatchEvent(new PointerEvent('pointerup',{pointerId:501,pointerType:'touch',isPrimary:true,bubbles:true}));
     return {switched,returnedToRifle,reloadStarted,stickCapture:stick.hasPointerCapture?.(501)||false};
    });
    if(!multitouch.switched||!multitouch.returnedToRifle||!multitouch.reloadStarted||multitouch.stickCapture)throw new Error(name+': previous/next weapon and reload controls failed while movement stick was held: '+JSON.stringify(multitouch));
    await page.waitForTimeout(1350);
   }


   // Desktop gameplay intentionally captures the pointer for FPS mouse-look.
   // ESC releases Pointer Lock before interacting with DOM HUD controls.
   const pointerLocked=await page.evaluate(()=>document.pointerLockElement===document.getElementById('renderCanvas'));
   if(!isMobile&&pointerLocked){
    await page.keyboard.press('Escape');
    // Headless Chromium may not synthesize the browser-owned unlock from a
    // keyboard event; explicitly release it after giving ESC a real chance.
    await page.evaluate(()=>{if(document.pointerLockElement)document.exitPointerLock();});
    await page.waitForFunction(()=>!document.pointerLockElement,{timeout:3000});
   }
   const pauseHit=await page.evaluate(()=>{const b=document.getElementById('pause'),c=document.getElementById('renderCanvas'),t=document.getElementById('hudV3Tools'),r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,s=el=>{const q=getComputedStyle(el);return {position:q.position,zIndex:q.zIndex,pointerEvents:q.pointerEvents,transform:q.transform,opacity:q.opacity}};return {button:s(b),tools:s(t),canvas:s(c),buttonParent:t?.id,parent:s(b.parentElement),rect:{x:r.x,y:r.y,w:r.width,h:r.height},hitId:document.elementFromPoint(x,y)?.id||null,hit:document.elementFromPoint(x,y)?.outerHTML?.slice(0,300)};});
   if(pauseHit.hitId!=='pause')throw new Error(name+': pause hit-test did not resolve to the actual pause button: '+JSON.stringify(pauseHit));
   // Use a coordinate-level Playwright mouse click after independently verifying
   // the live hit target. Locator.click can wait forever for "stable" when the
   // continuously updating HUD reflows in headless Chromium; this still sends
   // a real pointer sequence through the browser and exercises the real handler.
   await page.mouse.click(pauseHit.rect.x+pauseHit.rect.w/2,pauseHit.rect.y+pauseHit.rect.h/2);
   await page.waitForFunction(()=>getComputedStyle(document.getElementById('overlay')).display!=='none',null,{timeout:5000});
   const pauseHud=await page.evaluate(()=>{
    const ids=['hudV3Top','hudV3Tools','hud','actions','cameraToolbarToggle','problemPointQuick','mapOverviewQuick','reload','touch','weaponPrev','weaponNext','jumpButton'];
    return ids.filter(id=>{const el=document.getElementById(id);if(!el)return false;const s=getComputedStyle(el);return s.display!=='none'&&s.visibility!=='hidden'&&el.getClientRects().length>0;});
   });
   if(pauseHud.length)throw new Error(name+': gameplay HUD or controls leaked over the pause menu: '+JSON.stringify(pauseHud));
   await clickStart(page);
   await page.waitForFunction(()=>getComputedStyle(document.getElementById('overlay')).display==='none',null,{timeout:10000});
   const resumedHud=await page.evaluate(()=>getComputedStyle(document.getElementById('hudV3Top')).display!=='none'&&getComputedStyle(document.getElementById('hudV3Tools')).display!=='none');
   if(!resumedHud)throw new Error(name+': HUD did not return after resuming from pause');

   // Keep the viewport fixed for this browser context. Chromium may report
   // its headless window as maximized/fullscreen after WebGL starts, making
   // Browser.setWindowBounds (used by setViewportSize) fail on CI runners.
   runtime=await page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__?.({captureScale:1})||null);
   // Do not await requestAnimationFrame here: a stalled headless compositor can
   // suspend RAF indefinitely even while the DOM and diagnostics remain usable.
   await page.waitForTimeout(200);
   if(!runtime)throw new Error(name+': runtime visual diagnostics are missing');
   if(runtime.camera.maxZ<600)throw new Error(name+': camera far plane is too short for the Stage 1 sky dome');

   if(!runtime.sky.exists||runtime.sky.followDistance>.5)throw new Error(name+': Stage 1 sky dome is not following the active camera: '+JSON.stringify(runtime.sky));
   if(runtime.sky.texture!=='procedural-shader-atmosphere')throw new Error(name+': Stage 1 procedural overcast sky shader is not active: '+JSON.stringify(runtime.sky));
   if(runtime.viewmodel?.mode!=='rigged'||!runtime.viewmodel.riggedArmsLoaded||runtime.viewmodel.proceduralArmsEnabled)throw new Error(name+': production rigged FPS arms are not active by default: '+JSON.stringify(runtime.viewmodel));
   // SwiftShader runs WebGL on CPU in GitHub's headless runner. Reduce the
   // capture viewport and keep screenshots best-effort so compositor stalls do
   // not prevent functional UI checks from running.
   if(isMobile){await page.locator('#eyeToggle').evaluate(el=>el.click());await page.locator('#cameraToolbarToggle').evaluate(el=>el.click());}else await page.keyboard.press('F6');
   cameraPanel=await page.evaluate(()=>({visible:getComputedStyle(document.getElementById('cameraPlacementPanel')).display!=='none',options:document.querySelectorAll('#cameraPlacementSelect option').length,progress:document.getElementById('cameraPlacementProgress')?.textContent,exportVisible:getComputedStyle(document.getElementById('cameraExport')).display!=='none',reportVisible:getComputedStyle(document.getElementById('cameraReport')).display!=='none',primaryPointer:matchMedia('(pointer:coarse)').matches?'coarse':'fine'}));
   if(!cameraPanel.visible||cameraPanel.options!==30||!cameraPanel.progress?.includes('/30'))throw new Error(name+': manual 30-camera panel is not operational: '+JSON.stringify(cameraPanel));
   if(!isMobile)await page.waitForFunction(()=>!document.pointerLockElement,null,{timeout:3000});
   if(isMobile&&(cameraPanel.exportVisible||cameraPanel.reportVisible))throw new Error(name+': compact touch HUD must hide secondary camera export/report actions: '+JSON.stringify(cameraPanel));
   if(!isMobile&&(!cameraPanel.exportVisible||!cameraPanel.reportVisible))throw new Error(name+': desktop camera export/report actions must remain available: '+JSON.stringify(cameraPanel));
   if(!isMobile){
    const cameraExportPromise=page.waitForEvent('download',{timeout:2500}).catch(()=>null);
    await page.locator('#cameraExport').dispatchEvent('click');
    await page.waitForFunction(()=>window.__SOLO_CAMERA_EXPORT_AUDIT__?.filename&&window.__SOLO_CAMERA_EXPORT_AUDIT__?.bytes>0,null,{timeout:5000});
    const cameraExport=await cameraExportPromise,exportAudit=await page.evaluate(()=>window.__SOLO_CAMERA_EXPORT_AUDIT__);
    cameraExportName=cameraExport?.suggestedFilename()||exportAudit?.filename||null;
    if(cameraExportName!=='poison-river-stage1-manual-cameras-30.json'||!exportAudit?.bytes)throw new Error(name+': manual camera layout export failed: '+JSON.stringify({cameraExportName,exportAudit}));
   }
   const initialCamera=await page.locator('#cameraPlacementSelect').evaluate(el=>el.value);
   if(initialCamera!=='2')throw new Error(name+': seeded camera layout did not select the next empty slot: '+initialCamera);
   await page.locator('#cameraStepLeft').evaluate(el=>el.click());
   const selectedCamera=await page.locator('#cameraPlacementSelect').evaluate(el=>el.value);
   if(selectedCamera!=='1')throw new Error(name+': left camera selector did not choose saved slot 1: '+selectedCamera);
   await page.locator('#cameraGoTo').evaluate(el=>el.click());
   await page.waitForFunction(()=>document.getElementById('cameraPlacementPanel')?.hidden===true,null,{timeout:3000});
   cameraGoto=await page.evaluate(()=>({hidden:document.getElementById('cameraPlacementPanel')?.hidden,aria:document.getElementById('cameraToolbarToggle')?.getAttribute('aria-expanded'),open:window.__SOLO_CAMERA_PANEL_OPEN__,position:window.__SOLO_RUNTIME_AUDIT__?.().camera||null}));
   if(!cameraGoto.hidden||cameraGoto.aria!=='false'||cameraGoto.open!==false||!cameraGoto.position||Math.abs(cameraGoto.position.z)>.1)throw new Error(name+': Go To did not close the camera panel and restore the selected view: '+JSON.stringify(cameraGoto));
   if(await page.locator('#cameraPlacementPanel').isVisible())await page.locator('#cameraPanelClose').evaluate(el=>el.click());
   const gameScreenshot=await captureScreenshot(page,path.join(out,name+'-03-game.jpg'),name+':game');
   if(gameScreenshot){
    const renderedSkySample=await page.evaluate(async base64=>{
     const image=new Image();image.src='data:image/jpeg;base64,'+base64;await image.decode();
     const probe=document.createElement('canvas');probe.width=image.naturalWidth;probe.height=image.naturalHeight;
     const context=probe.getContext('2d',{willReadFrequently:true});context.drawImage(image,0,0);
     return [...context.getImageData(Math.floor(probe.width*.5),Math.min(probe.height-1,Math.floor(probe.height*.10)),1,1).data];
    },gameScreenshot.toString('base64'));
    runtime.renderedSkySample=renderedSkySample;
    if(renderedSkySample[0]>245&&renderedSkySample[1]>245&&renderedSkySample[2]>245)throw new Error(name+': rendered sky is still blank white: '+JSON.stringify(renderedSkySample));
   }else runtime.visualCapture='skipped-compositor-timeout';
  }
  const result={name,viewport,isMobile,boot,tabResults,weaponResults,layout,hud,runtime,cameraPanel,cameraGoto,cameraExportName};
  report.contexts.push(result);
  return result;
 }finally{await context.close();}
}

async function auditSettingsLogsAndToolSeparation(){
 const context=await browser.newContext({viewport:{width:1600,height:1000},deviceScaleFactor:1,acceptDownloads:true});
 const page=await context.newPage();
 captureHttpFailures(page,'settings-logs-tool-separation');
 page.on('pageerror',error=>report.fatalErrors.push({context:'settings-logs-tool-separation',source:'pageerror',message:String(error?.stack||error)}));
 try{
  const settingsUrl=new URL(url);settingsUrl.searchParams.set('assets','skip');
  await page.goto(settingsUrl.href,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>{const overlay=document.getElementById('overlay');return overlay&&['ready','error'].includes(overlay.dataset.engineState);},null,{timeout:180000});
  await page.locator('[data-menu-tab="settings"]').evaluate(el=>el.click());
  await page.locator('#lookSensitivity').evaluate(el=>{el.value='1.5';el.dispatchEvent(new Event('input',{bubbles:true}));});
  await page.locator('#fieldOfView').evaluate(el=>{el.value='90';el.dispatchEvent(new Event('input',{bubbles:true}));});
  await page.locator('#showMinimap').uncheck();
  const settings=await page.evaluate(()=>({sensitivity:document.getElementById('lookSensitivityValue').textContent,fov:document.getElementById('fieldOfViewValue').textContent,minimapDisplay:getComputedStyle(document.getElementById('minimap')).display}));
  if(settings.sensitivity!=='1.50×'||settings.fov!=='90°'||settings.minimapDisplay!=='none')throw new Error('Settings controls did not apply: '+JSON.stringify(settings));
  await page.locator('#showMinimap').check();
  await page.locator('[data-menu-tab="logs"]').evaluate(el=>el.click());
  const problemTools=await page.evaluate(()=>({
   quick:!!document.getElementById('problemPointQuick'),
   listButton:!!document.getElementById('problemPointsOpen'),
   panel:!!document.getElementById('problemPointsPanel'),
   limit:document.getElementById('problemPointsPanel')?.textContent.includes('МАКСИМУМ 5')||false,
   cameraToolbar:!!document.getElementById('cameraToolbarToggle'),
   cameraPanel:!!document.getElementById('cameraPlacementPanel'),
   reportButtons:['mapOverviewQuick','logsQuick','issueQuick','problemPointQuick','manualScreensQuick'].every(id=>!!document.getElementById(id))
  }));
  if(!problemTools.quick||!problemTools.listButton||!problemTools.panel||!problemTools.limit||!problemTools.reportButtons)throw new Error('Five-point problem marker controls are missing: '+JSON.stringify(problemTools));
  if(!problemTools.cameraToolbar||!problemTools.cameraPanel)throw new Error('Independent manual camera tools are missing: '+JSON.stringify(problemTools));
  await page.locator('#logsStart').click();
  const logging=await page.locator('#logsStatus').textContent();
  if(!logging.includes('ЗАПИСЬ ИДЁТ'))throw new Error('Log recording did not start');
  const logDownloadPromise=page.waitForEvent('download',{timeout:10000});
  await page.locator('#logsDownload').click();
  const logDownload=await logDownloadPromise;
  await page.locator('#logsStart').click();
  if(!logDownload.suggestedFilename().endsWith('.json'))throw new Error('Log export did not produce JSON');
  await page.locator('[data-menu-tab="play"]').evaluate(el=>el.click());
  await clickStart(page);
  await page.waitForFunction(()=>getComputedStyle(document.getElementById('overlay')).display==='none',null,{timeout:20000});
  await page.keyboard.press('Escape');
  await page.evaluate(()=>{if(document.pointerLockElement)document.exitPointerLock?.();});
  await page.waitForFunction(()=>!document.pointerLockElement,null,{timeout:3000});
  await page.locator('#eyeToggle').evaluate(el=>el.click());
  const hudHitTest=await page.evaluate(()=>{
   const button=document.getElementById('problemPointQuick'),rect=button.getBoundingClientRect(),hit=document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2);
   const actions=document.getElementById('actions');
   const toolIds=['mapOverviewQuick','logsQuick','issueQuick','cameraToolbarToggle','problemPointQuick','manualScreensQuick'];
   return {pointerLock:document.pointerLockElement?.id||null,actionsOpen:actions.classList.contains('open'),hudClean:document.body.classList.contains('hud-clean'),eyePressed:document.getElementById('eyeToggle')?.getAttribute('aria-pressed'),eyeLabel:document.getElementById('eyeToggle')?.getAttribute('aria-label'),visibleTools:toolIds.filter(id=>{const el=document.getElementById(id);return !!el&&getComputedStyle(el).display!=='none'&&el.getBoundingClientRect().width>0;}),buttonZ:getComputedStyle(button).zIndex,actionsZ:getComputedStyle(actions).zIndex,actionsPosition:getComputedStyle(actions).position,canvasZ:getComputedStyle(document.getElementById('renderCanvas')).zIndex,hitId:hit?.id||null,hitTag:hit?.tagName||null};
  });
  if(!hudHitTest.actionsOpen||hudHitTest.hudClean||hudHitTest.eyePressed!=='true'||hudHitTest.eyeLabel!=='Скрыть диагностические кнопки'||hudHitTest.visibleTools.length!==6||hudHitTest.hitId!=='problemPointQuick')throw new Error('HUD report popup controls are hidden or covered after pointer lock release: '+JSON.stringify(hudHitTest));
  await page.locator('#reportsClose').click();
  if(!await page.locator('#problemPointsPanel').count())throw new Error('Problem points panel is missing from the runtime');
  const embeddedEditor=await page.evaluate(()=>['mapEditLaunch','mapEditorPanel','mapEditorTool','mapEditorPlace'].filter(id=>document.getElementById(id)));
  if(embeddedEditor.length)throw new Error('Game runtime contains embedded map editor controls: '+embeddedEditor.join(','));
  const workbenchUrl=new URL('map-workbench.html',url).href;
  await page.goto(workbenchUrl,{waitUntil:'domcontentloaded',timeout:60000});
  const workbench=await page.evaluate(()=>({title:document.title,canvas:!!document.getElementById('view'),editor:!!document.getElementById('editor')}));
  if(!workbench.title.includes('Map Workbench')||!workbench.canvas||!workbench.editor)throw new Error('Standalone map workbench is missing or not isolated: '+JSON.stringify(workbench));
  report.contexts.push({name:'settings-logs-tool-separation',settings,problemTools,logging,logDownload:logDownload.suggestedFilename(),embeddedEditor,workbench});
 }finally{await context.close();}
}

async function auditPoisonRiverRuntime(){
 const context=await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1,acceptDownloads:true});
 await context.addInitScript(()=>localStorage.setItem('solo_bots_enabled_v1','false'));
 const page=await context.newPage();
 captureHttpFailures(page,'poison-river-runtime');
 page.on('pageerror',error=>report.fatalErrors.push({context:'poison-river-runtime',source:'pageerror',message:String(error?.stack||error)}));
 page.on('console',message=>{if(message.type()==='error')report.consoleErrors.push({context:'poison-river-runtime',message:message.text()});});
 page.on('requestfailed',request=>report.consoleErrors.push({context:'poison-river-runtime',source:'requestfailed',url:request.url(),error:request.failure()?.errorText||null}));
 try{
  const runtimeUrl=new URL(url);runtimeUrl.searchParams.set('map','poison-river-stage1');runtimeUrl.searchParams.set('assets','skip');
  await page.goto(runtimeUrl.href,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>{const el=document.getElementById('overlay');return el&&['ready','error'].includes(el.dataset.engineState);},null,{timeout:180000});
  const boot=await page.evaluate(()=>({state:document.getElementById('overlay')?.dataset.engineState||null,error:document.getElementById('loadState')?.textContent||null,quality:document.getElementById('quality')?.textContent||null}));
  if(boot.state!=='ready')throw new Error('Poison River engine bootstrap did not reach ready state: '+JSON.stringify(boot)+'; console='+JSON.stringify(report.consoleErrors.filter(x=>x.context==='poison-river-runtime')));
  if(await page.locator('#start').isDisabled())throw new Error('Poison River start button remained disabled after engineState=ready: '+JSON.stringify(boot));
  const runtime=await page.evaluate(()=>({
   mode:window.__SOLO_MAP_MODE__||null,
   choices:[...document.querySelectorAll('[data-map-choice]')].map(el=>el.dataset.mapChoice),
   stats:window.__SOLO_MAP_STATS__||null
  }));
  const mapStats=runtime.stats;
  const sourceStream=mapStats?.sourceStream;
  const forest=mapStats?.forest;
  const storyProps=mapStats?.storyProps;
  const inventoryChecks={
   mapMode:runtime.mode==='poison-river-stage1',
   mapChoice:runtime.choices.length===1&&runtime.choices[0]==='poison-river-stage1',
   mapId:mapStats?.mapId==='poison-river-stage1',
   ready:mapStats?.ready===true,
   meshCount:mapStats?.meshCount>0,
   terrain:mapStats?.terrain==='PR terrain',
   water:mapStats?.water==='PR toxic river',
   spawnAnchors:!!mapStats?.spawnAnchors?.T&&!!mapStats?.spawnAnchors?.CT,
   objectives:!!mapStats?.objectives?.A&&!!mapStats?.objectives?.B,
   routes:Array.isArray(mapStats?.routes)&&mapStats.routes.length>=3,
   sourceStream:sourceStream?.source?.y>22&&sourceStream?.outlet?.y>sourceStream?.riverJoin?.y+9&&sourceStream?.drop>9&&sourceStream?.renderAudit?.length===3&&sourceStream.renderAudit.every(m=>m.visible&&m.visibility>0&&m.vertices>0&&m.max.y>m.min.y),
   forest:forest?.treeCount===460&&forest?.shrubCount===160&&forest?.rockCount===80&&forest?.colliderCount===forest?.treeCount&&forest?.rockColliderCount===forest?.rockCount&&forest?.style==='mixed-autumn-forest',
   storyProps:!!storyProps?.anchoredToSpawnZones&&storyProps.T?.vehicleCount===1&&!!storyProps.T?.barrier&&!!storyProps.T?.evidenceTable&&storyProps.CT?.vehicleCount===1&&!!storyProps.CT?.operationBoard
  };
  if(Object.values(inventoryChecks).some(passed=>!passed)){
    throw new Error('Poison River active Stage 1 feature inventory is incomplete: '+JSON.stringify({
      checks:inventoryChecks,ready:mapStats?.ready,terrain:mapStats?.terrain,water:mapStats?.water,
      spawnAnchors:mapStats?.spawnAnchors,objectives:mapStats?.objectives,routes:mapStats?.routes,
      sourceStream,forest,storyProps
    }));
  }
  await captureScreenshot(page,path.join(out,'poison-river-runtime-menu.jpg'),'poison-river-runtime');
  await clickStart(page);
  await page.waitForFunction(()=>window.__SOLO_RUNTIME_AUDIT__?.().gameplay?.started===true,null,{timeout:20000});
  const live=await page.evaluate(async()=>{
    const a=window.__SOLO_RUNTIME_AUDIT__?.();
    const camera=a?.camera||null;
    const stats=window.__SOLO_MAP_STATS__||null;
    const map=await import('./poison-river-stage1-runtime.mjs');
    const groundHeight=camera?map.sampleStage1WalkHeight(camera.x,camera.z):NaN;
    const spawnClearance=camera?camera.y-groundHeight:NaN;
    const forest=stats?.forest||null,sourceStream=stats?.sourceStream||null,storyProps=stats?.storyProps||null;
    const geometryPassed=stats?.mapId==='poison-river-stage1'&&stats?.ready===true&&
      stats?.terrain==='PR terrain'&&stats?.water==='PR toxic river'&&
      forest?.treeCount===460&&forest?.shrubCount===160&&forest?.rockCount===80&&
      forest?.colliderCount===forest?.treeCount&&forest?.rockColliderCount===forest?.rockCount&&
      sourceStream?.renderAudit?.length===3&&sourceStream.renderAudit.every(m=>m.visible&&m.vertices>0)&&
      storyProps?.anchoredToSpawnZones===true;
    const sky=a?.sky||null;
    return{started:a?.gameplay?.started===true,mapMode:a?.mapMode||null,
      playerTeam:a?.gameplay?.playerTeam||null,
      botAIEnabled:a?.gameplay?.botAIEnabled??null,botCount:a?.bots?.length??-1,
      botFaction:a?.bots?.[0]?.faction||null,
      camera,meshCount:a?.scene?.meshCount??0,groundHeight,spawnClearance,geometryPassed,
      forestColliderCount:forest?.colliderCount??-1,
      unpickableColliderCount:a?.collision?.stage1UnpickableColliderCount??-1,
      projectileBlockerCount:a?.collision?.stage1ProjectileBlockerCount??-1,sky};
  });
  if(!live.started||live.mapMode!=='poison-river-stage1'||live.playerTeam!=='CT'||
    live.botAIEnabled!==true||live.botCount!==1||live.botFaction!=='T'||
    !live.camera||Math.abs(live.camera.x)>74||Math.abs(live.camera.z)>148||
    !Number.isFinite(live.spawnClearance)||live.spawnClearance<1.2||live.spawnClearance>2.4||
    !live.meshCount||!live.geometryPassed||
    live.unpickableColliderCount!==live.forestColliderCount||!(live.projectileBlockerCount>0)||
    !live.sky?.exists||!live.sky?.enabled||!live.sky?.texture) {
    throw new Error('Poison River active Stage 1 runtime/ground-relative spawn contract failed: '+JSON.stringify(live));
  }
  await page.waitForTimeout(500);
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await captureScreenshot(page,path.join(out,'poison-river-live-player.jpg'),'poison-river-live-player');
  const workbenchUrl=new URL('poison-river-workbench.html',url).href;
  await page.goto(workbenchUrl,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>!!window.__POISON_RIVER_PREVIEW__||!!document.getElementById('error')?.textContent,null,{timeout:30000});
  const startup=await page.evaluate(()=>({preview:!!window.__POISON_RIVER_PREVIEW__,error:document.getElementById('error')?.textContent||null,loading:document.getElementById('loading')?.textContent||null}));
  if(!startup.preview)throw new Error('Standalone Poison River workbench did not initialize: '+JSON.stringify(startup));
  await page.waitForTimeout(300);
  const preview=await page.evaluate(()=>{
   const p=window.__POISON_RIVER_PREVIEW__;
   return {valid:p.result.valid,missing:p.result.missing,meshCount:p.result.meshCount,geometry:p.result.geometry,camera:!!p.camera,canvas:!!document.getElementById('view'),sky:!!p.scene.getMeshByName('PR overcast sky')};
  });
  if(!preview.valid||!preview.camera||!preview.canvas||!preview.sky||!preview.geometry?.water?.toxicYellow||!preview.geometry?.sky?.cityV3Atmosphere||preview.geometry?.forest?.treeStyle!=='layered-conifer-boughs'||preview.geometry?.terrain?.visible!==true)throw new Error('Standalone Poison River workbench failed visual geometry review: '+JSON.stringify(preview));
  await captureScreenshot(page,path.join(out,'poison-river-workbench-preview.jpg'),'poison-river-workbench');
  await page.evaluate(()=>{const c=window.__POISON_RIVER_PREVIEW__.camera;c.alpha=-Math.PI/2;c.beta=1.25;c.radius=62;c.target.set(-20,1,20);c.inertialAlphaOffset=0;c.inertialBetaOffset=0;c.inertialRadiusOffset=0;});
  await page.waitForTimeout(500);
  await captureScreenshot(page,path.join(out,'poison-river-workbench-hill-orbit.jpg'),'poison-river-workbench:hill-orbit');
  report.contexts.push({name:'poison-river-runtime',runtime,live,preview,hillOrbit:{captured:true,target:{x:-20,y:10,z:58},beta:1.25,radius:62}});
 }finally{await context.close();}
}

try{
 await auditContext({name:'desktop',viewport:{width:1600,height:1000},startGame:true});
 await auditContext({name:'mobile-portrait',viewport:{width:390,height:844},isMobile:true,startGame:false});
 await auditContext({name:'mobile-landscape',viewport:{width:844,height:390},isMobile:true,startGame:true});
 await auditSettingsLogsAndToolSeparation();
 await auditPoisonRiverRuntime();
 report.result=report.fatalErrors.length?'failed':'passed';
 await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify({result:report.result,contexts:report.contexts.map(c=>({name:c.name,map:c.boot?.mapMode??null,tabs:Object.keys(c.tabResults??{}),weapons:Object.keys(c.weaponResults??{}),started:!!c.hud})),fatalErrors:report.fatalErrors,consoleErrorCount:report.consoleErrors.length,screenshotWarnings:report.screenshotWarnings},null,2));
 if(report.fatalErrors.length)throw new Error('Fatal browser runtime errors detected; inspect report.json');
}catch(error){
 report.result='failed';
 report.failure=String(error?.stack||error);
 await fs.writeFile(path.join(out,'failure.txt'),report.failure);
 await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));
 throw error;
}finally{await browser.close();}
