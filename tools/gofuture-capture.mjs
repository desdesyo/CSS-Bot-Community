// Temporary: why does the flashlight touch button not switch the light off? (removed before merge)
import { chromium } from 'playwright';
import { writeFile, mkdir } from 'node:fs/promises';
await mkdir('docs/evidence/gofuture',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const report={};
for(const [label,options] of [['desktop',{viewport:{width:1440,height:900}}],['phone',{viewport:{width:873,height:393},isMobile:true,hasTouch:true}]]){
  const context=await browser.newContext(options),page=await context.newPage(),row=report[label]={errors:[]};
  page.on('pageerror',e=>row.errors.push(String(e)));
  try{
    await page.goto('http://127.0.0.1:4200/engine/v2/index.html?map=poison-river-stage1&qa=1',{timeout:120000,waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__SOLO_RUNTIME_AUDIT__&&document.querySelector('#overlay')?.dataset.engineState==='ready',null,{timeout:240000});
    const tap=async selector=>{const b=await page.locator(selector).boundingBox();const x=b.x+b.width/2,y=b.y+b.height/2;await(label==='phone'?page.touchscreen.tap(x,y):page.mouse.click(x,y));return{x,y};};
    await tap('#start');
    await page.waitForFunction(()=>window.__SOLO_RUNTIME_AUDIT__().gameplay.started===true,null,{timeout:60000});
    await page.waitForTimeout(3000);
    const probe=()=>page.evaluate(()=>{const b=document.querySelector('#flashlightButton'),r=b.getBoundingClientRect(),top=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
      return{buttons:document.querySelectorAll('#flashlightButton').length,top:top===b?'button':(top?.id||top?.tagName),lock:document.pointerLockElement?.tagName||null,rect:[r.left,r.top,r.width,r.height],enabled:window.__SOLO_FLASHLIGHT_AUDIT__().enabled};});
    row.start=await probe();
    await tap('#flashlightButton');await page.waitForTimeout(3000);row.afterFirst=await probe();
    await tap('#flashlightButton');await page.waitForTimeout(3000);row.afterSecond=await probe();
    await page.keyboard.press('f');await page.waitForTimeout(3000);row.afterKey=await probe();
  }catch(error){row.failure=String(error?.message||error);}
  await context.close();
  await writeFile('docs/evidence/gofuture/probe.json',JSON.stringify(report,null,1));
}
await browser.close();
