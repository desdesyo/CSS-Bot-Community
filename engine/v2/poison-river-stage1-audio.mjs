/** Синтезированный фон Stage 1: сверчки, ветер, река, водопад, гул ЛЭП. Без пения птиц и внешних файлов. */
import * as L from './poison-river-layout.mjs?v=stage1-mountain-r5';

const near=(d,full,silent)=>Math.max(0,Math.min(1,(silent-d)/(silent-full)));
/** Громкости слоёв 0..1 для точки слушателя. */
export function ambienceMix(x,z){
  const river=x<L.RIVER.endX?Math.abs(z-L.riverCentreZ(x)):Math.hypot(x-L.RIVER.endX,z-L.riverCentreZ(L.RIVER.endX));
  const tunnel=L.inTunnelCut(x,z),open=tunnel?.15:1;
  return{wind:open*(.5+.5*near(150-Math.abs(z),0,60)),crickets:open,river:near(river,3,42)*(tunnel?.4:1),
    waterfall:near(Math.hypot(x-L.RIVER.endX,z-L.riverCentreZ(L.RIVER.endX)),6,65)*(tunnel?.35:1),hum:near(75-x,0,24)*open};
}
const LEVEL={wind:.05,crickets:.016,river:.11,waterfall:.16,hum:.018};

function noiseSource(ctx){
  const buffer=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate),data=buffer.getChannelData(0);
  let last=0;for(let i=0;i<data.length;i++){last=last*.6+(Math.random()*2-1)*.4;data[i]=last;}
  const source=ctx.createBufferSource();source.buffer=buffer;source.loop=true;source.start();return source;
}
function chain(ctx,source,type,frequency,q){
  const filter=ctx.createBiquadFilter(),gain=ctx.createGain();filter.type=type;filter.frequency.value=frequency;filter.Q.value=q;gain.gain.value=0;
  source.connect(filter).connect(gain).connect(ctx.destination);return{filter,gain};
}
function oscillator(ctx,type,frequency){const o=ctx.createOscillator();o.type=type;o.frequency.value=frequency;o.start();return o;}
function lfo(ctx,rate,depth,target){const g=ctx.createGain();g.gain.value=depth;oscillator(ctx,'sine',rate).connect(g).connect(target);}

function createBed(ctx){
  const wind=chain(ctx,noiseSource(ctx),'lowpass',420,.4),river=chain(ctx,noiseSource(ctx),'bandpass',900,.6),waterfall=chain(ctx,noiseSource(ctx),'lowpass',2600,.3);
  lfo(ctx,.07,190,wind.filter.frequency);lfo(ctx,.31,170,river.filter.frequency);
  // сверчки: тон, прерываемый двумя частотами
  const chirp=ctx.createGain();chirp.gain.value=.25;lfo(ctx,27,.25,chirp.gain);
  const phrase=ctx.createGain();phrase.gain.value=.5;lfo(ctx,1.7,.5,phrase.gain);
  oscillator(ctx,'sine',4350).connect(chirp).connect(phrase);
  const crickets=chain(ctx,phrase,'highpass',2500,.5);
  const mains=ctx.createGain();mains.gain.value=.5;
  oscillator(ctx,'sine',50).connect(mains);oscillator(ctx,'triangle',100).connect(mains);oscillator(ctx,'sine',200).connect(mains);
  const hum=chain(ctx,mains,'lowpass',320,.4);
  return{wind,river,waterfall,crickets,hum};
}

export function installStage1Ambience(scene){
  const Audio=typeof window==='undefined'?null:window.AudioContext||window.webkitAudioContext;
  if(!Audio)return null;
  let ctx=null,bed=null,frame=0;
  const start=()=>{try{ctx||=new Audio();bed||=createBed(ctx);if(ctx.state==='suspended')ctx.resume();}catch{ctx=null;}};
  for(const type of ['pointerdown','keydown','touchstart'])window.addEventListener(type,start,{passive:true});
  scene.onBeforeRenderObservable.add(()=>{
    if(!bed||frame++%12||!scene.activeCamera)return;
    const p=scene.activeCamera.globalPosition,mix=ambienceMix(p.x,p.z);
    for(const [name,layer] of Object.entries(bed))layer.gain.gain.setTargetAtTime(mix[name]*LEVEL[name],ctx.currentTime,.4);
  });
  return{layers:Object.keys(LEVEL)};
}
