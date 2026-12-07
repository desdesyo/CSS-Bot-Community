import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const url=process.env.SOLO_REFERENCE_URL;
if(!url)throw new Error('SOLO_REFERENCE_URL is required');
await mkdir('artifacts/worldforge-tec9-live',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
const errors=[];
page.on('pageerror',error=>errors.push(String(error?.stack||error)));
try{
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>window.__WORLDFORGE_REFERENCE__?.activeModelRoot?.metadata?.worldForge?.modelId==='solo-tec9-exterior-r1',undefined,{timeout:45000});
  await page.waitForFunction(()=>document.querySelector('#assetLibraryStatus')?.textContent.includes('Tec-9'),undefined,{timeout:15000});
  assert.equal(await page.locator('#toolDrawer').evaluate(el=>el.classList.contains('open')),true,'direct TEC-9 URL must expand the blue modeler drawer');
  const initial=await page.evaluate(()=>{
    const root=window.__WORLDFORGE_REFERENCE__.activeModelRoot;
    const meshes=root.getChildMeshes(false);
    return {modelId:root.metadata?.worldForge?.modelId,visualOnly:root.metadata?.worldForge?.visualOnly,components:root.metadata?.worldForge?.components?.length||0,meshCount:meshes.length,triangleCount:meshes.reduce((n,m)=>n+(m.getTotalIndices?.()||0)/3,0),status:document.querySelector('#assetLibraryStatus')?.textContent||''};
  });
  assert.equal(initial.modelId,'solo-tec9-exterior-r1');
  assert.equal(initial.visualOnly,true);
  assert.ok(initial.components>=10&&initial.meshCount>=10&&initial.triangleCount>=100,'TEC-9 must contain authored renderable geometry: '+JSON.stringify(initial));
  await page.locator('#openPen').click();
  await page.locator('#modelMenu.open').waitFor();
  const menuItem=page.locator('#modelMenu [data-model="tec9"]');
  assert.equal(await menuItem.isVisible(),true,'TEC-9 must be selectable in the blue modeler menu');
  await menuItem.click();
  await page.waitForFunction(()=>window.__WORLDFORGE_REFERENCE__?.activeModelRoot?.metadata?.worldForge?.modelId==='solo-tec9-exterior-r1',undefined,{timeout:15000});
  const selected=await page.evaluate(()=>({metrics:document.querySelector('#metrics')?.textContent||'',status:document.querySelector('#assetLibraryStatus')?.textContent||'',drawerOpen:document.querySelector('#toolDrawer')?.classList.contains('open')||false}));
  assert.ok(selected.metrics.trim().length>0,'TEC-9 selection must update the model metrics');
  assert.match(selected.status,/Tec-9/i);
  await page.screenshot({path:'artifacts/worldforge-tec9-live/tec9-blue-modeler.png'});
  assert.deepEqual(errors,[],'published blue modeler browser errors: '+errors.join(' | '));
  console.log(JSON.stringify({ok:true,url,initial,selected,browserErrors:errors},null,2));
}finally{await browser.close();}
