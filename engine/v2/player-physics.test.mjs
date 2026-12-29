import test from 'node:test';
import assert from 'node:assert/strict';
import { BODY, createPlayerMotor } from './player-physics.mjs';
import * as L from './poison-river-layout.mjs';

const flat={floor:()=>0,standable:()=>true,channel:()=>false,wet:()=>false,move:(p,d)=>({x:p.x+d.x,z:p.z+d.z})};
const river={floor:L.walkHeight,standable:(x,z)=>L.isWalkableAt(x,z),
  channel:(x,z)=>x<L.RIVER.endX&&Math.abs(z-L.riverCentreZ(x))<L.riverHalfWidth(x),
  wet:(x,z,f)=>L.isToxicWater(x,z,f),move:flat.move};
const run=(motor,world,seconds,input)=>{let out;for(let t=0;t<seconds;t+=1/60)out=motor.update(1/60,input,world);return out;};
const idle={x:0,z:0};

test('jump is a realistic 0.45 m hop that lasts about 0.6 s',()=>{
  const m=createPlayerMotor();m.reset(0,0,0);assert.ok(m.jump());
  let apex=0,t=0;do{const o=m.update(1/120,idle,flat);apex=Math.max(apex,o.feet);t+=1/120;}while(!m.state.grounded&&t<3);
  assert.ok(Math.abs(apex-BODY.jumpHeight)<.02,String(apex));assert.ok(t>.55&&t<.68,String(t));
  assert.equal(m.jump(),false,'no instant bunny hop');
});
test('the body has inertia: it takes time to start and to stop',()=>{
  const m=createPlayerMotor();m.reset(0,0,0);
  assert.ok(m.update(1/60,{x:0,z:1},flat).speed<1);
  assert.ok(run(m,flat,1,{x:0,z:1}).speed>4.3);
  assert.ok(m.update(1/60,idle,flat).speed>3.5);
  assert.equal(run(m,flat,1,idle).speed,0);
});
test('a fall accelerates under gravity and the landing dips the view',()=>{
  const world={...flat,floor:(x,z)=>z>1?-3:0},m=createPlayerMotor();m.reset(0,0,0);
  let impact=0,low=0;for(let i=0;i<150;i++){const o=m.update(1/60,{x:0,z:i<25?1:0},world);impact=Math.max(impact,o.landed);low=Math.min(low,o.offset);}
  assert.ok(impact>7&&impact<8.2,String(impact));assert.ok(low<-.08,String(low));
});
test('jumping can never carry the player onto the mountain or leave him stuck',()=>{
  let jumps=0;
  for(let x=-60;x<=68;x+=4)for(let z=-60;z<=60;z+=4){
    if(!river.standable(x,z)||river.channel(x,z))continue;
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const m=createPlayerMotor();m.reset(x,L.walkHeight(x,z),z);
      const input={x:dx,z:dz,sprint:true};run(m,river,.4,input);m.jump();run(m,river,1.6,input);run(m,river,1,idle);
      const s=m.state;jumps++;
      assert.ok(river.standable(s.x,s.z)||river.channel(s.x,s.z),`stuck after jump from ${x},${z} ${dx},${dz}`);
    }
  }
  assert.ok(jumps>1000);
});
test('the four chemical cubes can be crossed with real jumps',()=>{
  const cubes=[...L.CUBES].sort((a,b)=>a.z-b.z),m=createPlayerMotor(),x0=cubes[0].x;
  let start=-8;m.reset(x0,L.walkHeight(x0,start),start);
  const targets=[...cubes.map(c=>({x:c.x,z:c.z})),{x:cubes[3].x,z:6.6}];
  for(const target of targets){
    let jumped=false;
    for(let i=0;i<600;i++){
      const s=m.state,dx=target.x-s.x,dz=target.z-s.z,d=Math.hypot(dx,dz);
      if(d<.2&&s.grounded)break;
      // прыжок, когда под ногами кончается опора
      if(s.grounded&&d>.5&&L.walkHeight(s.x+dx/d*.22,s.z+dz/d*.22)<-.6){if(m.jump())jumped=true;}
      const k=Math.min(1,Math.max(.35,d/2.6));
      m.update(1/60,{x:dx/d*k,z:dz/d*k},river);
      assert.ok(m.state.feet>-.7,'fell into the river on the way to z='+target.z);
    }
    assert.ok(Math.hypot(target.x-m.state.x,target.z-m.state.z)<.6,'missed z='+target.z+' at '+m.state.z);
    assert.ok(jumped);
  }
});
