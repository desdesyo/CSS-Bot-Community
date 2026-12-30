/**
 * SOLO:WG Tactical Intelligence 2.0 — deterministic team planning and bomb-round lifecycle.
 * Pure simulation policy: the sandbox/game adapter remains authoritative for physical execution.
 */
const finite=Number.isFinite;
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const id=v=>String(v);
function seedHash(value){let h=2166136261;for(const c of String(value))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;}
function point(p){if(!p||!finite(p.x)||!finite(p.z))throw new TypeError("site position requires finite x/z");return{x:p.x,z:p.z};}

export class TeamTacticalCoordinator {
  constructor({seed=1,attackingTeam="T",defendingTeam="CT",spacing=7,refreshSeconds=2.5,width=100,height=70}={}) {
    if(!finite(spacing)||spacing<1||!finite(refreshSeconds)||refreshSeconds<=0)throw new RangeError("team spacing and refresh interval are invalid");
    if(!attackingTeam||!defendingTeam||id(attackingTeam)===id(defendingTeam))throw new RangeError("attacking and defending teams must be distinct");
    this.seed=seed;this.attackingTeam=id(attackingTeam);this.defendingTeam=id(defendingTeam);this.spacing=spacing;this.refreshSeconds=refreshSeconds;this.width=width;this.height=height;
    this.roundNumber=0;this.nextRefresh=0;this.siteId=null;this.assignments=new Map();this.history=[];
  }
  chooseSite(sites,roundNumber=this.roundNumber+1) {
    if(!Array.isArray(sites)||sites.length!==2)throw new RangeError("demolition mode requires exactly two bomb sites");
    const ordered=[...sites].sort((a,b)=>id(a.id).localeCompare(id(b.id)));
    // A reproducible 50/50 split across seeds and rounds; no second target is created.
    const bit=seedHash(String(this.seed)+":round:"+roundNumber)&1;
    return ordered[bit];
  }
  beginRound(agents,sites,now=0) {
    this.roundNumber++;this.siteId=this.chooseSite(sites,this.roundNumber).id;this.assignments.clear();this.nextRefresh=now+this.refreshSeconds;
    this.assign(agents,sites,now,true);
    return this.snapshot();
  }
  assign(agents,sites,now=0,force=false) {
    const alive=agents.filter(a=>a.alive);
    const attackers=alive.filter(a=>a.team===this.attackingTeam).sort((a,b)=>id(a.id).localeCompare(id(b.id)));
    const defenders=alive.filter(a=>a.team===this.defendingTeam).sort((a,b)=>id(a.id).localeCompare(id(b.id)));
    const site=sites.find(s=>id(s.id)===id(this.siteId))??sites[0];
    if(!site)return this.snapshot();
    const siteA=sites.find(s=>id(s.id)==="A")??sites[0],siteB=sites.find(s=>id(s.id)==="B")??sites[1];
    if(force||now>=this.nextRefresh){
      const priorCarrierId=[...this.assignments.values()].find(a=>a.task==="bomb-carrier")?.agentId;
      this.assignments.clear();
      if(attackers.length){
        const carrier=attackers.find(a=>id(a.id)===priorCarrierId)??[...attackers].sort((a,b)=>dist(a.position,site.position)-dist(b.position,site.position))[0];
        let roleIndex=0;
        attackers.forEach(a=>{
          const task=a.id===carrier.id?"bomb-carrier":(["entry","support-cover","flank","reserve"][roleIndex++]??"reserve");
          const offsets={"bomb-carrier":[0,0],"entry":[-5,2],"support-cover":[6,-5],"flank":[-10,8],"reserve":[11,8]};
          const [ox,oz]=offsets[task]??[0,0];
          const target={x:clamp(site.position.x+ox,0,this.width),z:clamp(site.position.z+oz,0,this.height)};
          this.assignments.set(id(a.id),{agentId:id(a.id),team:a.team,task,target,siteId:this.siteId,updatedAt:now});
        });
      }
      defenders.forEach((a,i)=>{
        const chosen=i%2===0?siteA:siteB;
        const task=i<2?"site-anchor":i===2?"roaming-cover":"reserve-retake";
        this.assignments.set(id(a.id),{agentId:id(a.id),team:a.team,task,target:{...chosen.position},siteId:chosen.id,updatedAt:now});
      });
      this.nextRefresh=now+this.refreshSeconds;
      this.history.push({time:now,type:"assignments-refreshed",siteId:this.siteId,assignments:this.snapshot().assignments});
    }
    return this.snapshot();
  }
  onDeath(agentId,agents,sites,now=0) {
    this.assignments.delete(id(agentId));
    this.assign(agents,sites,now,true);
    this.history.push({time:now,type:"role-reassigned",lostAgentId:id(agentId),assignments:this.snapshot().assignments});
    return this.snapshot();
  }
  get(agentId){const a=this.assignments.get(id(agentId));return a?{...a,target:{...a.target}}:null;}
  snapshot(){return Object.freeze({roundNumber:this.roundNumber,siteId:this.siteId,assignments:Object.freeze([...this.assignments.values()].map(a=>Object.freeze({...a,target:Object.freeze({...a.target})}))),history:Object.freeze(this.history.slice(-100))});}
}

