// Снимки оружия и прыжка из настоящей игры (Stage 1) для визуальной проверки.
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
const out='docs/poison-river-knowledge/evidence/feel';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
const errors=[],log={};
try{
  const page=await browser.newPage({viewport:{width:960,height:540}});
  page.on('pageerror',e=>errors.push(String(e?.stack||e)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto('http://127.0.0.1:4173/engine/v2/index.html?map=poison-river-stage1&qa=1&assets=skip',{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>['ready','error'].includes(document.getElementById('overlay')?.dataset.engineState),null,{timeout:180000});
  await page.locator('#start').click({timeout:20000});
  await page.waitForFunction(()=>window.__SOLO_RUNTIME_AUDIT__?.().gameplay?.started===true,null,{timeout:20000});
  await page.waitForTimeout(2500);
  const shot=name=>page.screenshot({path:`${out}/${name}.jpg`,type:'jpeg',quality:80});
  const audit=()=>page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__().camera);
  await shot('01-idle');
  const canvas=page.locator('#renderCanvas');
  await canvas.dispatchEvent('mousedown',{button:0,buttons:1});
  await page.waitForTimeout(150);await shot('02-fire');
  await page.waitForTimeout(500);await shot('03-fire');
  await page.evaluate(()=>window.dispatchEvent(new MouseEvent('mouseup',{bubbles:true,button:0})));
  await page.evaluate(()=>document.exitPointerLock?.());
  await page.waitForTimeout(600);await shot('04-after-fire');
  await page.evaluate(()=>document.getElementById('reload').click());
  const started=Date.now();
  for(const [name,at] of [['05-reload-tilt',330],['06-reload-out',850],['07-reload-in',1300],['08-reload-seat',1600]]){
    await page.waitForTimeout(Math.max(0,at-(Date.now()-started)));await shot(name);
  }
  await page.waitForTimeout(1500);await shot('09-ready');
  log.beforeJump=(await audit()).position.y;
  await page.keyboard.press('Space');
  const heights=[];for(let i=0;i<14;i++){heights.push((await audit()).position.y);await page.waitForTimeout(60);}
  log.jumpHeights=heights;
}finally{
  log.errors=errors;await fs.writeFile(`${out}/capture.json`,JSON.stringify(log,null,2));
  console.log(JSON.stringify(log));await browser.close();
}
