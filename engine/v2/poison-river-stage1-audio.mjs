/** Scene-owned procedural ambience and movement audio for Poison River Stage 1. */
import * as L from './poison-river-layout.mjs?v=stage1-mountain-r5';

const near=(d,full,silent)=>Math.max(0,Math.min(1,(silent-d)/(silent-full)));
export function ambienceMix(x,z){
  const river=x<L.RIVER.endX?Math.abs(z-L.riverCentreZ(x)):Math.hypot(x-L.RIVER.endX,z-L.riverCentreZ(L.RIVER.endX));
  const tunnel=L.inTunnelCut(x,z),open=tunnel?.15:1;
  return{wind:open*(.5+.5*near(150-Math.abs(z),0,60)),crickets:open,river:near(river,3,42)*(tunnel?.4:1),
    waterfall:near(Math.hypot(x-L.RIVER.endX,z-L.riverCentreZ(L.RIVER.endX)),6,65)*(tunnel?.35:1),hum:near(75-x,0,24)*open};
}
/** Fixed cricket patches in the woods beside the routes; each one is heard only nearby. */
export const CRICKET_SPOTS=Object.freeze([[-52,-100],[54,-72],[-56,-28],[58,22],[-50,66],[52,104],[-30,128],[30,-128]].map(([x,z])=>Object.freeze({x,z})));
export const cricketGain=(x,z,spot)=>near(Math.hypot(x-spot.x,z-spot.z),6,34);
// Levels are set for phone speakers. Crickets stay well below their first, loud version.
export const LEVEL=Object.freeze({wind:.14,crickets:.03,river:.3,waterfall:.42,hum:.025});

