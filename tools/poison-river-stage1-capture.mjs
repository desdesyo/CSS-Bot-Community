import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
const dir='docs/poison-river-knowledge/evidence/stage1';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const errors=[];
for(const [view,width,height] of [['top',700,1400],['iso',1200,900],['mid',1200,700],['bridgeSouth',1200,700],['bridgeNorth',1200,700],['bridgeSide',1200,700],['cubesSouth',1200,700],['cubesNorth',1200,700],['tunnelSouth',1200,700],['tunnelNorth',1200,700],['tunnelInside',1200,700],['routes',700,1400],['awpT',1200,700],['siteA',1200,700],['profile',1400,700],['mountain',1200,700],['mountainClose',1200,700],['lab',1200,700]]){
  const page=await browser.newPage({viewport:{width,height}});
  page.on('pageerror',e=>errors.push(view+': '+e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(view+': '+m.text()+' '+m.location().url);});
  await page.goto('http://127.0.0.1:4173/engine/v2/poison-river-stage1.html?view='+view);
  await page.waitForFunction(()=>window.__READY===true,null,{timeout:120000});
  await page.screenshot({path:`${dir}/${view}.jpg`,type:'jpeg',quality:85,timeout:120000});
  await page.close();
}
await browser.close();
const real=errors.filter(e=>!e.includes('favicon'));
if(real.length){console.error(real.join('\n'));process.exit(1);}
