import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {extname,join,resolve,sep} from 'node:path';
import {chromium} from 'playwright';
const root=process.cwd(),out=join(root,'artifacts/mp5a3-r3-two-stage');
await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css'};
const server=createServer(async(req,res)=>{try{const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);const path=resolve(root,'.'+pathname);if(!path.startsWith(root+sep))throw Error('outside repo');res.writeHead(200,{'content-type':mime[extname(path)]||'application/octet-stream','access-control-allow-origin':'*'});res.end(await readFile(path));}catch{res.writeHead(404);res.end('Not found');}});
await new Promise(r=>server.listen(4175,'127.0.0.1',r));
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
page.on('pageerror',e=>errors.push('pageerror: '+e.message));
page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text())});
page.on('response',r=>{if(r.status()>=400)errors.push('HTTP '+r.status()+' '+r.url())});
try{
 const nav=await page.goto('http://127.0.0.1:4175/engine/v2/worldforge-mp5a3-r3-two-stage.html',{waitUntil:'domcontentloaded',timeout:60000});
 if(!nav||nav.status()>=400)throw Error('two-stage viewer failed to load');
 await page.waitForFunction(()=>window.__MP5A3_TWO_STAGE__?.audit,{timeout:30000});
 const angles=[['front',0,Math.PI/2],['rear',Math.PI,Math.PI/2],['left',Math.PI/2,Math.PI/2],['right',-Math.PI/2,Math.PI/2],['top',Math.PI/2,.18],['bottom',Math.PI/2,Math.PI-.18],['oblique',Math.PI/4,1.1]],stages=[];
 for(const stage of [1,2]){
  await page.evaluate(s=>window.__MP5A3_TWO_STAGE__.choose(s),stage);
  const data=await page.evaluate(()=>({model:window.__MP5A3_TWO_STAGE__.model,audit:window.__MP5A3_TWO_STAGE__.audit}));
  if(data.audit.invalid!==0||!data.audit.dimensionPass)throw Error('stage '+stage+' dimension audit failed: '+JSON.stringify(data.audit));
  if(stage===2&&data.model.referenceCandidateId!=='mp5a3-r3-prototype-1-technical')throw Error('stage 2 reference lineage invalid');
  const exported=await page.evaluate(async stage=>{
   const B=window.BABYLON,scene=window.__MP5A3_TWO_STAGE__.scene,r=await B.GLTF2Export.GLBAsync(scene,'mp5a3-stage-'+stage);
   const e=Object.entries(r.glTFFiles).find(([n])=>n.toLowerCase().endsWith('.glb'));if(!e)throw Error('GLB missing');
   const b=new Uint8Array(await e[1].arrayBuffer());let s='';for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode(...b.subarray(i,i+32768));return {base64:btoa(s),bytes:b.length,name:e[0]};
  },stage);
  const bytes=Buffer.from(exported.base64,'base64');if(bytes.length<1000||bytes.toString('ascii',0,4)!=='glTF')throw Error('bad GLB stage '+stage);
  await writeFile(join(out,'stage-'+stage+'.glb'),bytes);
  const roundTrip=await page.evaluate(async()=>{
   const B=window.BABYLON,scene=new B.Scene(window.__MP5A3_TWO_STAGE__.scene.getEngine()),source=window.__MP5A3_TWO_STAGE__.scene;
   const r=await B.GLTF2Export.GLBAsync(source,'roundtrip'),entry=Object.entries(r.glTFFiles).find(([name])=>name.toLowerCase().endsWith('.glb'));if(!entry)throw Error('round-trip GLB export missing');const url=URL.createObjectURL(entry[1]);
   try{await B.AppendSceneAsync(url,scene,{pluginExtension:'.glb'});const ms=scene.meshes.filter(m=>m.getTotalVertices?.()>0);return {meshes:ms.length,vertices:ms.reduce((n,m)=>n+m.getTotalVertices(),0)}}finally{URL.revokeObjectURL(url);scene.dispose();}
  });
  if(roundTrip.meshes<8||roundTrip.vertices<40)throw Error('round-trip failed stage '+stage+': '+JSON.stringify(roundTrip));
  for(const [name,alpha,beta] of angles){await page.evaluate(({alpha,beta})=>{const c=window.__MP5A3_TWO_STAGE__.camera;c.alpha=alpha;c.beta=beta;c.radius=1.15;},{alpha,beta});await page.waitForTimeout(100);await page.locator('canvas').screenshot({path:join(out,'stage-'+stage+'-'+name+'.png')});}
  stages.push({stage,candidateId:data.model.candidateId,audit:data.audit,glb:{name:exported.name,bytes:bytes.length},roundTrip,views:angles.map(x=>x[0])});
 }
 const report={schema:'worldforge.mp5a3.two-stage-qa.v1',stages,errors,acceptance:'isolated visual candidates only; not promoted to game asset'};
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
 if(errors.some(x=>x.startsWith('pageerror:')))throw Error(errors.join(' | '));
}catch(e){await writeFile(join(out,'failure.json'),JSON.stringify({error:e.message,errors},null,2));throw e}
finally{await browser.close();await new Promise(r=>server.close(r))}
