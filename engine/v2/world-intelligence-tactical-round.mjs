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
  constructor({seed=1,attackingTeam="T",defendingTeam="CT",spacing=7,refreshSeconds=2.5,width=100,height=70,strategyMemory=null}={}) {
    if(!finite(spacing)||spacing<1||!finite(refreshSeconds)||refreshSeconds<=0)throw new RangeError("team spacing and refresh interval are invalid");
    this.seed=seed;this.attackingTeam=id(attackingTeam);this.defendingTeam=id(defendingTeam);this.spacing=spacing;this.refreshSeconds=refreshSeconds;this.width=width;this.height=height;
    this.roundNumber=0;this.nextRefresh=0;this.siteId=null;this.contactId=null;this.assignments=new Map();this.leaders=new Map();this.history=[];this.strategyMemory=strategyMemory&&typeof strategyMemory==="object"?strategyMemory:{sites:{},lastSiteId:null,rounds:0};if(!this.strategyMemory.sites||typeof this.strategyMemory.sites!=="object")this.strategyMemory.sites={};if(!Number.isInteger(this.strategyMemory.rounds))this.strategyMemory.rounds=0;
  }
  chooseSite(sites,roundNumber=this.roundNumber+1) {
    if(!Array.isArray(sites)||sites.length!==2)throw new RangeError("demolition mode requires exactly two bomb sites");
    const ordered=[...sites].sort((a,b)=>id(a.id).localeCompare(id(b.id)));
    const stats=ordered.map(site=>{const s=this.strategyMemory.sites[id(site.id)]??{success:0,failure:0,samples:0};return{site,success:Number(s.success)||0,failure:Number(s.failure)||0,samples:Number(s.samples)||0};});
    if(stats.every(s=>s.samples===0)){
      const bit=seedHash(String(this.seed)+":round:"+roundNumber)&1;
      return ordered[bit];
    }
    const total=stats.reduce((n,s)=>n+s.samples,0);
    const exploration=.32;
    const scored=stats.map(s=>({site:s.site,score:(1+s.success)/(2+s.success+s.failure)+exploration*Math.sqrt(Math.log(total+2)/(s.samples+1)),samples:s.samples}));
    scored.sort((a,b)=>b.score-a.score||a.samples-b.samples||((seedHash(String(this.seed)+":"+roundNumber+":"+id(a.site.id))&1)?1:-1));
    const best=scored[0],prior=ordered.find(s=>id(s.id)===id(this.strategyMemory.lastSiteId));
    // Hysteresis prevents tiny sample fluctuations from making the team alternate sites.
    if(prior){const previous=scored.find(s=>id(s.site.id)===id(prior.id));if(previous&&best.score-previous.score<.12)return prior;}
    return best.site;
  }
  recordRoundOutcome({siteId,winner,now=0,plantSucceeded=false}={}) {
    const key=id(siteId),record=this.strategyMemory.sites[key]??{success:0,failure:0,samples:0};
    const won=String(winner)===this.attackingTeam;
    // A successful plant is useful partial evidence even when the round is later lost.
    const reward=won?1:(plantSucceeded?0.35:0);
    const bounded=Math.max(0,Math.min(1,reward));
    record.success+=bounded;record.failure+=1-bounded;record.samples++;
    this.strategyMemory.sites[key]=record;this.strategyMemory.lastSiteId=key;this.strategyMemory.rounds++;
    this.history.push({time:now,type:"site-outcome-learned",siteId:key,winner:String(winner??"unknown"),reward:bounded,samples:record.samples});
    return Object.freeze({siteId:key,reward:bounded,samples:record.samples,success:record.success,failure:record.failure});
  }
  electLeaders(agents,now=0) {
    const alive=agents.filter(a=>a.alive),teams=new Set(alive.map(a=>String(a.team)));
    const priority={support:0,anchor:1,entry:2,scout:3};
    for(const team of teams) {
      const current=this.leaders.get(team);
      if(current&&alive.some(a=>String(a.id)===current&&String(a.team)===team))continue;
      const candidates=alive.filter(a=>String(a.team)===team).sort((a,b)=>(priority[a.role]??4)-(priority[b.role]??4)||id(a.id).localeCompare(id(b.id)));
      if(candidates.length) {
        const leaderId=id(candidates[0].id);this.leaders.set(team,leaderId);
        this.history.push({time:now,type:"commander-elected",team,leaderId,reason:current?"leader-unavailable":"initial-election"});
      }
    }
    for(const team of [...this.leaders.keys()])if(!teams.has(team))this.leaders.delete(team);
    return this.snapshot().leaders;
  }
  getLeader(team){return this.leaders.get(String(team))??null;}
  beginRound(agents,sites,now=0) {
    this.roundNumber++;this.siteId=this.chooseSite(sites,this.roundNumber).id;this.assignments.clear();this.contactId=null;this.nextRefresh=now+this.refreshSeconds;
    this.assign(agents,sites,now,true);
    return this.snapshot();
  }
  assign(agents,sites,now=0,force=false) {
    this.electLeaders(agents,now);
    const alive=agents.filter(a=>a.alive);
    const roundSalt=seedHash(String(this.seed)+":tactics:"+this.roundNumber);
    const tacticalRank=agent=>seedHash(String(this.seed)+":round:"+this.roundNumber+":agent:"+id(agent.id));
    // Re-plan each episode with a seeded but changing squad order. Stable IDs must not
    // become permanent lane/role assignments; reproducibility is retained per seed.
    const attackers=alive.filter(a=>a.team===this.attackingTeam).sort((a,b)=>tacticalRank(a)-tacticalRank(b));
    const defenders=alive.filter(a=>a.team===this.defendingTeam).sort((a,b)=>tacticalRank(a)-tacticalRank(b));
    const site=sites.find(s=>id(s.id)===id(this.siteId))??sites[0];
    if(!site)return this.snapshot();
    const siteA=sites.find(s=>id(s.id)==="A")??sites[0],siteB=sites.find(s=>id(s.id)==="B")??sites[1];
    if(force||now>=this.nextRefresh){
      const priorCarrierId=[...this.assignments.values()].find(a=>a.task==="bomb-carrier")?.agentId;
      this.assignments.clear();
      if(attackers.length){
        const carrier=attackers.find(a=>id(a.id)===priorCarrierId)??attackers[roundSalt%attackers.length];
        const roleFor=["entry","support-cover","flank","reserve","second-flank","observer"];
        const orderedAttackers=[carrier,...attackers.filter(a=>id(a.id)!==id(carrier.id))];
        const origin=attackers.reduce((sum,a)=>({x:sum.x+(a.spawnPosition?.x??a.position.x)/attackers.length,z:sum.z+(a.spawnPosition?.z??a.position.z)/attackers.length}),{x:0,z:0});
        let vx=site.position.x-origin.x,vz=site.position.z-origin.z,length=Math.hypot(vx,vz);
        if(length<.001){const angle=(roundSalt%6283)/1000;vx=Math.cos(angle);vz=Math.sin(angle);length=1;}
        vx/=length;vz/=length;const px=-vz,pz=vx;
        const laneWidth=this.spacing*Math.max(1.25,Math.min(3.2,Math.sqrt(attackers.length)));
        orderedAttackers.forEach((a,index)=>{
          const task=index===0?"bomb-carrier":roleFor[(index-1)%roleFor.length];
          const laneIndex=index===0?0:index%2===0?Math.ceil(index/2):-Math.ceil(index/2);
          const lateral=laneIndex*laneWidth;
          const depth=task==="entry"?.7:task==="support-cover"?1.8:task==="flank"?.45:task==="reserve"?2.8:task==="second-flank"?.9:1.35;
          const target=index===0?point(site.position):{
            x:clamp(site.position.x-vx*this.spacing*depth+px*lateral,1,this.width-1),
            z:clamp(site.position.z-vz*this.spacing*depth+pz*lateral,1,this.height-1)
          };
          this.assignments.set(id(a.id),{agentId:id(a.id),team:a.team,task,target,siteId:this.siteId,laneIndex,approach:"team-vector",updatedAt:now});
        });
      }
      const siteCounts=new Map([[id(siteA.id),0],[id(siteB.id),0]]);
      const defenderLanes=new Map([[id(siteA.id),0],[id(siteB.id),0]]);
      defenders.forEach((a,i)=>{
        const ranked=[siteA,siteB].map(candidate=>({site:candidate,cost:dist(a.position,candidate.position)+siteCounts.get(id(candidate.id))*this.spacing*2.4})).sort((x,y)=>x.cost-y.cost||id(x.site.id).localeCompare(id(y.site.id)));
        const chosen=ranked[0].site,key=id(chosen.id),lane=defenderLanes.get(key);
        siteCounts.set(key,siteCounts.get(key)+1);defenderLanes.set(key,lane+1);
        const task=lane===0?"site-anchor":lane===1?"site-anchor":lane===2?"roaming-cover":lane===3?"flank-cover":"reserve-retake";
        const dx=a.position.x-chosen.position.x,dz=a.position.z-chosen.position.z,mag=Math.hypot(dx,dz)||1,ux=dx/mag,uz=dz/mag,side=(lane%2===0?1:-1),radius=this.spacing*(1.15+Math.floor(lane/2)*.8);
        const target={x:clamp(chosen.position.x+ux*radius-uz*side*this.spacing*.55,1,this.width-1),z:clamp(chosen.position.z+uz*radius+ux*side*this.spacing*.55,1,this.height-1)};
        this.assignments.set(id(a.id),{agentId:id(a.id),team:a.team,task,target,siteId:key,laneIndex:lane,updatedAt:now});
      });
      this.nextRefresh=now+this.refreshSeconds;
      this.history.push({time:now,type:"assignments-refreshed",siteId:this.siteId,assignments:this.snapshot().assignments});
    }
    return this.snapshot();
  }
  assignContact(agents,contact,now=0,force=false,allowedAgentIds=null) {
    if(!contact?.id||!contact.position||!finite(contact.position.x)||!finite(contact.position.z)||!finite(now))throw new TypeError("contact assignment requires id, position and finite time");
    const team=String(contact.team??agents.find(a=>a.alive)?.team??""),allowed=allowedAgentIds===null?null:new Set(allowedAgentIds.map(id));
    this.electLeaders(agents,now);
    const members=agents.filter(a=>a.alive&&a.team===team&&(!allowed||allowed.has(id(a.id)))).sort((a,b)=>id(a.id).localeCompare(id(b.id)));
    if(!members.length)return this.snapshot();
    if(!force&&this.contactId&&this.contactId!==id(contact.id)&&now<this.nextRefresh)return this.snapshot();
    if(force||this.contactId!==id(contact.id)||now>=this.nextRefresh) {
      this.contactId=id(contact.id);for(const member of members)this.assignments.delete(id(member.id));
      const offsets=[[0,0],[1.1,-.35],[-1.2,.9],[1.45,1.05],[-1.5,-1.1]],tasks=["contact-lead","support-cover","flank","reserve","observer"];
      members.forEach((agent,index)=>{
        const [dx,dz]=offsets[index%offsets.length];let target={x:contact.position.x+dx*this.spacing,z:contact.position.z+dz*this.spacing};
        if(contact.sitePosition&&finite(contact.sitePosition.x)&&finite(contact.sitePosition.z)){
          const sx=target.x-contact.sitePosition.x,sz=target.z-contact.sitePosition.z,length=Math.hypot(sx,sz),radius=this.spacing*2.5;
          if(length>radius){target={x:contact.sitePosition.x+sx/length*radius,z:contact.sitePosition.z+sz/length*radius};}
          // TacticalSandbox uses bounded local map coordinates; the live game adapter uses signed world space.
          target={x:clamp(target.x,1,this.width-1),z:clamp(target.z,1,this.height-1)};
        }
        this.assignments.set(id(agent.id),{agentId:id(agent.id),team,task:tasks[index]??"reserve",target,siteId:contact.siteId??this.contactId,contactId:this.contactId,updatedAt:now});
      });
      this.nextRefresh=now+this.refreshSeconds;
      this.history.push({time:now,type:"contact-team-assigned",contactId:this.contactId,team,assignments:members.map(agent=>this.get(agent.id))});
    }
    return this.snapshot();
  }
  assignPostPlant(agents,site,now=0,informedAgentIds=null) {
    const informed=informedAgentIds===null?null:new Set(informedAgentIds.map(id));
    const defenders=agents.filter(a=>a.alive&&a.team===this.defendingTeam&&(!informed||informed.has(id(a.id)))).sort((a,b)=>dist(a.position,site.position)-dist(b.position,site.position)||id(a.id).localeCompare(id(b.id)));
    const defuser=defenders[0];
    const offsets=[[-8,-5],[8,5],[10,-8],[-10,8]];
    defenders.forEach((agent,index)=>{
      const task=index===0?"defuser":index===1?"defuse-cover":index===2?"retake-flank":"reserve-retake";
      const [dx,dz]=index===0?[0,0]:offsets[(index-1)%offsets.length];
      this.assignments.set(id(agent.id),{agentId:id(agent.id),team:agent.team,task,target:{x:clamp(site.position.x+dx*this.spacing/7,1,this.width-1),z:clamp(site.position.z+dz*this.spacing/7,1,this.height-1)},siteId:id(site.id),updatedAt:now});
    });
    const priorCarrierId=[...this.assignments.values()].find(a=>a.team===this.attackingTeam&&a.task==="bomb-carrier")?.agentId;
    const attackers=agents.filter(a=>a.alive&&a.team===this.attackingTeam).sort((a,b)=>id(a.id).localeCompare(id(b.id)));
    const guardOffsets=[[0,0],[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,1]];
    attackers.forEach((agent,index)=>{
      const carrier=id(agent.id)===priorCarrierId,[dx,dz]=carrier?[0,0]:guardOffsets[(index+1)%guardOffsets.length];
      const task=carrier?"bomb-guard":index===1?"bomb-guard-cover":index===2?"bomb-guard-flank":"bomb-guard-reserve";
      this.assignments.set(id(agent.id),{agentId:id(agent.id),team:agent.team,task,target:{x:clamp(site.position.x+dx*this.spacing,1,this.width-1),z:clamp(site.position.z+dz*this.spacing,1,this.height-1)},siteId:id(site.id),updatedAt:now});
    });
    this.history.push({time:now,type:"post-plant-roles",siteId:id(site.id),defuserId:defuser?.id??null,assignments:this.snapshot().assignments});
    return{defuserId:defuser?.id??null,assignments:this.snapshot().assignments};
  }
  onDeath(agentId,agents,sites,now=0) {
    this.assignments.delete(id(agentId));
    this.assign(agents,sites,now,true);
    this.history.push({time:now,type:"role-reassigned",lostAgentId:id(agentId),assignments:this.snapshot().assignments});
    return this.snapshot();
  }
  get(agentId){const a=this.assignments.get(id(agentId));return a?{...a,target:{...a.target}}:null;}
  snapshot(){return Object.freeze({roundNumber:this.roundNumber,siteId:this.siteId,contactId:this.contactId,leaders:Object.freeze([...this.leaders.entries()].map(([team,leaderId])=>Object.freeze({team,leaderId}))),assignments:Object.freeze([...this.assignments.values()].map(a=>Object.freeze({...a,target:Object.freeze({...a.target})}))),history:Object.freeze(this.history.slice(-100))});}
}

