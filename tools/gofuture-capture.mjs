// Temporary: visual pass over the live map (removed before merge).
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { planStage1Forest } from '../engine/v2/poison-river-stage1-forest.mjs';
import { getStage1Spawn, getStage1Objective, getStage1BridgeRoute, getStage1TunnelRoute } from '../engine/v2/poison-river-stage1-runtime.mjs';
import * as L from '../engine/v2/poison-river-layout.mjs';
const out='docs/evidence/pass';await mkdir(out,{recursive:true});
const look=(c,t)=>{const dx=t.x-c.x,dy=t.y-c.y,dz=t.z-c.z;return{...c,pitch:Math.atan2(-dy,Math.hypot(dx,dz)),yaw:Math.atan2(dx,dz)};};
const eye=(x,z,tx,tz,lift=1.72,tl=1.2)=>look({x,y:L.walkHeight(x,z)+lift,z},{x:tx,y:L.walkHeight(tx,tz)+tl,z:tz});
const views={};
for(const [n,p] of [['T',getStage1Spawn('T')],['CT',getStage1Spawn('CT')],['A',getStage1Objective('A')],['B',getStage1Objective('B')]]){
  views[n+'-in']=eye(p.x+14,p.z+(p.z>0?14:-14),p.x,p.z,4,1);
  views[n+'-out']=eye(p.x,p.z,0,0);
}
const pts=r=>r.points||[r.from,r.to];
const xz=p=>Array.isArray(p)?{x:p[0],z:p[1]}:p;
for(const [n,r] of [['bridge',getStage1BridgeRoute()],['tunnel',getStage1TunnelRoute()]]){
  const a=xz(pts(r)[0]),b=xz(pts(r).at(-1));
  views[n]=eye(a.x,a.z,b.x,b.z);
  views[n+'-mid']=eye((a.x+b.x)/2,(a.z+b.z)/2,b.x,b.z);
}
const rx=L.RIVER.endX,rz=L.riverCentreZ(rx);
views.waterfall=look({x:rx-26,y:14,z:rz-18},{x:rx,y:8,z:rz});
views.river=look({x:-30,y:9,z:L.riverCentreZ(-30)-16},{x:5,y:0,z:L.riverCentreZ(5)});
const p=planStage1Forest({mobile:true}).trees.find(t=>t.species==='spruce'&&Math.abs(t.x)<70&&Math.abs(t.z)<140),sx=p.x>0?-1:1;
views.tufts=look({x:p.x+sx*11,y:p.y+3,z:p.z+4.4},{x:p.x,y:p.y+4,z:p.z});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const context=await browser.newContext({viewport:{width:873,height:393},isMobile:true,hasTouch:true}),page=await context.newPage(),report={errors:[],views};
page.on('pageerror',e=>report.errors.push(String(e)));
await page.goto('http://127.0.0.1:4200/engine/v2/index.html?map=poison-river-stage1&qa=1',{waitUntil:'domcontentloaded',timeout:120000});
await page.waitForFunction(()=>window.__SOLO_SET_QA_CAMERA__&&window.__SOLO_CAPTURE_QA_SCREENSHOT__&&document.querySelector('#overlay')?.dataset.engineState==='ready',null,{timeout:240000});
for(const [name,view] of Object.entries(views)){
  await page.evaluate(v=>window.__SOLO_SET_QA_CAMERA__(v),view);await page.waitForTimeout(2000);
  const data=await page.evaluate(()=>window.__SOLO_CAPTURE_QA_SCREENSHOT__({mimeType:'image/jpeg'}));
  await writeFile(`${out}/${name}.jpg`,Buffer.from(data.split(',')[1],'base64'));
}
await writeFile(`${out}/report.json`,JSON.stringify(report,null,1));
await browser.close();
