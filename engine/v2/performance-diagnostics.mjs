// Opt-in runtime profiler for controlled mobile A/B measurements.
// GPU timing uses Babylon EngineInstrumentation and remains unavailable when the browser blocks timer queries.
export function createGpuInstrumentation(B,engine) {
  if(typeof B?.EngineInstrumentation!=='function'||typeof engine?.getCaps!=='function')return null;
  try {
    if(!engine.getCaps()?.timerQuery)return null;
    const instrumentation=new B.EngineInstrumentation(engine);
    instrumentation.captureGPUFrameTime=true;
    return instrumentation;
  } catch { return null; }
}

export function readPerformanceSnapshot({engine,scene,state,canvas,map,weaponMode='AK-74',gpuMs=null,gpuTimerStatus='unavailable'}) {
  const renderWidth=engine?.getRenderWidth?.()??0;
  const renderHeight=engine?.getRenderHeight?.()??0;
  const activeMeshes=scene?.getActiveMeshes?.().length??0;
  const totalMeshes=scene?.meshes?.length??0;
  const drawCalls=engine?._drawCalls?.current??null;
  const fps=Number(state?.fps)||0;
  return {
    map:String(map||'unknown'),
    weaponMode:String(weaponMode),
    fps,
    frameMs:fps>0?1000/fps:null,
    p50Ms:Number.isFinite(state?.lastP50)?state.lastP50:null,
    p95Ms:Number.isFinite(state?.lastP95)?state.lastP95:null,
    p99Ms:Number.isFinite(state?.lastP99)?state.lastP99:null,
    browserStalls:Number(state?.browserStalls)||0,
    renderCpuMs:Number(state?.lastRenderMs)||0,
    updateCpuMs:Number(state?.lastUpdateMs)||0,
    gpuMs:Number.isFinite(gpuMs)&&gpuMs>0?gpuMs:null,
    gpuTimerStatus:String(gpuTimerStatus),
    drawCalls,
    activeMeshes,
    totalMeshes,
    materials:scene?.materials?.length??0,
    textures:scene?.textures?.length??0,
    renderWidth,
    renderHeight,
    canvasWidth:canvas?.width??0,
    canvasHeight:canvas?.height??0,
    devicePixelRatio:typeof window!=='undefined'?(window.devicePixelRatio||1):1,
    hardwareScaling:engine?.getHardwareScalingLevel?.()??1,
    scale:Number(state?.scale)||1
  };
}

export function formatPerformanceSnapshot(s) {
  const n=(v,d=1)=>Number.isFinite(v)?v.toFixed(d):'—';
  const gpu=s.gpuTimerStatus==='available'&&Number.isFinite(s.gpuMs)?n(s.gpuMs)+' ms':s.gpuTimerStatus==='pending'?'pending':'unavailable';
  return [
    'SOLO PERF · '+s.map,
    'FPS '+(s.fps||'—')+' · frame '+n(s.frameMs)+' ms · p50/p95/p99 '+n(s.p50Ms)+'/'+n(s.p95Ms)+'/'+n(s.p99Ms)+' ms',
    'CPU update '+n(s.updateCpuMs)+' ms · render-submit '+n(s.renderCpuMs)+' ms · GPU '+gpu,
    'browser stalls >250ms '+(s.browserStalls??0),
    'draw calls '+(s.drawCalls??'—')+' · meshes '+s.activeMeshes+'/'+s.totalMeshes,
    'materials '+s.materials+' · textures '+s.textures,
    'render '+s.renderWidth+'×'+s.renderHeight+' · canvas '+s.canvasWidth+'×'+s.canvasHeight,
    'DPR '+n(s.devicePixelRatio,2)+' · hardware scale '+n(s.hardwareScaling,2)+' · scale '+n(s.scale,2),
    'weapon '+s.weaponMode,
    'GPU time is asynchronous and may be unavailable when the browser blocks timer queries.'
  ].join('\\n');
}

export function createPerformanceHud(options) {
  if(typeof window==='undefined'||typeof document==='undefined'||new URLSearchParams(location.search).get('perf')!=='1')return null;
  const instrumentation=createGpuInstrumentation(options?.BABYLON,options?.engine);
  const panel=document.createElement('pre');
  panel.id='solo-performance-hud';
  panel.setAttribute('aria-label','SOLO performance diagnostics');
  Object.assign(panel.style,{
    position:'fixed',left:'8px',top:'8px',zIndex:'99999',margin:'0',padding:'9px 11px',
    maxWidth:'min(94vw,390px)',maxHeight:'42vh',overflow:'hidden',pointerEvents:'none',
    whiteSpace:'pre-wrap',overflowWrap:'anywhere',border:'1px solid rgba(180,205,190,.45)',
    borderRadius:'6px',background:'rgba(5,10,12,.84)',color:'#d7eadf',
    font:'11px/1.45 ui-monospace, SFMono-Regular, Consolas, monospace',
    textShadow:'0 1px 2px #000'
  });
  document.body.appendChild(panel);
  let last=0;
  return {
    update(now=performance.now()) {
      if(now-last<750)return;
      last=now;
      const gpuNs=instrumentation?.gpuFrameTimeCounter?.current;
      const gpuMs=Number.isFinite(gpuNs)&&gpuNs>0?gpuNs/1e6:null;
      const gpuTimerStatus=!instrumentation?'unavailable':gpuMs===null?'pending':'available';
      const snapshot=readPerformanceSnapshot({...options,gpuMs,gpuTimerStatus});
      panel.textContent=formatPerformanceSnapshot(snapshot);
    },
    dispose(){panel.remove();instrumentation?.dispose?.();}
  };
}
