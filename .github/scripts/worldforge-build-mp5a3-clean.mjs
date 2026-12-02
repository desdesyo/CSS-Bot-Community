import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { chromium } from 'playwright';

const root=process.cwd(),out=join(root,'artifacts/mp5a3-cleanroom-c1');
await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css'};
const server=createServer(async(req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
    if(pathname==='/favicon.ico'){res.writeHead(204);res.end();return;}
    const file=resolve(root,'.'+(pathname==='/'?'/engine/v2/worldforge-mp5a3-clean.html':pathname));
    if(!file.startsWith(root+sep))throw Error('outside repository');
    res.writeHead(200,{'content-type':mime[extname(file)]||'application/octet-stream','access-control-allow-origin':'*'});
    res.end(await readFile(file));
  }catch(e){res.writeHead(404);res.end('Not found');}
});
await new Promise(resolve=>server.listen(4181,'127.0.0.1',resolve));
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:1});
const errors=[];
page.on('pageerror',e=>errors.push('pageerror: '+e.message));
page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text())});
page.on('response',r=>{if(r.status()>=400)errors.push('HTTP '+r.status()+' '+r.url())});
try{
  const nav=await page.goto('http://127.0.0.1:4181/engine/v2/worldforge-mp5a3-clean.html',{waitUntil:'domcontentloaded',timeout:60000});
  if(!nav||nav.status()>=400)throw Error('viewer failed to load');
  await page.waitForFunction(()=>window.__MP5A3_CLEAN__?.candidate?.parts?.length>0,{timeout:45000});
  const state=await page.evaluate(()=>{
    const c=window.__MP5A3_CLEAN__,parts=c.candidate.parts;
    let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for(const mesh of parts){mesh.computeWorldMatrix(true);const b=mesh.getBoundingInfo().boundingBox,lo=b.minimumWorld,hi=b.maximumWorld;min=[Math.min(min[0],lo.x),Math.min(min[1],lo.y),Math.min(min[2],lo.z)];max=[Math.max(max[0],hi.x),Math.max(max[1],hi.y),Math.max(max[2],hi.z)];}
    return {id:c.id,parts:parts.length,bounds:max.map((v,i)=>v-min[i]),profile:c.profile};
  });
  if(state.parts<40)throw Error('too few separate visual components: '+state.parts);
  const expected=[.694,.260,.050];
  for(let i=0;i<3;i++)if(Math.abs(state.bounds[i]-expected[i])>.002)throw Error('dimension fit failed on axis '+i+': '+state.bounds[i]);
  const views=[['front',Math.PI/2,Math.PI/2],['rear',-Math.PI/2,Math.PI/2],['left',0,Math.PI/2],['right',Math.PI,Math.PI/2],['top',Math.PI/2,.12],['bottom',Math.PI/2,Math.PI-.12],['oblique',Math.PI/4,1.05]];
  for(const [name,alpha,beta] of views){
    await page.evaluate(({alpha,beta})=>{const c=window.__MP5A3_CLEAN__.camera;c.alpha=alpha;c.beta=beta;c.radius=1.08;}, {alpha,beta});
    await page.waitForTimeout(180);
    await page.screenshot({path:join(out,name+'.png')});
  }
  const exported=await page.evaluate(async()=>{
    const c=window.__MP5A3_CLEAN__,B=window.BABYLON;
    const result=await B.GLTF2Export.GLBAsync(c.scene,'mp5a3-cleanroom-c1',{shouldExportNode:n=>n===c.candidate.root||n.parent===c.candidate.root});
    const entry=Object.entries(result.glTFFiles||{}).find(([name])=>name.toLowerCase().endsWith('.glb'));
    if(!entry)throw Error('GLB exporter returned no binary file');
    const bytes=new Uint8Array(await entry[1].arrayBuffer());let binary='';
    for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
    return {base64:btoa(binary),bytes:bytes.length};
  });
  const bytes=Buffer.from(exported.base64,'base64');
  if(bytes.subarray(0,4).toString('ascii')!=='glTF'||bytes.length<20000)throw Error('GLB binary validation failed: '+bytes.length);
  const jsonLength=bytes.readUInt32LE(12),json=JSON.parse(bytes.toString('utf8',20,20+jsonLength));
  if((json.meshes||[]).length<30)throw Error('GLB lost separate parts: '+(json.meshes||[]).length);
  if(!(json.materials||[]).length)throw Error('GLB contains no materials');
  await writeFile(join(out,'mp5a3-cleanroom-c1.glb'),bytes);
  const report={candidateId:state.id,profile:state.profile,renderableParts:state.parts,boundsMetres:state.bounds,glbBytes:bytes.length,glbMeshes:json.meshes.length,glbMaterials:(json.materials||[]).length,views:views.map(v=>v[0]),browserErrors:errors,acceptance:'candidate only; source images and external envelope used; visual acceptance by user remains required'};
  await writeFile(join(out,'report.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));
  if(errors.some(e=>e.startsWith('pageerror:')))throw Error('browser page errors: '+errors.join(' | '));
}catch(e){
  await writeFile(join(out,'failure.json'),JSON.stringify({error:e.message,browserErrors:errors},null,2));
  throw e;
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
