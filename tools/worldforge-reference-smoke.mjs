import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const url=process.env.SOLO_REFERENCE_URL;
if(!url)throw new Error('SOLO_REFERENCE_URL is required');
await mkdir('artifacts/worldforge-reference-audit',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const errors=[];
try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push('pageerror: '+e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text())});
 await page.goto(url,{waitUntil:'networkidle',timeout:90000});
 await page.waitForFunction(()=>/verts/i.test(document.querySelector('#metrics')?.textContent||''),undefined,{timeout:30000});
 await page.waitForTimeout(1200);
 const layout=await page.evaluate(()=>{
  const a=document.querySelector('aside').getBoundingClientRect();
  const m=document.querySelector('main').getBoundingClientRect();
  const c=document.querySelector('#view').getBoundingClientRect();
  return {viewport:{width:innerWidth,height:innerHeight},aside:{height:a.height,ratio:a.height/innerHeight,scrollHeight:document.querySelector('aside').scrollHeight,clientHeight:document.querySelector('aside').clientHeight},main:{height:m.height,ratio:m.height/innerHeight},canvas:{width:c.width,height:c.height}};
 });
 assert.ok(layout.aside.ratio>.15&&layout.aside.ratio<.20,'mobile control panel should occupy about 17%: '+JSON.stringify(layout));
 assert.ok(layout.main.ratio>.80&&layout.main.ratio<.85,'mobile viewport should occupy about 83%: '+JSON.stringify(layout));
 assert.ok(layout.aside.scrollHeight>=layout.aside.clientHeight,'control panel must remain scrollable');
 await page.screenshot({path:'artifacts/worldforge-reference-audit/mobile-pen.png'});
 await page.locator('#openPen').click();
 await page.locator('#modelMenu.open').waitFor();
 assert.equal(await page.locator('#modelMenu [data-model]').count(),2);
 await page.locator('[data-model="mp5a3-r4"]').click();
 await page.waitForFunction(()=>document.querySelector('#assetLibraryStatus')?.textContent.includes('MP5A3 R4'),undefined,{timeout:15000});
 await page.waitForFunction(()=>document.querySelector('#metrics')?.textContent.includes('6'),undefined,{timeout:15000});
 await page.waitForTimeout(800);
 await page.screenshot({path:'artifacts/worldforge-reference-audit/mobile-mp5a3-r4.png'});
 await page.locator('#openPen').click();
 await page.locator('[data-model="ballpoint-pen"]').click();
 await page.waitForFunction(()=>document.querySelector('#assetLibraryStatus')?.textContent.includes('шариковая ручка'),undefined,{timeout:15000});
 await page.waitForTimeout(800);
 await page.screenshot({path:'artifacts/worldforge-reference-audit/mobile-pen-restored.png'});
 assert.deepEqual(errors,[],'browser errors: '+errors.join('\n'));
 console.log(JSON.stringify({ok:true,layout,models:['ballpoint-pen','mp5a3-r4'],browserErrors:errors},null,2));
}finally{await browser.close();}
