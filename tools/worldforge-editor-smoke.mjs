import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { MODEL_METRICS_PATTERN } from './worldforge-reference-assertions.mjs';

const base=process.env.SOLO_REFERENCE_URL;
if(!base)throw new Error('SOLO_REFERENCE_URL is required');
await mkdir('artifacts/worldforge-editor-audit',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist']});
const errors=[];
let uploadPayload=null,downloadCount=0;
async function waitForModelMetrics(page,label,timeout=15000){
 try{await page.waitForFunction(pattern=>new RegExp(pattern,'i').test(document.querySelector('#metrics')?.textContent||''),MODEL_METRICS_PATTERN.source,{timeout});}
 catch(error){const state=await page.evaluate(()=>({metrics:document.querySelector('#metrics')?.textContent||'',status:document.querySelector('#assetLibraryStatus')?.textContent||'',model:window.__WORLDFORGE_REFERENCE__?.activeModelRoot?.name||null}));throw new Error(label+' metrics did not become ready: '+JSON.stringify(state)+'; '+error.message);}
}
try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
 page.on('pageerror',error=>errors.push('pageerror: '+error.message));
 page.on('console',message=>{if(message.type()==='error')errors.push('console: '+message.text());});
 page.on('download',()=>downloadCount++);
 page.on('response',response=>{if(response.status()>=400&&!response.url().endsWith('/favicon.ico'))errors.push('HTTP '+response.status()+' '+response.url());});
 await page.route('https://api.github.com/repos/desdesyo/CSS-Bot-Community/contents/**',async route=>{
  const request=route.request();uploadPayload=JSON.parse(request.postData()||'{}');
  await route.fulfill({status:201,contentType:'application/json',body:JSON.stringify({content:{path:request.url().split('/contents/')[1]}})});
 });
 const launch=new URL(base);launch.search='?model=ak74';
 await page.goto(launch.toString(),{waitUntil:'domcontentloaded',timeout:30000});
 await waitForModelMetrics(page,'AK-74 direct launch',20000);
 await page.waitForFunction(()=>document.querySelector('#assetLibraryStatus')?.textContent.includes('авторская модель АК-74'),undefined,{timeout:15000});
 const initial=await page.evaluate(()=>{
  const root=window.__WORLDFORGE_REFERENCE__?.activeModelRoot,meshes=root?.getChildMeshes?.(false)||[];
  return {status:document.querySelector('#assetLibraryStatus')?.textContent||'',meshes:meshes.length,triangles:meshes.reduce((n,m)=>n+(m.getTotalIndices?.()||0)/3,0),spin:window.__WORLDFORGE_REFERENCE__?.spinEnabled,rotation:root?.rotation?.y};
 });
 assert.ok(initial.meshes>0&&initial.triangles>0,'AK-74 must create real visible geometry: '+JSON.stringify(initial));
 assert.equal(initial.spin,true,'AK-74 must start with its turntable enabled');

 const viewportContract=await page.evaluate(()=>{
  const metrics=document.querySelector('#metrics'),background=document.querySelector('#backgroundMode'),inspection=document.querySelector('#inspectionPanel');
  return{metrics:!!metrics,background:!!background,inspection:!!inspection,screenshotInsideInspection:inspection?.contains(document.querySelector('#takeScreenshot'))===true};
 });
 assert.ok(viewportContract.metrics&&viewportContract.background&&viewportContract.inspection&&viewportContract.screenshotInsideInspection,'metrics, background, inspection and GitHub screenshot controls must remain in their intended panels: '+JSON.stringify(viewportContract));
 const layout=await page.evaluate(()=>{
  const drawer=document.querySelector('aside').getBoundingClientRect(),main=document.querySelector('main').getBoundingClientRect();
  const content=document.querySelector('#drawerContent'),quick=document.querySelector('#modelQuickActions');
  const ids=['glowBtn','fillLightBtn','spinModelBtn','fullscreenBtn'];
  return {drawerRatio:drawer.height/innerHeight,contentDisplay:getComputedStyle(content).display,mainRatio:main.height/innerHeight,quickVisible:!!quick&&getComputedStyle(quick).display!=='none',actions:ids.map(id=>{const el=document.querySelector('#'+id),r=el?.getBoundingClientRect();return{id,visible:!!r&&r.width>0&&r.height>0,right:r?innerWidth-r.right:null};})};
 });
 assert.ok(layout.drawerRatio>.045&&layout.drawerRatio<.09,'drawer must start collapsed: '+JSON.stringify(layout));
 assert.equal(layout.contentDisplay,'none','collapsed drawer must hide tool buttons');
 assert.ok(layout.mainRatio>.98,'3D viewport must occupy the screen: '+JSON.stringify(layout));
 assert.ok(layout.quickVisible&&layout.actions.every(item=>item.visible&&item.right<90),'floating viewport actions must remain visible: '+JSON.stringify(layout));
 assert.equal(await page.locator('#drawerArrow').textContent(),'›','collapsed drawer arrow must point right');
 await page.screenshot({path:'artifacts/worldforge-editor-audit/drawer-collapsed.png'});
 await page.locator('#drawerHeader').click();
 await page.waitForFunction(()=>document.querySelector('aside')?.classList.contains('open'));
 const expanded=await page.evaluate(()=>({ratio:document.querySelector('aside').getBoundingClientRect().height/innerHeight,display:getComputedStyle(document.querySelector('#drawerContent')).display,scrollHeight:document.querySelector('#drawerContent').scrollHeight,clientHeight:document.querySelector('#drawerContent').clientHeight}));
 assert.ok(expanded.ratio>.45&&expanded.ratio<.60,'expanded drawer should occupy about half screen: '+JSON.stringify(expanded));
 assert.equal(expanded.display,'block','expanded drawer content must be visible');
 assert.ok(expanded.scrollHeight>expanded.clientHeight,'expanded drawer contents must scroll');
 await page.screenshot({path:'artifacts/worldforge-editor-audit/drawer-expanded.png'});
 await page.locator('#openPen').click();
 await page.locator('#modelMenu.open').waitFor();
 const modelIds=await page.locator('#modelMenu [data-model]').evaluateAll(nodes=>nodes.map(node=>node.dataset.model));
 assert.ok(modelIds.includes('ak74'),'AK-74 must remain selectable');
 assert.equal(new Set(modelIds).size,modelIds.length,'model picker must not contain duplicate IDs');
 await page.locator('#modelMenu [data-model="ak74"]').click();
 await page.waitForFunction(()=>document.querySelector('#assetLibraryStatus')?.textContent.includes('авторская модель АК-74'),undefined,{timeout:15000});
 await waitForModelMetrics(page,'AK-74 picker launch');
 const ak74=await page.evaluate(()=>{const root=window.__WORLDFORGE_REFERENCE__?.activeModelRoot,meshes=root?.getChildMeshes?.(false)||[];return{meshes:meshes.length,triangles:meshes.reduce((n,m)=>n+(m.getTotalIndices?.()||0)/3,0),components:root?.metadata?.worldForge?.components?.length||0};});
 assert.ok(ak74.meshes>0&&ak74.triangles>0,'AK-74 picker selection must build geometry: '+JSON.stringify(ak74));

 // Reversible UV atlas bake must create a visible replacement and restore sources.
 await page.evaluate(()=>{
  const B=window.BABYLON,api=window.__WORLDFORGE_REFERENCE__,root=api?.activeModelRoot,scene=api?.scene;
  if(!B||!root||!scene)throw Error('UV bake fixture requires the live Babylon scene.');
  const mesh=new B.Mesh('UV bake acceptance fixture',scene);
  mesh.setVerticesData(B.VertexBuffer.PositionKind,[-.12,0,0,.12,0,0,.12,.24,0,-.12,.24,0]);
  mesh.setVerticesData(B.VertexBuffer.NormalKind,[0,0,1,0,0,1,0,0,1,0,0,1]);
  mesh.setVerticesData(B.VertexBuffer.UVKind,[0,0,1,0,1,1,0,1]);mesh.setIndices([0,1,2,0,2,3]);
  const material=new B.PBRMaterial('UV bake acceptance fixture PBR',scene);material.albedoColor=new B.Color3(.42,.58,.72);material.metallic=.15;material.roughness=.68;
  mesh.material=material;mesh.parent=root;mesh.metadata={worldForgeTestFixture:'compatible-static-uv0'};
 });
 const uvPanel=page.locator('#modelMaterialPanel');
 if(!(await uvPanel.evaluate(el=>el.open)))await uvPanel.locator('summary').click();
 await page.locator('#bakeModelUvAtlas').click();
 await page.waitForFunction(()=>window.__WORLDFORGE_REFERENCE__?.uvBakeActive===true||/UV bake не выполнен/.test(document.querySelector('#uvBakeStatus')?.textContent||''),undefined,{timeout:20000});
 const baked=await page.evaluate(()=>{const meshes=window.__WORLDFORGE_REFERENCE__?.activeModelRoot?.getChildMeshes?.(false)||[],replacement=meshes.find(mesh=>mesh.metadata?.worldForgeOptimization?.kind==='uv-atlas-bake');return{active:window.__WORLDFORGE_REFERENCE__?.uvBakeActive,triangles:window.__WORLDFORGE_REFERENCE__?.uvBakeTriangles,visible:replacement?.isVisible===true,vertices:replacement?.getTotalVertices?.()||0,hidden:meshes.filter(mesh=>mesh.isVisible===false).length};});
 assert.ok(baked.active&&baked.triangles>0&&baked.visible&&baked.vertices>0&&baked.hidden>0,'UV bake must create a visible replacement and preserve hidden source meshes: '+JSON.stringify(baked));
 await page.locator('#restoreModelUvAtlas').click();
 await page.waitForFunction(()=>window.__WORLDFORGE_REFERENCE__?.uvBakeActive===false,undefined,{timeout:10000});
 const restored=await page.evaluate(()=>{const meshes=window.__WORLDFORGE_REFERENCE__?.activeModelRoot?.getChildMeshes?.(false)||[];return{visible:meshes.filter(mesh=>mesh.isVisible!==false).length,hidden:meshes.filter(mesh=>mesh.isVisible===false).length,baked:meshes.some(mesh=>mesh.metadata?.worldForgeOptimization?.kind==='uv-atlas-bake')};});
 assert.ok(restored.visible>0&&restored.hidden===0&&!restored.baked,'UV bake restore must recover original meshes: '+JSON.stringify(restored));

 await page.locator('#drawerContent').evaluate(element=>element.scrollTop=element.scrollHeight);
 await page.locator('#latheProfile').fill(JSON.stringify([{radius:.22,height:0},{radius:.25,height:.08},{radius:.18,height:.5},{radius:.12,height:.8},{radius:.16,height:.92}]));
 await page.locator('#buildLathe').click();
 await page.waitForFunction(()=>window.__WORLDFORGE_REFERENCE__?.objects?.some(mesh=>mesh.metadata?.worldForge?.kind==='parametric-lathe'),undefined,{timeout:10000});
 const lathe=await page.evaluate(()=>{const mesh=window.__WORLDFORGE_REFERENCE__?.objects?.find(item=>item.metadata?.worldForge?.kind==='parametric-lathe');return{kind:mesh?.metadata?.worldForge?.kind,closed:mesh?.metadata?.worldForge?.expectedClosed,vertices:mesh?.getTotalVertices?.()||0,triangles:(mesh?.getTotalIndices?.()||0)/3};});
 assert.equal(lathe.kind,'parametric-lathe','native lathe geometry must be created');
 assert.equal(lathe.closed,true,'lathe metadata must declare a closed solid');
 assert.ok(lathe.vertices>0&&lathe.triangles>0,'lathe must contain render geometry');
 await waitForModelMetrics(page,'parametric lathe');

 // Procedural materials, paint layers, masks and shared library persistence.
 const materialPanel=page.locator('#modelMaterialPanel');
 if(!(await materialPanel.evaluate(el=>el.open)))await materialPanel.locator('summary').click();
 await page.locator('#modelMaterialPreset').selectOption('gravel');
 await page.locator('#createModelMaterial').click();
 await page.waitForFunction(()=>window.__WORLDFORGE_REFERENCE__?.materialPreset==='gravel'&&window.__WORLDFORGE_REFERENCE__?.materialTextureReady&&window.__WORLDFORGE_REFERENCE__?.materialNormalMapReady,undefined,{timeout:10000});
 await page.locator('#addModelMaterialLayer').click();
 await page.waitForFunction(()=>window.__WORLDFORGE_REFERENCE__?.materialLayerCount===3,undefined,{timeout:5000});
 await page.locator('#modelPaintTarget').selectOption('mask');
 const maskPaint=await page.evaluate(()=>window.__WORLDFORGE_REFERENCE__.paintMaskAtUV({x:.35,y:.4},true));
 assert.ok(maskPaint.radius>0,'active layer alpha mask must accept a hide brush');
 await page.locator('#modelPaintTarget').selectOption('layer');
 await page.locator('#toggleModelMaterialMask').click();
 await page.waitForFunction(()=>window.__WORLDFORGE_REFERENCE__?.materialMaskEnabled===false,undefined,{timeout:5000});
 await page.locator('#toggleModelMaterialMask').click();
 await page.waitForFunction(()=>window.__WORLDFORGE_REFERENCE__?.materialMaskEnabled===true,undefined,{timeout:5000});
 const materialPaint=await page.evaluate(()=>window.__WORLDFORGE_REFERENCE__.paintAtUV({x:.5,y:.5}));
 assert.ok(materialPaint.radius>0,'procedural material must accept a real UV paint operation');
 await page.locator('#modelMaterialName').fill('QA shared gravel');
 await page.locator('#saveModelMaterialToLibrary').click();
 await page.waitForFunction(()=>window.__WORLDFORGE_REFERENCE__?.materialLibraryCount===1,undefined,{timeout:10000});
 const libraryInfo=await page.evaluate(async()=>{const library=await import('/engine/v2/worldforge-material-authoring.mjs?v=2-material-library');const id=document.querySelector('#modelMaterialLibrarySelect').value;const record=await library.getWorldForgeMaterial(id);return{count:(await library.listWorldForgeMaterials()).length,layers:record?.layers?.length||0,masks:record?.layers?.filter(layer=>layer.maskTextureDataUrl?.startsWith('data:image/')).length||0};});
 assert.equal(libraryInfo.count,1,'saved material must persist in shared IndexedDB library');
 assert.equal(libraryInfo.layers,3,'base and both paint layers must persist');
 assert.equal(libraryInfo.masks,2,'each editable paint layer must persist its alpha mask');
 await page.locator('#loadModelMaterialFromLibrary').click();
 await page.waitForFunction(()=>document.querySelector('#modelMaterialStatus')?.textContent.includes('Загружен общий материал QA shared gravel'),undefined,{timeout:10000});
 await page.waitForFunction(()=>window.__WORLDFORGE_REFERENCE__?.materialTextureReady&&window.__WORLDFORGE_REFERENCE__?.materialLayerCount===3&&window.__WORLDFORGE_REFERENCE__?.materialMaskReady,undefined,{timeout:5000});
 await page.locator('#toggleModelPaint').click();
 await page.waitForFunction(()=>window.__WORLDFORGE_REFERENCE__?.materialPaintEnabled===true,undefined,{timeout:5000});
 await page.locator('#toggleModelPaint').click();
 await page.waitForFunction(()=>window.__WORLDFORGE_REFERENCE__?.materialPaintEnabled===false,undefined,{timeout:5000});

 await page.locator('#drawerHeader').click();
 await page.waitForFunction(()=>!document.querySelector('aside')?.classList.contains('open'));
 const spinButton=page.locator('#spinModelBtn');
 if(await spinButton.getAttribute('aria-pressed')==='true')await spinButton.click();
 await spinButton.click();
 await page.waitForFunction(()=>document.querySelector('#spinModelBtn')?.getAttribute('aria-pressed')==='true',undefined,{timeout:5000});
 const spinBefore=await page.evaluate(()=>window.__WORLDFORGE_REFERENCE__.activeModelRoot.rotation.y);
 await page.waitForTimeout(450);
 const spinAfter=await page.evaluate(()=>window.__WORLDFORGE_REFERENCE__.activeModelRoot.rotation.y);
 assert.notEqual(spinAfter,spinBefore,'AK-74 must rotate while turntable is enabled');
 await spinButton.click();
 await page.waitForFunction(()=>document.querySelector('#spinModelBtn')?.getAttribute('aria-pressed')==='false',undefined,{timeout:5000});
 const fillButton=page.locator('#fillLightBtn');
 await fillButton.click();
 assert.equal(await page.evaluate(()=>window.__WORLDFORGE_REFERENCE__.fillLightIntensity),0.72,'fill light must switch on');
 await fillButton.click();
 assert.equal(await page.evaluate(()=>window.__WORLDFORGE_REFERENCE__.fillLightIntensity),0,'fill light must switch off');
 const background=page.locator('#backgroundMode');
 await background.selectOption('graphite');
 assert.equal(await page.evaluate(()=>window.__WORLDFORGE_REFERENCE__.backgroundPreset),'graphite','manual background selection must apply');
 await background.selectOption('auto');
 const initialView=await page.locator('#inspectionReadout').textContent();
 await page.locator('#inspectionNext').click();
 assert.match(await page.locator('#inspectionReadout').textContent(),/РАКУРС 2 \/ 14/,'next inspection view must work');
 await page.locator('#inspectionPrev').click();
 assert.equal(await page.locator('#inspectionReadout').textContent(),initialView,'previous inspection view must restore the front view');

 await page.locator('#drawerHeader').click();
 await page.waitForFunction(()=>document.querySelector('aside')?.classList.contains('open'));
 await page.evaluate(()=>localStorage.setItem('solo_github_log_token','ci-mock-token'));
 await page.locator('#takeScreenshot').click();
 await page.waitForFunction(()=>document.querySelector('#status')?.textContent.includes('GitHub подтвердил создание скриншота'),undefined,{timeout:30000});
 assert.ok(uploadPayload?.content?.length>100,'PNG screenshot content must be sent to GitHub API');
 assert.equal(uploadPayload.branch,'main');
 assert.match(uploadPayload.message,/WorldForge PNG/);
 assert.equal(downloadCount,0,'GitHub screenshot action must not download a file locally');
 const modelerHtml=await (await fetch(launch.toString())).text();
 assert.ok(!modelerHtml.includes("a.download='worldforge-cutout.png'"),'cutout PNG must not have a local download handler');
 assert.ok(modelerHtml.includes('ОТПРАВИТЬ ВЫРЕЗАННЫЙ PNG В GITHUB'),'cutout PNG action must explicitly upload to GitHub');
 assert.deepEqual(errors,[],'browser errors: '+errors.join('\n'));
 console.log(JSON.stringify({ok:true,viewportContract,layout,initial,ak74,baked,restored,lathe,material:{libraryInfo,maskPaint,materialPaint},githubUpload:{branch:uploadPayload.branch,bytes:uploadPayload.content.length,downloadCount},browserErrors:errors},null,2));
}finally{await browser.close();}
