import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {extname,join,resolve,sep} from 'node:path';
import {chromium} from 'playwright';
const root=process.cwd(),out=join(root,'artifacts/mp5a3-fourview-r4');
await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json'};
const server=createServer(async(req,res)=>{try{const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);const path=resolve(root,'.'+(pathname==='/'?'/engine/v2/worldforge-mp5a3-r4.html':pathname));if(!path.startsWith(root+sep))throw Error('outside repo');res.writeHead(200,{'content-type':mime[extname(path)]||'application/octet-stream','access-control-allow-origin':'*'});res.end(await readFile(path));}catch{res.writeHead(404);res.end('Not found')}});
await new Promise(resolve=>server.listen(4176,'127.0.0.1',resolve));
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:1440,height:1000}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 const response=await page.goto('http://127.0.0.1:4176/engine/v2/worldforge-mp5a3-r4.html',{waitUntil:'domcontentloaded',timeout:60000});
 if(!response||response.status()>=400)throw Error('R4 viewer failed to load');
 await page.waitForFunction(()=>window.__MP5A3_R4__?.audit,{timeout:30000});
 const audit=await page.evaluate(()=>window.__MP5A3_R4__.audit);
 if(!audit.closedShells||audit.invalid||audit.degenerateFaces||audit.boundaryEdges||audit.nonManifoldEdges)throw Error('R4 shell audit failed: '+JSON.stringify(audit));
 const source=await page.locator('#source').evaluate(x=>({loaded:x.complete&&x.naturalWidth>0,width:x.naturalWidth,height:x.naturalHeight,src:x.src}));
 if(source.loaded){await page.locator('#source').evaluate(x=>{x.style.width=x.naturalWidth+'px';x.style.maxWidth='none';x.style.maxHeight='none';x.style.height='auto'});await page.locator('#source').screenshot({path:join(out,'source-reference.png')});await page.locator('#source').evaluate(x=>{x.style.width='100%';x.style.maxWidth='';x.style.maxHeight='235px';x.style.height='auto'});}
 const views=['left','right','top','bottom','front','rear','iso'];
 for(const view of views){await page.locator('[data-view="'+view+'"]').click();await page.waitForTimeout(150);await page.screenshot({path:join(out,view+'.png')});}
 const report={candidate:'mp5a3-fourview-r4-20261202',audit,sourceImage:source,views,browserErrors:errors,acceptance:'candidate only; visual approval remains with user'};
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2));
 const glb=await page.evaluate(async()=>{const B=window.BABYLON,s=window.__MP5A3_R4__.scene,root=s.transformNodes.find(n=>n.name==='MP5A3 R4 four-view visual prop');const data=await B.GLTF2Export.GLBAsync(s,'mp5a3-fourview-r4',{shouldExportNode:n=>n===root||n.parent===root});const entry=Object.entries(data.glTFFiles||{}).find(([name])=>name.endsWith('.glb'));if(!entry)throw Error('GLB export missing');const bytes=new Uint8Array(await entry[1].arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));return {base64:btoa(binary),length:bytes.length}});
 const bytes=Buffer.from(glb.base64,'base64');if(bytes.length<15000||bytes.toString('ascii',0,4)!=='glTF')throw Error('Invalid R4 GLB');await writeFile(join(out,'mp5a3-fourview-r4.glb'),bytes);
 if(errors.length)throw Error('Browser errors: '+errors.join(' | '));
 console.log(JSON.stringify({...report,glbBytes:bytes.length},null,2));
}catch(e){await writeFile(join(out,'failure.json'),JSON.stringify({error:e.message,browserErrors:errors},null,2));throw e}
finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
