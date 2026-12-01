const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,Number.isFinite(v)?v:0));
const DEFAULTS=Object.freeze({recoilPosition:.105,recoilRotation:.055,recovery:8.2,walkSway:.006,walkBob:.004,sprintSway:.012,reloadDip:.055,reloadDuration:1.45,equipLift:.045,equipDuration:.24});

/** Normalize a per-weapon animation profile. Unknown weapons inherit safe defaults. */
export function createWeaponAnimationProfile(profile={}){
 const out={};
 for(const [key,fallback] of Object.entries(DEFAULTS)){
  const value=Number(profile[key]);
  out[key]=Number.isFinite(value)?clamp(value,0,key==='recovery'?30:2):fallback;
 }
 return Object.freeze(out);
}
export function createWeaponAnimationState(profile={}){
 return {profile:createWeaponAnimationProfile(profile),time:0,fireKick:0,reloadElapsed:-1,reloadDuration:DEFAULTS.reloadDuration,equipElapsed:DEFAULTS.equipDuration,slot:'custom'};
}
export function triggerWeaponAnimation(state,action,options={}){
 if(!state)return false;
 if(action==='fire'){state.fireKick=Math.min(1.8,state.fireKick+1);return true;}
 if(action==='reload'){state.reloadElapsed=0;state.reloadDuration=Math.max(.25,Number(options.duration)||state.profile.reloadDuration);return true;}
 if(action==='equip'){state.equipElapsed=0;return true;}
 if(action==='cancel'){state.reloadElapsed=-1;state.fireKick=0;return true;}
 return false;
}
/** Frame-rate independent animation sample for any model attached to a viewmodel rig. */
export function stepWeaponAnimation(state,dt,input={}){
 if(!state)return {position:{x:0,y:0,z:0},rotation:{x:0,y:0,z:0},reloadProgress:0,equipProgress:1,fireKick:0};
 const p=state.profile,d=clamp(dt,0,.05),movement=clamp(Math.abs(Number(input.movement)||0)),sprint=clamp(Number(input.sprinting)||0);
 state.time+=d;
 state.fireKick=Math.max(0,state.fireKick-d*p.recovery);
 if(state.reloadElapsed>=0)state.reloadElapsed+=d;
 if(state.equipElapsed<p.equipDuration)state.equipElapsed+=d;
 const reloadProgress=state.reloadElapsed<0?0:clamp(state.reloadElapsed/Math.max(.25,state.reloadDuration));
 if(reloadProgress>=1)state.reloadElapsed=-1;
 const equipProgress=clamp(state.equipElapsed/Math.max(.01,p.equipDuration));
 const gait=state.time*(8.5+4*sprint),bob=Math.sin(gait),sway=Math.cos(gait*.5);
 const reloadEnvelope=state.reloadElapsed<0?0:Math.sin(Math.PI*reloadProgress);
 const equipEnvelope=1-equipProgress;
 return {
  position:{
   x:sway*(p.walkSway*movement+p.sprintSway*sprint),
   y:bob*(p.walkBob*movement)-reloadEnvelope*p.reloadDip-equipEnvelope*p.equipLift,
   z:-state.fireKick*p.recoilPosition
  },
  rotation:{
   x:state.fireKick*p.recoilRotation+bob*.002*movement,
   y:sway*.003*movement,
   z:-sway*.004*movement-sprint*.012
  },
  reloadProgress,equipProgress,fireKick:state.fireKick
 };
}
