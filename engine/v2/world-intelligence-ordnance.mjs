/**
 * SOLO:WG deterministic tactical ordnance simulation.
 * The sandbox/game adapter owns physical truth; this module owns only timed
 * ordnance lifecycle and requests adapter-confirmed area effects.
 */
const finite=Number.isFinite;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const segmentBlocked=(a,b,obstacles)=>{const steps=Math.max(2,Math.ceil(distance(a,b)));for(let i=1;i<steps;i++){const t=i/steps,p={x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t};if(obstacles.some(o=>o.active&&o.blocksSight!==false&&p.x>=o.x&&p.x<=o.x+o.width&&p.z>=o.z&&p.z<=o.z+o.depth))return true;}return false;};
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const PROFILES=Object.freeze({
  he:Object.freeze({range:24,fuse:2.4,radius:7,damage:75,suppression:.8}),
  smoke:Object.freeze({range:22,fuse:1.6,radius:10,duration:12}),
  flash:Object.freeze({range:22,fuse:1.4,radius:12,duration:3}),
  incendiary:Object.freeze({range:18,fuse:1.8,radius:6,duration:7,damagePerTick:8,suppression:.12,tickInterval:.5})
});
export class TacticalOrdnance {
  constructor({friendlyFire=false}={}){this.friendlyFire=friendlyFire;this.sequence=0;this.active=[];this.effects=[];this.history=[];}
  throw(agent,type,target,now,agents,obstacles=[]){
    const profile=PROFILES[type];
    if(!profile)return{success:false,reason:"unsupported-ordnance"};
    if(!agent?.alive)return{success:false,reason:"agent-unavailable"};
    if(!target||!finite(target.x)||!finite(target.z)||!finite(now))return{success:false,reason:"invalid-target"};
    if(distance(agent.position,target)>profile.range)return{success:false,reason:"target-out-of-range"};
    if(agent.ordnance?.[type]===undefined||agent.ordnance[type]<=0)return{success:false,reason:"ordnance-depleted"};
    if((type==="he"||type==="incendiary")&&!this.friendlyFire&&agents.some(a=>a.alive&&a.team===agent.team&&distance(a.position,target)<=profile.radius))return{success:false,reason:"friendly-risk"};
    if(obstacles.some(o=>o.active&&o.blocksSight!==false&&target.x>=o.x&&target.x<=o.x+o.width&&target.z>=o.z&&target.z<=o.z+o.depth))return{success:false,reason:"landing-zone-occluded"};
    if(segmentBlocked(agent.position,target,obstacles))return{success:false,reason:"throw-trajectory-blocked"};
    agent.ordnance[type]--;
    const flightDuration=clamp(distance(agent.position,target)/16,.25,1.2);
    const grenade={id:"ordnance-"+(++this.sequence),type,ownerId:agent.id,team:agent.team,origin:{...agent.position},target:{x:target.x,z:target.z},position:{...agent.position},createdAt:now,flightDuration,landAt:now+flightDuration,detonateAt:now+profile.fuse,flightProgress:0,height:0,landed:false};
    this.active.push(grenade);this.history.push({time:now,type:"ordnance-thrown",grenadeId:grenade.id,ordnance:type,ownerId:agent.id,target:grenade.target});
    return{success:true,grenade:{...grenade,target:{...grenade.target}},remaining:agent.ordnance[type]};
  }
  tick(dt,now,agents){
    if(!finite(dt)||dt<0||!finite(now))throw new RangeError("ordnance time must be finite and non-negative");
    const detonated=[];
    this.active=this.active.filter(g=>{
      if(!g.landed){g.flightProgress=clamp((now-g.createdAt)/g.flightDuration);g.position={x:g.origin.x+(g.target.x-g.origin.x)*g.flightProgress,z:g.origin.z+(g.target.z-g.origin.z)*g.flightProgress};g.height=4*3.2*g.flightProgress*(1-g.flightProgress);if(now>=g.landAt){g.position={...g.target};g.height=0;g.landed=true;}}
      if(g.detonateAt>now)return true;
      const p=PROFILES[g.type],effect={id:"effect-"+g.id,type:g.type,ownerId:g.ownerId,team:g.team,position:{...g.target},startedAt:now,expiresAt:now+(p.duration??8),radius:p.radius,nextDamageAt:g.type==="incendiary"?now:Infinity,damageTicks:0};
      if(g.type==="he")for(const a of agents)if(a.alive&&distance(a.position,g.target)<=p.radius&&(this.friendlyFire||a.team!==g.team)){
        const factor=clamp(1-distance(a.position,g.target)/p.radius,0,1),damage=Math.round(p.damage*factor);
        a.health=Math.max(0,a.health-damage);a.suppression=clamp((a.suppression??0)+p.suppression*factor);
        if(a.health<=0){a.alive=false;a.route=[];}
        effect.hits??=[];effect.hits.push({agentId:a.id,damage,health:a.health,eliminated:!a.alive});
      }
      if(g.type==="flash")for(const a of agents)if(a.alive&&distance(a.position,g.target)<=p.radius&&a.team!==g.team){a.flashRemaining=Math.max(a.flashRemaining??0,p.duration);effect.hits??=[];effect.hits.push({agentId:a.id,flashed:true});}
      this.effects.push(effect);this.history.push({time:now,type:"ordnance-detonated",grenadeId:g.id,ordnance:g.type,position:g.target,hits:effect.hits??[]});detonated.push(effect);return false;
    });
    for(const effect of this.effects)if(effect.type==="incendiary"&&effect.expiresAt>now) {
      const profile=PROFILES.incendiary;
      while(effect.nextDamageAt<=now&&effect.damageTicks<16) {
        for(const a of agents)if(a.alive&&a.team!==effect.team&&distance(a.position,effect.position)<=effect.radius) {
          a.health=Math.max(0,a.health-profile.damagePerTick);a.suppression=clamp((a.suppression??0)+profile.suppression);
          if(a.health<=0){a.alive=false;a.route=[];}
          effect.hits??=[];effect.hits.push({agentId:a.id,damage:profile.damagePerTick,health:a.health,eliminated:!a.alive,damageTick:effect.damageTicks+1});this.history.push({time:now,type:"incendiary-damage",effectId:effect.id,agentId:a.id,damage:profile.damagePerTick,health:a.health,eliminated:!a.alive});
        }
        effect.damageTicks++;effect.nextDamageAt+=profile.tickInterval;
      }
    }
    this.effects=this.effects.filter(e=>e.expiresAt>now);
    return detonated;
  }
  snapshot(){return Object.freeze({active:Object.freeze(this.active.map(g=>Object.freeze({...g,origin:Object.freeze({...g.origin}),target:Object.freeze({...g.target}),position:Object.freeze({...g.position})}))),effects:Object.freeze(this.effects.map(e=>Object.freeze({...e,position:Object.freeze({...e.position}),hits:Object.freeze([...(e.hits??[])])}))),history:Object.freeze(this.history.slice(-100))});}
}
export const TACTICAL_ORDNANCE_PROFILES=PROFILES;
