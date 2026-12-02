import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { chromium } from 'playwright';
import { evaluateMP5A3Candidate } from '../../engine/v2/worldforge-improvement-loop.mjs';
import { searchCommonsImages } from '../../engine/v2/worldforge-reference-search.mjs';
import { MP5A3_VIEW_SPECS, selectDistinctMP5A3ViewReferences } from '../../engine/v2/worldforge-multiview.mjs';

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
const refResults={};
try{
 const nav=await page.goto('http://127.0.0.1:4174/engine/v2/worldforge-mp5-rebuild.html',{waitUntil:'domcontentloaded',timeout:60000});
 if(!nav||nav.status()>=400)throw Error('MP5 rebuild viewer did not load');
 await page.waitForFunction(()=>window.__MP5A3_REBUILD__?.audit,{timeout:30000});
 const data=await page.evaluate(()=>({manifest:window.__MP5A3_REBUILD__.manifest,audit:window.__MP5A3_REBUILD__.audit}));
 // Query Commons once for the exact MP5A3 variant. Reusing the returned candidate
 // pool avoids API throttling; each view still requires its own explicit caption evidence
 // and a unique source image before it can be compared.
 let candidatePool=[];
 try{candidatePool=await searchCommonsImages('MP5A3',{limit:30});}
 catch(error){errors.push('MP5A3 reference discovery: '+error.message);}
 for(const spec of MP5A3_VIEW_SPECS)refResults[spec.view]=candidatePool;
 const selections=selectDistinctMP5A3ViewReferences(refResults);
 const silhouetteComparisons=[],detailComparisons=[],referenceEvidence=[];
 for(const selection of selections){
  const spec=MP5A3_VIEW_SPECS.find(x=>x.view===selection.view);
  if(selection.status!=='matched'){
   referenceEvidence.push({view:selection.view,url:null,variantMatch:false,status:'unavailable',reason:selection.reason});
   continue;
  }
  try{
   const response=await fetch(selection.reference.thumbnailUrl,{headers:{'User-Agent':'WorldForge-MP5A3-reference-audit/1.0'}});
   if(!response.ok)throw Error('Reference image download HTTP '+response.status);
   const refBytes=Buffer.from(await response.arrayBuffer());
   const contentType=(response.headers.get('content-type')||'image/jpeg').split(';')[0];
   const mimeType=/^image\/(png|jpeg|webp|gif)$/i.test(contentType)?contentType:'image/jpeg';
   await page.evaluate(({alpha,beta})=>{const w=window.__MP5A3_REBUILD__,c=w.camera;c.alpha=alpha;c.beta=beta;c.radius=8;w.scene.clearColor=new BABYLON.Color4(.94,.94,.94,1);},spec);
   await page.waitForTimeout(250);
   const candidateShot=await page.locator('#view').screenshot({type:'png'});
   const compared=await page.evaluate(async({referenceData,candidateData})=>{
    const mod=await import('/engine/v2/worldforge-silhouette-match.mjs');
    const decode=async(src)=>{const img=new Image();img.src=src;await img.decode();const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0);return {data:x.getImageData(0,0,c.width,c.height).data,width:c.width,height:c.height};};
    const [r,c]=await Promise.all([decode(referenceData),decode(candidateData)]);
    const rm=mod.extractForegroundMask(r),cm=mod.extractForegroundMask(c);
    const re=mod.extractNormalizedEdgeMap(r),ce=mod.extractNormalizedEdgeMap(c);
    return {referenceValid:rm.valid,candidateValid:cm.valid,metrics:rm.valid&&cm.valid?mod.compareSilhouetteMasks(rm,cm):null,details:re.valid&&ce.valid?mod.compareDetailEdgeMaps(re,ce):null,referenceAspect:rm.aspectRatio,candidateAspect:cm.aspectRatio};
   },{referenceData:'data:'+mimeType+';base64,'+refBytes.toString('base64'),candidateData:'data:image/png;base64,'+candidateShot.toString('base64')});
   const refMeta={view:selection.view,referenceTitle:selection.reference.title,sourceUrl:selection.reference.sourceUrl,license:selection.reference.license,author:selection.reference.author};
   if(compared.metrics)silhouetteComparisons.push({...refMeta,...compared.metrics});
   if(compared.details)detailComparisons.push({...refMeta,...compared.details});
   referenceEvidence.push({view:selection.view,url:selection.reference.sourceUrl,variantMatch:true,viewMatch:true,status:'compared',title:selection.reference.title,license:selection.reference.license,comparisonValid:!!compared.metrics&&!!compared.details});
  }catch(error){
   referenceEvidence.push({view:selection.view,url:selection.reference.sourceUrl,variantMatch:true,viewMatch:true,status:'comparison-failed',title:selection.reference.title,error:error.message});
  }
 }
 // Render and retain all seven requested camera views, irrespective of reference availability.
 for(const spec of MP5A3_VIEW_SPECS){
  await page.evaluate(({alpha,beta})=>{const c=window.__MP5A3_REBUILD__.camera;c.alpha=alpha;c.beta=beta;c.radius=8;},spec);
  await page.waitForTimeout(120);
  await page.screenshot({path:join(out,spec.view+'.png')});
 }
 const multiViewReport={schema:'worldforge.mp5a3-multiview.v1',requiredViews:MP5A3_VIEW_SPECS.map(x=>x.view),discoveredCandidateCount:candidatePool.length,candidatePool:candidatePool.map(x=>({title:x.title,description:x.description,sourceUrl:x.sourceUrl,license:x.license,width:x.width,height:x.height})),references:referenceEvidence,selections:selections.map(x=>({view:x.view,status:x.status,reason:x.reason||null,title:x.reference?.title||null,sourceUrl:x.reference?.sourceUrl||null,license:x.reference?.license||null})),verifiedReferenceCount:referenceEvidence.filter(x=>x.status==='compared'&&x.comparisonValid).length,unavailableViews:referenceEvidence.filter(x=>x.status!=='compared'||!x.comparisonValid).map(x=>x.view),silhouetteComparisons,detailComparisons};
 await writeFile(join(out,'multi-view-report.json'),JSON.stringify(multiViewReport,null,2));
 await writeFile(join(out,'silhouette-comparison.json'),JSON.stringify({referenceEvidence,silhouetteComparisons,detailComparisons},null,2));
 const improvement=evaluateMP5A3Candidate({geometry:await page.evaluate(()=>window.__MP5A3_REBUILD__.geometry),audit:data.audit,referenceEvidence,silhouetteComparisons,detailComparisons});
 await writeFile(join(out,'improvement.json'),JSON.stringify(improvement,null,2));
 if(data.audit.invalid!==0||data.audit.degenerateFaces!==0||data.audit.boundaryEdges!==0||data.audit.nonManifoldEdges!==0)throw Error('Geometry/topology audit failed: '+JSON.stringify(data.audit));
 if(data.audit.partCount<20||data.audit.vertices<800||data.audit.triangles<1500)throw Error('Candidate geometry below minimum structural budget');
 const exported=await page.evaluate(()=>window.__MP5A3_REBUILD__.exportBase64());
 const bytes=Buffer.from(exported.base64,'base64');
 if(bytes.length<20000||bytes.toString('ascii',0,4)!=='glTF')throw Error('Invalid or unexpectedly small GLB export: '+bytes.length);
 await writeFile(join(out,'mp5a3-independent-rebuild-r2-narrow-orange.glb'),bytes);
 const roundTrip=await page.evaluate(()=>window.__MP5A3_REBUILD__.roundTripExport());
 if(roundTrip.meshCount<10||roundTrip.vertices<500)throw Error('Exported GLB round-trip lost geometry: '+JSON.stringify(roundTrip));
 const report={...data,multiViewReport,improvement,roundTrip,export:{filename:'mp5a3-independent-rebuild-r2-narrow-orange.glb',bytes:bytes.length,glbMagic:bytes.toString('ascii',0,4)},visualChecks:MP5A3_VIEW_SPECS.map(v=>v.view),browserErrors:errors,acceptance:'candidate only; not auto-published and not a replacement for accepted MP5'};
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,2));
 if(errors.some(e=>e.startsWith('pageerror:')))throw Error('Browser page errors: '+errors.join(' | '));
}catch(e){await writeFile(join(out,'failure.json'),JSON.stringify({error:e.message,browserErrors:errors},null,2));throw e;}
finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
