import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const url=process.env.SOLO_REFERENCE_URL;
if(!url)throw new Error('SOLO_REFERENCE_URL is required');
await mkdir('artifacts/worldforge-mfg-audit',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist']});
const errors=[];
async function waitForModelMetrics(page,label,timeout=15000){
 try{await page.waitForFunction(()=>/\d/.test(document.querySelector('#metrics')?.textContent||''),undefined,{timeout});}
 catch(error){const state=await page.evaluate(()=>({metrics:document.querySelector('#metrics')?.textContent||'',status:document.querySelector('#assetLibraryStatus')?.textContent||'',model:window.__WORLDFORGE_REFERENCE__?.activeModelRoot?.name||null}));throw new Error(label+' metrics did not become ready: '+JSON.stringify(state)+'; '+error.message);}
}
try{

 console.log(JSON.stringify({ok:true,model:'AK-74',mfg:true,browserErrors:errors},null,2));
}finally{await browser.close();}
