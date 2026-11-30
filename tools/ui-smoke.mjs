import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const out='artifacts/ui-audit';
const url='http://127.0.0.1:4173/engine/v2/index.html';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
const report={schema:'solo-ui-audit-v1',capturedAt:new Date().toISOString(),branch:process.env.GITHUB_REF_NAME||null,commit:process.env.GITHUB_SHA||null,contexts:[],fatalErrors:[],consoleErrors:[],screenshotWarnings:[]};

async function captureScreenshot(page,file,contextName){
 try{return await page.screenshot({path:file,animations:'allow',type:'jpeg',quality:72,scale:'css',timeout:15000});}
 catch(error){report.screenshotWarnings.push({context:contextName,file:path.basename(file),message:String(error?.message||error)});return null;}
}

async function auditContext({name,viewport,isMobile=false,startGame=false}){
 const context=await browser.newContext({viewport,deviceScaleFactor:1,isMobile,hasTouch:isMobile});
 const page=await context.newPage();
 page.on('pageerror',error=>report.fatalErrors.push({context:name,source:'pageerror',message:String(error?.stack||error)}));
 page.on('console',message=>{
  if(message.type()==='error'){
   const item={context:name,message:message.text()};
   report.consoleErrors.push(item);
   if(/Uncaught|TypeError|ReferenceError|SyntaxError/.test(message.text()))report.fatalErrors.push(item);
  }
 });
 try{
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
  await captureScreenshot(page,path.join(out,name+'-01-loading.jpg'),name+':loading');
  await page.waitForFunction(()=>{
   const overlay=document.getElementById('overlay');
   return overlay&&['ready','error'].includes(overlay.dataset.engineState);
  },null,{timeout:180000});
  const boot=await page.evaluate(()=>{
   const overlay=document.getElementById('overlay');
   return {state:overlay?.dataset.engineState||null,error:document.getElementById('loadState')?.textContent||null,title:document.querySelector('#card h1')?.textContent||null,menuTabs:[...document.querySelectorAll('[data-menu-tab]')].map(x=>x.dataset.menuTab),weaponTabs:[...document.querySelectorAll('#weaponLoadout [data-menu-weapon]')].map(x=>x.dataset.menuWeapon),legacyWeaponButtons:document.querySelectorAll('#weaponBar button').length,mapMode:window.__SOLO_MAP_MODE__||null,approvedViews:window.__SOLO_APPROVED_VIEWS__?.length??null};
  });
  if(boot.state!=='ready')throw new Error(name+': engine failed to reach ready state: '+JSON.stringify(boot));
  if(boot.weaponTabs.join(',')!=='knife,pistol,rifle')throw new Error(name+': expected exactly knife/pistol/rifle menu tabs, got '+boot.weaponTabs.join(','));
  if(boot.mapMode!=='city-v3')throw new Error(name+': City V3 is not the active default map: '+boot.mapMode);
  if(boot.approvedViews!==30)throw new Error(name+': expected 30 approved camera views, got '+boot.approvedViews);
  if(boot.legacyWeaponButtons!==0)throw new Error(name+': legacy in-round weapon buttons remain in the HTML');

  const tabResults={};
  for(const tab of ['play','settings','logs']){
   await page.locator('[data-menu-tab="'+tab+'"]').click();
   await page.waitForFunction(t=>document.querySelector('[data-menu-tab="'+t+'"]')?.classList.contains('active')&&document.getElementById('pane-'+t)?.classList.contains('active'),tab,{timeout:5000});
   tabResults[tab]=await page.evaluate(t=>({active:document.getElementById('pane-'+t)?.classList.contains('active'),visible:!!document.getElementById('pane-'+t)&&getComputedStyle(document.getElementById('pane-'+t)).display!=='none'}),tab);
   if(!tabResults[tab].active)throw new Error(name+': menu tab '+tab+' did not activate');
  }
  await page.locator('[data-menu-tab="play"]').click();
  await page.locator('#selectT').click();
  if(!await page.locator('#selectT').evaluate(el=>el.classList.contains('selected')))throw new Error(name+': T team selection failed');
  await page.locator('#selectCT').click();
  if(!await page.locator('#selectCT').evaluate(el=>el.classList.contains('selected')))throw new Error(name+': CT team selection failed');
  const weaponResults={};
  const expected={knife:'БОЕВОЙ НОЖ',pistol:'9 ММ · ПИСТОЛЕТ',rifle:'M4 · ВИНТОВКА'};
  for(const [slot,label] of Object.entries(expected)){
   await page.locator('#weaponLoadout [data-menu-weapon="'+slot+'"]').click();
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
  let hud=null,runtime=null;
  if(startGame){
   await page.locator('#start').click();
   await page.waitForFunction(()=>{const el=document.getElementById('overlay');return el&&getComputedStyle(el).display==='none';},null,{timeout:20000});
   await page.waitForTimeout(1200);
   hud=await page.evaluate(()=>{
    const bar=document.getElementById('weaponBar'),touch=document.getElementById('touch');
    return {overlayDisplay:getComputedStyle(document.getElementById('overlay')).display,weaponBarDisplay:getComputedStyle(bar).display,weaponBarChildren:bar.children.length,weaponName:document.getElementById('weaponName')?.textContent,touchDisplay:getComputedStyle(touch).display,canvasWidth:document.getElementById('renderCanvas')?.width,canvasHeight:document.getElementById('renderCanvas')?.height};
   });
   if(hud.overlayDisplay!=='none')throw new Error(name+': start button did not close the menu');
   if(hud.weaponBarDisplay!=='none'||hud.weaponBarChildren!==0)throw new Error(name+': old in-round weapon bar is still active');
   if(isMobile&&hud.touchDisplay==='none')throw new Error(name+': mobile touch controls are not visible');
   // Keep the viewport fixed for this browser context. Chromium may report
   // its headless window as maximized/fullscreen after WebGL starts, making
   // Browser.setWindowBounds (used by setViewportSize) fail on CI runners.
   runtime=await page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__?.({captureScale:1})||null);
   // Do not await requestAnimationFrame here: a stalled headless compositor can
   // suspend RAF indefinitely even while the DOM and diagnostics remain usable.
   await page.waitForTimeout(200);
   if(!runtime)throw new Error(name+': runtime visual diagnostics are missing');
   if(runtime.camera.maxZ<600)throw new Error(name+': camera far plane is too short for the City V3 sky dome');
   if(!isMobile&&Math.abs(runtime.camera.rotation.x)>.25)throw new Error(name+': desktop camera pitched away from the street at initial spawn: '+JSON.stringify(runtime.camera.rotation));
   if(!runtime.sky.exists||runtime.sky.followDistance>.5)throw new Error(name+': City V3 sky dome is not following the active camera: '+JSON.stringify(runtime.sky));
   if(!runtime.sky.texture?.includes('V3 sunset equirectangular atmosphere'))throw new Error(name+': equirectangular sunset sky texture is not active: '+JSON.stringify(runtime.sky));
   if(runtime.viewmodel?.mode!=='procedural-articulated'||!runtime.viewmodel.proceduralArmsEnabled)throw new Error(name+': articulated hands are not active by default: '+JSON.stringify(runtime.viewmodel));
   // SwiftShader runs WebGL on CPU in GitHub's headless runner. Reduce the
   // capture viewport and keep screenshots best-effort so compositor stalls do
   // not prevent functional UI checks from running.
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
  const result={name,viewport,isMobile,boot,tabResults,weaponResults,layout,hud,runtime};
  report.contexts.push(result);
  return result;
 }finally{await context.close();}
}

async function auditSettingsLogsAndMapEditor(){
 const context=await browser.newContext({viewport:{width:1600,height:1000},deviceScaleFactor:1});
 const page=await context.newPage();
 page.on('pageerror',error=>report.fatalErrors.push({context:'settings-logs-map-editor',source:'pageerror',message:String(error?.stack||error)}));
 try{
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>{const overlay=document.getElementById('overlay');return overlay&&['ready','error'].includes(overlay.dataset.engineState);},null,{timeout:180000});
  await page.locator('[data-menu-tab="settings"]').click();
  await page.locator('#lookSensitivity').evaluate(el=>{el.value='1.5';el.dispatchEvent(new Event('input',{bubbles:true}));});
  await page.locator('#fieldOfView').evaluate(el=>{el.value='90';el.dispatchEvent(new Event('input',{bubbles:true}));});
  await page.locator('#showMinimap').uncheck();
  const settings=await page.evaluate(()=>({sensitivity:document.getElementById('lookSensitivityValue').textContent,fov:document.getElementById('fieldOfViewValue').textContent,minimapDisplay:getComputedStyle(document.getElementById('minimap')).display}));
  if(settings.sensitivity!=='1.50×'||settings.fov!=='90°'||settings.minimapDisplay!=='none')throw new Error('Settings controls did not apply: '+JSON.stringify(settings));
  await page.locator('#showMinimap').check();

  await page.locator('[data-menu-tab="logs"]').click();
  const cameraCount=await page.locator('#approvedViewSelect option').count();
  if(cameraCount!==30)throw new Error('Expected 30 camera selector options, got '+cameraCount);
  await page.locator('#approvedViewSelect').selectOption('2');
  await page.locator('#approvedViewGo').click();
  const approvedCamera=await page.locator('#approvedViewStatus').textContent();
  if(!approvedCamera.includes('КАМЕРА 02 / 30'))throw new Error('Approved camera selector failed: '+approvedCamera);
  await page.locator('#logsStart').click();
  const logging=await page.locator('#logsStatus').textContent();
  if(!logging.includes('ЗАПИСЬ ИДЁТ'))throw new Error('Log recording did not start');
  const logDownloadPromise=page.waitForEvent('download',{timeout:10000});
  await page.locator('#logsDownload').click();
  const logDownload=await logDownloadPromise;
  await page.locator('#logsStart').click();
  if(!logDownload.suggestedFilename().endsWith('.json'))throw new Error('Log export did not produce JSON');

  await page.goto(url+'?mode=edit',{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>{const overlay=document.getElementById('overlay');return overlay&&['ready','error'].includes(overlay.dataset.engineState);},null,{timeout:180000});
  const mode=await page.evaluate(()=>({mapMode:window.__SOLO_MAP_MODE__||null,button:document.getElementById('start')?.textContent||null}));
  if(mode.button!=='НАЧАТЬ ОСМОТР')throw new Error('Map editor route did not switch to inspection mode: '+JSON.stringify(mode));
  await page.locator('#start').click();
  await page.waitForFunction(()=>getComputedStyle(document.getElementById('overlay')).display==='none'&&!document.getElementById('mapEditorPanel').hidden,null,{timeout:20000});
  const tools=await page.locator('#mapEditorTool option').evaluateAll(items=>items.map(x=>x.value));
  if(tools.join(',')!=='wall,door,lamp,bench,puddle')throw new Error('Map editor tools are incomplete: '+tools.join(','));
  await page.locator('#mapEditorTool').selectOption('lamp');
  const editorLayer=await page.locator('#mapEditorPanel').evaluate(panel=>({
    popoverOpen:panel.matches(':popover-open'),
    pointerLockTarget:document.pointerLockElement?.id||null,
    canvasPointerEvents:getComputedStyle(document.getElementById('renderCanvas')).pointerEvents,
    inputLayerPointerEvents:getComputedStyle(document.getElementById('mapEditorInputLayer')).pointerEvents,
    hitTarget:(()=>{const r=document.querySelector('#mapEditorPlace').getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('#mapEditorPlace')?.id||null;})()
  }));
  if(editorLayer.pointerLockTarget==='renderCanvas')throw new Error('Map editor incorrectly retained pointer lock on the render canvas: '+JSON.stringify(editorLayer));
  if(!editorLayer.popoverOpen||editorLayer.hitTarget!=='mapEditorPlace'||editorLayer.canvasPointerEvents!=='none'||editorLayer.inputLayerPointerEvents!=='auto')throw new Error('Map editor controls/input layer are not isolated from the render canvas: '+JSON.stringify(editorLayer));
  await page.locator('#mapEditorPlace').click();
  const editorStatus=await page.locator('#mapEditorStatus').textContent();
  if(!editorStatus.includes('Коснись свободного места'))throw new Error('Map editor placement control did not arm: '+editorStatus);
  const inputLayer=page.locator('#mapEditorInputLayer');
  if(await inputLayer.count()!==1)throw new Error('Dedicated map editor input layer is missing');
  await inputLayer.click({position:{x:800,y:850}});
  const pointerLockAfterPlacement=await page.evaluate(()=>({target:document.pointerLockElement?.id||null,canvasPointerEvents:getComputedStyle(document.getElementById('renderCanvas')).pointerEvents,inputLayerPointerEvents:getComputedStyle(document.getElementById('mapEditorInputLayer')).pointerEvents,undoHit:(()=>{const r=document.querySelector('#mapEditorUndo').getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('#mapEditorUndo')?.id||null;})()}));
  if(pointerLockAfterPlacement.target==='renderCanvas'||pointerLockAfterPlacement.canvasPointerEvents!=='none'||pointerLockAfterPlacement.inputLayerPointerEvents!=='auto'||pointerLockAfterPlacement.undoHit!=='mapEditorUndo')throw new Error('Map editor lost DOM pointer access after placement: '+JSON.stringify(pointerLockAfterPlacement));
  const placedStatus=await page.locator('#mapEditorStatus').textContent();
  if(!placedStatus.startsWith('Поставлено: lamp'))throw new Error('Map editor failed to place a lamp on the ground: '+placedStatus);
  await page.locator('#mapEditorUndo').click();
  const undoStatus=await page.locator('#mapEditorStatus').textContent();
  if(!undoStatus.includes('Удалён последний объект: lamp'))throw new Error('Map editor undo failed: '+undoStatus);
  await page.locator('#mapEditorSave').click();
  const saveStatus=await page.locator('#mapEditorStatus').textContent();
  const exportPromise=page.waitForEvent('download',{timeout:10000});
  await page.locator('#mapEditorExport').click();
  const exported=await exportPromise;
  if(!exported.suggestedFilename().endsWith('.json'))throw new Error('Map editor export did not produce JSON: '+exported.suggestedFilename());
  report.contexts.push({name:'settings-logs-map-editor',settings,approvedCamera,logging,logDownload:logDownload.suggestedFilename(),mapMode:mode.mapMode,tools,editorStatus,placedStatus,undoStatus,saveStatus,exported:exported.suggestedFilename()});
 }finally{await context.close();}
}


async function auditWorldForgeWorkbench(){
 for(const profile of [{name:'worldforge-desktop',viewport:{width:1600,height:1000},isMobile:false},{name:'worldforge-mobile',viewport:{width:390,height:844},isMobile:true}]){
  const context=await browser.newContext({viewport:profile.viewport,deviceScaleFactor:1,isMobile:profile.isMobile,hasTouch:profile.isMobile});
  const page=await context.newPage();
  page.on('pageerror',error=>report.fatalErrors.push({context:profile.name,source:'pageerror',message:String(error?.stack||error)}));
  try{
   await page.goto('http://127.0.0.1:4173/engine/v2/map-workbench.html',{waitUntil:'domcontentloaded',timeout:60000});
   await page.waitForFunction(()=>document.getElementById('loading')?.hidden||document.getElementById('error')?.style.display==='block',null,{timeout:180000});
   const boot=await page.evaluate(()=>({error:document.getElementById('error')?.textContent||'',objects:window.__WET_GROUND_WORKBENCH__?.objects?.length??0,stats:document.getElementById('stats')?.textContent||''}));
   if(boot.error||!boot.objects||!boot.stats)throw new Error(profile.name+': Map Workbench did not initialize: '+JSON.stringify(boot));
   await page.locator('#textureAudit').click();
   await page.waitForFunction(()=>document.getElementById('auditReport')?.textContent.includes('UV TEXTURE AUDIT'),null,{timeout:30000});
   const audit=await page.locator('#auditReport').textContent();
   if(!audit.includes('Meshes:')||!audit.includes('triangles:'))throw new Error(profile.name+': UV audit report is incomplete: '+audit.slice(0,500));
   await captureScreenshot(page,path.join(out,profile.name+'-workbench.jpg'),profile.name);
   report.contexts.push({name:profile.name,workbenchObjects:boot.objects,stats:boot.stats,uvAudit:audit.slice(0,1000)});
  }finally{await context.close();}
 }
}

try{
 await auditContext({name:'desktop',viewport:{width:1600,height:1000},startGame:true});
 await auditContext({name:'mobile-portrait',viewport:{width:390,height:844},isMobile:true,startGame:false});
 await auditContext({name:'mobile-landscape',viewport:{width:844,height:390},isMobile:true,startGame:true});
 await auditSettingsLogsAndMapEditor();
 await auditWorldForgeWorkbench();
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
