import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
const out='artifacts/poison-river-visualizer';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
const pageErrors=[];page.on('pageerror',error=>pageErrors.push(String(error?.stack||error)));
try{
 await page.goto(process.env.SOLO_POISON_RIVER_URL||'http://127.0.0.1:4173/engine/v2/poison-river-workbench.html',{waitUntil:'domcontentloaded',timeout:60000});
 await page.waitForFunction(()=>!!window.__POISON_RIVER_WORKBENCH__?.map||!!document.querySelector('#error')?.textContent,null,{timeout:90000});
 const inspect=()=>page.evaluate(()=>{const p=window.__POISON_RIVER_WORKBENCH__;if(!p)return{ready:false,error:document.querySelector('#error')?.textContent||'workbench did not initialize'};const r=p.map,terrain=p.scene.getMeshByName('PR / continuous 1000x2000 sculpted terrain'),bridge=p.scene.getMeshByName('PR / bridge deck Z0'),floor=p.scene.getMeshByName('PR / dry concrete collector floor'),cubes=p.scene.meshes.filter(m=>m.metadata?.poisonRiver?.kind==='water-crossing-cube'),water=p.scene.getMeshByName('PR / continuous toxic river through full map length'),banks=p.scene.getMeshByName('PR / layered gravel and silt river banks');const surface=(m)=>m?m.position.y+m.getBoundingInfo().boundingBox.extendSize.y:null;const pos=terrain?.getVerticesData(BABYLON.VertexBuffer.PositionKind)||[];const sample=(x,z)=>{let best=null,d=Infinity;for(let i=0;i<pos.length;i+=3){const q=(pos[i]-x)**2+(pos[i+2]-z)**2;if(q<d){d=q;best=pos[i+1];}}return best;};const rect=document.querySelector('#view')?.getBoundingClientRect();return{ready:true,name:r.name,valid:r.valid,width:r.width,length:r.length,meshCount:r.meshCount,terrainResolution:r.terrainResolution,terrain:{exists:!!terrain,vertexCount:pos.length/3,midRiverBed:sample(0,0),mountainTunnelFloor:sample(330,0),outerMountain:sample(330,40),leftGorge:sample(-330,0)},crossings:{bridgeTop:surface(bridge),cubeTops:cubes.map(surface),collectorTop:surface(floor),cubeCount:cubes.length},river:{exists:!!water,bankMeshExists:!!banks,waterSurface:water?.getVerticesData(BABYLON.VertexBuffer.PositionKind)?.[1]??null},canvas:{width:rect?.width||0,height:rect?.height||0},sceneMeshes:p.scene.meshes.length};});
 const first=await inspect();
 await writeFile(out+'/report.json',JSON.stringify(first,null,2)+'\\n');
 if(!first.ready||first.name!=='Poison River'||first.valid!==true)throw new Error('Blueprint workbench failed to initialize: '+JSON.stringify(first));
 if(first.width!==1000||first.length!==2000)throw new Error('Default portrait footprint must be 1000 x 2000 m: '+JSON.stringify(first));
 if(!(first.canvas.width>=600&&first.canvas.height>=400))throw new Error('Map canvas is not visible: '+JSON.stringify(first.canvas));
 if(!(first.terrain.exists&&first.terrain.vertexCount>10000))throw new Error('Continuous sculpted terrain is missing: '+JSON.stringify(first.terrain));
 if(!(first.terrain.midRiverBed<-10&&first.terrain.mountainTunnelFloor<2&&first.terrain.outerMountain>150&&first.terrain.leftGorge<-150))throw new Error('Mountain, gorge, MID platform or tunnel corridor does not match the blueprint: '+JSON.stringify(first.terrain));
 if(!(first.crossings.bridgeTop===0&&first.crossings.collectorTop===0&&first.crossings.cubeCount===4&&first.crossings.cubeTops.every(v=>v===0)))throw new Error('All three crossings must share the exact zero datum: '+JSON.stringify(first.crossings));
 if(!(first.river.exists&&first.river.bankMeshExists))throw new Error('Continuous river or its banks are missing: '+JSON.stringify(first.river));
 for(const [id,value] of [['width','1200'],['length','2400']])await page.locator('#'+id).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));},value);
 const scaled=await inspect();
 if(scaled.width!==1200||scaled.length!==2400)throw new Error('Map-size controls did not rebuild the actual terrain: '+JSON.stringify({width:scaled.width,length:scaled.length}));
 for(const [id,value] of [['width','1000'],['length','2000']])await page.locator('#'+id).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));},value);
 if(pageErrors.length)throw new Error('Visualizer browser errors: '+pageErrors.join(' | '));
 console.log('Poison River blueprint workbench acceptance passed: '+JSON.stringify({default:{width:first.width,length:first.length},scaled:{width:scaled.width,length:scaled.length},terrain:first.terrain,crossings:first.crossings}));
}finally{await browser.close();}
