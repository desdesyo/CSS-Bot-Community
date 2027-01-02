// Temporary: phone ground shader versus the PBR ground — speed and picture (removed before merge).
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
const out='docs/evidence/pass';await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const report={errors:[]};
const views={down:{x:0,y:1,z:-60,pitch:.55,yaw:0},level:{x:0,y:1,z:-60,pitch:.05,yaw:0},sky:{x:0,y:1,z:-60,pitch:-1.2,yaw:0},mid:{x:30,y:5,z:10,pitch:.3,yaw:-1.6},hill:{x:-40,y:14,z:40,pitch:.25,yaw:2.2},woods:{x:50,y:3,z:60,pitch:.15,yaw:.6}};
for(const mode of ['pbr','fast']){
  const context=await browser.newContext({viewport:{width:873,height:393},deviceScaleFactor:2,isMobile:true,hasTouch:true}),page=await context.newPage();
  page.on('pageerror',e=>report.errors.push(String(e)));
  page.on('console',m=>{if(/shader|effect|compil/i.test(m.text())&&report.errors.length<6)report.errors.push(m.text().slice(0,900));});
  await page.goto(`http://127.0.0.1:4200/engine/v2/index.html?map=poison-river-stage1&qa=1&res=native${mode==='pbr'?'&ground=pbr':''}`,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.__SOLO_SET_QA_CAMERA__&&document.querySelector('#overlay')?.dataset.engineState==='ready',null,{timeout:240000});
  const b=await page.locator('#start').boundingBox();await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
  await page.waitForTimeout(6000);
  report[mode]={info:await page.evaluate(()=>{const s=window.BABYLON.EngineStore.LastCreatedScene,m=s.getMaterialByName('PR natural ground');return{cls:m.getClassName(),env:s.environmentTexture?.name?.slice(-40),sh:!!s.environmentTexture?.sphericalPolynomial,users:s.meshes.filter(x=>x.material===m).length,outer:s.getMeshByName('PR outer forest ground')?.material?.name};})};
  await page.evaluate(()=>window.BABYLON.EngineStore.LastCreatedScene.getEngine().stopRenderLoop());
  for(const [view,camera] of Object.entries(views)){
    await page.evaluate(v=>{window.__SOLO_SET_QA_CAMERA__(v);const s=window.BABYLON.EngineStore.LastCreatedScene;for(const n of s.activeCamera.getChildren())n.setEnabled?.(false);for(const t of s.transformNodes)if(t.name.startsWith('bot-'))t.setEnabled(false);},camera);
    report[mode][view]=await page.evaluate(async()=>{const s=window.BABYLON.EngineStore.LastCreatedScene,e=s.getEngine(),gl=e._gl,px=new Uint8Array(4);
      const draw=()=>{e.beginFrame();s.render();e.endFrame();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);};
      for(let i=0;i<3;i++)draw();await new Promise(r=>setTimeout(r,800));
      const times=[];for(let i=0;i<9;i++){const t=performance.now();draw();times.push(performance.now()-t);}times.sort((a,b)=>a-b);return Math.round(times[4]);});
    const url=await page.evaluate(()=>{const s=window.BABYLON.EngineStore.LastCreatedScene,e=s.getEngine();e.beginFrame();s.render();e.endFrame();return e.getRenderingCanvas().toDataURL('image/png');});
    await writeFile(`${out}/${mode}-${view}.png`,Buffer.from(url.split(',')[1],'base64'));
    await writeFile(`${out}/report.json`,JSON.stringify(report));
  }
  await context.close();
}
await browser.close();
