// Temporary: film a bot death in the real game (removed before merge).
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
const out='docs/evidence/pass';await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const context=await browser.newContext({viewport:{width:873,height:393},isMobile:true,hasTouch:true}),page=await context.newPage(),report={errors:[],console:[]};
page.on('pageerror',e=>report.errors.push(String(e)));
page.on('console',m=>{if(/ragdoll|error/i.test(m.text())&&report.console.length<20)report.console.push(m.text().slice(0,300));});
await page.goto('http://127.0.0.1:4200/engine/v2/index.html?map=poison-river-stage1&qa=1',{waitUntil:'domcontentloaded',timeout:120000});
await page.waitForFunction(()=>window.__SOLO_SET_QA_CAMERA__&&document.querySelector('#overlay')?.dataset.engineState==='ready',null,{timeout:240000});
const b=await page.locator('#start').boundingBox();await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
await page.waitForTimeout(3000);
const shoot=async name=>{const data=await page.evaluate(()=>window.__SOLO_CAPTURE_QA_SCREENSHOT__({mimeType:'image/jpeg'}));const url=typeof data==='string'?data:data.dataUrl;await writeFile(`${out}/${name}.jpg`,Buffer.from(url.split(',')[1],'base64'));};
let round=0;
for(const headshot of [false,true]){
  round++;
  await page.waitForFunction(()=>{try{return document.querySelector('#roundEnd').hidden;}catch{return false;}},null,{timeout:60000});
  await page.waitForTimeout(1500);
  const bot=await page.evaluate(()=>{const s=window.BABYLON.EngineStore.LastCreatedScene,r=s.transformNodes.find(n=>n.name==='bot-1');return{x:r.position.x,y:r.position.y,z:r.position.z,yaw:r.rotation.y};});
  // Stand 4 m to the side of the bot and look at it.
  const side={x:bot.x+Math.cos(bot.yaw)*3.6,z:bot.z-Math.sin(bot.yaw)*3.6},look={x:side.x,y:bot.y+1.7,z:side.z,yaw:Math.atan2(bot.x-side.x,bot.z-side.z),pitch:.24};
  await page.evaluate(v=>window.__SOLO_SET_QA_CAMERA__(v),look);await page.waitForTimeout(800);
  await shoot(`r${round}-0-alive`);
  report['death'+round]=await page.evaluate(h=>window.__SOLO_BOT_TEST_HOOK__.testBotDeath(h),headshot);
  for(const [i,ms] of [[1,80],[2,250],[3,2500]]){await page.waitForTimeout(ms);await shoot(`r${round}-${i}`);}
  report['state'+round]=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.botDeathStatus().map(s=>({asleep:s.asleep,seconds:s.seconds,y:Object.fromEntries(Object.entries(s.particles).map(([k,p])=>[k,[+p.x.toFixed(2),+p.y.toFixed(2),+p.z.toFixed(2)]]))})));
}
report.after=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.botDeathStatus().length);
await writeFile(`${out}/report.json`,JSON.stringify(report));
await browser.close();
