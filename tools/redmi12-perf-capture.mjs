// Сравнение двух сборок Poison River Stage 1 в одной эмуляции Redmi 12 (895×393, DPR 2.75).
// Считает вызовы отрисовки и CPU-время кадра, сверяет кадры попиксельно и лучи столкновений.
// Это программный рендерер на сервере: FPS самого телефона здесь не измеряется.
import { chromium } from 'playwright';
import fs from 'node:fs/promises';

const HOST='http://127.0.0.1:4173',out='docs/performance/evidence/redmi12-opt';
await fs.rm(out,{recursive:true,force:true});await fs.mkdir(out,{recursive:true});
const UA='Mozilla/5.0 (Linux; Android 14; 23053RN02Y) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});

async function open(variant,width=895,height=393){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2.75,isMobile:true,hasTouch:true,userAgent:UA});
  const page=await context.newPage(),errors=[];
  page.setDefaultTimeout(600000);
  page.on('pageerror',e=>errors.push(String(e?.stack||e).slice(0,600)));
  page.on('console',m=>{if(m.type()==='error'||/shader|unable to compile/i.test(m.text()))errors.push(m.text().slice(0,900));});
  await page.goto(`${HOST}/${variant}/engine/v2/index.html?map=poison-river-stage1&qa=1&assets=skip&res=${variant==='head'?'auto':'native'}`,{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForFunction(()=>['ready','error'].includes(document.getElementById('overlay')?.dataset.engineState),null,{timeout:400000});
  await page.waitForTimeout(8000);
  return{page,context,errors};
}

async function measure(variant){
  const{page,context,errors}=await open(variant);
  const setup=await page.evaluate(async()=>{
    const B=window.BABYLON,engine=B.EngineStore.LastCreatedEngine,scene=B.EngineStore.LastCreatedScene;
    engine.stopRenderLoop();scene.animationsEnabled=false;
    await scene.whenReadyAsync();
    const layout=await import('./poison-river-layout.mjs'),{BUILDINGS}=await import('./poison-river-buildings.mjs');
    const groups={};
    for(const m of scene.meshes){if(m.visibility<=0||!m.isVisible||!m.isEnabled()||!m.getTotalVertices())continue;
      const k=m.isDescendantOf(scene.activeCamera)?'weapon':m.name.startsWith('PR ground')?'grass-pebbles':m.name.startsWith('PR building')?'buildings':m.name.startsWith('PR batch')?'map-batches':m.name.startsWith('PR ')?'map-parts':'other';
      groups[k]=(groups[k]||0)+1;}
    return{babylon:B.Engine.Version,buildings:BUILDINGS,crossings:Object.fromEntries(Object.entries(layout.CROSSINGS).map(([k,c])=>[k,{x:layout.planToWorld(c.u,1000).x,z0:c.z0,z1:c.z1}])),
      totalMeshes:scene.meshes.length,drawableByGroup:groups,colliders:window.__SOLO_RUNTIME_AUDIT__().collision.colliderCount};
  });
  const views=[];
  // камеры из отчётов самого телефона
  views.push({name:'phone-report',x:63.691,y:11.72,z:136.627,yaw:3.8173,pitch:.0684});
  views.push({name:'phone-fps-test',x:63,y:11.72,z:137.85,yaw:4.1644,pitch:.3613});
  const look=(name,from,to)=>{const d=to.map((v,i)=>v-from[i]);views.push({name,x:from[0],y:from[1],z:from[2],yaw:Math.atan2(d[0],d[2]),pitch:-Math.atan2(d[1],Math.hypot(d[0],d[2]))});};
  const c=setup.crossings;
  look('bridge',[c.bridge.x+7,4,c.bridge.z0-9],[c.bridge.x,0,(c.bridge.z0+c.bridge.z1)/2]);
  look('cubes',[c.cubes.x+7,3.5,c.cubes.z0-8],[c.cubes.x,-.5,(c.cubes.z0+c.cubes.z1)/2]);
  look('tunnel',[c.tunnel.x+3,2.5,c.tunnel.z0-10],[c.tunnel.x,1.5,c.tunnel.z0+4]);
  look('tunnel-inside',[c.tunnel.x,1.7,c.tunnel.z0+1],[c.tunnel.x,1.6,c.tunnel.z1]);
  const inBuilding=[['a-out','A',[-24,7,21],[0,2,0]],['a-hall','A',[-2.5,1.7,-6],[2,1.3,4]],['a-reactor','A',[5.6,1.9,2],[9,1.6,-5]],['a-clean','A',[-5,1.8,4.6],[-10,1,10]],['a-silos','A',[22,2.5,9],[10,3.5,-2]],
    ['b-out','B',[23,7,-20],[0,2,0]],['b-hall','B',[1.5,1.7,-7],[-3,1.3,3]],['b-aisle','B',[1.6,1.7,5.4],[-8,1.2,5.4]],['b-noc','B',[3.4,2,2.6],[8,1,9]],['b-van','B',[-20,2.2,-9],[-13,1.3,-2]]];
  for(const[name,id,f,t]of inBuilding){const o=setup.buildings[id];look(name,[o.x+f[0],o.y+f[1],o.z+f[2]],[o.x+t[0],o.y+t[1],o.z+t[2]]);}
  look('overview',[70,45,150],[0,0,0]);
  const results=[];
  for(const view of views){
    const r=await page.evaluate(async view=>{
      const B=window.BABYLON,engine=B.EngineStore.LastCreatedEngine,scene=B.EngineStore.LastCreatedScene,camera=scene.activeCamera,gl=engine._gl,pixel=new Uint8Array(4);
      camera.position.set(view.x,view.y,view.z);camera.rotation.set(view.pitch,view.yaw,0);camera.fov=80*Math.PI/180;
      const instrumentation=window.__perf||(window.__perf=Object.assign(new B.SceneInstrumentation(scene),{captureActiveMeshesEvaluationTime:true,captureRenderTime:true}));
      // Без запущенной игры узлы оружия не пересчитываются сами; в игре это происходит каждый кадр.
      for(const node of camera.getDescendants(false))node.computeWorldMatrix?.(true);
      const frame=()=>{engine.beginFrame();scene.render();engine.endFrame();};
      const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      const median=a=>a.sort((x,y)=>x-y)[a.length>>1];
      // CPU: крошечный буфер, чтобы растеризация не входила в измерение.
      engine.setHardwareScalingLevel(8);
      for(let i=0;i<3;i++){frame();sync();}
      const submit=[],evaluate=[];
      for(let i=0;i<30;i++){const t=performance.now();frame();submit.push(performance.now()-t);evaluate.push(instrumentation.activeMeshesEvaluationTimeCounter.current);sync();}
      engine.setHardwareScalingLevel(1/2.75);
      for(let i=0;i<2;i++){frame();sync();}
      const full=[];for(let i=0;i<3;i++){const t=performance.now();frame();sync();full.push(performance.now()-t);}
      frame();
      const image=engine.getRenderingCanvas().toDataURL('image/png');
      // Лучи по геометрии, блокирующей выстрелы: должны совпадать в обеих сборках.
      const rays=[];
      for(let ix=-3;ix<=3;ix++)for(let iy=-2;iy<=2;iy++){
        const ray=scene.createPickingRay(engine.getRenderWidth()/2*(1+ix/3.5)*engine.getHardwareScalingLevel(),engine.getRenderHeight()/2*(1+iy/2.5)*engine.getHardwareScalingLevel(),B.Matrix.Identity(),camera);
        const hit=scene.pickWithRay(ray,m=>m.isPickable&&m.metadata?.soloProjectileBlocker===true);
        rays.push(hit?.hit?hit.pickedMesh.name+'@'+hit.distance.toFixed(2):'-');
      }
      return{name:view.name,drawCalls:instrumentation.drawCallsCounter.current,activeMeshes:scene.getActiveMeshes().length,activeIndices:scene.getActiveIndices(),
        cpuSubmitMs:+median(submit).toFixed(2),activeMeshEvalMs:+median(evaluate).toFixed(2),softwareFrameMs:+median(full).toFixed(1),size:[engine.getRenderWidth(),engine.getRenderHeight()],rays,image};
    },view);
    results.push(r);console.log(variant,r.name,r.drawCalls,r.activeMeshes,r.cpuSubmitMs,r.softwareFrameMs);
  }
  await context.close();
  return{setup,results,errors:[...new Set(errors)].slice(0,20)};
}

/** Игра запущена: стрельба, перезарядка, срабатывание динамического разрешения. */
async function play(variant){
  const{page,context,errors}=await open(variant,448,200);
  await page.locator('#start').click({timeout:60000,force:true});
  await page.waitForFunction(()=>window.__SOLO_RUNTIME_AUDIT__?.().gameplay?.started===true,null,{timeout:120000});
  await page.waitForTimeout(3000);
  const fire=await page.evaluate(()=>{const e=[...document.querySelectorAll('button,div')].find(n=>n.textContent.trim()==='FIRE'&&n.offsetParent);const r=e?.getBoundingClientRect();return r&&{x:r.x+r.width/2,y:r.y+r.height/2,id:e.id};});
  await page.keyboard.down('Space');await page.keyboard.up('Space');
  if(fire){await page.mouse.move(fire.x,fire.y);await page.mouse.down();await page.waitForTimeout(1500);await page.mouse.up();}
  await page.keyboard.press('r');await page.waitForTimeout(1200);
  const ammo=await page.evaluate(()=>document.getElementById('ammo')?.textContent);
  await page.screenshot({path:`${out}/${variant}-reload.jpg`,type:'jpeg',quality:80});
  await page.waitForTimeout(25000);
  const state=await page.evaluate(()=>({quality:document.getElementById('quality')?.textContent,width:window.BABYLON.EngineStore.LastCreatedEngine.getRenderWidth()}));
  await context.close();
  return{...state,ammo,errors:[...new Set(errors)].slice(0,10)};
}

const base=await measure('base'),head=await measure('head');
const playing={base:await play('base'),head:await play('head')};

const compare=await (await browser.newContext()).newPage();
const rows=[];
for(let i=0;i<head.results.length;i++){
  const a=base.results[i],b=head.results[i];
  const diff=await compare.evaluate(async([left,right])=>{
    const load=src=>new Promise((ok,fail)=>{const image=new Image();image.onload=()=>ok(image);image.onerror=fail;image.src=src;});
    const[x,y]=[await load(left),await load(right)],w=x.width,h=x.height;
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const g=canvas.getContext('2d',{willReadFrequently:true});
    g.drawImage(x,0,0);const p=g.getImageData(0,0,w,h).data;g.drawImage(y,0,0);const q=g.getImageData(0,0,w,h),r=q.data;
    let changed=0,sum=0;
    for(let k=0;k<p.length;k+=4){const d=Math.max(Math.abs(p[k]-r[k]),Math.abs(p[k+1]-r[k+1]),Math.abs(p[k+2]-r[k+2]));sum+=d;if(d>12){changed++;r[k]=255;r[k+1]=0;r[k+2]=255;}}
    const sheet=document.createElement('canvas'),s=900/w;sheet.width=900;sheet.height=Math.round(h*s)*3;const t=sheet.getContext('2d');
    t.drawImage(x,0,0,900,h*s);t.drawImage(y,0,Math.round(h*s),900,h*s);g.putImageData(q,0,0);t.drawImage(canvas,0,Math.round(h*s)*2,900,h*s);
    return{sameSize:w===y.width&&h===y.height,changedPercent:100*changed/(w*h),meanDiff:sum/(w*h),sheet:sheet.toDataURL('image/jpeg',.8)};
  },[a.image,b.image]);
  // лист: сверху «до», в середине «после», внизу отличия розовым
  await fs.writeFile(`${out}/${b.name}.jpg`,Buffer.from(diff.sheet.split(',')[1],'base64'));
  const pick=r=>({drawCalls:r.drawCalls,activeMeshes:r.activeMeshes,activeIndices:r.activeIndices,cpuSubmitMs:r.cpuSubmitMs,activeMeshEvalMs:r.activeMeshEvalMs,softwareFrameMs:r.softwareFrameMs,size:r.size});
  rows.push({view:b.name,before:pick(a),after:pick(b),changedPixelsPercent:+diff.changedPercent.toFixed(3),meanDiff:+diff.meanDiff.toFixed(3),rayMismatches:a.rays.filter((v,k)=>v!==b.rays[k]).map((v,k)=>v)});
}
const strip=s=>{const{buildings,crossings,...rest}=s;return rest;};
const report={note:'SwiftShader CI, not a phone FPS measurement',before:strip(base.setup),after:strip(head.setup),views:rows,playing,errors:{before:base.errors,after:head.errors}};
await fs.writeFile(`${out}/report.json`,JSON.stringify(report,null,1));
console.log(JSON.stringify(report));
await browser.close();
