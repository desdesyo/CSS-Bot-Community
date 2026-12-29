import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const url=process.env.SOLO_REFERENCE_URL;
if(!url)throw new Error('SOLO_REFERENCE_URL is required');
await mkdir('artifacts/worldforge-mfg-audit',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist']});
const errors=[];
async function waitForModelMetrics(page,label,timeout=15000){
 try{await page.waitForFunction(()=>/\d/.test(document.querySelector('#metrics')?.textContent||''),undefined,{timeout});}
 catch(error){const state=await page.evaluate(()=>({metrics:document.querySelector('#metrics')?.textContent||'',status:document.querySelector('#assetLibraryStatus')?.textContent||'',model:window.__WORLDFORGE_REFERENCE__?.activeModelRoot?.name||null}));throw new Error(label+' metrics did not become ready: '+JSON.stringify(state)+'; '+error.message);}
}
try{
 const mfgPage=await browser.newPage({viewport:{width:960,height:720},deviceScaleFactor:1});
 mfgPage.on('pageerror',e=>errors.push('MFG pageerror: '+e.message));
 mfgPage.on('console',m=>{if(m.type()==='error')errors.push('MFG console: '+m.text())});
 const mfgUrl=new URL(url);mfgUrl.search='?view=editor';
 await mfgPage.goto(mfgUrl.toString(),{waitUntil:'domcontentloaded',timeout:30000});
 await mfgPage.locator('#drawerHeader').waitFor({state:'visible',timeout:10000});
 if(!(await mfgPage.locator('aside').evaluate(el=>el.classList.contains('open'))))await mfgPage.locator('#drawerHeader').click();
 await mfgPage.waitForFunction(()=>document.querySelector('aside')?.classList.contains('open'),undefined,{timeout:5000});
 await mfgPage.locator('#openPen').waitFor({state:'visible',timeout:10000});
 await mfgPage.locator('#openPen').click();
 await mfgPage.locator('#modelMenu.open').waitFor({state:'visible',timeout:5000});
 await mfgPage.locator('#modelMenu [data-model="ak74"]').click();
 await waitForModelMetrics(mfgPage,'AK-74 MFG workbench selection',20000);
 await mfgPage.waitForFunction(()=>document.querySelector('#assetLibraryStatus')?.textContent.includes('AK-74'),undefined,{timeout:10000});
 assert.ok(await mfgPage.locator('#mfgWorkbenchPanel').isVisible(),'AK-74 must expose the executable MFG Workbench');
 for(const id of ['mfgGeometryTarget','mfgLiveModifierType','mfgAddLiveModifier','mfgLiveModifierStack','mfgApplyLiveModifierStack','mfgDiscardLiveModifierStack','mfgSaveBlockout','mfgSaveHighPoly','mfgCreateLowPoly','mfgInspectTopology','mfgValidateUV','mfgInspectPBR'])assert.ok(await mfgPage.locator('#'+id).isVisible(),'MFG operation missing: '+id);
 await mfgPage.evaluate(()=>{
  const B=window.BABYLON,api=window.__WORLDFORGE_REFERENCE__,root=api?.activeModelRoot,scene=api?.scene,autopilot=window.__WORLDFORGE_MFG_AUTOPILOT__;
  if(!B||!root||!scene||!autopilot)throw Error('MFG browser test requires active AK-74, Babylon scene and initialized autopilot.');
  // CI enters the authorized Blockout stage explicitly; production gating remains intact.
  autopilot.currentStage='blockout';autopilot.currentStageLabel='Blockout · CI authorization';
  const fixture=B.MeshBuilder.CreateSphere('MFG CI decimation fixture',{segments:32,diameter:.12},scene);
  const material=new B.PBRMaterial('MFG CI decimation fixture PBR',scene);material.metallic=.12;material.roughness=.72;fixture.material=material;fixture.parent=root;
  window.__WORLDFORGE_MFG_CI_FIXTURE__=fixture;
  const target=document.querySelector('#mfgGeometryTarget'),option=document.createElement('option');option.value=String(fixture.uniqueId);option.textContent='MFG CI fixture';target.append(option);target.value=option.value;
 });
 const authorizeMfgStage=async(stage,buttonId)=>mfgPage.evaluate(({stage,buttonId})=>{const autopilot=window.__WORLDFORGE_MFG_AUTOPILOT__;if(!autopilot)throw Error('MFG autopilot missing');autopilot.currentStage=stage;autopilot.currentStageLabel=stage;const button=document.querySelector('#'+buttonId);if(button)button.disabled=false;}, {stage,buttonId});
 const baseMeshCount=await mfgPage.evaluate(()=>window.__WORLDFORGE_REFERENCE__.activeModelRoot.getChildMeshes(false).length);
 await mfgPage.locator('#mfgLiveModifierType').selectOption('mirror');
 await mfgPage.locator('#mfgAddLiveModifier').click();
 const stackState=await mfgPage.evaluate(()=>{const source=window.__WORLDFORGE_MFG_CI_FIXTURE__,root=window.__WORLDFORGE_REFERENCE__.activeModelRoot,preview=root.getChildMeshes(false).find(mesh=>mesh.name.includes('LIVE MODIFIERS'));return{sourceVisible:source.isVisible,sourceRetained:!source.isDisposed()&&source.getScene().meshes.includes(source),previewVisible:!!preview&&preview.isVisible&&preview.metadata?.worldForgeMfg?.operation==='live-modifier-stack',stack:document.querySelector('#mfgLiveModifierStack')?.textContent||'',applyDisabled:document.querySelector('#mfgApplyLiveModifierStack')?.disabled,meshCount:root.getChildMeshes(false).length};});
 assert.match(stackState.stack,/Mirror/i,'Mirror must be added to the reversible modifier stack; workflow status: '+(await mfgPage.locator('#mfgWorkflowStatus').textContent()));
 assert.equal(stackState.sourceVisible,false,'A live preview must hide the original to prevent z-fighting');
 assert.equal(stackState.sourceRetained,true,'A live modifier must retain the original source mesh');
 assert.equal(stackState.previewVisible,true,'A separate live preview mesh must be visible');
 assert.equal(stackState.applyDisabled,false,'A populated modifier stack must expose Apply');
 assert.equal(stackState.meshCount,baseMeshCount+1,'A live preview must add one separate preview mesh without replacing the source');
 await mfgPage.locator('#mfgDiscardLiveModifierStack').click();
 await mfgPage.waitForFunction(()=>/Стек отброшен|изменения отброшены|стек пуст/i.test(document.querySelector('#mfgWorkflowStatus')?.textContent||''),undefined,{timeout:15000});
 const restored=await mfgPage.evaluate(()=>window.__WORLDFORGE_MFG_CI_FIXTURE__.isVisible);
 assert.equal(restored,true,'Discarding the live stack must restore the original mesh');
 await authorizeMfgStage('blockout','mfgSaveBlockout');
 await mfgPage.locator('#mfgSaveBlockout').click();
 await mfgPage.waitForFunction(()=>/Blockout сохранён/.test(document.querySelector('#mfgWorkflowStatus')?.textContent||''),undefined,{timeout:15000});
 await mfgPage.evaluate(()=>{
  const B=window.BABYLON,mesh=window.__WORLDFORGE_MFG_CI_FIXTURE__;
  const positions=mesh.getVerticesData(B.VertexBuffer.PositionKind);
  positions[0]+=0.0001;
  mesh.setVerticesData(B.VertexBuffer.PositionKind,positions,true);
  mesh.refreshBoundingInfo();
 });
 await authorizeMfgStage('high-poly','mfgSaveHighPoly');
 await mfgPage.locator('#mfgSaveHighPoly').click();
 await mfgPage.waitForFunction(()=>/High Poly Master сохранён/.test(document.querySelector('#mfgWorkflowStatus')?.textContent||''),undefined,{timeout:15000});
 await authorizeMfgStage('low-poly','mfgCreateLowPoly');
 await mfgPage.locator('#mfgCreateLowPoly').click();
 await mfgPage.waitForFunction(()=>/Low Poly создан|Low Poly не создан/.test(document.querySelector('#mfgWorkflowStatus')?.textContent||''),undefined,{timeout:90000});
 const lowPolyAudit=await mfgPage.evaluate(()=>{const evidence=window.__WORLDFORGE_MFG_EVIDENCE__,low=evidence?.lowPoly;return{status:document.querySelector('#mfgWorkflowStatus')?.textContent||'',sourceTriangles:low?.sourceTriangles??null,outputTriangles:low?.outputTriangles??null,reductionRatio:low?.reductionRatio??null,meshCount:low?.outputMeshCount??null};});
 assert.ok(lowPolyAudit.outputTriangles>0&&lowPolyAudit.outputTriangles<lowPolyAudit.sourceTriangles,'MFG Workbench must create a distinct, reduced Low Poly mesh set: '+JSON.stringify(lowPolyAudit));
 await authorizeMfgStage('topology','mfgInspectTopology');
 await mfgPage.locator('#mfgInspectTopology').click();
 await mfgPage.waitForFunction(()=>Boolean(window.__WORLDFORGE_MFG_EVIDENCE__?.topologyAudit),undefined,{timeout:15000});
 const topologyAudit=await mfgPage.evaluate(()=>window.__WORLDFORGE_MFG_EVIDENCE__.topologyAudit);
 assert.ok(topologyAudit.meshCount>0,'MFG topology inspection must inspect actual Low Poly meshes');
 await authorizeMfgStage('uv','mfgValidateUV');
 await mfgPage.locator('#mfgValidateUV').click();
 await mfgPage.waitForFunction(()=>Boolean(window.__WORLDFORGE_MFG_EVIDENCE__?.uvAudit),undefined,{timeout:15000});
 const uvAudit=await mfgPage.evaluate(()=>window.__WORLDFORGE_MFG_EVIDENCE__.uvAudit);
 assert.ok(uvAudit.meshCount>0,'MFG UV inspection must inspect actual Low Poly meshes');
 await authorizeMfgStage('pbr','mfgInspectPBR');
 await mfgPage.locator('#mfgInspectPBR').click();
 await mfgPage.waitForFunction(()=>Boolean(window.__WORLDFORGE_MFG_EVIDENCE__?.pbrAudit),undefined,{timeout:15000});
 const pbrAudit=await mfgPage.evaluate(()=>window.__WORLDFORGE_MFG_EVIDENCE__.pbrAudit);
 assert.ok(pbrAudit.materialCount>0,'MFG PBR inspection must inspect actual materials');
 await mfgPage.screenshot({path:'artifacts/worldforge-mfg-audit/ak74-mfg-workbench.png'});
 await mfgPage.close();
 assert.deepEqual(errors,[],'MFG browser errors: '+errors.join(' | '));
 console.log(JSON.stringify({ok:true,model:'AK-74',mfg:true,browserErrors:errors},null,2));
}finally{await browser.close();}
