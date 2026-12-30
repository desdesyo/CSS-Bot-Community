// Снимки зданий A/B из настоящей игры (Stage 1) и проверка входов пешком.
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
const out='docs/poison-river-knowledge/evidence/buildings';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
const errors=[],log={walk:[]};
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.on('pageerror',e=>errors.push(String(e?.stack||e)));
  page.on('console',m=>{if(m.type()==='error'||/shader|WebGL/i.test(m.text()))errors.push(m.text().slice(0,600));});
  await page.goto('http://127.0.0.1:4173/engine/v2/index.html?map=poison-river-stage1&qa=1&assets=skip',{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>['ready','error'].includes(document.getElementById('overlay')?.dataset.engineState),null,{timeout:240000});
  await page.locator('#start').click({timeout:20000});
  await page.waitForFunction(()=>window.__SOLO_RUNTIME_AUDIT__?.().gameplay?.started===true,null,{timeout:30000});
  await page.waitForTimeout(2500);
  const b=await page.evaluate(async()=>(await import('./poison-river-buildings.mjs')).BUILDINGS);
  const audit=()=>page.evaluate(()=>window.__SOLO_RUNTIME_AUDIT__());
  log.colliders=(await audit()).collision.colliderCount;
  // [имя, здание, откуда (x,высота,z) и куда смотрим (x,высота,z) в координатах здания]
  const views=[
    ['a-out-nw','A',[-24,7,21],[0,2,0]],['a-out-north','A',[6,1.7,22],[0,2.6,8]],['a-out-west','A',[-19,1.7,-9],[-9,2.2,-2]],['a-out-se','A',[23,9,-22],[0,1,0]],['a-yard','A',[9,2.2,-17],[-3,1.4,-13]],['a-silos','A',[22,2.5,9],[10,3.5,-2]],
    ['a-in-hall','A',[-2.5,1.7,-6],[2,1.3,4]],['a-in-reactor','A',[5.6,1.9,2],[9,1.6,-5]],['a-in-clean','A',[-5,1.8,4.6],[-10,1,10]],['a-in-office','A',[3,1.8,-7.2],[-7,.9,-10.5]],
    ['b-out-se','B',[23,7,-20],[0,2,0]],['b-out-east','B',[20,1.7,3],[9,2.4,-3]],['b-out-south','B',[-8,1.7,-21],[-1,2.6,-8]],['b-out-nw','B',[-23,11,20],[0,2,0]],['b-van','B',[-20,2.2,-9],[-13,1.3,-2]],
    ['b-in-hall','B',[1.5,1.7,-7],[-3,1.3,3]],['b-in-aisle','B',[1.6,1.7,5.4],[-8,1.2,5.4]],['b-in-noc','B',[3.4,2,2.6],[8,1,9]],['b-in-power','B',[-2,1.9,-4],[-8,1,-10]],
    ['top-a','A',[0,55,-1],[0,0,0]],['top-b','B',[0,55,-1],[0,0,0]],
  ];
  for(const [name,id,from,to] of views){
    const o=b[id],dx=to[0]-from[0],dy=to[1]-from[1],dz=to[2]-from[2];
    await page.evaluate(v=>window.__SOLO_SET_QA_CAMERA__(v),{x:o.x+from[0],y:o.y+from[1],z:o.z+from[2],yaw:Math.atan2(dx,dz),pitch:-Math.atan2(dy,Math.hypot(dx,dz))});
    await page.waitForTimeout(1500);
    await page.screenshot({path:`${out}/${name}.jpg`,type:'jpeg',quality:78});
  }
  // игрок входит в каждую дверь, удерживая W
  for(const [id,o] of Object.entries(b))for(const [side,doors] of Object.entries(o.doors))for(const d of doors){
    const sx=side==='east'?1:side==='west'?-1:0,sz=side==='north'?1:side==='south'?-1:0;
    const x=sx?o.x+sx*(o.w/2+1.8):o.x+d.at,z=sz?o.z+sz*(o.d/2+1.8):o.z+d.at;
    await page.evaluate(v=>window.__SOLO_SET_QA_CAMERA__(v),{walk:true,x,y:o.y+1.72,z,yaw:Math.atan2(-sx,-sz)});
    await page.waitForTimeout(500);await page.keyboard.down('w');
    const depth=p=>sx?o.w/2-sx*(p.x-o.x):o.d/2-sz*(p.z-o.z);
    let best=-9;const start=Date.now();
    while(Date.now()-start<25000&&best<1.2){await page.waitForTimeout(150);best=Math.max(best,depth((await audit()).camera));}
    await page.keyboard.up('w');
    log.walk.push({id,side,depth:+best.toFixed(2),entered:best>=1.2});
  }
  const end=await audit();log.fps=end.gameplay.fps;log.meshes=end.scene.meshCount;log.active=end.scene.activeMeshes;
}finally{
  log.errors=errors.slice(0,20);await fs.writeFile(`${out}/capture.json`,JSON.stringify(log,null,2));
  console.log(JSON.stringify(log));await browser.close();
}
