// Temporary probe: soldier bones, weapon parenting and draw-call sources (removed before merge).
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
const out='docs/evidence/pass';await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const context=await browser.newContext({viewport:{width:873,height:393},isMobile:true,hasTouch:true}),page=await context.newPage(),report={errors:[],console:[]};
page.on('pageerror',e=>report.errors.push(String(e)));
page.on('console',m=>{if(/Soldier|bot/i.test(m.text())&&report.console.length<20)report.console.push(m.text().slice(0,300));});
await page.goto('http://127.0.0.1:4200/engine/v2/index.html?map=poison-river-stage1&qa=1',{waitUntil:'domcontentloaded',timeout:120000});
await page.waitForFunction(()=>window.__SOLO_SET_QA_CAMERA__&&document.querySelector('#overlay')?.dataset.engineState==='ready',null,{timeout:240000});
const b=await page.locator('#start').boundingBox();await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
await page.waitForTimeout(4000);
report.bones=await page.evaluate(()=>{const s=window.BABYLON.EngineStore.LastCreatedScene;
  return s.skeletons.map(k=>({name:k.name,bones:k.bones.map(bone=>{const n=bone.getTransformNode();return{bone:bone.name,node:n?.name||null,parent:n?.parent?.name||null,pos:n?[n.getAbsolutePosition().x,n.getAbsolutePosition().y,n.getAbsolutePosition().z].map(v=>+v.toFixed(2)):null,q:!!n?.rotationQuaternion};})}));});
report.botNodes=await page.evaluate(()=>{const s=window.BABYLON.EngineStore.LastCreatedScene,root=s.transformNodes.find(n=>n.name==='bot-1');
  return root?{root:[root.position.x,root.position.y,root.position.z],children:root.getChildren().map(c=>c.name),meshes:root.getChildMeshes(false).filter(m=>m.isEnabled()&&m.isVisible&&m.visibility>0).map(m=>m.name+' < '+m.parent?.name)}:null;});
for(const [label,view] of Object.entries({woods:{x:50,y:3,z:60,pitch:0,yaw:.6},mid:{x:0,y:4,z:-40,pitch:0,yaw:0},far:{x:0,y:8,z:-120,pitch:.05,yaw:0}})){
  await page.evaluate(v=>window.__SOLO_SET_QA_CAMERA__(v),view);await page.waitForTimeout(1500);
  report[label]=await page.evaluate(async()=>{
    const s=window.BABYLON.EngineStore.LastCreatedScene,engine=s.getEngine(),frame=()=>new Promise(done=>s.onAfterRenderObservable.addOnce(done));
    const inst=new window.BABYLON.SceneInstrumentation(s);inst.captureActiveMeshesEvaluationTime=true;inst.captureFrameTime=true;inst.captureRenderTime=true;inst.captureInterFrameTime=true;
    await frame();const from=engine._drawCalls.current;for(let i=0;i<6;i++)await frame();
    const groups={};
    for(const m of s.getActiveMeshes().data.slice(0,s.getActiveMeshes().length)){
      const key=m.name.replace(/( cell .*| tier .*|[-\s]?-?\d+(\.\d+)?(,-?\d+)?)+$/g,'').slice(0,48),g=groups[key]||={meshes:0,instances:0,tris:0,draws:0};
      g.meshes++;g.instances+=m.thinInstanceCount||0;g.tris+=Math.round(m.getTotalIndices()/3*(m.thinInstanceCount||1));g.draws+=m.subMeshes?.length||1;
    }
    const result={drawCalls:Math.round((engine._drawCalls.current-from)/6),active:s.getActiveMeshes().length,total:s.meshes.length,enabled:s.meshes.filter(m=>m.isEnabled()&&m.isVisible).length,triangles:Math.round(s.getActiveIndices()/3),materials:s.materials.length,lights:s.lights.map(l=>l.getClassName()+':'+l.name+':'+l.intensity),
      evalMs:+inst.activeMeshesEvaluationTimeCounter.lastSecAverage.toFixed(1),renderMs:+inst.renderTimeCounter.lastSecAverage.toFixed(1),
      groups:Object.entries(groups).sort((a,b)=>b[1].draws-a[1].draws)};
    inst.dispose();return result;});
}
await writeFile(`${out}/report.json`,JSON.stringify(report));
await browser.close();
