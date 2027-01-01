import test from 'node:test';
import assert from 'node:assert/strict';
import { readPerformanceSnapshot, formatPerformanceSnapshot } from './performance-diagnostics.mjs';

test('performance snapshot reports render, scene and resolution metrics without changing them',()=>{
  const snapshot=readPerformanceSnapshot({
    engine:{getRenderWidth:()=>1080,getRenderHeight:()=>2400,getHardwareScalingLevel:()=>1,_drawCalls:{current:143}},
    scene:{getActiveMeshes:()=>({length:87}),meshes:Array(420),materials:Array(28),textures:Array(19)},
    state:{fps:24,lastP95:48,lastRenderMs:11.2,lastUpdateMs:4.1,scale:1},
    canvas:{width:1080,height:2400},map:'poison-river-stage1',weaponMode:'AK-74'
  });
  assert.equal(snapshot.fps,24);
  assert.equal(snapshot.frameMs,1000/24);
  assert.equal(snapshot.drawCalls,143);
  assert.equal(snapshot.activeMeshes,87);
  assert.equal(snapshot.totalMeshes,420);
  assert.equal(snapshot.renderWidth,1080);
  assert.equal(snapshot.renderHeight,2400);
  assert.equal(snapshot.weaponMode,'AK-74');
});

test('performance HUD text labels JavaScript render wall time and does not misrepresent it as GPU time',()=>{
  const text=formatPerformanceSnapshot({
    map:'poison-river-stage1',weaponMode:'legacy rifle',fps:4,frameMs:250,p95Ms:260,
    renderCpuMs:19,updateCpuMs:7,drawCalls:220,activeMeshes:90,totalMeshes:500,
    materials:30,textures:24,renderWidth:1080,renderHeight:2400,canvasWidth:1080,canvasHeight:2400,
    devicePixelRatio:2.75,hardwareScaling:1,scale:1
  });
  assert.match(text,/FPS 4/);
  assert.match(text,/render JS wall 19\.0 ms/);
  assert.match(text,/draw calls 220/);
  assert.match(text,/not GPU execution time; GPU timing is not available/);
});

test('game exposes profiler only by query flag and provides a legacy-rifle A/B control',async()=>{
  const {readFile}=await import('node:fs/promises');
  const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
  const profiler=await readFile(new URL('./performance-diagnostics.mjs',import.meta.url),'utf8');
  assert.match(engine,/createPerformanceHud/);
  assert.match(profiler,/get\('perf'\)/);
  assert.match(engine,/AK74_DIAGNOSTIC_OFF/);
  assert.match(engine,/legacy rifle/);
  assert.match(engine,/perfHud\?\.update\(now\)/);
});
