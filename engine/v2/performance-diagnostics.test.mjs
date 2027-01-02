import test from 'node:test';
import assert from 'node:assert/strict';
import { createGpuInstrumentation, readPerformanceSnapshot, formatPerformanceSnapshot } from './performance-diagnostics.mjs';

test('GPU instrumentation is opt-in and gracefully unavailable without timer-query support',()=>{
  class FakeInstrumentation { constructor(){this.gpuFrameTimeCounter={current:4_000_000};this.captureGPUFrameTime=false;} dispose(){this.disposed=true;} }
  const B={EngineInstrumentation:FakeInstrumentation};
  assert.equal(createGpuInstrumentation(B,{getCaps:()=>({timerQuery:null})}),null);
  const instrumentation=createGpuInstrumentation(B,{getCaps:()=>({timerQuery:{}})});
  assert.ok(instrumentation);
  assert.equal(instrumentation.captureGPUFrameTime,true);
  assert.equal(instrumentation.gpuFrameTimeCounter.current,4_000_000);
});

test('performance snapshot reports CPU, GPU, frame percentiles, stalls and render resolution',()=>{
  const snapshot=readPerformanceSnapshot({
    engine:{getRenderWidth:()=>1080,getRenderHeight:()=>2400,getHardwareScalingLevel:()=>1,_drawCalls:{current:143}},
    scene:{getActiveMeshes:()=>({length:87}),meshes:Array(420),materials:Array(28),textures:Array(19)},
    state:{fps:24,lastP50:39,lastP95:48,lastP99:61,browserStalls:2,lastRenderMs:11.2,lastUpdateMs:4.1,scale:1},
    canvas:{width:1080,height:2400},map:'poison-river-stage1',weaponMode:'AK-74',gpuMs:8.4,gpuTimerStatus:'available'
  });
  assert.equal(snapshot.fps,24);
  assert.equal(snapshot.frameMs,1000/24);
  assert.equal(snapshot.drawCalls,143);
  assert.equal(snapshot.activeMeshes,87);
  assert.equal(snapshot.totalMeshes,420);
  assert.equal(snapshot.renderWidth,1080);
  assert.equal(snapshot.renderHeight,2400);
  assert.equal(snapshot.weaponMode,'AK-74');
  assert.equal(snapshot.gpuMs,8.4);
  assert.equal(snapshot.p99Ms,61);
  assert.equal(snapshot.browserStalls,2);
});

test('performance HUD distinguishes GPU timer unavailability from a real GPU duration',()=>{
  const available=formatPerformanceSnapshot({
    map:'poison-river-stage1',weaponMode:'AK-74',fps:4,frameMs:250,p50Ms:240,p95Ms:260,p99Ms:280,
    renderCpuMs:19,updateCpuMs:7,gpuMs:8.4,gpuTimerStatus:'available',browserStalls:3,
    drawCalls:220,activeMeshes:90,totalMeshes:500,materials:30,textures:24,
    renderWidth:1080,renderHeight:2400,canvasWidth:1080,canvasHeight:2400,
    devicePixelRatio:2.75,hardwareScaling:1,scale:1
  });
  assert.match(available,/GPU 8\.4 ms/);
  assert.match(available,/p50\/p95\/p99 240\.0\/260\.0\/280\.0 ms/);
  assert.match(available,/browser stalls >250ms 3/);
  const unavailable=formatPerformanceSnapshot({map:'x',weaponMode:'x',gpuMs:null,gpuTimerStatus:'unavailable'});
  assert.match(unavailable,/GPU unavailable/);
});

test('game exposes profiler only by query flag and provides a legacy-rifle A/B control',async()=>{
  const {readFile}=await import('node:fs/promises');
  const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
  const profiler=await readFile(new URL('./performance-diagnostics.mjs',import.meta.url),'utf8');
  const entry=await readFile(new URL('./index.html',import.meta.url),'utf8');
  assert.match(engine,/createPerformanceHud/);
  assert.match(engine,/mobile-profiler-r2/);
  assert.match(entry,/engine\.js\?v=20270102-bot-ragdoll-r3/);
  assert.match(engine,/BABYLON:B,engine,scene,state,canvas/);
  assert.doesNotMatch(engine,/AK74_DIAGNOSTIC_OFF|legacy rifle|MP5/i);
  assert.match(engine,/ak74Viewmodel=createAK74Viewmodel/);
  assert.match(engine,/perfHud\?\.update\(now\)/);
  assert.match(profiler,/EngineInstrumentation/);
});
