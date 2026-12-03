export function updateMobileFallback(state,{p95,scale,minScale,threshold=33.3,restoreBelow=27,restoreSamples=5}={}) {
  if(!state||![p95,scale,minScale,threshold,restoreBelow,restoreSamples].every(Number.isFinite)||restoreSamples<1)return null;
  const atResolutionFloor=scale<=minScale+.005;
  if(atResolutionFloor&&p95>threshold){
    state.lowFpsAtResolutionFloor=(state.lowFpsAtResolutionFloor||0)+1;
    state.shadowRecoverySamples=0;
    if(!state.shadowsDisabled){state.shadowsDisabled=true;return 'disable-shadows';}
    return null;
  }
  state.lowFpsAtResolutionFloor=0;
  if(state.shadowsDisabled&&p95<restoreBelow){
    state.shadowRecoverySamples=(state.shadowRecoverySamples||0)+1;
    if(state.shadowRecoverySamples>=restoreSamples){state.shadowsDisabled=false;state.shadowRecoverySamples=0;return 'restore-shadows';}
  }else state.shadowRecoverySamples=0;
  return null;
}
