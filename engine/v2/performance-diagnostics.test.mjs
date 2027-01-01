import test from 'node:test';
import assert from 'node:assert/strict';
import { createGpuInstrumentation, estimateTextureMemory, readPerformanceSnapshot, formatPerformanceSnapshot } from './performance-diagnostics.mjs';

test('GPU instrumentation is opt-in and gracefully unavailable without timer-query support',()=>{
  class FakeInstrumentation { constructor(){this.gpuFrameTimeCounter={current:4_000_000};this.captureGPUFrameTime=false;} dispose(){this.disposed=true;} }
  const B={EngineInstrumentation:FakeInstrumentation};
  assert.equal(createGpuInstrumentation(B,{getCaps:()=>({timerQuery:null})}),null);
  const instrumentation=createGpuInstrumentation(B,{getCaps:()=>({timerQuery:{}})});
  assert.ok(instrumentation);
  assert.equal(instrumentation.captureGPUFrameTime,true);
  assert.equal(instrumentation.gpuFrameTimeCounter.current,4_000_000);
});

test('texture memory reports unique RGBA8-equivalent estimate and labels unknown sizes',()=>{
  const shared={};
  const scene={textures:[
    {getInternalTexture:()=>shared,getSize:()=>({width:1024,height:512}),generateMipMaps:true},
    {getInternalTexture:()=>shared,getSize:()=>({width:1024,height:512}),generateMipMaps:true},
    {getSize:()=>({width:256,height:256}),generateMipMaps:false,isCube:true},
    {getSize:()=>({width:0,height:0})}
  ]};
  const result=estimateTextureMemory(scene);
  assert.equal(result.knownTextures,2);
  assert.equal(result.unknownTextures,1);
  assert.equal(result.rgba8Bytes,Math.round(1024*512*4*4/3+256*256*6*4));
});

test('performance snapshot reports CPU/GPU, triangles, vertices, textures, frame percentiles and resolution',()=>{
  const snapshot=readPerformanceSnapshot({
    engine:{getRenderWidth:()=>1080,getRenderHeight:()=>2400,getHardwareScalingLevel:()=>1,_drawCalls:{current:143}},
    scene:{
      getActiveMeshes:()=>({length:87}),getActiveIndices:()=>1200,getTotalVertices:()=>900,getActiveBones:()=>42,
      meshes:Array(420),materials:Array(28),textures:[{getSize:()=>({width:512,height:512}),generateMipMaps:true}]
    },
    state:{fps:24,lastP50:39,lastP95:48,lastP99:61,browserStalls:2,lastRenderMs:11.2,lastUpdateMs:4.1,scale:1},
    canvas:{width:1080,height:2400},map:'poison-river-stage1',weaponMode:'AK-74',gpuMs:8.4,gpuTimerStatus:'available'
  });
  assert.equal(snapshot.fps,24);
  assert.equal(snapshot.frameMs,1000/24);
  assert.equal(snapshot.drawCalls,143);
  assert.equal(snapshot.activeMeshes,87);
  assert.equal(snapshot.totalMeshes,420);
  assert.equal(snapshot.activeTriangles,400);
  assert.equal(snapshot.activeVertices,900);
  assert.equal(snapshot.activeBones,42);
  assert.equal(snapshot.renderWidth,1080);
  assert.equal(snapshot.renderHeight,2400);
  assert.equal(snapshot.weaponMode,'AK-74');
  assert.equal(snapshot.gpuMs,8.4);
  assert.equal(snapshot.p99Ms,61);
  assert.equal(snapshot.browserStalls,2);
  assert.ok(snapshot.textureRgba8EstimateMB>1);
});