export class BombRoundController {
  constructor({bombTimer=40,plantDuration=3.2,defuseDuration=5,plantRadius=4.5,defuseRadius=3.5,attackingTeam="T",defendingTeam="CT"}={}) {
    for(const [name,value] of Object.entries({bombTimer,plantDuration,defuseDuration,plantRadius,defuseRadius}))if(!finite(value)||value<=0)throw new RangeError(name+" must be positive");
    this.config={bombTimer,plantDuration,defuseDuration,plantRadius,defuseRadius,attackingTeam:id(attackingTeam),defendingTeam:id(defendingTeam)};this.reset();
  }
  reset(){this.phase="deployment";this.time=0;this.siteId=null;this.device=null;this.carrierId=null;this.plantProgress=0;this.defuserId=null;this.defuseProgress=0;this.remaining=null;this.winner=null;this.reason=null;this.history=[];}
  begin({siteId,carrierId,now=0}){if(!["deployment","complete","defused","exploded","eliminated","time-expired"].includes(this.phase))throw new Error("round already active");this.reset();this.siteId=id(siteId);this.carrierId=id(carrierId);this.time=now;this.phase="attack";this.record("round-started",{siteId:this.siteId,carrierId:this.carrierId});return this.snapshot();}
  tick(dt,now=this.time+dt,{aliveByTeam=null,allSitesKnown=false}={}) {
    if(!finite(dt)||dt<0||!finite(now))throw new RangeError("round time must be finite and non-negative");
    this.time=now;
    if(["complete","deployment","exploded","defused","eliminated","time-expired"].includes(this.phase))return this.snapshot();
    const justPlanted=this.phase==="planting"&&this.plantProgress+dt>=this.config.plantDuration;
    if(this.phase==="planting"){this.plantProgress+=dt;if(this.plantProgress>=this.config.plantDuration){this.device={id:"bomb-round-"+this.siteId,siteId:this.siteId,plantedAt:now,position:null};this.phase="planted";this.remaining=this.config.bombTimer;this.record("bomb-planted",{siteId:this.siteId,deviceId:this.device.id,timer:this.remaining});}}
    if(this.phase==="defusing"){
      this.defuseProgress+=dt;this.remaining=Math.max(0,this.remaining-dt);
      if(this.defuseProgress>=this.config.defuseDuration){this.phase="defused";this.winner=this.config.defendingTeam;this.reason="bomb-defused";this.record("bomb-defused",{defuserId:this.defuserId});}
      else if(this.remaining===0){this.phase="exploded";this.winner=this.config.attackingTeam;this.reason="bomb-exploded";this.record("bomb-exploded",{siteId:this.siteId,duringDefuse:true});}
    }
    if(this.phase==="planted"&&!justPlanted){this.remaining=Math.max(0,this.remaining-dt);if(this.remaining===0){this.phase="exploded";this.winner=this.config.attackingTeam;this.reason="bomb-exploded";this.record("bomb-exploded",{siteId:this.siteId});}}
    if(aliveByTeam&&this.phase!=="planted"&&this.phase!=="defusing"&&this.phase!=="defused"&&this.phase!=="exploded"){
      if((aliveByTeam[this.attackingTeam]??1)===0){this.phase="eliminated";this.winner=this.defendingTeam;this.reason="attackers-eliminated";this.record("round-ended",{winner:this.winner,reason:this.reason});}
      else if((aliveByTeam[this.defendingTeam]??1)===0){this.phase="eliminated";this.winner=this.attackingTeam;this.reason="defenders-eliminated";this.record("round-ended",{winner:this.winner,reason:this.reason});}
    }
    return this.snapshot();
  }
  startPlant(agent,site,now=this.time) {
    if(this.phase!=="attack"||!agent?.alive||id(agent.id)!==this.carrierId||id(site?.id)!==this.siteId)return{success:false,reason:"plant-not-authorized"};
    if(dist(agent.position,site.position)>this.config.plantRadius)return{success:false,reason:"outside-plant-radius"};
    this.phase="planting";this.plantProgress=0;this.time=now;this.record("plant-started",{agentId:this.carrierId,siteId:this.siteId});return{success:true};
  }
  transferCarrier(agentId){if(!["attack","planting"].includes(this.phase))return false;this.carrierId=id(agentId);this.phase="attack";this.plantProgress=0;this.record("bomb-carrier-transferred",{carrierId:this.carrierId});return true;}
  cancelPlant(reason="interrupted"){if(this.phase!=="planting")return false;this.phase="attack";this.plantProgress=0;this.record("plant-cancelled",{reason});return true;}
  startDefuse(agent,devicePosition,now=this.time) {
    if(this.phase!=="planted"||!agent?.alive||agent.team!==this.config.defendingTeam||!devicePosition||dist(agent.position,devicePosition)>this.config.defuseRadius)return{success:false,reason:"defuse-not-available"};
    this.phase="defusing";this.defuserId=id(agent.id);this.defuseProgress=0;this.time=now;this.record("defuse-started",{agentId:this.defuserId});return{success:true};
  }
  cancelDefuse(reason="interrupted"){if(this.phase!=="defusing")return false;this.phase="planted";this.defuserId=null;this.defuseProgress=0;this.record("defuse-cancelled",{reason});return true;}
  record(type,data={}){this.history.push({time:this.time,type,data:{...data}});}
  snapshot(){return Object.freeze({phase:this.phase,time:this.time,siteId:this.siteId,device:this.device?Object.freeze({...this.device}):null,carrierId:this.carrierId,plantProgress:this.plantProgress,defuserId:this.defuserId,defuseProgress:this.defuseProgress,remaining:this.remaining,winner:this.winner,reason:this.reason,history:Object.freeze(this.history.slice(-100))});}
}
