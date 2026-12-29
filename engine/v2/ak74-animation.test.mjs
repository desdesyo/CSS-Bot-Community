import test from 'node:test';
import assert from 'node:assert/strict';
import { reloadPose, createRecoil, RELOAD_SECONDS } from './ak74-animation.mjs';

test('reload starts and ends in the firing grip, without jumps between frames',()=>{
  for(const empty of [false,true]){
    let previous=reloadPose(0,empty);
    for(const p of [previous,reloadPose(1,empty)]){
      for(const v of [...p.hand,...p.magOffset,...p.gun,...p.rotation,p.magAngle,p.charge])assert.ok(Math.abs(v)<1e-9);
      assert.ok(p.magVisible);
    }
    let hidden=false,charged=0;
    for(let i=1;i<=300;i++){
      const p=reloadPose(i/300,empty);hidden||=!p.magVisible;charged=Math.max(charged,p.charge);
      p.hand.forEach((v,a)=>assert.ok(Math.abs(v-previous.hand[a])<.04,`hand jump at ${i/300} empty=${empty}`));
      if(p.magVisible&&previous.magVisible)p.magOffset.forEach((v,a)=>assert.ok(Math.abs(v-previous.magOffset[a])<.04));
      previous=p;
    }
    assert.ok(hidden,'the old magazine leaves the view');
    assert.equal(charged>.95,empty,'only an empty rifle is re-charged');
  }
  assert.ok(RELOAD_SECONDS.empty>RELOAD_SECONDS.tactical);
});
test('recoil kicks and settles, including on slow frames',()=>{
  for(const dt of [1/60,1/15]){
    const r=createRecoil(()=>.8);r.kick();let peak=0;
    for(let t=0;t<1;t+=dt){r.step(dt);peak=Math.max(peak,r.state.pitch);}
    assert.ok(peak>.03&&peak<.12,String(peak));assert.ok(Math.abs(r.state.pitch)<.001);
  }
});
