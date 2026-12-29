import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { MODEL_METRICS_PATTERN } from './worldforge-reference-assertions.mjs';

const base=process.env.SOLO_REFERENCE_URL;
if(!base)throw new Error('SOLO_REFERENCE_URL is required');
await mkdir('artifacts/worldforge-catalog-audit',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist']});
const errors=[];
async function waitForModelMetrics(page,label,timeout=15000){
 try{await page.waitForFunction(pattern=>new RegExp(pattern,'i').test(document.querySelector('#metrics')?.textContent||''),MODEL_METRICS_PATTERN.source,{timeout});}
 catch(error){const state=await page.evaluate(()=>({metrics:document.querySelector('#metrics')?.textContent||'',status:document.querySelector('#assetLibraryStatus')?.textContent||'',model:window.__WORLDFORGE_REFERENCE__?.activeModelRoot?.name||null}));throw new Error(label+' metrics did not become ready: '+JSON.stringify(state)+'; '+error.message);}
}
async function selectModel(page,id,status,label){
 await page.locator('#openPen').click();
 await page.locator('#modelMenu.open').waitFor({state:'visible',timeout:5000});
 await page.locator('#modelMenu [data-model="'+id+'"]').click();
 await page.waitForFunction(expected=>document.querySelector('#assetLibraryStatus')?.textContent.toLowerCase().includes(expected.toLowerCase()),status,{timeout:15000});
 await waitForModelMetrics(page,label,15000);
 const geometry=await page.evaluate(()=>{const root=window.__WORLDFORGE_REFERENCE__?.activeModelRoot,meshes=root?.getChildMeshes?.(false)||[];return{modelId:root?.metadata?.worldForge?.modelId||root?.metadata?.worldForge?.id||null,meshes:meshes.length,vertices:meshes.reduce((n,m)=>n+(m.getTotalVertices?.()||0),0),triangles:meshes.reduce((n,m)=>n+(m.getTotalIndices?.()||0)/3,0)};});
 assert.ok(geometry.meshes>0&&geometry.vertices>0&&geometry.triangles>0,label+' must build non-empty visible geometry: '+JSON.stringify(geometry));
 return geometry;
}
try{
 const page=await browser.newPage({viewport:{width:960,height:720},deviceScaleFactor:1});
 page.on('pageerror',error=>errors.push('pageerror: '+error.message));
 page.on('console',message=>{if(message.type()==='error')errors.push('console: '+message.text());});
 page.on('response',response=>{if(response.status()>=400&&!response.url().endsWith('/favicon.ico'))errors.push('HTTP '+response.status()+' '+response.url());});
 const launch=new URL(base);launch.search='?model=ak74';
 await page.goto(launch.toString(),{waitUntil:'domcontentloaded',timeout:30000});
 await waitForModelMetrics(page,'AK-74 startup');
 await page.locator('#drawerHeader').click();
 await page.waitForFunction(()=>document.querySelector('aside')?.classList.contains('open'));
 const pen=await selectModel(page,'ballpoint-pen','шариковая ручка','ballpoint pen');
 const fork=await selectModel(page,'diamond-fork','алмазная вилка','diamond fork');
 const bottle=await selectModel(page,'tarrhun-bottle','бутылка тархуна 0,5 л','tarrhun bottle');
 const monitor=await selectModel(page,'gaming-monitor','игровой монитор SOLO','gaming monitor');
 const wheel=await selectModel(page,'car-wheel','автомобильное колесо SOLO GA','car wheel');
 const wheelGeometry=await page.evaluate(()=>{const meshes=window.__WORLDFORGE_REFERENCE__?.carWheel?.meshes||[];return{meshCount:meshes.length,vertexCount:meshes.reduce((n,m)=>n+(m.getTotalVertices?.()||0),0),nonOpaque:meshes.filter(m=>!m.material||m.material.alpha!==1||m.material.transparencyMode!==0).length,missingDepthWrite:meshes.filter(m=>!m.material?.forceDepthWrite).length,missingTwoSided:meshes.filter(m=>m.material?.backFaceCulling!==false||m.material?.twoSidedLighting!==true).length,tyre:meshes.filter(m=>m.name.includes('sealed radial tyre carcass')).length,unifiedTread:meshes.filter(m=>m.name==='Unified solid three-row tyre tread').length,treadSourceBlocks:meshes.find(m=>m.name==='Unified solid three-row tyre tread')?.metadata?.worldForgeOptimization?.sourceBlockCount||0,closedSpokes:meshes.filter(m=>m.name.startsWith('Closed sculpted forged spoke')).length};});
 assert.ok(wheelGeometry.meshCount>=40&&wheelGeometry.meshCount<128,'wheel must retain detail while consolidating draw calls: '+JSON.stringify(wheelGeometry));
 assert.ok(wheelGeometry.vertexCount>=12000,'wheel geometry must retain detail density: '+JSON.stringify(wheelGeometry));
 assert.equal(wheelGeometry.nonOpaque,0,'wheel materials must be opaque');
 assert.equal(wheelGeometry.missingDepthWrite,0,'wheel materials must write depth');
 assert.equal(wheelGeometry.missingTwoSided,0,'wheel surfaces must render from both sides');
 assert.equal(wheelGeometry.tyre,1,'wheel must contain one continuous sealed tyre carcass');
 assert.equal(wheelGeometry.unifiedTread,1,'tread blocks must be consolidated into one mesh');
 assert.ok(wheelGeometry.treadSourceBlocks>=148,'unified tread must retain authored solid blocks');
 assert.equal(wheelGeometry.closedSpokes,10,'wheel must retain all ten closed spokes');
 const spokes=await page.evaluate(()=>{const meshes=window.__WORLDFORGE_REFERENCE__?.carWheel?.meshes||[];return meshes.filter(m=>m.name.startsWith('Closed sculpted forged spoke')).map(m=>({vertices:m.getTotalVertices(),indices:m.getIndices()?.length||0,alpha:m.material?.alpha,transparencyMode:m.material?.transparencyMode}));});
 assert.equal(spokes.length,10,'all ten forged spokes must exist');
 for(const spoke of spokes){assert.equal(spoke.vertices,20,'spoke must have front/rear polygon vertices');assert.equal(spoke.indices,108,'spoke must have triangulated caps and closed side walls');assert.equal(spoke.alpha,1,'spoke material must be opaque');assert.equal(spoke.transparencyMode,0,'spoke must use opaque rendering');}
 const controls=await page.evaluate(()=>({cameraRadius:window.__WORLDFORGE_REFERENCE__?.camera?.radius,spin:!!document.querySelector('#spinModelBtn'),fill:!!document.querySelector('#fillLightBtn'),background:!!document.querySelector('#backgroundMode'),inspection:!!document.querySelector('#inspectionPanel'),fullscreen:!!document.querySelector('#fullscreenBtn')}));
 assert.ok(controls.cameraRadius>=4,'car wheel must be fully framed: '+JSON.stringify(controls));
 assert.ok(controls.spin&&controls.fill&&controls.background&&controls.inspection&&controls.fullscreen,'modeler controls must remain available: '+JSON.stringify(controls));
 await page.screenshot({path:'artifacts/worldforge-catalog-audit/retained-props.png',fullPage:true});
 assert.deepEqual(errors,[],'catalog browser errors: '+errors.join(' | '));
 console.log(JSON.stringify({ok:true,retainedProps:{pen,fork,bottle,monitor,wheel},wheelGeometry,controls,browserErrors:errors},null,2));
}finally{await browser.close();}