export class BombRoundController {
  constructor({bombTimer=40,plantDuration=3.2,defuseDuration=5,plantRadius=4.5,defuseRadius=3.5,attackingTeam="T",defendingTeam="CT"}={}) {
    for(const [name,value] of Object.entries({bombTimer,plantDuration,defuseDuration,plantRadius,defuseRadius}))if(!finite(value)||value<=0)throw new RangeError(name+" must be positive");
    const attack=id(attackingTeam),defend=id(defendingTeam);if(attack==="CT"||defend==="T")throw new RangeError("CT must defend and T must attack in demolition rounds");
    this.config={bombTimer,plantDuration,defuseDuration,plantRadius,defuseRadius,attackingTeam:attack,defendingTeam:defend};this.reset();
  }
  reset(){this.phase="deployment";this.time=0;this.siteId=null;this.device=null;this.carrierId=null;this.carrierTransferCount=0;this.voluntaryCarrierTransferCount=0;this.lastCarrierTransferAt=null;this.plantProgress=0;this.defuserId=null;this.defuseProgress=0;this.remaining=null;this.winner=null;this.reason=null;this.history=[];}
  begin({siteId,carrierId,now=0}){if(this.phase!=="deployment"&&this.phase!=="complete")throw new Error("round already active");this.reset();this.siteId=id(siteId);this.carrierId=id(carrierId);this.time=now;this.phase="attack";this.record("round-started",{siteId:this.siteId,carrierId:this.carrierId});return this.snapshot();}
  tick(dt,now=this.time+dt,{aliveByTeam=null,allSitesKnown=false}={}) {
    if(!finite(dt)||dt<0||!finite(now))throw new RangeError("round time must be finite and non-negative");
    this.time=now;
    if(["complete","deployment","exploded","defused","eliminated","time-expired"].includes(this.phase))return this.snapshot();
    let plantedThisTick=false;
    if(this.phase==="planting"){this.plantProgress+=dt;if(this.plantProgress>=this.config.plantDuration){this.device={id:"bomb-round-"+this.siteId,siteId:this.siteId,plantedAt:now,position:null};this.phase="planted";this.remaining=this.config.bombTimer;plantedThisTick=true;this.record("bomb-planted",{siteId:this.siteId,deviceId:this.device.id,timer:this.remaining});}}
    if(this.phase==="defusing"){
      const defuseLeft=Math.max(0,this.config.defuseDuration-this.defuseProgress),bombLeft=this.remaining;
      if(defuseLeft<=dt&&defuseLeft<=bombLeft){this.defuseProgress=this.config.defuseDuration;this.phase="defused";this.winner=this.config.defendingTeam;this.reason="bomb-defused";this.record("bomb-defused",{defuserId:this.defuserId});}
      else {this.defuseProgress+=dt;this.remaining=Math.max(0,bombLeft-dt);if(this.remaining===0){this.phase="exploded";this.winner=this.config.attackingTeam;this.reason="bomb-exploded";this.record("bomb-exploded",{siteId:this.siteId});}}
    }
    if(this.phase==="planted"&&!plantedThisTick){this.remaining=Math.max(0,this.remaining-dt);if(this.remaining===0){this.phase="exploded";this.winner=this.config.attackingTeam;this.reason="bomb-exploded";this.record("bomb-exploded",{siteId:this.siteId});}}
    if(aliveByTeam&&this.phase!=="planted"&&this.phase!=="defusing"&&this.phase!=="defused"&&this.phase!=="exploded"){
      if((aliveByTeam[this.config.attackingTeam]??0)===0){this.phase="eliminated";this.winner=this.config.defendingTeam;this.reason="attackers-eliminated";this.record("round-ended",{winner:this.winner,reason:this.reason});}
      else if((aliveByTeam[this.config.defendingTeam]??0)===0){this.phase="eliminated";this.winner=this.config.attackingTeam;this.reason="defenders-eliminated";this.record("round-ended",{winner:this.winner,reason:this.reason});}
    }
    return this.snapshot();
  }
  expire(now=this.time) {
    if(!finite(now))throw new RangeError("round expiry time must be finite");
    if(!["attack","planting"].includes(this.phase))return this.snapshot();
    this.time=now;this.phase="time-expired";this.winner=this.config.defendingTeam;this.reason="round-time-expired";
    this.record("round-ended",{winner:this.winner,reason:this.reason});
    return this.snapshot();
  }
  startPlant(agent,site,now=this.time) {
    if(this.phase!=="attack"||!agent?.alive||agent.team!==this.config.attackingTeam||id(agent.id)!==this.carrierId||id(site?.id)!==this.siteId)return{success:false,reason:"plant-not-authorized"};
    if(dist(agent.position,site.position)>this.config.plantRadius)return{success:false,reason:"outside-plant-radius"};
    this.phase="planting";this.plantProgress=0;this.time=now;this.record("plant-started",{agentId:this.carrierId,siteId:this.siteId});return{success:true};
  }
  transferCarrier(agentId,{now=this.time,reason="carrier-transferred"}={}){const emergencySuccession=reason==="carrier-eliminated-succession",emergencyPlantSuccession=this.phase==="planting"&&emergencySuccession;if(this.phase!=="attack"&&!emergencyPlantSuccession)return false;if(!finite(now)||(!emergencySuccession&&this.voluntaryCarrierTransferCount>=1)||String(agentId)===this.carrierId)return false;const previousCarrierId=this.carrierId;if(emergencyPlantSuccession)this.record("plant-cancelled",{reason:"carrier-eliminated",previousCarrierId});this.carrierId=id(agentId);this.carrierTransferCount++;if(!emergencySuccession)this.voluntaryCarrierTransferCount++;this.lastCarrierTransferAt=now;this.time=now;this.phase="attack";this.plantProgress=0;this.record("bomb-carrier-transferred",{carrierId:this.carrierId,previousCarrierId,reason,transferCount:this.carrierTransferCount});return true;}
  cancelPlant(reason="interrupted"){if(this.phase!=="planting")return false;this.phase="attack";this.plantProgress=0;this.record("plant-cancelled",{reason});return true;}
  startDefuse(agent,devicePosition,now=this.time) {
    if(this.phase!=="planted"||!agent?.alive||agent.team!==this.config.defendingTeam||!devicePosition||dist(agent.position,devicePosition)>this.config.defuseRadius)return{success:false,reason:"defuse-not-available"};
    this.phase="defusing";this.defuserId=id(agent.id);this.defuseProgress=0;this.time=now;this.record("defuse-started",{agentId:this.defuserId});return{success:true};
  }
  cancelDefuse(reason="interrupted"){if(this.phase!=="defusing")return false;this.phase="planted";this.defuserId=null;this.defuseProgress=0;this.record("defuse-cancelled",{reason});return true;}
  record(type,data={}){this.history.push({time:this.time,type,data:{...data}});}
  snapshot(){return Object.freeze({phase:this.phase,time:this.time,siteId:this.siteId,device:this.device?Object.freeze({...this.device}):null,carrierId:this.carrierId,carrierTransferCount:this.carrierTransferCount,voluntaryCarrierTransferCount:this.voluntaryCarrierTransferCount,lastCarrierTransferAt:this.lastCarrierTransferAt,plantProgress:this.plantProgress,defuserId:this.defuserId,defuseProgress:this.defuseProgress,remaining:this.remaining,winner:this.winner,reason:this.reason,history:Object.freeze(this.history.slice(-100))});}
}
