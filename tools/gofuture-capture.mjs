// Temporary: phone ground shader versus the PBR ground — speed and picture (removed before merge).
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
const out='docs/evidence/pass';await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const report={errors:[]};
const views={down:{x:30,z:-40,pitch:.55,yaw:0},level:{x:30,z:-40,pitch:.05,yaw:0},sky:{x:30,z:-40,pitch:-1.2,yaw:0},mid:{x:30,y:5,z:10,pitch:.3,yaw:-1.6},hill:{x:-40,y:14,z:40,pitch:.25,yaw:2.2},woods:{x:50,z:60,pitch:.25,yaw:.6},tunnel:{x:'tunnel',z:'tunnel',pitch:.12,yaw:0}};
for(const mode of []){
  const root=mode==='pbr'?'/baseline':'';
  const context=await browser.newContext({viewport:{width:873,height:393},deviceScaleFactor:2,isMobile:true,hasTouch:true}),page=await context.newPage();
  page.on('pageerror',e=>report.errors.push(String(e)));
  page.on('console',m=>{if(/shader|effect|compil/i.test(m.text())&&report.errors.length<6)report.errors.push(m.text().slice(0,900));});
  await page.goto(`http://127.0.0.1:4200${root}/engine/v2/index.html?map=poison-river-stage1&qa=1&res=native${mode==='tiles'?'&ground=pbr':''}`,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.__SOLO_SET_QA_CAMERA__&&document.querySelector('#overlay')?.dataset.engineState==='ready',null,{timeout:240000});
  const b=await page.locator('#start').boundingBox();await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
  await page.waitForTimeout(6000);
  report[mode]={info:await page.evaluate(()=>{const s=window.BABYLON.EngineStore.LastCreatedScene,m=s.getMaterialByName('PR natural ground');return{cls:m.getClassName(),flash:s.getLightByName('PR flashlight')?.isEnabled(),env:s.environmentTexture?.name?.slice(-40),sh:!!s.environmentTexture?.sphericalPolynomial,users:s.meshes.filter(x=>x.material===m).length,outer:s.getMeshByName('PR outer forest ground')?.material?.name};})};
  await page.evaluate(()=>window.BABYLON.EngineStore.LastCreatedScene.getEngine().stopRenderLoop());
  for(const [view,camera] of Object.entries(views)){
    await page.evaluate(v=>{const s=window.BABYLON.EngineStore.LastCreatedScene,B=window.BABYLON;if(v.x==='tunnel'){const m=s.meshes.find(m=>m.name==='PR tunnel walk floor');m.computeWorldMatrix(true);const c=m.getBoundingInfo().boundingBox.centerWorld;v={...v,x:c.x,z:c.z-6,y:c.y+1.8};}if(v.y===undefined){const hit=s.pickWithRay(new B.Ray(new B.Vector3(v.x,120,v.z),new B.Vector3(0,-1,0),300),m=>m.name.startsWith('PR terrain'));v={...v,y:(hit?.pickedPoint?.y??0)+1.72};}window.__SOLO_SET_QA_CAMERA__(v);for(const n of s.activeCamera.getChildren())n.setEnabled?.(false);for(const t of s.transformNodes)if(t.name.startsWith('bot-'))t.setEnabled(false);},camera);
    report[mode][view]=await page.evaluate(async()=>{const s=window.BABYLON.EngineStore.LastCreatedScene,e=s.getEngine(),gl=e._gl,px=new Uint8Array(4);
      const draw=()=>{e.beginFrame();s.render();e.endFrame();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);};
      for(let i=0;i<3;i++)draw();await new Promise(r=>setTimeout(r,800));
      const times=[];for(let i=0;i<9;i++){const t=performance.now();draw();times.push(performance.now()-t);}times.sort((a,b)=>a-b);return{ms:Math.round(times[4]),draws:s.getActiveMeshes().length,tris:Math.round(s.getActiveIndices()/3000)+'k'};});
    const url=await page.evaluate(()=>{const s=window.BABYLON.EngineStore.LastCreatedScene,e=s.getEngine();e.beginFrame();s.render();e.endFrame();return e.getRenderingCanvas().toDataURL('image/png');});
    await writeFile(`${out}/${mode}-${view}.png`,Buffer.from(url.split(',')[1],'base64'));
    await writeFile(`${out}/report.json`,JSON.stringify(report));
  }
  await context.close();
}
{const context=await browser.newContext({viewport:{width:873,height:393},isMobile:true,hasTouch:true}),page=await context.newPage();await page.goto('http://127.0.0.1:4200/engine/v2/index.html?map=poison-river-stage1&qa=1&ground=pbr',{waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>window.BABYLON?.EngineStore?.LastCreatedScene&&document.querySelector('#overlay')?.dataset.engineState==='ready',null,{timeout:240000});await page.waitForTimeout(4000);
await writeFile(`${out}/shaders.txt`,await page.evaluate(()=>{const s=window.BABYLON.EngineStore.LastCreatedScene,mesh=s.getMeshByName('PR terrain'),effect=mesh.subMeshes[0].effect||mesh.subMeshes[0].getEffect?.();
const lights=s.lights.map(l=>[l.name,l.getScaledIntensity(),l.falloffType,l.specular?.asArray?.()]);const m=mesh.material;
return JSON.stringify({lights,envI:[s.environmentIntensity,m.environmentIntensity,m.directIntensity,s.environmentTexture?.level,s.environmentTexture?.rotationY],brdf:m.brdf&&{model:m.brdf.baseDiffuseModel},rough:m.baseDiffuseRoughness})+'\n=== DEFINES\n'+effect.defines+'\n=== FRAGMENT\n'+effect.fragmentSourceCode;}));await context.close();}
await browser.close();
