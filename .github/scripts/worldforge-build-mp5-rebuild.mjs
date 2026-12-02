import { createServer } from 'node:http';
import { readFile, mkdir, writeFile, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { chromium } from 'playwright';
import { evaluateMP5A3Candidate } from '../../engine/v2/worldforge-improvement-loop.mjs';

const root=process.cwd(),out=join(root,'artifacts/mp5a3-independent-rebuild-r2');
await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json'};
const server=createServer(async(req,res)=>{try{const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(pathname==='/favicon.ico'){res.writeHead(204);res.end();return;}const path=resolve(root,'.'+(pathname==='/'?'/engine/v2/worldforge-mp5-rebuild.html':pathname));if(!path.startsWith(root+sep))throw Error('outside repo');res.writeHead(200,{'content-type':mime[extname(path)]||'application/octet-stream','access-control-allow-origin':'*'});res.end(await readFile(path));}catch{res.writeHead(404);res.end('Not found');}});
await new Promise(resolve=>server.listen(4174,'127.0.0.1',resolve));
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:1440,height:1000}});
const errors=[];
page.on('pageerror',e=>errors.push('pageerror: '+e.message));
page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text())});
page.on('response',r=>{if(r.status()>=400)errors.push('HTTP '+r.status()+' '+r.url())});
try{
 const nav=await page.goto('http://127.0.0.1:4174/engine/v2/worldforge-mp5-rebuild.html',{waitUntil:'domcontentloaded',timeout:60000});
 if(!nav||nav.status()>=400)throw Error('MP5 rebuild viewer did not load');
 await page.waitForFunction(()=>window.__MP5A3_REBUILD__?.audit,{timeout:30000});
 const data=await page.evaluate(()=>({manifest:window.__MP5A3_REBUILD__.manifest,audit:window.__MP5A3_REBUILD__.audit}));
 const improvement=evaluateMP5A3Candidate({geometry:await page.evaluate(()=>window.__MP5A3_REBUILD__.geometry),audit:data.audit});
 await writeFile(join(out,'improvement.json'),JSON.stringify(improvement,null,2));
 if(data.audit.invalid!==0||data.audit.degenerateFaces!==0||data.audit.boundaryEdges!==0||data.audit.nonManifoldEdges!==0)throw Error('Geometry/topology audit failed: '+JSON.stringify(data.audit));
 if(data.audit.partCount<20||data.audit.vertices<800||data.audit.triangles<1500)throw Error('Candidate geometry below minimum structural budget');
 const exported=await page.evaluate(()=>window.__MP5A3_REBUILD__.exportBase64());
 const bytes=Buffer.from(exported.base64,'base64');
 if(bytes.length<20000||bytes.toString('ascii',0,4)!=='glTF')throw Error('Invalid or unexpectedly small GLB export: '+bytes.length);
 await writeFile(join(out,'mp5a3-independent-rebuild-r2-narrow-orange.glb'),bytes);
 const roundTrip=await page.evaluate(()=>window.__MP5A3_REBUILD__.roundTripExport());
 if(roundTrip.meshCount<10||roundTrip.vertices<500)throw Error('Exported GLB round-trip lost geometry: '+JSON.stringify(roundTrip));
 const views=[['front',Math.PI/2,Math.PI/2],['rear',-Math.PI/2,Math.PI/2],['left',0,Math.PI/2],['right',Math.PI,Math.PI/2],['top',Math.PI/2,.18],['bottom',Math.PI/2,Math.PI-.18],['oblique',Math.PI/4,1.1]];
 for(const [name,alpha,beta] of views){await page.evaluate(({alpha,beta})=>{const c=window.__MP5A3_REBUILD__.camera;c.alpha=alpha;c.beta=beta;c.radius=8;}, {alpha,beta});await page.waitForTimeout(120);await page.screenshot({path:join(out,name+'.png')});}
 const report={...data,improvement,roundTrip,export:{filename:'mp5a3-independent-rebuild-r2-narrow-orange.glb',bytes:bytes.length,glbMagic:bytes.toString('ascii',0,4)},visualChecks:views.map(v=>v[0]),browserErrors:errors,acceptance:'candidate only; not auto-published and not a replacement for accepted MP5'};
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,2));
 if(errors.some(e=>e.startsWith('pageerror:')))throw Error('Browser page errors: '+errors.join(' | '));
}catch(e){await writeFile(join(out,'failure.json'),JSON.stringify({error:e.message,browserErrors:errors},null,2));throw e;}
finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