test('performance HUD distinguishes GPU unavailability and explains estimated texture memory',()=>{
  const available=formatPerformanceSnapshot({
    map:'poison-river-stage1',weaponMode:'AK-74',fps:4,frameMs:250,p50Ms:240,p95Ms:260,p99Ms:280,
    renderCpuMs:19,updateCpuMs:7,gpuMs:8.4,gpuTimerStatus:'available',browserStalls:3,
    drawCalls:220,activeMeshes:90,totalMeshes:500,activeTriangles:125000,activeVertices:180000,activeBones:30,
    materials:30,textures:24,textureRgba8EstimateMB:48.2,
    renderWidth:1080,renderHeight:2400,canvasWidth:1080,canvasHeight:2400,
    devicePixelRatio:2.75,hardwareScaling:1,scale:1
  });
  assert.match(available,/GPU 8\.4 ms/);
  assert.match(available,/p50\/p95\/p99 240\.0\/260\.0\/280\.0 ms/);
  assert.match(available,/browser stalls >250ms 3/);
  assert.match(available,/125000 tris/);
  assert.match(available,/RGBA8 estimate 48\.2 MB/);
  assert.match(available,/not actual GPU allocation/);
  const unavailable=formatPerformanceSnapshot({map:'x',weaponMode:'x',gpuMs:null,gpuTimerStatus:'unavailable'});
  assert.match(unavailable,/GPU unavailable/);
});

test('game exposes profiler only by query flag and provides a legacy-rifle A/B control',async()=>{
  const {readFile}=await import('node:fs/promises');
  const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
  const profiler=await readFile(new URL('./performance-diagnostics.mjs',import.meta.url),'utf8');
  const entry=await readFile(new URL('./index.html',import.meta.url),'utf8');
  assert.match(engine,/createPerformanceHud/);
  assert.match(engine,/mobile-profiler-r3/);
  assert.match(entry,/engine\.js\?v=20270101-meshy-scene-metrics-r1/);
  assert.match(engine,/BABYLON:B,engine,scene,state,canvas/);
  assert.match(engine,/AK74_DIAGNOSTIC_OFF/);
  assert.match(engine,/legacy rifle/);
  assert.match(engine,/perfHud\?\.update\(now\)/);
  assert.match(profiler,/EngineInstrumentation/);
  assert.match(profiler,/getActiveIndices/);
  assert.match(profiler,/estimateTextureMemory/);
});


test('Stage 1 visual audit captures WebGL through Babylon RenderTarget instead of Playwright page screenshot',async()=>{
  const {readFile}=await import('node:fs/promises');
  const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
  const capture=await readFile(new URL('../../tools/mountain-capture.mjs',import.meta.url),'utf8');
  assert.match(engine,/__SOLO_CAPTURE_QA_SCREENSHOT__/);
  assert.match(engine,/CreateScreenshotUsingRenderTargetAsync/);
  assert.match(capture,/__SOLO_CAPTURE_QA_SCREENSHOT__/);
  assert.match(capture,/data:image\/jpeg;base64,/);
  assert.match(capture,/bytes\[0\]!==0xff/);
  assert.doesNotMatch(capture,/page\.screenshot/);
});


test('Poison River runtime smoke screenshots use Babylon RenderTarget with validated PNG bytes',async()=>{
  const {readFile}=await import('node:fs/promises');
  const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
  const smoke=await readFile(new URL('../../tools/poison-river-main-runtime-smoke.mjs',import.meta.url),'utf8');
  assert.match(engine,/mimeType==='image\/png'/);
  assert.match(smoke,/__SOLO_CAPTURE_QA_SCREENSHOT__/);
  assert.match(smoke,/bytes\[0\]===137/);
  assert.doesNotMatch(smoke,/page\.screenshot/);
});


test('camera export browser smoke follows measured primary pointer, not viewport mobile flag',async()=>{
  const {readFile}=await import('node:fs/promises');
  const smoke=await readFile(new URL('../../tools/ui-smoke.mjs',import.meta.url),'utf8');
  assert.match(smoke,/const canExportCameras=cameraPanel\.primaryPointer==='fine'/);
  assert.match(smoke,/if\(canExportCameras\)\{/);
  assert.match(smoke,/if\(!canExportCameras&&/);
  assert.doesNotMatch(smoke,/if\(!isMobile\)\{\s*const cameraExportPromise/);
});


test('QA RenderTarget screenshot uses minimal Babylon API signature, bounded dimensions and timeout',async()=>{
  const {readFile}=await import('node:fs/promises');
  const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
  assert.match(engine,/CreateScreenshotUsingRenderTargetAsync\\(engine,camera,size,type\\)/);
  assert.match(engine,/Promise\\.race/);
  assert.match(engine,/screenshot timed out after 30000ms/);
  assert.match(engine,/Math\\.min\\(1280/);
});
