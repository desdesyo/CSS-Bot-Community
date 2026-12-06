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
 const inspect=()=>page.evaluate(()=>{const p=window.__POISON_RIVER_WORKBENCH__;if(!p)return{ready:false,error:document.querySelector('#error')?.textContent||'workbench did not initialize'};const r=p.map,terrain=p.scene.getMeshByName('PR authored sculpted forest terrain'),water=p.scene.getMeshByName('PR winding toxic yellow river surface'),banks=p.scene.meshes.filter(m=>m.metadata?.worldForge?.kind==='layered-river-bank-spline'),bridge=p.scene.meshes.filter(m=>m.name.startsWith('PR left bridge individually laid timber plank ')),cubes=p.scene.meshes.filter(m=>m.name.startsWith('PR molded plastic crossing container ')),tunnel=p.scene.getMeshByName('PR right dry forest-berm tunnel'),root=p.scene.metadata?.poisonRiverWorldRoot;const rect=document.querySelector('#view')?.getBoundingClientRect();const fence={mesh:!!p.scene.getMeshByName('PR full perimeter galvanized chain-link mesh'),barbedWire:!!p.scene.getMeshByName('PR perimeter continuous barbed wire'),posts:p.scene.meshes.filter(m=>m.name.startsWith('PR perimeter fence steel post')).length};const story={hackerVan:!!p.scene.getMeshByName('PR B hacker network service van lower chassis'),chemicalTanks:p.scene.meshes.filter(m=>m.name.startsWith('PR A laboratory chemical storage tank ')).length,barrelVan:!!p.scene.getMeshByName('PR A chemical barrel transport van lower chassis'),rockfall:p.scene.meshes.filter(m=>m.name.startsWith('PR T localized rockfall boulder ')).length,scatteredPapers:p.scene.meshes.filter(m=>m.name.startsWith('PR T scattered handwritten operation paper ')).length};return{ready:true,name:'Poison River',valid:r.valid,width:r.width,length:r.length,meshCount:r.meshCount,terrain:{exists:!!terrain,vertexCount:terrain?.getTotalVertices?.()||0},fence,story,crossings:{bridgePlanks:bridge.length,cubeCount:cubes.length,tunnelExists:!!tunnel,rootRotation:root?.rotation?.asArray?.()||null,rootScale:root?.scaling?.asArray?.()||null},river:{exists:!!water,bankMeshCount:banks.length},canvas:{width:rect?.width||0,height:rect?.height||0},sceneMeshes:p.scene.meshes.length};});
 const first=await inspect();
 await writeFile(out+'/report.json',JSON.stringify(first,null,2)+'\\n');
 if(!first.ready||first.name!=='Poison River'||first.valid!==true)throw new Error('Blueprint workbench failed to initialize: '+JSON.stringify(first));
 if(first.width!==1000||first.length!==2000)throw new Error('Default portrait footprint must be 1000 x 2000 m: '+JSON.stringify(first));
 if(!(first.canvas.width>=600&&first.canvas.height>=400))throw new Error('Map canvas is not visible: '+JSON.stringify(first.canvas));
 if(!(first.terrain.exists&&first.terrain.vertexCount>10000))throw new Error('Continuous sculpted terrain is missing: '+JSON.stringify(first.terrain));
 if(!(first.terrain.exists&&first.terrain.vertexCount>=20000))throw new Error('WorldForge terrain is missing: '+JSON.stringify(first.terrain));
 if(!(first.crossings.bridgePlanks>=20&&first.crossings.tunnelExists&&first.crossings.cubeCount===4&&first.crossings.rootRotation?.[0]===0&&first.crossings.rootScale?.[0]>1&&first.crossings.rootScale?.[2]>1))throw new Error('World axes or authored crossings are missing: '+JSON.stringify(first.crossings));
 if(!(first.river.exists&&first.river.bankMeshCount>=4))throw new Error('Continuous river or its banks are missing: '+JSON.stringify(first.river));
 if(!(first.fence.mesh&&first.fence.barbedWire&&first.fence.posts>=120))throw new Error('Full perimeter chain-link fence or barbed wire is missing: '+JSON.stringify(first.fence));
 if(!(first.story.hackerVan&&first.story.chemicalTanks>=6&&first.story.barrelVan&&first.story.rockfall>=6&&first.story.scatteredPapers>=5))throw new Error('Poison River story props are incomplete: '+JSON.stringify(first.story));
 for(const [id,value] of [['width','1200'],['length','2400']])await page.locator('#'+id).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));},value);
 const scaled=await inspect();
 if(scaled.width!==1200||scaled.length!==2400)throw new Error('Map-size controls did not rebuild the actual terrain: '+JSON.stringify({width:scaled.width,length:scaled.length}));
 for(const [id,value] of [['width','1000'],['length','2000']])await page.locator('#'+id).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));},value);
 if(pageErrors.length)throw new Error('Visualizer browser errors: '+pageErrors.join(' | '));
 console.log('Poison River shared WorldForge workbench acceptance passed: '+JSON.stringify({default:{width:first.width,length:first.length},scaled:{width:scaled.width,length:scaled.length},terrain:first.terrain,crossings:first.crossings}));
}finally{await browser.close();}
