import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const url=process.env.SOLO_SHARED_PROJECT_URL;
if(!url)throw new Error('SOLO_SHARED_PROJECT_URL is required');
await mkdir('artifacts/worldforge-shared-project-live',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:{width:1280,height:900},deviceScaleFactor:1});
const errors=[];
page.on('pageerror',error=>errors.push(String(error?.stack||error)));
try{
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>document.querySelector('#worldForgeSharedProjectStatus')?.textContent.includes('Открыта сохранённая версия 3'),undefined,{timeout:45000});
  await page.waitForFunction(()=>window.__WORLDFORGE_WORKSPACE__?.activeModel?.meshCount>=15,undefined,{timeout:15000});
  const state=await page.evaluate(()=>{
    const model=window.__WORLDFORGE_WORKSPACE__?.activeModel;
    const root=window.__WORLDFORGE_REFERENCE__?.activeModelRoot;
    const meshes=root?.getChildMeshes(false)||[];
    return {
      model,
      modelId:root?.metadata?.worldForge?.modelId||null,
      meshCount:meshes.length,
      triangleCount:meshes.reduce((n,m)=>n+(m.getTotalIndices?.()||0)/3,0),
      viewerTitle:document.querySelector('#worldForgeSharedViewTitle')?.textContent||'',
      viewerStatus:document.querySelector('#worldForgeSharedProjectStatus')?.textContent||'',
      drawerDisplay:getComputedStyle(document.querySelector('#toolDrawer')).display,
      sceneReady:!!window.__WORLDFORGE_REFERENCE__?.scene?.isReady?.()
    };
  });
  assert.equal(state.model?.id,'tec9-new-master-r1',JSON.stringify(state));
  assert.equal(state.modelId,'tec9-new-master-r1',JSON.stringify(state));
  assert.ok(state.meshCount>=15&&state.triangleCount>=3000,'new TEC-9 geometry missing: '+JSON.stringify(state));
  assert.match(state.viewerTitle,/TEC-9.*v3.*только вращение и масштабирование/i);
  assert.equal(state.drawerDisplay,'none','shared project must open read-only');
  assert.equal(state.sceneReady,true);
  await page.screenshot({path:'artifacts/worldforge-shared-project-live/tec9-new-master-v3.png'});
  assert.deepEqual(errors,[],'published shared project browser errors: '+errors.join(' | '));
  console.log(JSON.stringify({ok:true,url,state,browserErrors:errors},null,2));
}finally{await browser.close();}
