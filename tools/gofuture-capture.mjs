// Temporary: look at the bot hold, its death and the first-person rifle (removed before merge).
import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';
const out='docs/evidence/pass';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=document-user-activation-required']});
const context=await browser.newContext({viewport:{width:873,height:393},deviceScaleFactor:2.75,isMobile:true,hasTouch:true}),page=await context.newPage();
const errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error'&&errors.length<12)errors.push(m.text().slice(0,300));});
await page.addInitScript(()=>{window.__ctx=[];const A=window.AudioContext;window.AudioContext=class extends A{constructor(...a){super(...a);window.__ctx.push(this);}};});
await page.goto('http://127.0.0.1:4200/engine/v2/index.html?map=poison-river-stage1&qa=1&res=native',{waitUntil:'domcontentloaded',timeout:120000});
await page.waitForFunction(()=>window.__SOLO_BOT_TEST_HOOK__&&document.querySelector('#overlay')?.dataset.engineState==='ready',null,{timeout:300000});
const b=await page.locator('#start').boundingBox();await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
await page.waitForTimeout(9000);
const report={errors,audio:await page.evaluate(()=>window.__ctx.map(c=>c.state))};
const save=async name=>{const url=await page.evaluate(()=>{const s=window.BABYLON.EngineStore.LastCreatedScene,e=s.getEngine();for(let i=0;i<2;i++){e.beginFrame();s.render();e.endFrame();}return e.getRenderingCanvas().toDataURL('image/jpeg',.9);});await writeFile(`${out}/${name}.jpg`,Buffer.from(url.split(',')[1],'base64'));};
await page.evaluate(()=>window.BABYLON.EngineStore.LastCreatedScene.getEngine().stopRenderLoop());
report.size=await page.evaluate(()=>{const e=window.BABYLON.EngineStore.LastCreatedScene.getEngine();return[e.getRenderWidth(),e.getRenderHeight()];});
await save('viewmodel');
const look=async(angle,name,distance=2.6,height=1.25,pitch=.1)=>{await page.evaluate(([angle,distance,height,pitch])=>{const s=window.BABYLON.EngineStore.LastCreatedScene,root=s.getTransformNodeByName('bot-1');window.__p||=root.position.clone();window.__yaw??=root.rotation.y;const a=window.__yaw+angle,p=window.__p;window.__SOLO_SET_QA_CAMERA__({x:p.x+Math.sin(a)*distance,y:p.y+height,z:p.z+Math.cos(a)*distance,yaw:a+Math.PI,pitch});for(const n of s.activeCamera.getChildren())n.setEnabled?.(false);},[angle,distance,height,pitch]);await save(name);};
report.bot=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.botWeaponStatus?.()??null);
await look(0,'front');await look(Math.PI/2,'side');await look(-Math.PI/4,'quarter',2.2,1.5,.2);
report.death=await page.evaluate(()=>window.__SOLO_BOT_TEST_HOOK__.testBotDeath(false));
for(const [t,name] of [[.3,'fall1'],[.25,'fall2'],[2.5,'dead']]){report[name]=await page.evaluate(t=>window.__SOLO_BOT_TEST_HOOK__.botDeathStatus(t,true),t);await look(Math.PI/2,name+'-side',3.2,1.5,.28);}
await look(-Math.PI/4,'dead-quarter',2.8,2.2,.6);
await writeFile(`${out}/report.json`,JSON.stringify(report));
await browser.close();
