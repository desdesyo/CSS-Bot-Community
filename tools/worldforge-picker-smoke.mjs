import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const base=process.env.SOLO_REFERENCE_URL;
if(!base)throw new Error('SOLO_REFERENCE_URL is required');
await mkdir('artifacts/worldforge-picker-audit',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const errors=[];
try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
 page.on('pageerror',error=>errors.push(error.message));
 page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
 const canonical=new URL(base);
 canonical.search='?view=picker&wfui=1.0';
 await page.goto(canonical.toString(),{waitUntil:'domcontentloaded',timeout:30000});
 await page.waitForFunction(()=>document.documentElement.classList.contains('picker-only'),undefined,{timeout:15000});
 const projectPicker=page.locator('.viewer-project-picker');
 await projectPicker.waitFor({state:'visible',timeout:10000});
 assert.ok(await page.locator('#viewerProjectSelect').isVisible(),'published project selector must be visible');
 assert.ok(await page.locator('#viewerOpenProject').isVisible(),'open project action must be visible');
 await page.waitForFunction(()=>[...document.querySelector('#viewerProjectSelect')?.options||[]].some(option=>option.value),undefined,{timeout:15000});
 await page.waitForFunction(()=>[...document.querySelector('#viewerProjectSelect')?.options||[]].some(option=>option.value==='ak74'),undefined,{timeout:15000});
 const projectOptions=await page.locator('#viewerProjectSelect option').evaluateAll(options=>options.filter(option=>option.value).map(option=>({value:option.value,label:option.textContent.trim()})));
 assert.ok(projectOptions.length>0,'published project selector must contain at least one selectable project');
 await page.locator('#openPen').waitFor({state:'visible'});
 await page.locator('#openPen').click();
 await page.locator('#modelMenu.open').waitFor({state:'visible',timeout:5000});
 assert.ok(await page.locator('#modelMenu [data-model="ak74"]').isVisible(),'AK-74 must remain selectable in model picker');
 await page.screenshot({path:'artifacts/worldforge-picker-audit/canonical-picker-mobile.png'});
 const legacy=new URL(base);
 legacy.search='?view=editor';
 await page.goto(legacy.toString(),{waitUntil:'domcontentloaded',timeout:30000});
 await page.waitForFunction(()=>{const p=new URL(location.href).searchParams;return p.get('view')==='picker'&&p.get('wfui')==='1.0'&&document.documentElement.classList.contains('picker-only');},undefined,{timeout:15000});
 assert.deepEqual(errors,[],'browser errors: '+errors.join(' | '));
 console.log(JSON.stringify({ok:true,canonicalVersion:'1.0',projectPickerVisible:true,projectCount:projectOptions.length,ak74R4Available:true,modelPickerVisible:true,legacyRouteRedirected:true,browserErrors:errors},null,2));
}finally{await browser.close();}
