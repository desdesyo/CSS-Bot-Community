import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { MODEL_METRICS_PATTERN } from './worldforge-reference-assertions.mjs';

const url=process.env.SOLO_REFERENCE_URL;
if(!url)throw new Error('SOLO_REFERENCE_URL is required');
await mkdir('artifacts/worldforge-reference-audit',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const errors=[];let uploadPayload=null,downloadCount=0;
async function waitForModelMetrics(page,label,timeout=15000){
 try{await page.waitForFunction(pattern=>new RegExp(pattern,'i').test(document.querySelector('#metrics')?.textContent||''),MODEL_METRICS_PATTERN.source,{timeout});}
 catch(error){const state=await page.evaluate(()=>({metrics:document.querySelector('#metrics')?.textContent||'',status:document.querySelector('#assetLibraryStatus')?.textContent||'',model:window.__WORLDFORGE_REFERENCE__?.activeModelRoot?.name||null,spin:window.__WORLDFORGE_REFERENCE__?.spinEnabled}));throw new Error(label+' metrics did not become ready: '+JSON.stringify(state)+'; browserErrors='+errors.join(' | ')+'; '+error.message);}
}
try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push('pageerror: '+e.message));
 page.on('download',()=>downloadCount++);
 await page.route('https://api.github.com/repos/desdesyo/CSS-Bot-Community/contents/**',async route=>{const req=route.request();uploadPayload=JSON.parse(req.postData()||'{}');await route.fulfill({status:201,contentType:'application/json',body:JSON.stringify({content:{path:req.url().split('/contents/')[1]}})});});
 page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text())});
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000});
 await waitForModelMetrics(page,'initial model',20000);
 const requestedModel=new URL(url).searchParams.get('asset')||new URL(url).searchParams.get('model');
 if(requestedModel==='tarrhun-bottle') await page.waitForFunction(()=>document.querySelector('#assetLibraryStatus')?.textContent.includes('бутылка тархуна 0,5 л'),undefined,{timeout:10000});
 await page.waitForTimeout(1200);
 const fullscreen=await page.locator('#metricsPanel').evaluate(el=>({metrics:el.children[0]?.id,button:el.children[1]?.id,label:el.children[1]?.textContent}));
 assert.equal(fullscreen.metrics,'metrics','fullscreen control must sit directly below Verts');
 assert.equal(fullscreen.button,'fullscreenBtn');
 assert.match(fullscreen.label,/НА ВЕСЬ ЭКРАН/);
 const layout=await page.evaluate(()=>{
  const a=document.querySelector('aside').getBoundingClientRect();
  const m=document.querySelector('main').getBoundingClientRect();
  const c=document.querySelector('#view').getBoundingClientRect();
  const h=document.querySelector('#drawerHeader').getBoundingClientRect();
  const f=document.querySelector('#fullscreenBtn').getBoundingClientRect();
  const v=document.querySelector('#metrics').getBoundingClientRect();
  return {viewport:{width:innerWidth,height:innerHeight},drawer:{height:a.height,ratio:a.height/innerHeight,headerHeight:h.height,contentDisplay:getComputedStyle(document.querySelector('#drawerContent')).display},main:{height:m.height,ratio:m.height/innerHeight},canvas:{width:c.width,height:c.height},fullscreen:{visible:f.width>0&&f.height>0,top:f.top,bottom:f.bottom,vertsBottom:v.bottom}};
 });
 assert.ok(layout.drawer.ratio>.045&&layout.drawer.ratio<.09,'drawer must start collapsed to a narrow title bar: '+JSON.stringify(layout));
 assert.equal(layout.drawer.contentDisplay,'none','collapsed drawer must hide every tool button');
 assert.ok(layout.main.ratio>.98,'3D viewport must occupy the full screen behind the drawer: '+JSON.stringify(layout));
 assert.ok(layout.fullscreen.visible&&layout.fullscreen.top>=layout.fullscreen.vertsBottom,'fullscreen button must be visible directly under Verts: '+JSON.stringify(layout));
 assert.equal(await page.locator('#drawerArrow').textContent(),'›','collapsed drawer arrow must point right');
 await page.screenshot({path:'artifacts/worldforge-reference-audit/mobile-pen-drawer-collapsed.png'});
 await page.locator('#drawerHeader').click();
 await page.waitForFunction(()=>document.querySelector('aside').classList.contains('open'));
 await page.waitForFunction(()=>document.querySelector('aside').getBoundingClientRect().height/innerHeight>.45,undefined,{timeout:5000});
 const expanded=await page.evaluate(()=>({height:document.querySelector('aside').getBoundingClientRect().height,ratio:document.querySelector('aside').getBoundingClientRect().height/innerHeight,display:getComputedStyle(document.querySelector('#drawerContent')).display,scrollHeight:document.querySelector('#drawerContent').scrollHeight,clientHeight:document.querySelector('#drawerContent').clientHeight,arrow:getComputedStyle(document.querySelector('#drawerArrow')).transform}));
 assert.ok(expanded.ratio>.45&&expanded.ratio<.60,'expanded drawer should occupy about half screen: '+JSON.stringify(expanded));
 assert.equal(expanded.display,'block','expanded drawer content must be visible');
 assert.ok(expanded.scrollHeight>expanded.clientHeight,'expanded drawer contents must scroll vertically');
 await page.screenshot({path:'artifacts/worldforge-reference-audit/mobile-pen-drawer-expanded.png'});
 await page.locator('#drawerHeader').click();
 await page.waitForFunction(()=>!document.querySelector('aside').classList.contains('open'));
 assert.equal(await page.locator('#drawerArrow').textContent(),'›','drawer must return to right-arrow collapsed state');
 await page.screenshot({path:'artifacts/worldforge-reference-audit/mobile-pen.png'});
 await page.locator('#drawerHeader').click();
 await page.waitForFunction(()=>document.querySelector('aside').classList.contains('open'));
 await page.locator('#openPen').click();
 await page.locator('#modelMenu.open').waitFor();
 const selectableModels=await page.locator('#modelMenu [data-model]').evaluateAll(nodes=>nodes.map(node=>node.dataset.model));
 const requiredModels=['ballpoint-pen','mp5a3-r4','ak74','diamond-fork','tarrhun-bottle','gaming-monitor','car-wheel','cat-figurine','cottage','cottage-nordic','cottage-mediterranean','cottage-alpine','cottage-contemporary','cottage-brick','legacy-solo-cottage','legacy-antique-casket-key','legacy-faceted-glass-tray','legacy-forest-stump-diorama','legacy-solo-ga-neon-sign'];
 assert.ok(selectableModels.length>=requiredModels.length,'model picker must contain every required authored and migrated model: '+JSON.stringify(selectableModels));
 assert.equal(new Set(selectableModels).size,selectableModels.length,'model picker must not contain duplicate model IDs');
 for(const modelId of requiredModels)assert.ok(selectableModels.includes(modelId),'model picker is missing '+modelId);
 const cottageVariants=[{id:'cottage',variant:'modern'},{id:'cottage-nordic',variant:'nordic'},{id:'cottage-mediterranean',variant:'mediterranean'},{id:'cottage-alpine',variant:'alpine'},{id:'cottage-contemporary',variant:'contemporary'},{id:'cottage-brick',variant:'brick'}];
 for(let index=0;index<cottageVariants.length;index++){
   if(index>0){await page.locator('#openPen').click();await page.locator('#modelMenu.open').waitFor();}
   const item=cottageVariants[index];
   await page.locator('#modelMenu [data-model="'+item.id+'"]').click();
   await page.waitForFunction(expected=>window.__WORLDFORGE_REFERENCE__?.activeModelRoot?.metadata?.worldForge?.variant===expected,item.variant,{timeout:15000});
   await waitForModelMetrics(page,'Cottage '+item.id,15000);
   const house=await page.evaluate(()=>{const root=window.__WORLDFORGE_REFERENCE__?.activeModelRoot;return{variant:root?.metadata?.worldForge?.variant,meshCount:root?.getChildMeshes?.(false)?.length||0,partCount:root?.metadata?.worldForge?.partCount||0,triangleCount:root?.metadata?.worldForge?.triangleCount||0};});
   assert.equal(house.variant,item.variant,'wrong house style loaded for '+item.id);
   assert.ok(house.meshCount>0&&house.partCount>0&&house.triangleCount>0,'house variant must build non-empty authored geometry: '+JSON.stringify({id:item.id,house}));
   await page.screenshot({path:'artifacts/worldforge-reference-audit/'+item.id+'.png'});
 }
 await page.locator('#drawerContent').evaluate(el=>el.scrollTop=el.scrollHeight);
 await page.locator('#latheProfile').fill(JSON.stringify([{radius:.22,height:0},{radius:.25,height:.08},{radius:.18,height:.5},{radius:.12,height:.8},{radius:.16,height:.92}]));
 await page.locator('#buildLathe').click();
 await page.waitForFunction(()=>window.__WORLDFORGE_REFERENCE__?.objects?.some(mesh=>mesh.metadata?.worldForge?.kind==='parametric-lathe'),undefined,{timeout:10000});
 const lathe=await page.evaluate(()=>{const mesh=window.__WORLDFORGE_REFERENCE__?.objects?.find(item=>item.metadata?.worldForge?.kind==='parametric-lathe');return{kind:mesh?.metadata?.worldForge?.kind,closed:mesh?.metadata?.worldForge?.expectedClosed,vertices:mesh?.getTotalVertices?.()||0,triangles:(mesh?.getTotalIndices?.()||0)/3};});
 assert.equal(lathe.kind,'parametric-lathe','native lathe geometry must be created in the live mobile modeler');
 assert.equal(lathe.closed,true,'lathe metadata must declare a closed authored solid');
 assert.ok(lathe.vertices>0&&lathe.triangles>0,'lathe must contain real render geometry');
 await waitForModelMetrics(page,'parametric lathe');
 await page.screenshot({path:'artifacts/worldforge-reference-audit/mobile-parametric-lathe.png'});
 await page.locator('#openPen').click();
 await page.locator('#modelMenu.open').waitFor();
 await page.locator('[data-model="ak74"]').click();
 await page.waitForFunction(()=>document.querySelector('#assetLibraryStatus')?.textContent.includes('авторская модель АК-74'),undefined,{timeout:15000});
 await waitForModelMetrics(page,'AK-74');
 const ak74Spin=await page.evaluate(()=>({enabled:window.__WORLDFORGE_REFERENCE__?.spinEnabled,rotation:window.__WORLDFORGE_REFERENCE__?.activeModelRoot?.rotation.y}));
 assert.equal(ak74Spin.enabled,true,'AK-74 must launch with its turntable enabled');
 await page.waitForTimeout(500);
 const ak74RotationAfter=await page.evaluate(()=>window.__WORLDFORGE_REFERENCE__?.activeModelRoot?.rotation.y);
 assert.notEqual(ak74RotationAfter,ak74Spin.rotation,'AK-74 turntable must rotate the actual model');
 await page.screenshot({path:'artifacts/worldforge-reference-audit/mobile-ak74-turntable.png'});
 await page.locator('#openPen').click();
 await page.locator('[data-model="diamond-fork"]').click();
 await page.waitForFunction(()=>document.querySelector('#assetLibraryStatus')?.textContent.includes('алмазная вилка'),undefined,{timeout:15000});
 await waitForModelMetrics(page,'Diamond fork');
 await page.locator('#drawerHeader').click();
 await page.waitForFunction(()=>!document.querySelector('aside').classList.contains('open'));
 await page.waitForTimeout(800);
 await page.screenshot({path:'artifacts/worldforge-reference-audit/mobile-diamond-fork.png'});
 await page.locator('#drawerHeader').click();
 await page.waitForFunction(()=>document.querySelector('aside').classList.contains('open'));
 await page.locator('#openPen').click();
 await page.locator('[data-model="tarrhun-bottle"]').click();
 await page.waitForFunction(()=>document.querySelector('#assetLibraryStatus')?.textContent.includes('бутылка тархуна 0,5 л'),undefined,{timeout:15000});
 await waitForModelMetrics(page,'Tarrhun bottle',15000);
 await page.locator('#drawerHeader').click();
 await page.waitForFunction(()=>!document.querySelector('aside').classList.contains('open'));
 await page.waitForTimeout(800);
 await page.screenshot({path:'artifacts/worldforge-reference-audit/mobile-tarrhun-bottle.png'});
 await page.locator('#drawerHeader').click();
 await page.waitForFunction(()=>document.querySelector('aside').classList.contains('open'));
 await page.locator('#openPen').click();
 await page.locator('[data-model="mp5a3-r4"]').click();
 await page.waitForFunction(()=>document.querySelector('#assetLibraryStatus')?.textContent.includes('MP5A3 R4'),undefined,{timeout:15000});
 await waitForModelMetrics(page,'MP5A3 R4',15000);
 await page.waitForTimeout(800);
 await page.screenshot({path:'artifacts/worldforge-reference-audit/mobile-mp5a3-r4.png'});
 await page.locator('#openPen').click();
 await page.locator('[data-model="ballpoint-pen"]').click();
 await page.waitForFunction(()=>document.querySelector('#assetLibraryStatus')?.textContent.includes('шариковая ручка'),undefined,{timeout:15000});
 await page.waitForTimeout(800);
 await page.screenshot({path:'artifacts/worldforge-reference-audit/mobile-pen-restored.png'});
 await page.locator('#openPen').click();
 await page.locator('[data-model="gaming-monitor"]').click();
 await page.waitForFunction(()=>document.querySelector('#assetLibraryStatus')?.textContent.includes('игровой монитор SOLO'),undefined,{timeout:15000});
 await waitForModelMetrics(page,'gaming monitor',15000);
 await page.waitForTimeout(800);
 await page.screenshot({path:'artifacts/worldforge-reference-audit/mobile-gaming-monitor.png'});
 await page.locator('#openPen').click();
 await page.locator('[data-model="car-wheel"]').click();
 await page.waitForFunction(()=>document.querySelector('#assetLibraryStatus')?.textContent.includes('автомобильное колесо SOLO GA'),undefined,{timeout:15000});
 await waitForModelMetrics(page,'car wheel',15000);
 await page.waitForFunction(()=>!!window.__WORLDFORGE_REFERENCE__?.activeModelRoot,undefined,{timeout:10000});
 if(await page.locator('aside').evaluate(el=>el.classList.contains('open'))){await page.locator('#drawerHeader').click();await page.waitForFunction(()=>!document.querySelector('aside').classList.contains('open'));}
 const modelerControls=await page.evaluate(()=>({
  spin:!!document.querySelector('#spinModelBtn'),
  fill:!!document.querySelector('#fillLightBtn'),
  background:!!document.querySelector('#backgroundMode'),
  inspection:!!document.querySelector('#inspectionPanel'),
  fullscreen:!!document.querySelector('#fullscreenBtn'),
  cameraRadius:window.__WORLDFORGE_REFERENCE__.camera.radius
 }));
 assert.ok(modelerControls.spin&&modelerControls.fill&&modelerControls.background&&modelerControls.inspection&&modelerControls.fullscreen,'All modeler controls must be present: '+JSON.stringify(modelerControls));
 assert.ok(modelerControls.cameraRadius>=4,'Car wheel must open fully framed, not cropped: '+JSON.stringify(modelerControls));
 const wheelGeometry=await page.evaluate(()=>{const w=window.__WORLDFORGE_REFERENCE__.carWheel;const meshes=w?.meshes||[];return {meshCount:meshes.length,vertexCount:meshes.reduce((n,m)=>n+(m.getTotalVertices?.()||0),0),nonOpaque:meshes.filter(m=>!m.material||m.material.alpha!==1||m.material.transparencyMode!==0).length,missingDepthWrite:meshes.filter(m=>!m.material?.forceDepthWrite).length,missingTwoSided:meshes.filter(m=>m.material?.backFaceCulling!==false||m.material?.twoSidedLighting!==true).length,tyre:meshes.filter(m=>m.name.includes('sealed radial tyre carcass')).length,unifiedTreadMeshes:meshes.filter(m=>m.name==='Unified solid three-row tyre tread').length,treadSourceBlocks:meshes.find(m=>m.name==='Unified solid three-row tyre tread')?.metadata?.worldForgeOptimization?.sourceBlockCount||0,closedSpokes:meshes.filter(m=>m.name.startsWith('Closed sculpted forged spoke')).length};});
 assert.ok(wheelGeometry.meshCount>=40&&wheelGeometry.meshCount<128,'Wheel must retain detail while consolidating draw calls below 128 meshes: '+JSON.stringify(wheelGeometry));
 assert.ok(wheelGeometry.vertexCount>=12000,'Wheel geometry must retain detailed mesh density: '+JSON.stringify(wheelGeometry));
 assert.equal(wheelGeometry.nonOpaque,0,'Every wheel mesh must use fully opaque materials: '+JSON.stringify(wheelGeometry));
 assert.equal(wheelGeometry.missingDepthWrite,0,'Wheel materials must write depth: '+JSON.stringify(wheelGeometry));
 assert.equal(wheelGeometry.missingTwoSided,0,'Wheel surfaces must render from both sides: '+JSON.stringify(wheelGeometry));
 assert.equal(wheelGeometry.tyre,1,'Wheel must contain one continuous sealed tyre carcass');
 assert.equal(wheelGeometry.unifiedTreadMeshes,1,'Tread blocks must be consolidated into one material-preserving mesh: '+JSON.stringify(wheelGeometry));
 assert.ok(wheelGeometry.treadSourceBlocks>=148,'Unified tread must retain at least 148 authored solid blocks: '+JSON.stringify(wheelGeometry));
 assert.equal(wheelGeometry.closedSpokes,10,'All ten spokes must be closed solid meshes');
 const spokeGeometry=await page.evaluate(()=>{const w=window.__WORLDFORGE_REFERENCE__.carWheel;return (w?.meshes||[]).filter(m=>m.name.startsWith('Closed sculpted forged spoke')).map(m=>({name:m.name,vertices:m.getTotalVertices(),indices:m.getIndices()?.length||0,materialAlpha:m.material?.alpha,transparencyMode:m.material?.transparencyMode}));});
 assert.equal(spokeGeometry.length,10,'All ten forged spokes must exist');
 for(const spoke of spokeGeometry){assert.equal(spoke.vertices,20,'Each spoke must have front/rear polygon vertices: '+JSON.stringify(spoke));assert.equal(spoke.indices,108,'Each concave spoke must have fully triangulated caps and closed side walls: '+JSON.stringify(spoke));assert.equal(spoke.materialAlpha,1,'Spokes must be opaque');assert.equal(spoke.transparencyMode,0,'Spokes must use opaque rendering');}
 const spinButton=page.locator('#spinModelBtn');
 await spinButton.click();
 await page.waitForFunction(()=>document.querySelector('#spinModelBtn')?.getAttribute('aria-pressed')==='true'&&document.querySelector('#spinModelBtn')?.textContent.includes('СТОП'),undefined,{timeout:5000});
 const spinBefore=await page.evaluate(()=>window.__WORLDFORGE_REFERENCE__.activeModelRoot.rotation.z);
 await page.waitForTimeout(450);
 const spinAfter=await page.evaluate(()=>window.__WORLDFORGE_REFERENCE__.activeModelRoot.rotation.z);
 assert.notEqual(spinAfter,spinBefore,'Model must rotate around its axle while enabled');
 await spinButton.click();
 await page.waitForFunction(()=>document.querySelector('#spinModelBtn')?.getAttribute('aria-pressed')==='false'&&document.querySelector('#spinModelBtn')?.textContent.includes('ВРАЩАТЬ'),undefined,{timeout:5000});
 const fillButton=page.locator('#fillLightBtn');
 await fillButton.click();
 assert.equal(await page.evaluate(()=>window.__WORLDFORGE_REFERENCE__.fillLightIntensity),0.72,'Additional fill light must switch on');
 assert.equal(await fillButton.getAttribute('aria-pressed'),'true');
 await fillButton.click();
 assert.equal(await page.evaluate(()=>window.__WORLDFORGE_REFERENCE__.fillLightIntensity),0,'Additional fill light must switch off');
 assert.equal(await fillButton.getAttribute('aria-pressed'),'false');
 const background=page.locator('#backgroundMode');
 await background.selectOption('graphite');
 assert.equal(await page.evaluate(()=>window.__WORLDFORGE_REFERENCE__.backgroundPreset),'graphite','Manual background selection must apply');
 await background.selectOption('auto');
 const initialView=await page.locator('#inspectionReadout').textContent();
 await page.locator('#inspectionNext').click();
 assert.match(await page.locator('#inspectionReadout').textContent(),/РАКУРС 2 \/ 14/,'Next inspection view must work');
 await page.locator('#inspectionPrev').click();
 assert.equal(await page.locator('#inspectionReadout').textContent(),initialView,'Previous inspection view must restore the front view');
 await page.waitForTimeout(900);
 await page.screenshot({path:'artifacts/worldforge-reference-audit/mobile-car-wheel.png'});
 await page.locator('#drawerHeader').click();
 await page.waitForFunction(()=>document.querySelector('aside').classList.contains('open'));
 await page.evaluate(()=>localStorage.setItem('solo_github_log_token','ci-mock-token'));
 await page.locator('#takeScreenshot').click();
 await page.waitForFunction(()=>document.querySelector('#status')?.textContent.includes('GitHub подтвердил создание скриншота'),undefined,{timeout:30000});
 assert.ok(uploadPayload?.content?.length>100,'PNG content must be sent to GitHub API');
 assert.equal(uploadPayload.branch,'main');
 assert.match(uploadPayload.message,/WorldForge PNG/);
 assert.equal(downloadCount,0,'PNG screenshot must not download to the phone');
 const modelerHtml=await (await fetch(url)).text();
 assert.ok(!modelerHtml.includes("a.download='worldforge-cutout.png'"),'cutout PNG must not have a local download handler');
 assert.ok(modelerHtml.includes('ОТПРАВИТЬ ВЫРЕЗАННЫЙ PNG В GITHUB'),'cutout PNG action must be explicitly GitHub upload');
 await page.screenshot({path:'artifacts/worldforge-reference-audit/mobile-github-upload-confirmed.png'});
 assert.deepEqual(errors,[],'browser errors: '+errors.join('\n'));
 console.log(JSON.stringify({ok:true,layout,models:['ballpoint-pen','mp5a3-r4','diamond-fork','tarrhun-bottle','gaming-monitor','car-wheel'],githubUpload:{pathPattern:'logs/model-screenshots/worldforge-model-*.png',branch:uploadPayload.branch,bytes:uploadPayload.content.length,downloadCount},fullscreen,browserErrors:errors},null,2));
}finally{await browser.close();}
