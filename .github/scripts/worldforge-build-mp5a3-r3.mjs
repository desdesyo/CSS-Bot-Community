import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {extname,join,resolve,sep} from 'node:path';
import {chromium} from 'playwright';
const root=process.cwd(),out=join(root,'artifacts/mp5a3-visual-r3');
await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json'};
const server=createServer(async(req,res)=>{try{const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(pathname==='/favicon.ico'){res.writeHead(204);res.end();return;}const path=resolve(root,'.'+(pathname==='/'?'/engine/v2/worldforge-mp5a3-r3.html':pathname));if(!path.startsWith(root+sep))throw Error('outside repo');res.writeHead(200,{'content-type':mime[extname(path)]||'application/octet-stream','access-control-allow-origin':'*'});res.end(await readFile(path));}catch{res.writeHead(404);res.end('Not found');}});
await new Promise(resolve=>server.listen(4175,'127.0.0.1',resolve));
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:1440,height:1000}});
const errors=[];page.on('pageerror',e=>errors.push('pageerror: '+e.message));page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text())});page.on('response',r=>{if(r.status()>=400)errors.push('HTTP '+r.status()+' '+r.url())});
try{
 const nav=await page.goto('http://127.0.0.1:4175/engine/v2/worldforge-mp5a3-r3.html',{waitUntil:'domcontentloaded',timeout:60000});if(!nav||nav.status()>=400)throw Error('R3 viewer did not load');
 await page.waitForFunction(()=>window.__MP5A3_R3__?.audit,{timeout:30000});
 const data=await page.evaluate(()=>({manifest:window.__MP5A3_R3__.manifest,audit:window.__MP5A3_R3__.audit}));
 if(data.audit.invalid||data.audit.degenerateFaces||data.audit.boundaryEdges||data.audit.nonManifoldEdges)throw Error('R3 topology audit failed: '+JSON.stringify(data.audit));
 if(!data.audit.dimensionEnvelopePass||data.audit.lengthMm!==700||data.audit.heightMm!==230||data.audit.widthMm!==67)throw Error('R3 dimension envelope mismatch: '+JSON.stringify(data.audit));
 if(data.audit.vertices<1000||data.audit.triangles<2000||data.audit.partCount<30)throw Error('R3 geometry below expected detail budget');
 const exported=await page.evaluate(()=>window.__MP5A3_R3__.exportBase64()),bytes=Buffer.from(exported.base64,'base64');
 if(bytes.length<20000||bytes.toString('ascii',0,4)!=='glTF')throw Error('Invalid R3 GLB export: '+bytes.length);
 await writeFile(join(out,'mp5a3-visual-r3.glb'),bytes);
 const roundTrip=await page.evaluate(()=>window.__MP5A3_R3__.roundTripExport());
 if(roundTrip.meshCount<30||roundTrip.vertices<1000)throw Error('R3 GLB round-trip lost geometry: '+JSON.stringify(roundTrip));
 const views=[['side',Math.PI/2,Math.PI/2],['rear',-Math.PI/2,Math.PI/2],['front',0,Math.PI/2],['opposite',Math.PI,Math.PI/2],['top',Math.PI/2,.12],['bottom',Math.PI/2,Math.PI-.12],['oblique',Math.PI/4,1.08]];
 for(const [name,alpha,beta] of views){await page.evaluate(({alpha,beta})=>{const c=window.__MP5A3_R3__.camera;c.alpha=alpha;c.beta=beta;c.radius=1.25;}, {alpha,beta});await page.waitForTimeout(120);await page.screenshot({path:join(out,name+'.png')});}
 const imageStatus=await page.locator('.ref img').evaluateAll(xs=>xs.map(x=>({src:x.src,loaded:x.complete&&x.naturalWidth>0,width:x.naturalWidth})));
 const report={...data,roundTrip,export:{filename:'mp5a3-visual-r3.glb',bytes:bytes.length,glbMagic:bytes.toString('ascii',0,4)},visualChecks:views.map(v=>v[0]),referenceImages:imageStatus,browserErrors:errors,acceptance:'independent non-functional visual game prop; not a factory blueprint'};
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
 if(errors.some(e=>e.startsWith('pageerror:')))throw Error('Browser page errors: '+errors.join(' | '));
}catch(e){await writeFile(join(out,'failure.json'),JSON.stringify({error:e.message,browserErrors:errors},null,2));throw e;}
finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
