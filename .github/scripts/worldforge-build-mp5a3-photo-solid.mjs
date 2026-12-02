import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {extname,join,resolve,sep} from 'node:path';
import {chromium} from 'playwright';
const root=process.cwd(),out=join(root,'artifacts/mp5a3-photo-solid-c2');
await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css'};
const server=createServer(async(req,res)=>{try{const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(pathname==='/favicon.ico'){res.writeHead(204);res.end();return;}const file=resolve(root,'.'+(pathname==='/'?'/engine/v2/worldforge-mp5a3-photo-solid.html':pathname));if(!file.startsWith(root+sep))throw Error('outside repository');res.writeHead(200,{'content-type':mime[extname(file)]||'application/octet-stream','access-control-allow-origin':'*'});res.end(await readFile(file));}catch{res.writeHead(404);res.end('Not found');}});
await new Promise(resolve=>server.listen(4182,'127.0.0.1',resolve));
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:1});
const errors=[];
page.on('pageerror',e=>errors.push('pageerror: '+e.message));
page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text())});
page.on('response',r=>{if(r.status()>=400)errors.push('HTTP '+r.status()+' '+r.url())});
try{
 const nav=await page.goto('http://127.0.0.1:4182/engine/v2/worldforge-mp5a3-photo-solid.html',{waitUntil:'domcontentloaded',timeout:60000});
 if(!nav||nav.status()>=400)throw Error('photo-solid viewer failed to load');
 await page.waitForFunction(()=>window.__MP5A3_PHOTO__?.candidate?.geometry?.vertexCount>0,null,{timeout:60000});
 const state=await page.evaluate(()=>{const c=window.__MP5A3_PHOTO__,g=c.candidate.geometry;return{id:c.id,vertices:g.vertexCount,triangles:g.triangleCount,grid:[g.gridWidth,g.gridHeight],occupied:g.occupiedCells,dimensions:[g.worldWidth,g.worldHeight,g.maxDepth],topology:g.boundsAudit,source:c.source,maskStats:c.maskStats,cameraPosition:c.camera.position.asArray(),cameraTarget:c.camera.getTarget().asArray(),meshVisible:c.candidate.mesh.isVisible,meshEnabled:c.candidate.mesh.isEnabled(),meshVisibility:c.candidate.mesh.visibility,materialAlpha:c.candidate.mesh.material.alpha,materialBackFaceCulling:c.candidate.mesh.material.backFaceCulling};});
 if(!state.topology.closed||state.topology.boundaryEdges||state.topology.nonManifoldEdges)throw Error('photo-solid mesh is not closed: '+JSON.stringify(state.topology));
 if(state.vertices<1000||state.triangles<1000)throw Error('photo silhouette mesh too small: '+state.vertices+' vertices');
 if(!state.maskStats||state.maskStats.kept<5000||state.maskStats.removed<5000)throw Error('background segmentation produced implausible foreground/background counts: '+JSON.stringify(state.maskStats));
 const views=[['side-front',[0,0,.85]],['side-back',[0,0,-.85]],['top',[0,.85,.01]],['bottom',[0,-.85,.01]],['muzzle-end',[-.85,0,0]],['stock-end',[.85,0,0]],['oblique',[.65,.35,.65]]];
 for(const [name,position] of views){await page.evaluate(position=>{const c=window.__MP5A3_PHOTO__.camera;c.setPosition(new window.BABYLON.Vector3(...position));c.setTarget(window.BABYLON.Vector3.Zero());},position);await page.waitForTimeout(220);await page.screenshot({path:join(out,name+'.png')});}
 const exported=await page.evaluate(async()=>{const c=window.__MP5A3_PHOTO__,B=window.BABYLON;const result=await B.GLTF2Export.GLBAsync(c.scene,'mp5a3-photo-solid-c2',{shouldExportNode:n=>n===c.candidate.mesh});const entry=Object.entries(result.glTFFiles||{}).find(([name])=>name.toLowerCase().endsWith('.glb'));if(!entry)throw Error('no GLB file');const bytes=new Uint8Array(await entry[1].arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return{base64:btoa(binary),bytes:bytes.length};});
 const bytes=Buffer.from(exported.base64,'base64');if(bytes.toString('ascii',0,4)!=='glTF'||bytes.length<20000)throw Error('invalid GLB binary');
 const jsonLength=bytes.readUInt32LE(12),json=JSON.parse(bytes.toString('utf8',20,20+jsonLength));
 if((json.meshes||[]).length<1||(json.materials||[]).length<2)throw Error('GLB materials or mesh missing');
 const primitives=json.meshes.reduce((n,m)=>n+(m.primitives||[]).length,0);if(primitives<2)throw Error('GLB lost the separate opaque sidewall surface: '+primitives+' primitives.');
 await writeFile(join(out,'mp5a3-photo-solid-c2.glb'),bytes);
 const report={...state,glbBytes:bytes.length,glbMeshes:json.meshes.length,glbMaterials:json.materials.length,glbPrimitives:primitives,views:views.map(v=>v[0]),browserErrors:errors,acceptance:'photo-faithful side silhouette with mirrored back and variable-depth solid; not full SfM/MVS; user visual acceptance required'};
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
 if(errors.some(e=>e.startsWith('pageerror:')))throw Error('browser errors: '+errors.join(' | '));
}catch(e){await writeFile(join(out,'failure.json'),JSON.stringify({error:e.message,browserErrors:errors},null,2));throw e;}
finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
