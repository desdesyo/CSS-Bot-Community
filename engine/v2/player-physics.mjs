// Движение игрока с весом: инерция, настоящая гравитация, приземление. Без зависимостей от Babylon.
export const BODY=Object.freeze({
  massKg:80,            // боец со снаряжением (70–90 кг)
  eyeHeight:1.72,
  gravity:9.81,
  jumpHeight:.45,       // м, реальный прыжок в снаряжении
  walkSpeed:4.4,sprintSpeed:5.8,
  legForceN:1280,brakeForceN:1600,airForceN:200,
  stepUp:.45,stepDown:.35,
  airReach:.30,         // насколько выше ступней можно перемахнуть, поджав ноги
  waterFactor:.55,
});
export const jumpSpeed=()=>Math.sqrt(2*BODY.gravity*BODY.jumpHeight);
const approach=(v,target,step)=>v+Math.max(-step,Math.min(step,target-v));

export function createPlayerMotor(){
  const s={x:0,z:0,feet:0,vx:0,vy:0,vz:0,grounded:true,cooldown:0,recover:0,dip:0,dipV:0,bob:0,safe:null};
  function reset(x,feet,z){Object.assign(s,{x,z,feet,vx:0,vy:0,vz:0,grounded:true,cooldown:0,recover:0,dip:0,dipV:0,bob:0,safe:{x,z,feet}});}
  function jump(){
    if(!s.grounded||s.cooldown>0)return false;
    s.vy=jumpSpeed();s.grounded=false;return true;
  }
  // world: floor(x,z), standable(x,z), channel(x,z), wet(x,z,feet), move(eye,delta)->{x,z}
  function step(h,input,world,out){
    s.cooldown=Math.max(0,s.cooldown-h);s.recover=Math.max(0,s.recover-h);
    const len=Math.hypot(input.x,input.z),scale=len>1?1/len:1,wet=world.wet(s.x,s.z,s.feet);
    const speed=(input.sprint?BODY.sprintSpeed:BODY.walkSpeed)*(wet?BODY.waterFactor:1)*(s.recover>0?.55:1);
    const tx=input.x*scale*speed,tz=input.z*scale*speed,moving=len>.02;
    if(s.grounded){
      const a=(moving?BODY.legForceN:BODY.brakeForceN)/BODY.massKg*h;
      s.vx=approach(s.vx,tx,a);s.vz=approach(s.vz,tz,a);
    }else if(moving){
      const a=BODY.airForceN/BODY.massKg*h;
      s.vx=approach(s.vx,tx,a);s.vz=approach(s.vz,tz,a);
    }
    const allowed=(x,z)=>world.standable(x,z)||world.channel(x,z);
    if(s.vx||s.vz){
      const dx=s.vx*h,dz=s.vz*h;
      const r=world.move({x:s.x,y:s.feet+BODY.eyeHeight,z:s.z},{x:dx,z:dz});
      const rise=world.floor(r.x,r.z)-s.feet;
      const blocked=s.grounded?(rise>BODY.stepUp||(!allowed(r.x,r.z)&&allowed(s.x,s.z))):rise>BODY.airReach;
      if(blocked){s.vx=0;s.vz=0;out.blocked=true;}
      else{
        if(Math.abs(r.x-s.x)<Math.abs(dx)*.25){s.vx=0;out.blocked=true;}
        if(Math.abs(r.z-s.z)<Math.abs(dz)*.25){s.vz=0;out.blocked=true;}
        s.x=r.x;s.z=r.z;
      }
    }
    const floor=world.floor(s.x,s.z);
    if(s.grounded){
      if(s.feet-floor>BODY.stepDown){s.grounded=false;s.vy=0;}else s.feet=floor;
    }
    if(!s.grounded){
      s.feet+=s.vy*h-.5*BODY.gravity*h*h;s.vy-=BODY.gravity*h;
      if(s.vy<=0&&s.feet<=floor){
        const impact=-s.vy;s.feet=floor;s.vy=0;s.grounded=true;out.landed=impact;
        s.cooldown=.22;
        s.dipV+=Math.min(3,impact*BODY.massKg*.0052);
        if(impact>4)s.recover=.45;
        s.vx*=impact>4?.45:.82;s.vz*=impact>4?.45:.82;
        if(!allowed(s.x,s.z)&&s.safe){Object.assign(s,{x:s.safe.x,z:s.safe.z,feet:s.safe.feet,vx:0,vz:0});}
      }
    }
    if(s.grounded&&world.standable(s.x,s.z)&&!world.channel(s.x,s.z))s.safe={x:s.x,z:s.z,feet:s.feet};
    // пружина коленей и покачивание шага
    s.dipV+=(-160*s.dip-19*s.dipV)*h;s.dip+=s.dipV*h;
    if(s.grounded)s.bob+=Math.hypot(s.vx,s.vz)*h*1.45;
  }
  function update(dt,input,world){
    const out={blocked:false,landed:0};
    let left=Math.max(0,Math.min(.1,dt));
    while(left>1e-6){const h=Math.min(left,1/120);step(h,input,world,out);left-=h;}
    const speed=Math.hypot(s.vx,s.vz),amount=s.grounded?Math.min(1,speed/BODY.walkSpeed):0;
    const offset=-s.dip+(Math.abs(Math.sin(s.bob*Math.PI/1.35))-.6)*.04*amount;
    return{x:s.x,z:s.z,feet:s.feet,eyeY:s.feet+BODY.eyeHeight+offset,grounded:s.grounded,vy:s.vy,speed,offset,blocked:out.blocked,landed:out.landed};
  }
  return{state:s,reset,jump,update};
}
