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
  // The shared project is versioned independently from the application release.
  // Never pin this smoke check to a historical version number.
  await page.waitForFunction(()=>/^Открыта сохранённая версия \d+\. Редактирование отключено\.$/.test(document.querySelector('#worldForgeSharedProjectStatus')?.textContent?.trim()||''),undefined,{timeout:60000});
  await page.waitForFunction(()=>window.__WORLDFORGE_REFERENCE__?.activeModelRoot?.getChildMeshes?.(false)?.length>=15,undefined,{timeout:30000});
  const state=await page.evaluate(()=>{
    const root=window.__WORLDFORGE_REFERENCE__?.activeModelRoot;
    const meshes=root?.getChildMeshes(false)||[];
    const status=document.querySelector('#worldForgeSharedProjectStatus')?.textContent||'';
    const displayedVersion=Number(status.match(/версия (\d+)/i)?.[1]||0);
    return {
      sharedProjectId:root?.metadata?.worldForge?.sharedProjectId||null,
      version:Number(root?.metadata?.worldForge?.version)||0,
      displayedVersion,
      meshCount:meshes.length,
      triangleCount:meshes.reduce((n,m)=>n+(m.getTotalIndices?.()||0)/3,0),
      viewerTitle:document.querySelector('#worldForgeSharedViewTitle')?.textContent||'',
      viewerStatus:status,
      viewBannerExists:!!document.querySelector('#worldForgeSharedViewBanner'),
      drawerDisplay:getComputedStyle(document.querySelector('#toolDrawer')).display,
      sceneReady:!!window.__WORLDFORGE_REFERENCE__?.scene?.isReady?.(),
      opaqueGuard:root?.metadata?.worldForgeTec9OpaqueGuard||null
    };
  });
  assert.equal(state.sharedProjectId,'tec9-r4-authored-independent-v2',JSON.stringify(state));
  assert.ok(state.version>=24&&state.displayedVersion===state.version,'published version label does not match loaded project: '+JSON.stringify(state));
  assert.ok(state.meshCount>=15&&state.triangleCount>=1500,'TEC-9 authored geometry missing or incomplete: '+JSON.stringify(state));
  assert.match(state.viewerStatus,/Открыта сохранённая версия \d+\. Редактирование отключено\./i);
  assert.equal(state.viewBannerExists,false,'canonical picker keeps the legacy viewer banner hidden');
  assert.equal(state.drawerDisplay,'none','shared project must open read-only');
  assert.equal(state.sceneReady,true);
  assert.equal(state.opaqueGuard?.passed,true,'TEC-9 opaque material guard did not pass: '+JSON.stringify(state.opaqueGuard));
  assert.equal(state.opaqueGuard?.transparentMaterialCount,0,'TEC-9 shared viewer contains transparent materials');
  await page.screenshot({path:'artifacts/worldforge-shared-project-live/tec9-r4-independent-latest.png'});
  assert.deepEqual(errors,[],'published shared project browser errors: '+errors.join(' | '));
  console.log(JSON.stringify({ok:true,url,state,browserErrors:errors},null,2));
}finally{await browser.close();}
