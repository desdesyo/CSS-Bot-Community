const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,Number.isFinite(v)?v:0));
const smooth=(current,target,rate,dt)=>current+(target-current)*(1-Math.exp(-Math.max(0,rate)*Math.max(0,dt)));

/** Engine-independent layered character animation state. */
export function createCharacterAnimationState(){
 return {crouch:0,airborne:0,firing:0,reloading:0,sprinting:0,moving:0,phase:0,landing:0,lastAirborne:false};
}

/** Update blend weights from gameplay state; safe at variable render frame rates. */
export function updateCharacterAnimationState(state,dt,input={}){
 if(!state)return createCharacterAnimationState();
 const d=clamp(dt,0,.05);
 const moving=!!input.moving,running=!!input.running;
 const airborne=!!input.airborne;
 state.phase+=d*(running?11.5:moving?8.2:1.4);
 state.moving=smooth(state.moving,moving?1:0,12,d);
 state.sprinting=smooth(state.sprinting,running?1:0,9,d);
 state.crouch=smooth(state.crouch,input.crouched?1:0,10,d);
 state.airborne=smooth(state.airborne,airborne?1:0,14,d);
 state.reloading=smooth(state.reloading,input.reloading?1:0,8,d);
 if(input.fired)state.firing=1;
 else state.firing=Math.max(0,state.firing-d*5.8);
 if(state.lastAirborne&&!airborne)state.landing=1;
 else state.landing=Math.max(0,state.landing-d*4.5);
 state.lastAirborne=airborne;
 return state;
}

/** Small additive offsets in radians, applied after source locomotion animation evaluation. */
export function writeCharacterBonePoseOffset(state,boneName="",out={x:0,y:0,z:0}){
 const s=state||createCharacterAnimationState(),n=String(boneName).toLowerCase();
 const c=clamp(s.crouch),a=clamp(s.airborne),f=clamp(s.firing),r=clamp(s.reloading),land=clamp(s.landing);
 let x=0,y=0,z=0;
 const left=/left|_l\b|\.l\b/.test(n),right=/right|_r\b|\.r\b/.test(n);
 if(/pelvis|hips|hip/.test(n)){x+=.055*c-.025*a;z+=.018*c;}
 if(/spine|chest/.test(n)){x+=.075*c-.09*a-.045*f+.025*r+.12*land;}
 if(/neck/.test(n)){x+=-.035*a-.018*f;}
 if(/head/.test(n)){x+=-.025*a-.025*f;}
 if(/upleg|thigh|upperleg/.test(n)){x+=-.46*c-.24*a+.08*land;}
 if(/lowerleg|calf|knee|leg/.test(n)){x+=.82*c+.48*a-.12*land;}
 if(/foot|ankle/.test(n)){x+=-.18*c-.22*a;}
 if(/upperarm|shoulder|bicep/.test(n)){
   x+=.10*c+.075*f;
   if(r)z+=(left ? -.24 : right ? .08 : 0)*r;
   if(a)z+=(left?-.12:right ? .12 : 0)*a;
 }
 if(/forearm|lowerarm|elbow/.test(n)){
   x+=.10*c+.06*f;
   if(r)x+=(left?-.85:-.18)*r;
 }
 if(/hand|wrist/.test(n)){
   x+=.035*f;
   if(r)x+=(left?-.28:-.08)*r;
 }
 if(/finger|thumb/.test(n)&&r)x+=(left?-.12:.04)*r;
 out.x=x;out.y=y;out.z=z;return out;
}
export function getCharacterBonePoseOffset(state,boneName=""){
 return writeCharacterBonePoseOffset(state,boneName,{x:0,y:0,z:0});
}

export function getCharacterAnimationDiagnostics(state){
 const s=state||createCharacterAnimationState();
 return {crouch:+clamp(s.crouch).toFixed(3),airborne:+clamp(s.airborne).toFixed(3),firing:+clamp(s.firing).toFixed(3),reloading:+clamp(s.reloading).toFixed(3),sprinting:+clamp(s.sprinting).toFixed(3),moving:+clamp(s.moving).toFixed(3),phase:+(s.phase||0).toFixed(3)};
}
