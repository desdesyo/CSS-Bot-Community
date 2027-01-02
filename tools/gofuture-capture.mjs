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
  const side={x:bot.x+Math.cos(bot.yaw)*3.1,z:bot.z-Math.sin(bot.yaw)*3.1},look={x:side.x,y:bot.y+2.6,z:side.z,yaw:Math.atan2(bot.x-side.x,bot.z-side.z),pitch:.58};
  await page.evaluate(v=>window.__SOLO_SET_QA_CAMERA__(v),look);await page.waitForTimeout(800);
  await page.evaluate(()=>window.BABYLON.EngineStore.LastCreatedScene.activeCamera.getChildren().forEach(n=>n.setEnabled?.(false)));await page.waitForTimeout(300);await shoot(`r${round}-0-alive`);
  report['weapon'+round]=await page.evaluate(()=>{const s=window.BABYLON.EngineStore.LastCreatedScene;return{
    holders:['bot-rifle-1','bot-pistol-1','bot-knife-1'].map(n=>{const t=s.transformNodes.find(x=>x.name===n);t.computeWorldMatrix(true);return{n,parent:t.parent?.name,enabled:t.isEnabled(),local:[t.position.x,t.position.y,t.position.z].map(v=>Math.round(v*100)/100),rot:[t.rotation?.x,t.rotation?.y,t.rotation?.z],q:!!t.rotationQuaternion,world:[t.getAbsolutePosition().x,t.getAbsolutePosition().y,t.getAbsolutePosition().z].map(v=>Math.round(v*100)/100)};}),
    hands:s.transformNodes.filter(n=>n.name.startsWith('soldier-1-')&&/right.?hand|hand.?r|left.?hand|hand.?l/i.test(n.name)).map(n=>n.name)};});
  report['death'+round]=await page.evaluate(h=>window.__SOLO_BOT_TEST_HOOK__.testBotDeath(h),headshot);
  for(const [i,advance] of [[1,.12],[2,.3],[3,4]]){await page.evaluate(t=>{window.__SOLO_BOT_TEST_HOOK__.botDeathStatus(t,true);},advance);await page.waitForTimeout(500);await shoot(`r${round}-${i}`);}
  const dead=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.botDeathStatus(0,true)[0].particles);
  // Look across the fallen body.
  const mid={x:(dead.pelvis.x+dead.chest.x)/2,z:(dead.pelvis.z+dead.chest.z)/2},ax=dead.head.x-dead.pelvis.x,az=dead.head.z-dead.pelvis.z,al=Math.hypot(ax,az)||1,eye={x:mid.x-az/al*2.6,z:mid.z+ax/al*2.6};
  await page.evaluate(v=>window.__SOLO_SET_QA_CAMERA__(v),{x:eye.x,y:bot.y+2.2,z:eye.z,yaw:Math.atan2(mid.x-eye.x,mid.z-eye.z),pitch:.62});await page.waitForTimeout(600);await shoot(`r${round}-4`);
  report['state'+round]=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.botDeathStatus(0,true).map(s=>({asleep:s.asleep,seconds:s.seconds,y:Object.fromEntries(Object.entries(s.particles).map(([k,p])=>[k,[+p.x.toFixed(2),+p.y.toFixed(2),+p.z.toFixed(2)]]))})));
  await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.testNextRound());
}
await page.waitForFunction(()=>window.__SOLO_BOT_TEST_HOOK__.botDeathStatus().length===0,null,{timeout:60000});await page.waitForTimeout(2500);await shoot('r3-after-reset');
report.after=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.botDeathStatus().length);
await writeFile(`${out}/report.json`,JSON.stringify(report));
await browser.close();