export function installStage1Ambience(scene){
  const Audio=typeof window==='undefined'?null:window.AudioContext||window.webkitAudioContext;
  if(!Audio)return null;
  let ctx=null,bed=null,frame=0,disposed=false,held=false,nextStepAt=0,noiseBuffer=null;
  const nodes=new Set(),listeners=[];
  const listen=(target,type,fn,opts)=>{target.addEventListener(type,fn,opts);listeners.push(()=>target.removeEventListener(type,fn,opts));};
  const remember=node=>{nodes.add(node);return node;};
  function sourceNoise(){
    if(noiseBuffer)return noiseBuffer;
    noiseBuffer=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.35),ctx.sampleRate);
    const data=noiseBuffer.getChannelData(0);let last=0;
    for(let i=0;i<data.length;i++){last=last*.72+(Math.random()*2-1)*.28;data[i]=last;}
    return noiseBuffer;
  }
  function noiseSource(loop=false){
    const s=remember(ctx.createBufferSource());s.buffer=sourceNoise();s.loop=loop;
    s.onended=()=>{try{s.disconnect();}catch{}nodes.delete(s);};s.start();return s;
  }
  function oscillator(type,frequency){
    const o=remember(ctx.createOscillator());o.type=type;o.frequency.value=frequency;
    o.onended=()=>{try{o.disconnect();}catch{}nodes.delete(o);};o.start();return o;
  }
  function lfo(rate,depth,target){
    const g=remember(ctx.createGain());g.gain.value=depth;oscillator('sine',rate).connect(g).connect(target);return g;
  }
  function layer(source,type,frequency,q,position,refDistance=2){
    const filter=remember(ctx.createBiquadFilter()),gain=remember(ctx.createGain()),panner=remember(ctx.createPanner());
    filter.type=type;filter.frequency.value=frequency;filter.Q.value=q;gain.gain.value=0;
    panner.panningModel='equalpower';panner.distanceModel='exponential';panner.refDistance=refDistance;panner.maxDistance=70;panner.rolloffFactor=1.35;
    panner.positionX.value=position.x;panner.positionY.value=position.y;panner.positionZ.value=position.z;
    source.connect(filter).connect(gain).connect(panner).connect(ctx.destination);
    return{filter,gain,panner,position};
  }
  function createBed(){
    const wind=layer(noiseSource(true),'lowpass',900,.4,{x:0,y:5,z:-12},14);
    const river=layer(noiseSource(true),'bandpass',820,.55,{x:0,y:.15,z:0},8);
    const waterfall=layer(noiseSource(true),'lowpass',2200,.35,{x:0,y:1,z:12},10);
    lfo(.07,145,wind.filter.frequency);lfo(.22,95,river.filter.frequency);
    const chirp=remember(ctx.createGain());chirp.gain.value=.1;lfo(23,.09,chirp.gain);
    const phrase=remember(ctx.createGain());phrase.gain.value=.2;lfo(1.1,.18,phrase.gain);
    const cricketOsc=oscillator('sine',3900);cricketOsc.connect(chirp).connect(phrase);
    const crickets=CRICKET_SPOTS.map(spot=>layer(phrase,'highpass',2700,.55,{x:spot.x,y:L.walkHeight(spot.x,spot.z)+.2,z:spot.z},6));
    const mains=remember(ctx.createGain());mains.gain.value=.28;
    oscillator('sine',50).connect(mains);oscillator('triangle',100).connect(mains);oscillator('sine',200).connect(mains);
    const hum=layer(mains,'lowpass',320,.4,{x:-9,y:2,z:0},14);
    return{wind,river,waterfall,crickets,hum};
  }
  const start=()=>{
    if(disposed||held)return;
    try{ctx||=new Audio();bed||=createBed();if(ctx.state==='suspended')ctx.resume();}catch(error){console.warn('Stage 1 ambience unavailable',error);}
  };
  const setPosition=(p,x,y,z)=>{p.positionX.setTargetAtTime(x,ctx.currentTime,.25);p.positionY.setTargetAtTime(y,ctx.currentTime,.25);p.positionZ.setTargetAtTime(z,ctx.currentTime,.25);};
  const update=()=>{
    if(disposed||!bed||!ctx||ctx.state!=='running'||frame++%12||!scene.activeCamera)return;
    const p=scene.activeCamera.globalPosition,mix=ambienceMix(p.x,p.z);
    bed.crickets.forEach((item,i)=>item.gain.gain.setTargetAtTime(mix.crickets*LEVEL.crickets*cricketGain(p.x,p.z,CRICKET_SPOTS[i]),ctx.currentTime,.55));
    for(const [name,item] of Object.entries(bed)){
      if(name==='crickets')continue;
      item.gain.gain.setTargetAtTime(mix[name]*LEVEL[name],ctx.currentTime,.55);
      if(name==='river'){const rx=Math.min(p.x,L.RIVER.endX);setPosition(item.panner,rx,.2,L.riverCentreZ(rx));continue;}
      if(name==='waterfall'){setPosition(item.panner,L.RIVER.endX,.7,L.riverCentreZ(L.RIVER.endX));continue;}
      const offsets={wind:[-4,4,-10],hum:[-10,1.8,0]}[name];
      setPosition(item.panner,p.x+offsets[0],p.y+offsets[1],p.z+offsets[2]);
    }
  };
  const observer=scene.onBeforeRenderObservable.add(update);
  const updateMovement=(speed,grounded,position)=>{
    if(disposed||!ctx||ctx.state!=='running'||!bed||!grounded||speed<.55)return;
    const now=ctx.currentTime;if(now<nextStepAt)return;
    const sprint=Math.min(1,Math.max(0,(speed-4.4)/1.4)),interval=Math.max(.29,.49-speed*.035);
    nextStepAt=now+interval;
    const p=remember(ctx.createPanner());p.panningModel='equalpower';p.distanceModel='inverse';p.refDistance=1;p.maxDistance=18;p.rolloffFactor=1.5;
    p.positionX.value=position.x;p.positionY.value=position.y-.95;p.positionZ.value=position.z;
    const impact=remember(ctx.createGain());impact.gain.setValueAtTime(.0001,now);impact.gain.exponentialRampToValueAtTime(.24+sprint*.1,now+.012);impact.gain.exponentialRampToValueAtTime(.0001,now+.12);
    const thump=remember(ctx.createBiquadFilter());thump.type='lowpass';thump.frequency.value=1100;
    const step=noiseSource();step.connect(thump).connect(impact).connect(p);
    step.stop(now+.13);
    // Cloth rustle is a quieter, shorter high-frequency layer coupled to each grounded step.
    const cloth=remember(ctx.createGain());cloth.gain.setValueAtTime(.0001,now);cloth.gain.exponentialRampToValueAtTime(.06+sprint*.03,now+.025);cloth.gain.exponentialRampToValueAtTime(.0001,now+.19);
    const high=remember(ctx.createBiquadFilter());high.type='highpass';high.frequency.value=1700;
    const rustle=noiseSource();rustle.connect(high).connect(cloth).connect(p);rustle.stop(now+.2);
    p.connect(ctx.destination);
    const cleanup=()=>{for(const n of [p,impact,thump,cloth,high]){try{n.disconnect();}catch{}nodes.delete(n);}};
    step.addEventListener?.('ended',cleanup,{once:true});rustle.addEventListener?.('ended',cleanup,{once:true});
  };
  const pause=()=>{if(ctx&&ctx.state==='running')ctx.suspend().catch(()=>{});};
  const resume=()=>{if(!disposed&&!held&&!document.hidden&&ctx&&ctx.state==='suspended')ctx.resume().catch(()=>{});};
  /** The pause menu holds the sound: taps on the menu or returning to the tab must not restart it. */
  const setGamePaused=value=>{held=!!value;if(held)pause();else resume();};
  const dispose=()=>{
    if(disposed)return;disposed=true;
    for(const remove of listeners)remove();
    scene.onBeforeRenderObservable.remove(observer);
    for(const node of nodes){try{node.stop?.();}catch{}try{node.disconnect?.();}catch{}}
    nodes.clear();if(ctx&&ctx.state!=='closed')ctx.close().catch(()=>{});ctx=null;bed=null;
  };
  // Phones only unlock audio when a touch ends (touchend/pointerup/click), not when it starts.
  // Capture phase: game controls that stop propagation must not keep the world silent.
  for(const type of ['pointerdown','pointerup','touchend','click','keydown'])listen(window,type,start,{passive:true,capture:true});
  listen(document,'visibilitychange',()=>document.hidden?pause():resume());
  // A page kept in the back/forward cache comes back alive; only a real unload releases the context.
  listen(window,'pagehide',event=>event?.persisted?pause():dispose());
  listen(window,'pageshow',resume);
  scene.onDisposeObservable?.addOnce?.(dispose);
  return{layers:Object.keys(LEVEL),updateMovement,pause,resume,setGamePaused,dispose};
}
