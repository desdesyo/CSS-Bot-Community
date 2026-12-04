import { createServer } from 'node:http';
import { readFile, mkdir, writeFile, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { chromium } from 'playwright';

const root = process.cwd();
const out = join(root, 'engine/v2/generated');
await mkdir(out, { recursive: true });
const mime = { '.html':'text/html', '.mjs':'text/javascript', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg' };
const server = createServer(async (req,res)=>{
  try {
    const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
    if(pathname==='/favicon.ico'){res.writeHead(204);res.end();return;}
    const file=resolve(root,'.'+pathname);
    if(!file.startsWith(root+sep))throw new Error('Path outside repository');
    const bytes=await readFile(file);
    res.writeHead(200,{'content-type':mime[extname(file)]||'application/octet-stream','access-control-allow-origin':'*'});
    res.end(bytes);
  } catch {res.writeHead(404);res.end('Not found');}
});
await new Promise(resolve=>server.listen(4174,'127.0.0.1',resolve));
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const pages=[
  {id:'antique-casket-key',url:'/engine/v2/antique-casket-key.html',global:'__WORLDFORGE_KEY__',name:'SOLO antique casket key'},
  {id:'faceted-glass-tray',url:'/engine/v2/faceted-glass-tray-viewer.html',global:'__WORLDFORGE_GLASS_TRAY__',name:'SOLO faceted glass tumbler and tray'},
  {id:'forest-stump-diorama',url:'/engine/v2/forest-stump-statue-viewer.html',global:'__WORLDFORGE_STUMP__',name:'SOLO forest stump diorama'},
  {id:'solo-ga-neon-sign',url:'/engine/v2/solo-ga-neon-sign-viewer.html',global:'__WORLDFORGE_SOLO_GA_SIGN__',name:'SOLO GA neon club sign'}
];
const report=[];
try{
  for(const item of pages){
    const page=await browser.newPage({viewport:{width:1200,height:900}});
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.log('['+item.id+'] pageerror: '+e.message)});
    page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log('['+item.id+'] console: '+m.text())}});
    page.on('requestfailed',r=>console.log('['+item.id+'] request failed: '+r.url()+' '+(r.failure()?.errorText||'')));
    console.log('Opening legacy model '+item.id);
    const nav=await page.goto('http://127.0.0.1:4174'+item.url,{waitUntil:'domcontentloaded',timeout:60000});
    if(!nav||nav.status()>=400)throw new Error(item.id+' viewer HTTP '+(nav?.status()??'no response'));
    await page.waitForFunction(({global})=>!!window[global]?.scene, {global:item.global}, {timeout:30000}).catch(async error=>{
      const diag=await page.evaluate(({global})=>({title:document.title,babylon:!!window.BABYLON,global:!!window[global],scripts:[...document.scripts].map(x=>x.src),errors:window.__legacyLoadError||null}),{global:item.global});
      throw new Error(item.id+' scene did not initialize: '+JSON.stringify(diag)+'; '+error.message);
    });
    if(!await page.evaluate(()=>!!window.BABYLON?.GLTF2Export?.GLBAsync)){
      console.log('['+item.id+'] serializer not ready; loading serializer explicitly');
      await page.addScriptTag({url:'https://cdn.babylonjs.com/serializers/babylonjs.serializers.min.js'});
    }
    const serializerReady=await page.evaluate(()=>!!window.BABYLON?.GLTF2Export?.GLBAsync);
    if(!serializerReady){
      const diag=await page.evaluate(()=>({babylon:!!window.BABYLON,scripts:[...document.scripts].map(x=>x.src)}));
      throw new Error(item.id+' Babylon serializer unavailable: '+JSON.stringify(diag));
    }
    const exported=await page.evaluate(async ({global,name})=>{
      const api=window[global],B=window.BABYLON;
      const root=api.root;
      if(!root)throw new Error('legacy model root is missing');
      const included=new Set([root,...(root.getChildMeshes?.(false)||[])]);
      const result=await B.GLTF2Export.GLBAsync(api.scene,name.replace(/[^a-z0-9]+/gi,'-').toLowerCase(),{shouldExportNode:node=>included.has(node)});
      const entry=Object.entries(result.glTFFiles||{}).find(([filename])=>filename.toLowerCase().endsWith('.glb'));
      if(!entry)throw new Error('GLB exporter returned no .glb');
      const blob=entry[1] instanceof Blob?entry[1]:new Blob([await entry[1].arrayBuffer()],{type:'model/gltf-binary'});
      const bytes=new Uint8Array(await blob.arrayBuffer());
      let binary='';for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
      return {base64:btoa(binary),byteLength:bytes.length,meshCount:api.root.getChildMeshes(false).filter(m=>m.getTotalVertices?.()>0).length};
    },{global:item.global,name:item.name});
    const path=join(out,item.id+'.glb');
    await writeFile(path,Buffer.from(exported.base64,'base64'));
    const size=(await stat(path)).size;
    if(size<5000||size!==exported.byteLength)throw new Error(item.id+' invalid GLB size '+size);
    report.push({id:item.id,file:'engine/v2/generated/'+item.id+'.glb',bytes:size,meshCount:exported.meshCount,browserErrors:errors});
    await page.close();
  }
  await writeFile(join(out,'legacy-model-export-report.json'),JSON.stringify({createdAt:new Date().toISOString(),models:report},null,2));
  console.log(JSON.stringify(report,null,2));
} finally {
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
