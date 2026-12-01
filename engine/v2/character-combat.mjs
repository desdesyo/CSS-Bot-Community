const clamp=(value,min,max)=>Math.max(min,Math.min(max,Number.isFinite(value)?value:0));
const magnitude=v=>Math.hypot(v?.x||0,v?.y||0,v?.z||0);
const normalize=v=>{const n=magnitude(v);return n>1e-6?{x:(v.x||0)/n,y:(v.y||0)/n,z:(v.z||0)/n}:{x:0,y:0,z:1};};

/** Classify a hit using the hit point in the bot's local, feet-origin coordinates. */
export function classifyHitRegion(point={x:0,y:.95,z:0}){
 const x=Number.isFinite(point.x)?point.x:0,y=Number.isFinite(point.y)?point.y:.95;
 if(y>=1.48)return 'head';
 if(y>=1.30)return 'chest';
 if(Math.abs(x)>.29&&y>=.78)return x<0?'left-arm':'right-arm';
 if(y>=.82)return 'abdomen';
 if(y>=.68)return 'pelvis';
 if(y>=.34)return x<0?'left-leg':'right-leg';
 return 'foot';
}

/** Deterministic armor/penetration calculation. Armor is durability, not health. */
export function resolveHitDamage({baseDamage,region='chest',armor=0,helmet=0,penetration=.82}={}){
 const raw=Math.max(0,Number(baseDamage)||0),pen=clamp(penetration,0,1);
 const isHead=region==='head';
 const durability=Math.max(0,Number(isHead?helmet:armor)||0);
 const protection=isHead ? .72 : .48;
 const penetrationThreshold=isHead?.78:.90;\n const absorbed=durability>0&&pen<penetrationThreshold?Math.min(durability,raw*protection*(1-pen*.35)):0;
 const damage=Math.max(0,raw-absorbed);
 const durabilityLoss=durability>0?Math.min(durability,raw*(isHead?.58:.42)):0;
 return {damage,absorbed,armorRemaining:isHead?Math.max(0,armor):Math.max(0,armor-durabilityLoss),helmetRemaining:isHead?Math.max(0,helmet-durabilityLoss):Math.max(0,helmet),penetrated:durability>0&&pen>=penetrationThreshold,region,rawDamage:raw};
}

/** Create bounded, deterministic death motion. Animation supplies the pose; this supplies secondary motion. */
export function createDeathMotion({region='chest',direction={x:0,y:0,z:1},position={x:0,y:.035,z:0},rotation={x:0,y:0,z:0},floorY=.035,impact=.55,seed=1}={}){
 const dir=normalize(direction),strength=clamp(impact,0,1);
 const horizontal=Math.hypot(dir.x,dir.z)||1;
 const push=Math.min(.72,.16+strength*.42);
 const lean=region==='abdomen'?-1.08:region==='head'?.66:.82;
 const variation=((Math.abs(seed|0)%7)-3)*.018;
 return {
  region,elapsed:0,duration:1.35,sleeping:false,floorY,
  position:{x:position.x||0,y:floorY,z:position.z||0},
  velocity:{x:dir.x/horizontal*push,y:0,z:dir.z/horizontal*push},
  rotation:{x:0,y:Number(rotation?.y)||0,z:0},
  targetRotation:{x:lean+variation,z:clamp(-dir.x*.38,-.38,.38)},
  angularVelocity:{x:(lean+variation)*.22,y:0,z:clamp(-dir.x*.12,-.12,.12)},
  bounds:{minX:-54,maxX:54,minZ:-44,maxZ:44},
  impactDirection:dir,
  pose:region==='head'?'rear-head-collapse':region==='abdomen'?'abdominal-collapse':'general-collapse'
 };
}

/** Fixed-step-friendly damped corpse motion with hard world bounds and no launch impulse. */
export function stepDeathMotion(state,dt){
 if(!state||state.sleeping)return state;
 const d=clamp(dt,0,.05);state.elapsed+=d;
 state.velocity.y=Math.max(-2,state.velocity.y-9.81*d);
 state.position.x=clamp(state.position.x+state.velocity.x*d,state.bounds.minX,state.bounds.maxX);
 state.position.z=clamp(state.position.z+state.velocity.z*d,state.bounds.minZ,state.bounds.maxZ);
 state.position.y=Math.max(state.floorY,state.position.y+state.velocity.y*d);
 if(state.position.y<=state.floorY){state.position.y=state.floorY;state.velocity.y=0;}
 state.rotation.x=clamp(state.rotation.x+(state.targetRotation.x-state.rotation.x)*Math.min(1,d*5.2),-1.35,1.35);
 state.rotation.z=clamp(state.rotation.z+(state.targetRotation.z-state.rotation.z)*Math.min(1,d*5.2),-.42,.42);
 const settle=Math.exp(-d*4.8);
 state.velocity.x*=settle;state.velocity.z*=settle;
 state.angularVelocity.x*=Math.exp(-d*3.2);state.angularVelocity.z*=Math.exp(-d*4.1);
 if(state.elapsed>=state.duration||(
  Math.abs(state.velocity.x)+Math.abs(state.velocity.z)+Math.abs(state.angularVelocity.x)+Math.abs(state.angularVelocity.z)<.025
 )){state.sleeping=true;state.velocity.x=state.velocity.y=state.velocity.z=0;state.angularVelocity.x=state.angularVelocity.y=state.angularVelocity.z=0;}
 return state;
}
