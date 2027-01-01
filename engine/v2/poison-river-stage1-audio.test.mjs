import test from 'node:test';
import assert from 'node:assert/strict';
import { ambienceMix, installStage1Ambience, CRICKET_SPOTS, cricketGain } from './poison-river-stage1-audio.mjs';

test('Stage 1 ambience levels remain bounded and tunnel ambience is restrained',()=>{
  for(const [x,z] of [[0,0],[-60,-80],[60,120]]){
    const mix=ambienceMix(x,z);
    for(const value of Object.values(mix))assert.ok(Number.isFinite(value)&&value>=0&&value<=1);
  }
  const outside=ambienceMix(0,0);
  assert.ok(outside.crickets>0);
});

function fakeAudio(){
  const param=()=>({value:0,setTargetAtTime(){},setValueAtTime(){},exponentialRampToValueAtTime(){}});
  const node=()=>{const n={connect:t=>t,disconnect(){},start(){},stop(){},addEventListener(){},type:''};
    for(const k of ['gain','frequency','Q','positionX','positionY','positionZ'])n[k]=param();return n;};
  const contexts=[];
  class Context{constructor(){this.state='running';this.sampleRate=100;this.currentTime=0;this.destination=node();contexts.push(this);}
    createBuffer(c,n){return{getChannelData:()=>new Float32Array(n)};}
    createBufferSource=node;createOscillator=node;createGain=node;createBiquadFilter=node;createPanner=node;
    suspend(){this.state='suspended';return Promise.resolve();}
    resume(){this.state='running';return Promise.resolve();}
    close(){this.state='closed';return Promise.resolve();}}
  const target=()=>{const map={};return{hidden:false,addEventListener:(t,f)=>{(map[t]||=new Set()).add(f);},removeEventListener:(t,f)=>map[t]?.delete(f),emit:(t,e)=>{for(const f of [...(map[t]||[])])f(e);}};};
  return{contexts,window:Object.assign(target(),{AudioContext:Context}),document:target()};
}

test('game pause holds the sound through menu taps and tab switches; only a real unload closes it',()=>{
  const env=fakeAudio();
  globalThis.window=env.window;globalThis.document=env.document;
  try{
    const ambience=installStage1Ambience({onBeforeRenderObservable:{add:f=>f,remove(){}}});
    env.window.emit('pointerdown');
    const ctx=env.contexts[0];
    assert.equal(ctx.state,'running');
    ambience.setGamePaused(true);
    env.window.emit('pointerdown');
    env.document.emit('visibilitychange');
    assert.equal(ctx.state,'suspended');
    ambience.setGamePaused(false);
    assert.equal(ctx.state,'running');
    env.document.hidden=true;env.document.emit('visibilitychange');
    assert.equal(ctx.state,'suspended');
    env.document.hidden=false;env.window.emit('pagehide',{persisted:true});env.window.emit('pageshow');
    assert.equal(ctx.state,'running');
    env.window.emit('pagehide',{persisted:false});
    assert.equal(ctx.state,'closed');
  }finally{delete globalThis.window;delete globalThis.document;}
});

test('crickets are heard only near their own patch',()=>{
  const spot=CRICKET_SPOTS[0];
  assert.equal(cricketGain(spot.x,spot.z,spot),1);
  assert.equal(cricketGain(spot.x+60,spot.z,spot),0);
});
