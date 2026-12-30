/**
 * SOLO:WG deterministic tactical ordnance simulation.
 * The sandbox/game adapter owns physical truth; this module owns only timed
 * ordnance lifecycle and requests adapter-confirmed area effects.
 */
const finite=Number.isFinite;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const PROFILES=Object.freeze({
  he:Object.freeze({range:24,fuse:2.4,radius:7,damage:75,suppression:.8}),
  smoke:Object.freeze({range:22,fuse:1.6,radius:10,duration:12}),
  flash:Object.freeze({range:22,fuse:1.4,radius:12,duration:3})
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
    if(type==="he"&&!this.friendlyFire&&agents.some(a=>a.alive&&a.team===agent.team&&distance(a.position,target)<=profile.radius))return{success:false,reason:"friendly-risk"};
    if(obstacles.some(o=>o.active&&o.blocksSight&&o.x<=target.x&&target.x<=o.x+o.width&&o.z<=target.z&&target.z<=o.z+o.depth))return{success:false,reason:"landing-zone-occluded"};
    agent.ordnance[type]--;
    const grenade={id:"ordnance-"+(++this.sequence),type,ownerId:agent.id,team:agent.team,origin:{...agent.position},target:{x:target.x,z:target.z},createdAt:now,detonateAt:now+profile.fuse};
    this.active.push(grenade);this.history.push({time:now,type:"ordnance-thrown",grenadeId:grenade.id,ordnance:type,ownerId:agent.id,target:grenade.target});
    return{success:true,grenade:{...grenade,target:{...grenade.target}},remaining:agent.ordnance[type]};
  }
  tick(dt,now,agents){
    if(!finite(dt)||dt<0||!finite(now))throw new RangeError("ordnance time must be finite and non-negative");
    const detonated=[];
    this.active=this.active.filter(g=>{
      if(g.detonateAt>now)return true;
      const p=PROFILES[g.type],effect={id:"effect-"+g.id,type:g.type,ownerId:g.ownerId,team:g.team,position:{...g.target},startedAt:now,expiresAt:now+p.duration||now+8,radius:p.radius};
      if(g.type==="he")for(const a of agents)if(a.alive&&distance(a.position,g.target)<=p.radius&&(this.friendlyFire||a.team!==g.team)){
        const factor=clamp(1-distance(a.position,g.target)/p.radius,0,1),damage=Math.round(p.damage*factor);
        a.health=Math.max(0,a.health-damage);a.suppression=clamp((a.suppression??0)+p.suppression*factor);
        if(a.health<=0){a.alive=false;a.route=[];}
        effect.hits??=[];effect.hits.push({agentId:a.id,damage,health:a.health,eliminated:!a.alive});
      }
      if(g.type==="flash")for(const a of agents)if(a.alive&&distance(a.position,g.target)<=p.radius&&a.team!==g.team){a.flashRemaining=Math.max(a.flashRemaining??0,p.duration);effect.hits??=[];effect.hits.push({agentId:a.id,flashed:true});}
      this.effects.push(effect);this.history.push({time:now,type:"ordnance-detonated",grenadeId:g.id,ordnance:g.type,position:g.target,hits:effect.hits??[]});detonated.push(effect);return false;
    });
    this.effects=this.effects.filter(e=>e.expiresAt>now);
    return detonated;
  }
  snapshot(){return Object.freeze({active:Object.freeze(this.active.map(g=>Object.freeze({...g,origin:Object.freeze({...g.origin}),target:Object.freeze({...g.target})}))),effects:Object.freeze(this.effects.map(e=>Object.freeze({...e,position:Object.freeze({...e.position}),hits:Object.freeze([...(e.hits??[])])}))),history:Object.freeze(this.history.slice(-100))});}
}
export const TACTICAL_ORDNANCE_PROFILES=PROFILES;
