import { chromium } from 'playwright';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
const errors=[];page.on('pageerror',e=>errors.push(String(e?.stack||e)));
try{
 const url=process.env.SOLO_POISON_BLUEPRINT_URL||'http://127.0.0.1:4173/engine/v2/poison-river-blueprint-viewer.html';
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
 await page.waitForFunction(()=>!!window.__POISON_RIVER_BLUEPRINT_VIEWER__||!!document.querySelector('body')?.innerText.includes('Babylon.js не загрузился'),null,{timeout:60000});
 const result=await page.evaluate(()=>{const v=window.__POISON_RIVER_BLUEPRINT_VIEWER__;if(!v)return{ready:false,title:document.title};const b=v.blueprint;return{ready:true,title:document.title,traceCount:b.traces.length,meshCount:v.traceMeshes.length,grid:{columns:b.source.columns,rows:b.source.rows,width:b.source.width,length:b.source.length},frame:b.mapFrame.points.length,canvas:{width:document.querySelector('#view').clientWidth,height:document.querySelector('#view').clientHeight}};});
 if(!result.ready)throw new Error('Digitized blueprint viewer did not initialize: '+JSON.stringify(result));
 if(result.traceCount!==16||result.meshCount!==16)throw new Error('Not all digitized traces are rendered: '+JSON.stringify(result));
 if(result.grid.columns!==35||result.grid.rows!==70||result.grid.width!==1000||result.grid.length!==2000)throw new Error('Blueprint coordinate frame mismatch: '+JSON.stringify(result.grid));
 if(!(result.canvas.width>=320&&result.canvas.height>=500))throw new Error('Blueprint canvas is not visible: '+JSON.stringify(result.canvas));
 if(errors.length)throw new Error('Blueprint viewer browser errors: '+errors.join(' | '));
 console.log('Poison River digitized blueprint viewer passed: '+JSON.stringify(result));
}finally{await browser.close();}
