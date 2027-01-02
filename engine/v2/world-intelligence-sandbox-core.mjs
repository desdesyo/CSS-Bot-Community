/**
 * SOLO:WG deterministic tactical sandbox simulation.
 * Runs the real World Intelligence Core against a small abstract world.
 * The sandbox owns simulation time, geometry, sensing, event injection and
 * movement outcomes; AgentBrain remains the only decision authority.
 */
import { GameBrainRuntime, DeterministicRandom, createEvidenceRecord, LEARNING_SCHEMA } from "./world-intelligence-core.mjs?v=20261231-useful-learning-r1";
import { TeamTacticalCoordinator, BombRoundController } from "./world-intelligence-tactical-round.mjs?v=20261231-local-contact-r2";
import { TacticalOrdnance, TACTICAL_ORDNANCE_PROFILES } from "./world-intelligence-ordnance.mjs";

const finite = Number.isFinite;
const clone = value => structuredClone(value);
const idOf = value => {
  if ((typeof value !== "string" && !Number.isInteger(value)) || String(value).length === 0) throw new TypeError("id must be a non-empty string or integer");
  return String(value);
};
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const angleDelta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const distanceToSegment=(p,a,b)=>{const dx=b.x-a.x,dz=b.z-a.z,len=dx*dx+dz*dz,t=len?clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/len,0,1):0;return Math.hypot(p.x-(a.x+t*dx),p.z-(a.z+t*dz));};
const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
const stableHash = value => { let h=2166136261; for(const c of String(value)) h=Math.imul(h^c.charCodeAt(0),16777619); return h>>>0; };
const point = p => ({x:Number(p.x),z:Number(p.z)});
const nextPoint = (p,dx,dz,step) => ({x:p.x+dx*step,z:p.z+dz*step});
// The sandbox clock counts seconds; core duration settings are expressed in the clock's unit.
const SECONDS_CONFIG=Object.freeze({memory:Object.freeze({maxAgeMs:120}),decision:Object.freeze({commitmentMs:3,failureMemoryMs:90}),pending:Object.freeze({ttlMs:30})});
const WEAPONS=Object.freeze({
  rifle:Object.freeze({damage:28,range:34,accuracy:.72,fireInterval:.22,magazine:30,reloadTime:2.2,suppression:.16}),
  smg:Object.freeze({damage:18,range:22,accuracy:.66,fireInterval:.12,magazine:32,reloadTime:1.8,suppression:.1}),
  sniper:Object.freeze({damage:80,range:50,accuracy:.86,fireInterval:1,magazine:5,reloadTime:2.8,suppression:.3}),
  shotgun:Object.freeze({damage:45,range:12,accuracy:.7,fireInterval:.8,magazine:8,reloadTime:2.3,suppression:.25}),
  pistol:Object.freeze({damage:20,range:18,accuracy:.62,fireInterval:.3,magazine:15,reloadTime:1.6,suppression:.08})
});

function validatePoint(p,label="point") {
  if (!p || !finite(p.x) || !finite(p.z)) throw new TypeError(label+" requires finite x/z");
  return {x:p.x,z:p.z};
}
function segmentIntersectsRect(a,b,r) {
  const dx=b.x-a.x,dz=b.z-a.z;
  let lo=0,hi=1;
  for (const [p,q] of [[-dx,a.x-r.x],[dx,r.x+r.width-a.x],[-dz,a.z-r.z],[dz,r.z+r.depth-a.z]]) {
    if (p===0) { if(q<0)return false; }
    else { const t=q/p; if(p<0){if(t>hi)return false;lo=Math.max(lo,t);}else{if(t<lo)return false;hi=Math.min(hi,t);} }
  }
  return lo<=hi;
}
function obstacleBlocks(o,mode) {
  if(o.active===false)return false;
  if((o.kind==="door"||o.kind==="gate")&&o.open)return false;
  return mode==="sight"?o.blocksSight:o.blocksMovement;
}
function blockedByGeometry(a,b,obstacles,mode="movement") {
  return obstacles.some(o => obstacleBlocks(o,mode) && segmentIntersectsRect(a,b,o));
}
function containsPoint(p,o) {
  return p.x>=o.x&&p.x<=o.x+o.width&&p.z>=o.z&&p.z<=o.z+o.depth;
}
function safeFlankPoint(points,width,height,isReachable) {
  return points.filter(p=>p.x>=0&&p.z>=0&&p.x<=width&&p.z<=height&&isReachable(p))
    .sort((a,b)=>a.x-b.x||a.z-b.z)[0]??null;
}
class MinPriorityQueue {
  constructor(){this.items=[];}
  get size(){return this.items.length;}
  push(item){
    const items=this.items;let index=items.length;items.push(item);
    while(index>0){const parent=(index-1)>>1;if(items[parent].score<=item.score)break;items[index]=items[parent];index=parent;}
    items[index]=item;
  }
  pop(){
    const items=this.items;if(!items.length)return null;
    const first=items[0],last=items.pop();
    if(items.length){let index=0;while(true){const left=index*2+1,right=left+1;if(left>=items.length)break;let child=right<items.length&&items[right].score<items[left].score?right:left;if(items[child].score>=last.score)break;items[index]=items[child];index=child;}items[index]=last;}
    return first;
  }
}
const CAPTAIN_ROLE_PRIORITY=Object.freeze({support:0,anchor:1,entry:2,scout:3,rifle:4});
export function captainObedienceProbability(roundNumber) {
  if(!Number.isInteger(roundNumber)||roundNumber<1)throw new RangeError("roundNumber must be a positive integer");
  if(roundNumber<=100)return 1;
  if(roundNumber<=200)return .9;
  if(roundNumber<=300)return .85;
  if(roundNumber<=400)return .70;
  if(roundNumber<=500)return .62;
  return .62-.12*clamp((roundNumber-500)/500,0,1);
}
function profileExperience(profile) {
  if(!profile||typeof profile!=="object")return 0;
  const samples=Math.max(0,Number(profile.samples)||0);
  const actionSamples=Object.values(profile.actions??{}).reduce((sum,item)=>sum+Math.max(0,Number(item?.samples)||0),0);
  const lessonSamples=Object.values(profile.decisionMemory?.lessons??{}).reduce((sum,item)=>sum+Math.max(0,Number(item?.count)||0),0);
  return samples+actionSamples+lessonSamples;
}
function prepareCaptainRoster(agentInputs,learningState,enabled=true) {
  if(!enabled)return{captainIds:{},learningState};
  const source=learningState?.agents??{},teams=[...new Set(agentInputs.map(agent=>String(agent.team)))],captainIds={};
  for(const team of teams){
    const members=agentInputs.filter(agent=>String(agent.team)===team);
    const savedId=learningState?.captainIds?.[team];
    const saved=members.find(agent=>String(agent.id)===String(savedId));
    const ranked=members.slice().sort((a,b)=>{
      const score=agent=>{const personal=profileExperience(source["agent:"+String(agent.id)]);return personal||profileExperience(source["team:"+team+":role:"+String(agent.role??"rifle")]);};
      return score(b)-score(a)||(CAPTAIN_ROLE_PRIORITY[a.role??"rifle"]??9)-(CAPTAIN_ROLE_PRIORITY[b.role??"rifle"]??9)||String(a.id).localeCompare(String(b.id));
    });
    captainIds[team]=String((saved??ranked[0]).id);
  }
  const prepared=learningState?clone(learningState):{schema:LEARNING_SCHEMA,agents:{}};
  prepared.schema=prepared.schema??LEARNING_SCHEMA;
  prepared.agents=prepared.agents&&typeof prepared.agents==="object"?prepared.agents:{};
  if(!learningState?.captainInitialized){
    const experienced={};
    for(const [team,captainId] of Object.entries(captainIds)){
      const agent=agentInputs.find(item=>String(item.id)===captainId&&String(item.team)===team);
      if(!agent)continue;
      const personal=source["agent:"+captainId],legacy=source["team:"+team+":role:"+String(agent.role??"rifle")],profile=personal??legacy;
      if(profile&&profileExperience(profile)>0)experienced["agent:"+captainId]=clone(profile);
    }
    prepared.agents=experienced;
  }
  prepared.captainIds={...captainIds};
  prepared.captainInitialized=true;
  return{captainIds,learningState:prepared};
}
function normalizeAgent(input) {
  const id=idOf(input.id),team=idOf(input.team),position=validatePoint(input.position,"agent position");
  const sightRadius=input.sightRadius??18,speed=input.speed??3,role=input.role??"rifle",weapon=input.weapon??(role==="scout"?"smg":"rifle"),flashlightInput=input.flashlight??{},flashlight={equipped:flashlightInput.equipped??input.flashlightEquipped??false,enabled:flashlightInput.enabled??input.flashlightEnabled??false,range:flashlightInput.range??28,coneAngle:flashlightInput.coneAngle??Math.PI/10},facingAngle=input.facingAngle??(team==="CT"?Math.PI:0);
  const profile=WEAPONS[weapon],maxHealth=input.maxHealth??100,health=input.health??maxHealth,ammo=input.ammo??profile?.magazine,ordnance={he:input.ordnance?.he??1,smoke:input.ordnance?.smoke??1,flash:input.ordnance?.flash??1,incendiary:input.ordnance?.incendiary??1};
  if(!finite(sightRadius)||sightRadius<=0||!finite(speed)||speed<0)throw new RangeError("agent sightRadius and speed are invalid");
  if(!["rifle","entry","support","anchor","scout"].includes(role))throw new RangeError("unsupported agent role: "+role);
  if(!profile)throw new RangeError("unsupported weapon: "+weapon);
  if(!finite(maxHealth)||maxHealth<=0||!finite(health)||health<0||health>maxHealth||!Number.isInteger(ammo)||ammo<0||ammo>profile.magazine)throw new RangeError("agent health or ammunition is invalid");
  if(typeof flashlight.equipped!=="boolean"||typeof flashlight.enabled!=="boolean"||!finite(flashlight.range)||flashlight.range<=0||!finite(flashlight.coneAngle)||flashlight.coneAngle<=0||flashlight.coneAngle>Math.PI||!finite(facingAngle))throw new RangeError("agent flashlight or facing configuration is invalid");
  if(flashlight.enabled&&!flashlight.equipped)throw new RangeError("flashlight cannot be enabled when not equipped");
  if(Object.values(ordnance).some(value=>!Number.isInteger(value)||value<0||value>5))throw new RangeError("agent ordnance inventory must contain integer counts from 0 to 5");
  return {id,team,position,spawnPosition:{...position},sightRadius,speed,flashlight,facingAngle,ordnance,spawnOrdnance:{...ordnance},flashRemaining:0,alive:input.alive!==false&&health>0,role,weapon,health,maxHealth,ammo,fireCooldown:0,reloadRemaining:0,suppression:0,lastAction:"spawn",lastIntentId:null,knownThreats:[],observedAt:0,goal:null,route:[],searchTarget:null,searchCycle:0,captain:false,captainOrderKey:null,captainOrderAccepted:false,captainOrderResponseKey:null,captainOrderIssuedKey:null};
}

export class TacticalSandbox {
  constructor({seed=1,width=100,height=70,agents=[],obstacles=[],objectives=[],eventInterval=12,autoEvents=false,roundMode="none",roundOptions={},learningState=null,learningConfig={},strategyMemory=null,autoRestartRounds=true,roundDurationSeconds=3600,roundIntermissionSeconds=2.5,roundVictoryBannerSeconds=0,decisionIntervalSeconds=.1,perceptionIntervalSeconds=.1}={}) {
    if(!finite(width)||!finite(height)||width<=0||height<=0)throw new RangeError("world dimensions must be positive");
    if(!finite(eventInterval)||eventInterval<=0)throw new RangeError("eventInterval must be positive");
    if(!finite(roundDurationSeconds)||roundDurationSeconds<=0)throw new RangeError("roundDurationSeconds must be positive");
    if(!finite(roundIntermissionSeconds)||roundIntermissionSeconds<0)throw new RangeError("roundIntermissionSeconds must be non-negative");
    if(!finite(roundVictoryBannerSeconds)||roundVictoryBannerSeconds<0)throw new RangeError("roundVictoryBannerSeconds must be non-negative");
    if(!finite(decisionIntervalSeconds)||decisionIntervalSeconds<=0||decisionIntervalSeconds>1)throw new RangeError("decisionIntervalSeconds must be in (0, 1]");
    if(!finite(perceptionIntervalSeconds)||perceptionIntervalSeconds<=0||perceptionIntervalSeconds>1)throw new RangeError("perceptionIntervalSeconds must be in (0, 1]");
    // Production sandboxes auto-restart; one-round smoke harnesses opt out explicitly.
    const captainRoster=prepareCaptainRoster(agents,learningState,roundMode==="demolition");this.captainIds={...captainRoster.captainIds};this.captainRelations=learningState?.captainRelations?clone(learningState.captainRelations):{};this.captainInitialized=true;this.seed=seed;this.random=new DeterministicRandom(seed);this.teamStrategyMemory=strategyMemory?clone(strategyMemory):(learningState?.strategyMemory?clone(learningState.strategyMemory):{sites:{},lastSiteId:null,rounds:0});this.roundLearningHistory=Array.isArray(learningState?.roundHistory)?clone(learningState.roundHistory).slice(-100):[];this.roundSequence=0;this.teamScore={T:0,CT:0};this.lastRoundResult=null;this.width=width;this.height=height;this.roundMode=roundMode;this.roundOptions={...roundOptions};this.learningConfig={...learningConfig};this.autoRestartRounds=autoRestartRounds!==false;this.roundDurationSeconds=roundDurationSeconds;this.roundIntermissionSeconds=roundIntermissionSeconds;this.roundVictoryBannerSeconds=roundVictoryBannerSeconds;this.decisionIntervalSeconds=decisionIntervalSeconds;this.perceptionIntervalSeconds=perceptionIntervalSeconds;this.nextPerceptionAt=0;this.lastVisibleByAgent=null;this.nextBombWatchRetryAt=0;this.roundDeadlineAt=null;this.roundVictoryAt=null;this.roundRestartAt=null;
    this.time=0;this.tick=0;this.running=false;this.speed=1;this.eventInterval=eventInterval;this.nextAutoEvent=eventInterval;this.autoEvents=autoEvents;this.navigationRevision=0;this.pathGridCache=new Map();this.geometryCacheRevision=-1;this.cachedGeometry=null;
    this.agents=new Map();this.obstacles=[];this.objectives=[];this.events=[];this.consumedNoise=new Set();this.eventSequence=0;this.evidenceSequence=0;this.listeners=new Set();
    this.runtime=new GameBrainRuntime({seed,learningState:captainRoster.learningState,config:{...SECONDS_CONFIG,decision:{...SECONDS_CONFIG.decision,teamProposalThreshold:0},learning:this.learningConfig}});this.lastStatus=new Map();this.lastGunshot=new Map();this.damagedAt=new Map();this.ordnance=new TacticalOrdnance({friendlyFire:false});this.lastShared=new Map();this.roundExperience=new Map();this.roundCaptainObservations=new Map();this.lastRoundCredit=[];this.creditedReports=new Set();this.creditedSupport=new Set();
    for(const obstacle of obstacles)this.addObstacle(obstacle);
    for(const objective of objectives)this.addObjective(objective);
    for(const agent of agents)this.addAgent(agent);
    this.restoreCaptainRelationships();
    if(this.roundMode==="demolition")this.initializeRound();
    this.emit("sandbox-created",{seed,width,height,agentCount:this.agents.size});
  }
  initializeRound() {
    this.nextBombWatchRetryAt=0;
    const sites=this.objectives.filter(o=>o.id==="A"||o.id==="B");
    if(sites.length!==2)throw new Error("demolition mode requires exactly two sites named A and B");
    for(const site of sites)site.kind="bomb-site";
    const teams=[...new Set([...this.agents.values()].map(a=>a.team))];
    const canonicalSides=teams.includes("T")&&teams.includes("CT");
    const attackingTeam=canonicalSides?"T":(this.roundOptions.attackingTeam??teams[0]);
    const defendingTeam=canonicalSides?"CT":(this.roundOptions.defendingTeam??teams.find(t=>t!==attackingTeam));
    if(!attackingTeam||!defendingTeam||attackingTeam===defendingTeam)throw new Error("demolition mode requires two distinct teams");
    this.coordinator=new TeamTacticalCoordinator({seed:this.seed,attackingTeam,defendingTeam,width:this.width,height:this.height,spacing:this.roundOptions.spacing??7,refreshSeconds:this.roundOptions.refreshSeconds??2.5,strategyMemory:this.teamStrategyMemory});this.coordinator.roundNumber=this.roundSequence;
    this.roundController=new BombRoundController({...this.roundOptions,attackingTeam,defendingTeam});
    const plan=this.coordinator.beginRound([...this.agents.values()],sites,this.time);this.roundSequence=this.coordinator.roundNumber;
    this.applyCaptainRoster();const carrier=plan.assignments.find(a=>a.team===attackingTeam&&a.task==="bomb-carrier");
    if(!carrier)throw new Error("demolition round requires at least one attacker");
    this.roundController.begin({siteId:plan.siteId,carrierId:carrier.agentId,now:this.time});this.roundDeadlineAt=this.time+this.roundDurationSeconds;this.roundVictoryAt=null;this.roundRestartAt=null;this.roundExperience=new Map();this.roundCaptainObservations=new Map();for(const agent of this.agents.values()){agent.captainOrderKey=null;agent.captainOrderAccepted=false;agent.captainOrderResponseKey=null;agent.captainOrderIssuedKey=null;}
    this.emit("round-started",{roundNumber:plan.roundNumber,attackingTeam,defendingTeam,siteId:plan.siteId,carrierId:carrier.agentId});
    this.applyTeamAssignments();
    return this.roundSnapshot();
  }
  beginNextRound() {
    if(this.roundMode!=="demolition"||!this.agents.size)return false;
    for(const agent of this.agents.values()){
      agent.position={...agent.spawnPosition};agent.alive=true;agent.health=agent.maxHealth;agent.ammo=WEAPONS[agent.weapon].magazine;
      agent.fireCooldown=0;agent.reloadRemaining=0;agent.suppression=0;agent.flashRemaining=0;agent.ordnance={...agent.spawnOrdnance};
      agent.lastAction="spawn";agent.lastIntentId=null;agent.lastIntent=null;agent.currentIntent=null;agent.nextDecisionAt=null;agent.lastDecisionAt=null;agent.decisionPhaseOffset=null;agent.goal=null;agent.route=[];agent.navTarget=null;
      agent.navStuckTime=0;agent.navFailureCount=0;agent.navStallReported=false;agent.searchTarget=null;agent.searchCycle=0;agent.arrivedGoal=null;agent.captainOrderKey=null;agent.captainOrderAccepted=false;agent.captainOrderResponseKey=null;agent.captainOrderIssuedKey=null;
      agent.teamTask=null;agent.teamTarget=null;agent.assignedSiteId=null;
      this.runtime.getAgent(agent.id)?.beginEpisode();
    }
    for(const objective of this.objectives){objective.ownerTeam=objective.spawnOwnerTeam;objective.progress={};objective.contested=false;}
    this.ordnance=new TacticalOrdnance({friendlyFire:false});this.lastShared.clear();this.lastStatus.clear();this.lastGunshot.clear();this.damagedAt.clear();
    this.consumedNoise.clear();this.roundExperience=new Map();this.roundCaptainObservations=new Map();this.creditedReports.clear();this.creditedSupport.clear();this.roundDeadlineAt=null;this.roundVictoryAt=null;this.roundRestartAt=null;this.coordinator=null;this.roundController=null;
    this.runtime.communication.queue=[];
    this.initializeRound();
    this.emit("round-reset",{roundNumber:this.roundSequence});
    return true;
  }
  applyTeamAssignments() {
    if(!this.coordinator)return;
    for(const agent of this.agents.values()) {
      const assignment=this.coordinator.get(agent.id);
      if(assignment){agent.teamTask=assignment.task;agent.teamTarget={...assignment.target};agent.assignedSiteId=assignment.siteId;}
      else {agent.teamTask=null;agent.teamTarget=null;agent.assignedSiteId=null;}
    }
  }
  exportStrategyMemory() { return clone(this.teamStrategyMemory); }
  roundSnapshot() {
    return this.roundController?Object.freeze({...this.roundController.snapshot(),assignments:this.coordinator.snapshot().assignments,leaders:this.coordinator.snapshot().leaders,roundNumber:this.coordinator.roundNumber,attackingTeam:this.coordinator.attackingTeam,defendingTeam:this.coordinator.defendingTeam,roundDurationSeconds:this.roundDurationSeconds,roundTimeRemaining:["attack","planting"].includes(this.roundController.phase)&&this.roundDeadlineAt!==null?Math.max(0,this.roundDeadlineAt-this.time):null,obedienceChance:captainObedienceProbability(Math.max(1,this.coordinator.roundNumber))}):null;
  }
  restoreCaptainRelationships() {
    for(const agent of this.agents.values()){
      const captainId=this.captainIds[agent.team];if(!captainId||captainId===agent.id)continue;
      const saved=this.captainRelations[agent.id],brain=this.runtime.getAgent(agent.id),prior=brain?.social.get(captainId);if(!prior)continue;
      if(!saved||saved.captainId!==captainId){
        brain.social.adjust(captainId,"trust",.12);brain.social.adjust(captainId,"authority",.15);brain.social.adjust(captainId,"willingness",.1);brain.social.adjust(captainId,"competence",.05,{task:"general"});
        const initial=brain.social.get(captainId);this.captainRelations[agent.id]={captainId,trust:initial.trust,authority:initial.authority,respect:initial.respect,willingness:initial.willingness,competence:brain.social.competence(captainId,"general")};
        continue;
      }
      for(const dimension of ["trust","authority","respect","willingness"])if(finite(saved[dimension]))brain.social.adjust(captainId,dimension,saved[dimension]-prior[dimension]);
      if(finite(saved.competence))brain.social.adjust(captainId,"competence",saved.competence-brain.social.competence(captainId,"general"),{task:"general"});
    }
  }
  applyCaptainRoster() {
    if(!this.coordinator)return;
    const teams=[...new Set([...this.agents.values()].map(agent=>agent.team))];
    for(const team of teams){
      const previousId=this.captainIds[team]??this.coordinator.getLeader(team),currentLeaderId=this.coordinator.getLeader(team);
      let captain=this.agents.get(String(previousId));
      if(!captain?.alive){
        const candidates=[...this.agents.values()].filter(agent=>agent.alive&&agent.team===team).sort((a,b)=>{
          const experience=agent=>this.runtime.getAgent(agent.id)?.learning.samples??0;
          return experience(b)-experience(a)||(CAPTAIN_ROLE_PRIORITY[a.role]??9)-(CAPTAIN_ROLE_PRIORITY[b.role]??9)||a.id.localeCompare(b.id);
        });
        captain=candidates[0]??null;
        if(captain)this.captainIds[team]=captain.id;
      }
      if(!captain)continue;
      for(const agent of this.agents.values())if(agent.team===team)agent.captain=agent.id===captain.id;
      this.coordinator.leaders.set(team,captain.id);
      if(currentLeaderId!==captain.id){
        this.coordinator.history.push({time:this.time,type:"commander-elected",team,leaderId:captain.id,reason:previousId&&previousId!==captain.id?"captain-succession":"experienced-captain"});
        this.emit("captain-elected",{team,captainId:captain.id,previousCaptainId:currentLeaderId??null,reason:previousId&&previousId!==captain.id?"succession":"experienced-captain"});
      }
    }
    this.restoreCaptainRelationships();
  }
  captainComplianceChance(agent,captain) {
    return captainObedienceProbability(Math.max(1,this.coordinator?.roundNumber??1));
  }
  assignBombWatchPositions(site,force=false) {
    if(!this.coordinator||!site?.position)return[];
    const attackers=[...this.agents.values()].filter(agent=>agent.alive&&agent.team===this.coordinator.attackingTeam);
    if(!attackers.length)return[];
    if(attackers.every(agent=>this.coordinator.get(agent.id)?.watchPosition))return[];
    // If a valid route cannot be found, retry at the coordinator's strategic refresh cadence,
    // never on every 100 ms simulation tick.
    if(!force&&this.time+1e-8<this.nextBombWatchRetryAt)return[];
    this.nextBombWatchRetryAt=this.time+Math.max(.5,this.roundOptions.refreshSeconds??2.5);
    const coverObjects=this.obstacles.filter(obstacle=>obstacle.active!==false&&obstacle.cover>=.25&&obstacleBlocks(obstacle,"movement"));
    const candidates=[];
    for(const radius of [8,10,12,14])for(let index=0;index<24;index++){
      const angle=index*Math.PI/12,position={x:site.position.x+Math.cos(angle)*radius,z:site.position.z+Math.sin(angle)*radius};
      if(position.x<1||position.z<1||position.x>this.width-1||position.z>this.height-1)continue;
      if(this.obstacles.some(obstacle=>obstacleBlocks(obstacle,"movement")&&position.x>=obstacle.x-.8&&position.x<=obstacle.x+obstacle.width+.8&&position.z>=obstacle.z-.8&&position.z<=obstacle.z+obstacle.depth+.8))continue;
      if(blockedByGeometry(position,site.position,this.obstacles,"sight"))continue;
      let cover=null,coverScore=0;
      for(const obstacle of coverObjects){
        const nearestX=clamp(position.x,obstacle.x,obstacle.x+obstacle.width),nearestZ=clamp(position.z,obstacle.z,obstacle.z+obstacle.depth),edgeDistance=distance(position,{x:nearestX,z:nearestZ});
        if(edgeDistance<.8||edgeDistance>4.5)continue;
        const score=obstacle.cover*(1-Math.abs(edgeDistance-2.2)/4.5);
        if(score>coverScore){coverScore=score;cover=obstacle.id;}
      }
      candidates.push({position,coverId:cover,coverScore,score:coverScore*12-Math.abs(radius-10)*.35});
    }
    const selected=[];
    const ordered=attackers.slice().sort((a,b)=>(a.id===this.roundController?.carrierId?-1:0)-(b.id===this.roundController?.carrierId?-1:0)||a.id.localeCompare(b.id));
    for(const agent of ordered){
      const prior=this.coordinator.get(agent.id),available=candidates.filter(candidate=>selected.every(item=>distance(item.position,candidate.position)>=6));
      const ranked=available.map(candidate=>({...candidate,score:candidate.score-distance(agent.position,candidate.position)*.08})).sort((a,b)=>b.score-a.score||a.position.x-b.position.x||a.position.z-b.position.z);
      let choice=null;
      for(const candidate of ranked.slice(0,18)){
        if(this.findPath(agent.position,candidate.position,{riskAgent:agent}).length){choice={...candidate,lineOfSight:true};break;}
      }
      if(!choice){
        const fallback=[];
        for(const radius of [8,10,12,14,16,18])for(let index=0;index<24;index++){
          const angle=index*Math.PI/12,position={x:site.position.x+Math.cos(angle)*radius,z:site.position.z+Math.sin(angle)*radius};
          if(position.x<1||position.z<1||position.x>this.width-1||position.z>this.height-1)continue;
          if(this.obstacles.some(obstacle=>obstacleBlocks(obstacle,"movement")&&position.x>=obstacle.x-.8&&position.x<=obstacle.x+obstacle.width+.8&&position.z>=obstacle.z-.8&&position.z<=obstacle.z+obstacle.depth+.8))continue;
          if(selected.some(item=>distance(item.position,position)<6))continue;
          if(this.findPath(agent.position,position,{riskAgent:agent}).length)fallback.push({position,coverId:null,coverScore:0,score:-Math.abs(radius-10)-distance(agent.position,position)*.08,lineOfSight:!blockedByGeometry(position,site.position,this.obstacles,"sight")});
        }
        fallback.sort((a,b)=>b.score-a.score);choice=fallback[0]??null;
      }
      if(!choice)continue;
      selected.push(choice);
      const carrier=agent.id===this.roundController?.carrierId;
      this.coordinator.assignments.set(agent.id,{...(prior??{agentId:agent.id,team:agent.team,siteId:String(site.id)}),task:carrier?"bomb-overwatch":(selected.length===2?"bomb-guard-cover":selected.length===3?"bomb-guard-flank":"bomb-guard-reserve"),target:{...choice.position},updatedAt:this.time,watchPosition:true,coverId:choice.coverId,lineOfSight:choice.lineOfSight!==false});
      if(!prior?.target||distance(prior.target,choice.position)>.75)this.emit("bomb-overwatch-position-selected",{agentId:agent.id,siteId:String(site.id),position:choice.position,coverId:choice.coverId,distance:distance(choice.position,site.position),lineOfSight:choice.lineOfSight!==false});
    }
    return selected;
  }
  evaluateCaptainLeadership(round) {
    if(!round?.winner||!this.coordinator)return[];
    const evaluations=[];
    const meanReward=actions=>{
      const entries=[...(actions?.values()??[])].filter(item=>item.rewardSamples>0);
      if(!entries.length)return null;
      const samples=entries.reduce((sum,item)=>sum+item.rewardSamples,0);
      return entries.reduce((sum,item)=>sum+item.rewardTotal,0)/Math.max(1,samples);
    };
    for(const team of [this.coordinator.attackingTeam,this.coordinator.defendingTeam]){
      const captainId=this.captainIds[team],captain=this.agents.get(String(captainId));if(!captain)continue;
      const captainOutcome=meanReward(this.roundExperience.get(captain.id));
      const teamOutcome=round.winner===team?1:-1;
      for(const agent of this.agents.values()){
        if(agent.team!==team||agent.id===captain.id)continue;
        const brain=this.runtime.getAgent(agent.id),individualOutcome=meanReward(this.roundExperience.get(agent.id));
        const score=clamp(teamOutcome*.55+(captainOutcome??teamOutcome)*.3+(individualOutcome??teamOutcome)*.15,-1,1);
        const delta=score*.06;
        brain.social.adjust(captain.id,"trust",delta*.9);
        brain.social.adjust(captain.id,"authority",delta*.7);
        brain.social.adjust(captain.id,"respect",delta);
        brain.social.adjust(captain.id,"willingness",delta*.65);
        brain.social.adjust(captain.id,"competence",delta*.8,{task:"general"});
        const relation=brain.social.get(captain.id),observation=this.roundCaptainObservations.get(agent.id)??{orders:0,followed:0,adapted:0,declined:0};
        const saved={captainId:captain.id,trust:relation.trust,authority:relation.authority,respect:relation.respect,willingness:relation.willingness,competence:brain.social.competence(captain.id,"general")};
        this.captainRelations[agent.id]=saved;
        const evaluation={agentId:agent.id,captainId:captain.id,team,roundNumber:this.coordinator.roundNumber,score:Number(score.toFixed(4)),teamOutcome,captainOutcome,individualOutcome,orders:observation.orders,followed:observation.followed,adapted:observation.adapted,declined:observation.declined,relation:saved};
        evaluations.push(evaluation);this.emit("captain-evaluated",evaluation);
      }
    }
    return evaluations;
  }
  refreshTeamAssignments(force=false) {
    if(!this.coordinator)return;
    this.coordinator.electLeaders([...this.agents.values()],this.time);this.applyCaptainRoster();
    const sites=this.objectives.filter(o=>o.id==="A"||o.id==="B"),round=this.roundController;
    if(round&&["planted","defusing"].includes(round.phase)) {
      const informed=[...this.agents.values()].filter(a=>{if(!a.alive||a.team!==this.coordinator.defendingTeam)return false;const belief=this.runtime.getAgent(a.id).belief("bomb","bomb-planted-at-site");return Boolean(belief?.position&&belief.confidence>=.5&&this.time-belief.observedAt<=Math.max(30,round.remaining??40));}).map(a=>a.id);
      const currentDefuser=[...this.agents.values()].find(a=>a.alive&&informed.includes(a.id)&&this.coordinator.get(a.id)?.task==="defuser");
      const needsAssignment=informed.length>0&&(!currentDefuser||informed.some(agentId=>!["defuser","defuse-cover","retake-flank","reserve-retake"].includes(this.coordinator.get(agentId)?.task)));
      const site=this.objectives.find(o=>o.id===round.siteId);
      // Do not repeatedly reset attacker watch assignments while CT has not discovered
      // the bomb. A defuser is assigned only after at least one CT has reliable knowledge.
      if((force&&informed.length>0)||needsAssignment)this.coordinator.assignPostPlant([...this.agents.values()],site,this.time,informed);
    } else if(round&&["attack","planting"].includes(round.phase)) {
      const defenders=[...this.agents.values()].filter(agent=>agent.alive&&agent.team===this.coordinator.defendingTeam);
      const contacts=defenders.flatMap(observer=>this.runtime.getAgent(observer.id).memory.recent(this.time,{kind:"visual-contact",minConfidence:.65})
        .filter(evidence=>evidence.subjectId&&evidence.position&&this.time-evidence.observedAt<=4)
        .map(evidence=>({...evidence,observerId:observer.id})))
        .sort((a,b)=>b.observedAt-a.observedAt||b.confidence-a.confidence||String(a.observerId).localeCompare(String(b.observerId)));
      const contact=contacts.find(evidence=>sites.some(site=>distance(evidence.position,site.position)<=Math.max(14,this.coordinator.spacing*3)));
      if(contact){
        const contactSite=[...sites].sort((a,b)=>distance(contact.position,a.position)-distance(contact.position,b.position))[0];
        const radius=Math.max(14,this.coordinator.spacing*3);
        const informed=defenders.filter(agent=>this.runtime.getAgent(agent.id).memory.recent(this.time,{kind:"visual-contact",minConfidence:.65})
          .some(evidence=>evidence.subjectId===contact.subjectId&&this.time-evidence.observedAt<=4));
        const responders=informed.filter(agent=>this.coordinator.get(agent.id)?.siteId===contactSite.id||distance(agent.position,contactSite.position)<=radius*.75).map(agent=>agent.id);
        if(!responders.includes(contact.observerId))responders.push(contact.observerId);
        const previousContact=this.coordinator.contactId,previousRefresh=this.coordinator.nextRefresh;
        this.coordinator.assignContact([...this.agents.values()],{id:contact.subjectId,team:this.coordinator.defendingTeam,position:contact.position,siteId:contactSite.id,sitePosition:contactSite.position},this.time,force,responders);
        if(this.coordinator.contactId!==previousContact||this.coordinator.nextRefresh!==previousRefresh)
          this.emit("defensive-contact-coordinated",{team:this.coordinator.defendingTeam,contactId:contact.subjectId,observerId:contact.observerId,siteId:contactSite.id,responders:responders.length});
      }else this.coordinator.assign([...this.agents.values()],sites,this.time,force);
    } else this.coordinator.assign([...this.agents.values()],sites,this.time,force);
    this.applyTeamAssignments();
    if(round&&["planted","defusing"].includes(round.phase)){this.assignBombWatchPositions(this.objectives.find(o=>o.id===round.siteId),force);this.applyTeamAssignments();}
    if(round&&["attack","planting"].includes(round.phase)) {
      const carrier=this.agents.get(round.carrierId),site=this.objectives.find(o=>o.id===round.siteId);
      if(!carrier?.alive) {
        const replacement=[...this.agents.values()].filter(a=>a.alive&&a.team===this.coordinator.attackingTeam).sort((a,b)=>distance(a.position,site.position)-distance(b.position,site.position))[0];
        if(replacement){const previousCarrierId=round.carrierId;round.transferCarrier(replacement.id,{now:this.time,reason:"carrier-eliminated-succession"});this.coordinator.assign([...this.agents.values()],sites,this.time,true);this.applyTeamAssignments();this.emit("bomb-carrier-transferred",{agentId:replacement.id,previousCarrierId,reason:"carrier-eliminated-succession"});}
      } else if(round.phase==="attack"&&(round.voluntaryCarrierTransferCount??0)<1&&distance(carrier.position,site.position)>12) {
        const carrierHealth=carrier.health/Math.max(1,carrier.maxHealth),recentDamage=this.time-(this.damagedAt.get(carrier.id)??-Infinity)<=2.5;
        const underPressure=carrierHealth<=.3||recentDamage;
        if(underPressure){
          const replacement=[...this.agents.values()].filter(a=>a.alive&&a.team===this.coordinator.attackingTeam&&a.id!==carrier.id)
            .filter(a=>distance(a.position,carrier.position)<=7&&a.health/Math.max(1,a.maxHealth)>=carrierHealth+.2)
            .filter(a=>this.time-(this.damagedAt.get(a.id)??-Infinity)>3)
            .filter(a=>distance(a.position,site.position)<=distance(carrier.position,site.position)+6)
            .sort((a,b)=>distance(a.position,site.position)-distance(b.position,site.position))[0];
          if(replacement){const previousCarrierId=carrier.id;round.transferCarrier(replacement.id,{now:this.time,reason:carrierHealth<=.3?"carrier-critical-health":"carrier-under-fire-safer-teammate"});this.coordinator.assign([...this.agents.values()],sites,this.time,true);this.applyTeamAssignments();this.emit("bomb-carrier-transferred",{agentId:replacement.id,previousCarrierId,reason:round.history.at(-1)?.data?.reason??"tactical-handoff"});}
        }
      }
    }
  }
  addAgent(input) {
    const agent=normalizeAgent(input);if(agent.position.x<0||agent.position.z<0||agent.position.x>this.width||agent.position.z>this.height)throw new RangeError("agent position is outside world bounds");if(this.agents.has(agent.id))throw new Error("duplicate sandbox agent: "+agent.id);
    agent.captain=this.captainIds[agent.team]===agent.id;const registration={id:agent.id,team:agent.team,learningId:"agent:"+agent.id,...(this.roundMode==="demolition"?{}:{legacyLearningId:"team:"+agent.team+":role:"+agent.role})};const brain=this.runtime.registerAgent(registration);brain.config.decision.teamProposalThreshold=0;brain.beginEpisode();this.agents.set(agent.id,agent);
    this.emit("agent-added",{agentId:agent.id,team:agent.team,position:agent.position});return this.getAgent(agent.id);
  }
  addObstacle(input) {
    const id=idOf(input.id),x=Number(input.x),z=Number(input.z),width=Number(input.width),depth=Number(input.depth);
    if(this.obstacles.some(o=>o.id===id))throw new Error("duplicate obstacle: "+id);
    if(![x,z,width,depth].every(finite)||width<=0||depth<=0||x<0||z<0||x+width>this.width||z+depth>this.height)throw new RangeError("obstacle is outside world bounds or invalid");
    const kind=input.kind??"building";
    if(typeof kind!=="string")throw new TypeError("obstacle kind must be a string");
    const defaults={
      building:{blocksMovement:true,blocksSight:true,movementCost:1,cover:0},
      wall:{blocksMovement:true,blocksSight:true,movementCost:1,cover:0},
      cover:{blocksMovement:true,blocksSight:true,movementCost:1,cover:.65},
      barrier:{blocksMovement:true,blocksSight:true,movementCost:1,cover:.35},
      door:{blocksMovement:true,blocksSight:true,movementCost:1,cover:0},
      gate:{blocksMovement:true,blocksSight:true,movementCost:1,cover:0},
      water:{blocksMovement:false,blocksSight:false,movementCost:1.8,cover:0},
      elevation:{blocksMovement:false,blocksSight:false,movementCost:1,cover:0},
      darkness:{blocksMovement:false,blocksSight:false,movementCost:1,cover:0},
      container:{blocksMovement:true,blocksSight:true,movementCost:1,cover:.8},crate:{blocksMovement:true,blocksSight:true,movementCost:1,cover:.55},
      vehicle:{blocksMovement:true,blocksSight:true,movementCost:1,cover:.9},pillar:{blocksMovement:true,blocksSight:true,movementCost:1,cover:.7},
      rubble:{blocksMovement:false,blocksSight:true,movementCost:1.75,cover:.45}
    };
    if(!defaults[kind])throw new RangeError("unsupported obstacle kind: "+kind);
    const base=defaults[kind],movementCost=input.movementCost??base.movementCost,cover=input.cover??base.cover;
    if(!finite(movementCost)||movementCost<1||!finite(cover)||cover<0||cover>1)throw new RangeError("obstacle movementCost or cover is invalid");
    const o={id,x,z,width,depth,kind,active:input.active!==false,open:input.open===true,
      blocksMovement:input.blocksMovement??base.blocksMovement,blocksSight:input.blocksSight??base.blocksSight,
      movementCost,cover,elevation:input.elevation??(kind==="elevation"?2:0)};
    if(!finite(o.elevation)||o.elevation<0)throw new RangeError("obstacle elevation must be non-negative");
    if(typeof o.blocksMovement!=="boolean"||typeof o.blocksSight!=="boolean")throw new TypeError("obstacle blocking flags must be boolean");
    this.obstacles.push(o);this.navigationRevision++;return clone(o);
  }
  addObjective(input) {
    const position=validatePoint(input.position,"objective position"),captureRadius=input.captureRadius??5,captureTime=input.captureTime??4;
    if(position.x<0||position.z<0||position.x>this.width||position.z>this.height)throw new RangeError("objective position is outside world bounds");
    if(!finite(captureRadius)||captureRadius<=0||!finite(captureTime)||captureTime<=0)throw new RangeError("objective capture radius and time must be positive");
    const objective={id:idOf(input.id),position,kind:input.kind??"control-point",captureRadius,captureTime,ownerTeam:input.ownerTeam??null,spawnOwnerTeam:input.ownerTeam??null,progress:{},contested:false};
    if(objective.ownerTeam!==null)idOf(objective.ownerTeam);
    if(this.objectives.some(o=>o.id===objective.id))throw new Error("duplicate objective: "+objective.id);
    this.objectives.push(objective);return clone(objective);
  }
  setAgentPosition(agentId,position,{updateSpawn=true}={}) {
    const agent=this.agents.get(idOf(agentId)),p=validatePoint(position,"agent position");
    if(!agent)throw new RangeError("unknown agent: "+agentId);
    if(p.x<0||p.z<0||p.x>this.width||p.z>this.height)throw new RangeError("agent position is outside world bounds");
    if(this.obstacles.some(o=>obstacleBlocks(o,"movement")&&containsPoint(p,o)))throw new RangeError("agent position is inside blocking geometry");
    agent.position=p;if(updateSpawn)agent.spawnPosition={...p};agent.route=[];agent.navTarget=null;agent.navPathUpdatedAt=-Infinity;
    this.emit("agent-moved",{agentId:agent.id,position:p,updateSpawn});return this.getAgent(agent.id);
  }
  removeObstacle(obstacleId) {
    const index=this.obstacles.findIndex(o=>o.id===idOf(obstacleId));
    if(index<0)throw new RangeError("unknown obstacle: "+obstacleId);
    const [removed]=this.obstacles.splice(index,1);this.navigationRevision++;this.emit("obstacle-removed",{obstacleId:removed.id});return clone(removed);
  }
  removeObjective(objectiveId) {
    const index=this.objectives.findIndex(o=>o.id===idOf(objectiveId));
    if(index<0)throw new RangeError("unknown objective: "+objectiveId);
    const [removed]=this.objectives.splice(index,1);this.emit("objective-removed",{objectiveId:removed.id});return clone(removed);
  }
  subscribe(listener) { if(typeof listener!=="function")throw new TypeError("listener must be a function");this.listeners.add(listener);return()=>this.listeners.delete(listener); }
  emit(type,data={}) {
    const event=Object.freeze({id:"sim-event:"+(++this.eventSequence),time:this.time,tick:this.tick,type,data:clone(data)});
    this.events.push(event);if(this.events.length>1000)this.events.shift();
    for(const listener of this.listeners)listener(event);return event;
  }
  start(){this.running=true;this.emit("simulation-started");return this.snapshot();}
  pause(){this.running=false;this.emit("simulation-paused");return this.snapshot();}
  reset({keepAgents=true}={}) {
    this.running=false;this.time=0;this.tick=0;this.roundDeadlineAt=null;this.roundVictoryAt=null;this.roundRestartAt=null;this.nextAutoEvent=this.eventInterval;this.events=[];this.consumedNoise.clear();this.eventSequence=0;this.evidenceSequence=0;
    for(const a of this.agents.values()){a.position={...a.spawnPosition};a.alive=true;a.health=a.maxHealth;a.ammo=WEAPONS[a.weapon].magazine;a.fireCooldown=0;a.reloadRemaining=0;a.suppression=0;a.flashRemaining=0;a.ordnance={...a.spawnOrdnance};a.lastAction="spawn";a.lastIntentId=null;a.lastIntent=null;a.currentIntent=null;a.nextDecisionAt=null;a.lastDecisionAt=null;a.decisionPhaseOffset=null;a.knownThreats=[];a.goal=null;a.route=[];a.navTarget=null;a.navStuckTime=0;a.navFailureCount=0;a.navStallReported=false;a.searchTarget=null;a.searchCycle=0;a.arrivedGoal=null;}
    for(const objective of this.objectives){objective.ownerTeam=objective.spawnOwnerTeam;objective.progress={};objective.contested=false;}
    this.roundController=null;this.coordinator=null;this.roundRestartAt=null;this.ordnance=new TacticalOrdnance({friendlyFire:false});
    const learningState=this.exportLearningState();this.runtime=new GameBrainRuntime({seed:this.seed,learningState,config:{...SECONDS_CONFIG,decision:{...SECONDS_CONFIG.decision,teamProposalThreshold:0},learning:this.learningConfig}});this.lastShared=new Map();this.lastStatus=new Map();this.lastGunshot=new Map();this.damagedAt=new Map();for(const a of this.agents.values()){const registration={id:a.id,team:a.team,learningId:"agent:"+a.id,...(this.roundMode==="demolition"?{}:{legacyLearningId:"team:"+a.team+":role:"+a.role})};const brain=this.runtime.registerAgent(registration);brain.config.decision.teamProposalThreshold=0;brain.beginEpisode();}this.restoreCaptainRelationships();
    if(!keepAgents){this.agents.clear();this.runtime=new GameBrainRuntime({seed:this.seed,learningState,config:{...SECONDS_CONFIG,learning:this.learningConfig}});}
    if(this.roundMode==="demolition"&&this.agents.size)this.initializeRound();
    this.emit("simulation-reset");return this.snapshot();
  }
  setSpeed(value){if(!finite(value)||value<0.1||value>16)throw new RangeError("speed must be between 0.1 and 16");this.speed=value;this.emit("speed-changed",{speed:value});return value;}
  trigger(type,payload={}) {
    if(type==="enemy-spawn"||type==="agent-spawn") {
      const agent={...payload,alive:true};const added=this.addAgent(agent);this.emit("trigger:enemy-spawn",{agentId:added.id,team:added.team,position:added.position});return added;
    }
    if(type==="noise"||type==="sound-event") {
      const soundType=type==="noise"?"unknown":String(payload.soundType??"");
      const profiles={unknown:{radius:20,confidence:.45,claim:"possible-enemy-nearby"},footsteps:{radius:15,confidence:.48,claim:"possible-movement-nearby"},gunshot:{radius:34,confidence:.72,claim:"possible-combat-nearby"},reload:{radius:9,confidence:.4,claim:"possible-weapon-handling-nearby"},plant:{radius:18,confidence:.68,claim:"possible-objective-interaction-nearby"},defuse:{radius:16,confidence:.7,claim:"possible-objective-interaction-nearby"},explosion:{radius:42,confidence:.9,claim:"explosion-heard"},door:{radius:11,confidence:.42,claim:"possible-door-interaction-nearby"}};
      const profile=profiles[soundType];if(!profile)throw new RangeError("unsupported sound event type");
      const position=validatePoint(payload.position,"sound position"),radius=payload.radius??profile.radius;
      if(position.x<0||position.z<0||position.x>this.width||position.z>this.height)throw new RangeError("sound position is outside world bounds");
      if(!finite(radius)||radius<=0)throw new RangeError("sound radius must be positive");
      this.emit("noise-heard",{position,radius,soundType,confidence:profile.confidence,claim:profile.claim,sourceId:type==="noise"?(payload.sourceId??"unknown-noise"):"sound:"+soundType});return true;
    }
    if(type==="block-obstacle") {
      const obstacle=this.obstacles.find(o=>o.id===idOf(payload.obstacleId));if(!obstacle)throw new RangeError("unknown obstacle");
      obstacle.active=true;this.navigationRevision++;this.emit("obstacle-blocked",{obstacleId:obstacle.id});return true;
    }
    if(type==="unblock-obstacle") {
      const obstacle=this.obstacles.find(o=>o.id===idOf(payload.obstacleId));if(!obstacle)throw new RangeError("unknown obstacle");
      obstacle.active=false;this.navigationRevision++;this.emit("obstacle-cleared",{obstacleId:obstacle.id});return true;
    }
    if(type==="open-obstacle"||type==="close-obstacle") {
      const obstacle=this.obstacles.find(o=>o.id===idOf(payload.obstacleId));if(!obstacle)throw new RangeError("unknown obstacle");
      if(obstacle.kind!=="door"&&obstacle.kind!=="gate")throw new RangeError("only doors and gates can be opened or closed");
      obstacle.open=type==="open-obstacle";this.navigationRevision++;this.emit(obstacle.open?"obstacle-opened":"obstacle-closed",{obstacleId:obstacle.id});return true;
    }
    if(type==="remove-agent") {
      const agent=this.agents.get(idOf(payload.agentId));if(!agent)throw new RangeError("unknown agent");
      if(this.roundController?.phase==="planting"&&agent.id===this.roundController.carrierId&&this.roundController.cancelPlant("carrier-removed"))this.emit("plant-cancelled",{agentId:agent.id,reason:"carrier-removed"});
      if(this.roundController?.phase==="defusing"&&agent.id===this.roundController.defuserId&&this.roundController.cancelDefuse("defuser-removed"))this.emit("defuse-cancelled",{agentId:agent.id,reason:"defuser-removed"});
      agent.alive=false;if(this.coordinator)this.refreshTeamAssignments(true);this.emit("agent-disabled",{agentId:agent.id});return true;
    }
    throw new RangeError("unknown sandbox trigger: "+type);
  }
  findPath(start,target,{cellSize=2.5,clearance=.45,riskAgent=null}={}) {
    validatePoint(start,"path start");validatePoint(target,"path target");
    if(!finite(cellSize)||cellSize<.5||cellSize>10||!finite(clearance)||clearance<0)throw new RangeError("pathfinding cellSize or clearance is invalid");
    const threats=[];
    if(riskAgent) {
      const brain=this.runtime.getAgent(riskAgent.id);
      for(const enemy of this.agents.values())if(enemy.alive&&enemy.team!==riskAgent.team) {
        const visible=this.visible(riskAgent,enemy),belief=brain?.belief(enemy.id,"enemy-visible")??brain?.belief(enemy.id,"ally-reported-enemy");
        const position=visible?enemy.position:belief&&this.time-belief.observedAt<=12?belief.position:null;
        // An unseen or remembered opponent's loadout is unknown, so a generic range is assumed.
        if(position)threats.push({position,range:28,weight:visible?1:.55});
      }
    }
    const riskAt=p=>{let sum=0;for(const threat of threats)sum+=Math.max(0,1-distance(p,threat.position)/threat.range)*threat.weight;return sum;};
    const bombRunner=Boolean(riskAgent&&this.roundController&&["planted","defusing"].includes(this.roundController.phase)&&this.coordinator?.get(riskAgent.id)?.task==="defuser"),riskScale=bombRunner?5.6:2.4;
    const coverObstacles=this.obstacles.filter(o=>o.active&&o.cover>0);
    const coverAt=p=>{let best=0;for(const o of coverObstacles){const dx=Math.max(o.x-p.x,0,p.x-(o.x+o.width)),dz=Math.max(o.z-p.z,0,p.z-(o.z+o.depth)),d=Math.hypot(dx,dz);if(d<5)best=Math.max(best,o.cover*(1-d/5));}return best;};
    const activeHazards=this.ordnance.effects.filter(e=>e.type==="incendiary"&&e.expiresAt>this.time);
    const hazardAt=p=>{let sum=0;for(const effect of activeHazards)sum+=Math.max(0,1-distance(p,effect.position)/effect.radius);return sum;};
    const directHazard=Array.from({length:Math.max(2,Math.ceil(distance(start,target)/2))},(_,i)=>hazardAt({x:start.x+(target.x-start.x)*i/Math.max(1,Math.ceil(distance(start,target)/2)-1),z:start.z+(target.z-start.z)*i/Math.max(1,Math.ceil(distance(start,target)/2)-1)})).reduce((a,b)=>a+b,0)/Math.max(2,Math.ceil(distance(start,target)/2));
    const directRisk=riskAgent?Array.from({length:Math.max(2,Math.ceil(distance(start,target)/2))},(_,i)=>riskAt({x:start.x+(target.x-start.x)*i/Math.max(1,Math.ceil(distance(start,target)/2)-1),z:start.z+(target.z-start.z)*i/Math.max(1,Math.ceil(distance(start,target)/2)-1)})).reduce((a,b)=>a+b,0)/Math.max(2,Math.ceil(distance(start,target)/2)):0;
    const inside=p=>p.x>=0&&p.z>=0&&p.x<=this.width&&p.z<=this.height;
    if(!inside(start)||!inside(target))return [];
    if(!blockedByGeometry(start,target,this.obstacles,"movement")&&directRisk<.08&&directHazard<.02)return [{x:target.x,z:target.z}];
    const cols=Math.ceil(this.width/cellSize),rows=Math.ceil(this.height/cellSize);
    const index=(x,z)=>z*cols+x,coords=i=>({x:i%cols,z:Math.floor(i/cols)});
    const center=(x,z)=>({x:Math.min(this.width,(x+.5)*cellSize),z:Math.min(this.height,(z+.5)*cellSize)});
    const gridKey=this.navigationRevision+":"+cellSize+":"+clearance;
    let blockedGrid=this.pathGridCache.get(gridKey);
    if(!blockedGrid){
      blockedGrid=new Uint8Array(cols*rows);
      const blockers=this.obstacles.filter(o=>obstacleBlocks(o,"movement"));
      for(let z=0;z<rows;z++)for(let x=0;x<cols;x++){
        const p=center(x,z);
        if(blockers.some(o=>p.x>=o.x-clearance&&p.x<=o.x+o.width+clearance&&p.z>=o.z-clearance&&p.z<=o.z+o.depth+clearance))blockedGrid[z*cols+x]=1;
      }
      this.pathGridCache.set(gridKey,blockedGrid);
      if(this.pathGridCache.size>6){const oldest=this.pathGridCache.keys().next().value;if(oldest!==gridKey)this.pathGridCache.delete(oldest);}
    }
    const blocked=(x,z)=>x<0||z<0||x>=cols||z>=rows||blockedGrid[index(x,z)]===1;
    const cell=p=>({x:Math.min(cols-1,Math.floor(p.x/cellSize)),z:Math.min(rows-1,Math.floor(p.z/cellSize))});
    const from=cell(start),to=cell(target);
    if(blocked(from.x,from.z)||blocked(to.x,to.z))return [];
    const startId=index(from.x,from.z),goalId=index(to.x,to.z);
    if(startId===goalId)return [{x:target.x,z:target.z}];
    const open=new Set([startId]),came=new Map(),g=new Map([[startId,0]]),fScore=new Map([[startId,Math.hypot(to.x-from.x,to.z-from.z)]]),queue=new MinPriorityQueue();
    const baseDirs=[[-1,0,1],[1,0,1],[0,-1,1],[0,1,1],[-1,-1,Math.SQRT2],[1,-1,Math.SQRT2],[-1,1,Math.SQRT2],[1,1,Math.SQRT2]],salt=stableHash(`${this.seed}:${riskAgent?.id??"world"}:${target.x.toFixed(2)}:${target.z.toFixed(2)}:${cellSize}`),rotation=salt%baseDirs.length,dirs=[...baseDirs.slice(rotation),...baseDirs.slice(0,rotation)];
    let queueOrder=0;const priority=(id,score)=>score+((stableHash(`${salt}:${id}`)%1000)*1e-8);
    queue.push({id:startId,score:priority(startId,fScore.get(startId)),order:queueOrder++});
    let found=false,iterations=0;
    while(queue.size&&iterations++<cols*rows*16){
      const entry=queue.pop(),current=entry.id;
      if(!open.has(current))continue;
      if(entry.score!==priority(current,fScore.get(current)??Infinity))continue;
      if(current===goalId){found=true;break;}
      open.delete(current);const c=coords(current);
      for(const [dx,dz,cost] of dirs){
        const nx=c.x+dx,nz=c.z+dz;if(blocked(nx,nz))continue;
        if(dx&&dz&&(blocked(c.x+dx,c.z)||blocked(c.x,c.z+dz)))continue;
        const next=index(nx,nz),p=center(nx,nz),riskPenalty=riskAgent?riskAt(p)*riskScale:0,hazardPenalty=hazardAt(p)*12,coverDiscount=riskAgent?coverAt(p)*.22:0,tentative=(g.get(current)??Infinity)+cost+riskPenalty+hazardPenalty-coverDiscount;
        if(tentative>=(g.get(next)??Infinity))continue;
        came.set(next,current);g.set(next,tentative);
        const score=tentative+Math.hypot(to.x-nx,to.z-nz);
        fScore.set(next,score);open.add(next);
        queue.push({id:next,score:priority(next,score),order:queueOrder++});
      }
    }
    if(!found)return [];
    const ids=[];let cursor=goalId;
    while(cursor!==startId){ids.push(cursor);cursor=came.get(cursor);if(cursor==null)return [];}
    ids.reverse();
    const points=ids.map(id=>{const c=coords(id);return center(c.x,c.z);});
    const last=points.at(-1)??start;
    if(distance(last,target)>.05&&!blockedByGeometry(last,target,this.obstacles,"movement"))points.push({x:target.x,z:target.z});
    return points;
  }
  geometry() {
    if(this.geometryCacheRevision!==this.navigationRevision){
      const active=this.obstacles.filter(o=>o.active!==false);
      this.cachedGeometry={
        movement:active.filter(o=>obstacleBlocks(o,"movement")),
        sight:active.filter(o=>obstacleBlocks(o,"sight")),
        elevation:active.filter(o=>o.kind==="elevation"),
        darkness:active.filter(o=>o.kind==="darkness")
      };
      this.geometryCacheRevision=this.navigationRevision;
    }
    return this.cachedGeometry;
  }
  visible(observer,target) {
    const geometry=this.geometry();
    let observerHeight=0,targetHeight=0;
    for(const o of geometry.elevation){if(containsPoint(observer.position,o))observerHeight=Math.max(observerHeight,o.elevation);if(containsPoint(target.position,o))targetHeight=Math.max(targetHeight,o.elevation);}
    const d=distance(observer.position,target.position),bearing=Math.atan2(target.position.z-observer.position.z,target.position.x-observer.position.x);
    const dark=geometry.darkness.some(o=>containsPoint(observer.position,o)||containsPoint(target.position,o));
    const light=observer.flashlight,beam=Boolean(light?.equipped&&light.enabled&&d<=light.range&&Math.abs(angleDelta(bearing,observer.facingAngle??0))<=light.coneAngle/2);
    const range=dark?(beam?light.range:Math.min(observer.sightRadius,5)):observer.sightRadius+observerHeight*3-targetHeight;
    const smoke=this.ordnance?.effects?.some(e=>e.type==="smoke"&&d>3&&distanceToSegment(e.position,observer.position,target.position)<=e.radius);
    return observer.alive&&observer.flashRemaining<=0&&target.alive&&observer.team!==target.team&&d<=range&&!smoke&&!blockedByGeometry(observer.position,target.position,geometry.sight,"sight");
  }
  canSeePoint(observer,p) {
    const d=distance(observer.position,p),bearing=Math.atan2(p.z-observer.position.z,p.x-observer.position.x);
    const dark=this.geometry().darkness.some(o=>containsPoint(observer.position,o)||containsPoint(p,o));
    const light=observer.flashlight,beam=Boolean(light?.equipped&&light.enabled&&d<=light.range&&Math.abs(angleDelta(bearing,observer.facingAngle??0))<=light.coneAngle/2);
    const range=dark?(beam?light.range:Math.min(observer.sightRadius,5)):observer.sightRadius*.9;
    return observer.alive&&observer.flashRemaining<=0&&d<=range&&!this.ordnance.effects.some(e=>e.type==="smoke"&&distanceToSegment(e.position,observer.position,p)<=e.radius)&&!blockedByGeometry(observer.position,p,this.obstacles,"sight");
  }
  // Each living agent periodically says where it is, what it intends and whether it is under fire.
  sendStatusReports() {
    for(const agent of this.agents.values()) {
      if(!agent.alive)continue;
      const needsHelp=agent.suppression>.12||this.time-(this.damagedAt.get(agent.id)??-Infinity)<=3,last=this.lastStatus.get(agent.id);
      if(last&&this.time-last.at<1.5&&!(needsHelp&&!last.needsHelp))continue;
      const recipients=[...this.agents.values()].filter(a=>a.alive&&a.team===agent.team&&a.id!==agent.id).map(a=>a.id);
      if(!recipients.length)continue;
      const intent=this.runtime.getAgent(agent.id).lastDecision,tags=["role:"+agent.role];
      if(intent?.goalKey)tags.push("goal:"+intent.goalKey);
      if(intent?.target)tags.push("at:"+intent.target.x.toFixed(1)+","+intent.target.z.toFixed(1));
      const sent=this.runtime.communication.send({senderId:agent.id,recipientIds:recipients,sentAt:this.time,latencyMs:.25,ttlMs:3,payload:{kind:"ally-status",subjectId:agent.id,position:agent.position,observedAt:this.time,confidence:.9,claim:needsHelp?"ally-needs-help":"ally-status",tags}});
      if(!sent.accepted)continue;
      this.lastStatus.set(agent.id,{at:this.time,needsHelp});
      if(needsHelp&&!last?.needsHelp)this.emit("team-help-requested",{agentId:agent.id,recipientIds:recipients});
    }
  }
  observe() {
    const visibleByAgent=new Map();
    for(const observer of this.agents.values()) {
      if(!observer.alive)continue;
      const visible=[];
      for(const target of this.agents.values())if(this.visible(observer,target)) {
        visible.push(target.id);
        const evidence=createEvidenceRecord({evidenceId:"sim-evidence:"+(++this.evidenceSequence),kind:"visual-contact",observerId:observer.id,sourceId:observer.id,observedAt:this.time,receivedAt:this.time,confidence:1,subjectId:target.id,claim:"enemy-visible",position:target.position});
        this.runtime.ingest(observer.id,evidence,this.time);
        const shareKey=observer.id+":"+target.id,last=this.lastShared.get(shareKey)??-Infinity;
        if(this.time-last>=2) {
          const recipients=[...this.agents.values()].filter(a=>a.alive&&a.team===observer.team&&a.id!==observer.id).map(a=>a.id);
          if(recipients.length) {
            const sent=this.runtime.communication.send({senderId:observer.id,recipientIds:recipients,sentAt:this.time,latencyMs:.25,ttlMs:8,payload:{kind:"visual-contact",subjectId:target.id,position:target.position,observedAt:this.time,confidence:.78,claim:"ally-reported-enemy"}});
            if(sent.accepted){this.lastShared.set(shareKey,this.time);this.emit("team-report-sent",{senderId:observer.id,subjectId:target.id,recipientIds:recipients});}
          }
        }
      }
      visibleByAgent.set(observer.id,visible);
      const brain=this.runtime.getAgent(observer.id);brain.pruneKnowledge(this.time);
      for(const belief of [...brain.beliefs.values()])if(belief.position&&belief.subjectId!=="unknown"&&this.agents.has(belief.subjectId)&&!visible.includes(belief.subjectId)&&["enemy-visible","ally-reported-enemy"].includes(belief.claim)&&this.time-belief.observedAt>.5&&this.canSeePoint(observer,belief.position)&&brain.observeAbsence(belief.subjectId,this.time))
        this.emit("contact-disproved",{observerId:observer.id,subjectId:belief.subjectId,position:belief.position});
    }
    this.sendStatusReports();
    // Objective ownership is authoritative world state, but enemy captures become
    // actionable knowledge only when a teammate can visually confirm an enemy at the site.
    for(const observer of this.agents.values()) {
      if(!observer.alive)continue;
      for(const objective of this.objectives) {
        if(!objective.ownerTeam||objective.ownerTeam===observer.team)continue;
        const visibleOccupier=[...this.agents.values()].find(enemy=>
          enemy.alive&&enemy.team===objective.ownerTeam&&
          distance(enemy.position,objective.position)<=objective.captureRadius*1.5&&
          this.visible(observer,enemy)
        );
        if(!visibleOccupier)continue;
        const brain=this.runtime.getAgent(observer.id);
        if(brain.belief(objective.id,"enemy-captured-objective"))continue;
        const evidence=createEvidenceRecord({
          evidenceId:"objective-visual:"+(++this.evidenceSequence)+":"+observer.id,
          kind:"objective-alert",observerId:observer.id,sourceId:observer.id,
          observedAt:this.time,receivedAt:this.time,confidence:1,
          claim:"enemy-captured-objective",subjectId:objective.id,position:objective.position,
          tags:["visual-enemy-at-captured-objective"]
        });
        const accepted=this.runtime.ingest(observer.id,evidence,this.time);
        if(!accepted.accepted)continue;
        this.emit("enemy-objective-spotted",{observerId:observer.id,objectiveId:objective.id,enemyId:visibleOccupier.id,position:objective.position});
        const shareKey="objective-visual:"+observer.id+":"+objective.id,last=this.lastShared.get(shareKey)??-Infinity;
        if(this.time-last>=2) {
          const recipients=[...this.agents.values()].filter(teammate=>
            teammate.alive&&teammate.team===observer.team&&teammate.id!==observer.id
          ).map(teammate=>teammate.id);
          if(recipients.length) {
            const sent=this.runtime.communication.send({
              senderId:observer.id,recipientIds:recipients,sentAt:this.time,latencyMs:.25,ttlMs:30,
              payload:{kind:"objective-alert",subjectId:objective.id,position:objective.position,
                observedAt:this.time,confidence:.94,claim:"enemy-captured-objective",
                tags:["teammate-visual-report","retake-initiative"]}
            });
            if(sent.accepted) {
              this.lastShared.set(shareKey,this.time);
              this.emit("team-objective-report-sent",{senderId:observer.id,objectiveId:objective.id,recipientIds:recipients});
            }
          }
        }
      }
    }
    for(const message of this.runtime.communication.deliver(this.time)) {
      const payload=message.payload;
      if(!this.agents.get(message.recipientId)?.alive)continue;
      const accepted=this.runtime.ingest(message.recipientId,{evidenceId:"relay:"+message.messageId+":"+message.recipientId,kind:payload.kind,observerId:message.recipientId,recipientId:message.recipientId,sourceId:message.senderId,observedAt:payload.observedAt,receivedAt:this.time,confidence:payload.confidence,claim:payload.claim,subjectId:payload.subjectId,position:payload.position,parentEvidenceId:message.originalMessageId,relayChain:[message.senderId],expiresAt:message.expiresAt,tags:payload.tags??[]},this.time);
      if(accepted.accepted&&payload.kind!=="ally-status")this.emit(payload.kind==="sound-contact"?"team-sound-report-received":"team-report-received",{senderId:message.senderId,recipientId:message.recipientId,subjectId:payload.subjectId});
    }
    for(const event of this.events)if(event.type==="noise-heard"&&event.time<=this.time&&!this.consumedNoise.has(event.id)) {
      this.consumedNoise.add(event.id);
      for(const a of this.agents.values())if(a.alive&&a.id!==event.data.emitterId&&distance(a.position,event.data.position)<=event.data.radius) {
        const soundEvidence={evidenceId:"sim-evidence:"+(++this.evidenceSequence),kind:"sound-contact",observerId:a.id,sourceId:event.data.sourceId,observedAt:event.time,receivedAt:this.time,confidence:event.data.confidence??.45,claim:event.data.claim??"possible-enemy-nearby",subjectId:"unknown",position:event.data.position,expiresAt:this.time+(event.data.soundType==="explosion"?18:24),tags:["sound:"+String(event.data.soundType??"unknown"),...(event.data.emitterTeam?["sound:emitter-team:"+event.data.emitterTeam]:[])]};
        const accepted=this.runtime.ingest(a.id,soundEvidence,this.time);
        if(accepted.accepted)this.emit("sound-contact-heard",{agentId:a.id,position:event.data.position,soundType:event.data.soundType??"unknown",confidence:soundEvidence.confidence,claim:soundEvidence.claim,evidenceId:soundEvidence.evidenceId,sourceId:event.data.sourceId??"unknown"});
        // Relay one observation per team/event rather than flooding teammates with duplicates.
        const shareKey="sound:"+event.id+":"+a.team;
        if(accepted.accepted&&!this.lastShared.has(shareKey)) {
          const recipients=[...this.agents.values()].filter(teammate=>teammate.alive&&teammate.team===a.team&&teammate.id!==a.id).map(teammate=>teammate.id);
          if(recipients.length) {
            const sent=this.runtime.communication.send({senderId:a.id,recipientIds:recipients,sentAt:this.time,latencyMs:.25,ttlMs:8,payload:{kind:"sound-contact",subjectId:"unknown",position:event.data.position,observedAt:event.time,confidence:(event.data.confidence??.45)*.82,claim:event.data.claim??"possible-enemy-nearby",tags:soundEvidence.tags}});
            if(sent.accepted){this.lastShared.set(shareKey,this.time);this.emit("team-sound-report-sent",{senderId:a.id,recipientIds:recipients,soundType:event.data.soundType??"unknown"});}
          }
        }
      }
    }
    if(this.roundController&&["planted","defusing"].includes(this.roundController.phase)&&this.roundController.device?.position) {
      const bombPosition=this.roundController.device.position;
      for(const observer of this.agents.values())if(observer.alive&&observer.team===this.coordinator.defendingTeam&&distance(observer.position,bombPosition)<=observer.sightRadius&&!blockedByGeometry(observer.position,bombPosition,this.obstacles,"sight")) {
        const brain=this.runtime.getAgent(observer.id);
        if(brain.belief("bomb","bomb-planted-at-site"))continue;
        const evidence=createEvidenceRecord({evidenceId:"bomb-visual:"+ (++this.evidenceSequence)+":"+observer.id,kind:"objective-alert",observerId:observer.id,sourceId:"visual-bomb-discovery",observedAt:this.time,receivedAt:this.time,confidence:1,claim:"bomb-planted-at-site",subjectId:"bomb",position:bombPosition});
        const accepted=this.runtime.ingest(observer.id,evidence,this.time);
        if(accepted.accepted) {
          this.emit("bomb-device-spotted",{observerId:observer.id,position:bombPosition});
          const shareKey="bomb-visual:"+observer.id,last=this.lastShared.get(shareKey)??-Infinity;
          if(this.time-last>=2) {
            const recipients=[...this.agents.values()].filter(teammate=>teammate.alive&&teammate.team===observer.team&&teammate.id!==observer.id).map(teammate=>teammate.id);
            if(recipients.length) {
              const sent=this.runtime.communication.send({senderId:observer.id,recipientIds:recipients,sentAt:this.time,latencyMs:.25,ttlMs:8,payload:{kind:"objective-alert",subjectId:"bomb",position:bombPosition,observedAt:this.time,confidence:.92,claim:"bomb-planted-at-site",tags:["visual-bomb-discovery"]}});
              if(sent.accepted){this.lastShared.set(shareKey,this.time);this.emit("team-bomb-report-sent",{senderId:observer.id,recipientIds:recipients});}
            }
          }
        }
      }
    }

    return visibleByAgent;
  }
  agentAffordances(agent,visibleIds=[]) {
    const brain=this.runtime.getAgent(agent.id),confirmedBomb=brain.belief("bomb","bomb-planted-at-site"),goals=[],round=this.roundController,sites=this.objectives.filter(o=>o.id==="A"||o.id==="B");
    if(round&&this.coordinator){
      const attacking=agent.team===this.coordinator.attackingTeam,site=this.objectives.find(o=>o.id===round.siteId);
      const assignment=this.coordinator.get(agent.id),assignedTarget=assignment?.target??agent.teamTarget??site?.position;
      if(["attack","planting"].includes(round.phase)&&site){
        if(attacking&&agent.id===round.carrierId){
          goals.push({id:"bomb-plant:"+site.id,kind:"objective",position:site.position,action:round.phase==="attack"?"plant":null,moveAction:"team-move",interactionRange:round.config.plantRadius,priority:1,urgent:true,criticalObjective:true});
        }else{
          const target=attacking?(assignedTarget??site.position):(assignedTarget??site.position);
          const contactRole=!attacking&&["contact-lead","support-cover","flank","reserve","observer"].includes(assignment?.task);
          goals.push({id:attacking?"attack-position:"+agent.id:(contactRole?"contact-response:":"defense-sector:")+agent.id,kind:"defend",position:target,moveAction:"team-move",priority:attacking ? .84 : contactRole ? .94 : .88,urgent:false,criticalObjective:visibleIds.length===0,coordinationMode:"spread"});
        }
      }else if(["planted","defusing"].includes(round.phase)&&site){
        if(attacking){
          const target=assignedTarget??site.position;
          goals.push({id:"bomb-guard:"+agent.id,kind:"defend",position:target,moveAction:"team-move",priority:.94,urgent:true,criticalObjective:true,coordinationMode:"spread"});
        }else{
          const bomb=confirmedBomb;
          if(bomb?.position){
            const isDefuser=assignment?.task==="defuser";
            if(isDefuser){
              const canDefuseNow=round.phase==="planted"&&distance(agent.position,bomb.position)<=round.config.defuseRadius;
              goals.push({id:"bomb-response",kind:"objective",position:bomb.position,action:canDefuseNow?"defuse":null,moveAction:"team-move",interactionRange:round.config.defuseRadius,priority:1,urgent:true,criticalObjective:true});
            }else{
              const target=assignment?.target??assignedTarget??site.position;
              goals.push({id:"bomb-cover:"+agent.id,kind:"defend",position:target,moveAction:"team-move",priority:.99,urgent:true,criticalObjective:true,coordinationMode:"spread"});
            }
          }else{
            // Until the device is personally seen or confirmed by radio, keep the assigned
            // defensive sector; do not guess between A and B or chase hidden state.
            goals.push({id:"defense-sector:"+agent.id,kind:"defend",position:assignedTarget??site.position,moveAction:"team-move",priority:.84,coordinationMode:"spread"});
          }
        }
      }
    }else{
      for(const objective of this.objectives){const enemyCaptured=objective.ownerTeam&&objective.ownerTeam!==agent.team&&brain.belief(objective.id,"enemy-captured-objective");if(objective.ownerTeam===null||enemyCaptured)goals.push({id:objective.id,kind:"objective",position:objective.position,action:"capture",moveAction:"move",interactionRange:objective.captureRadius,priority:enemyCaptured ? .92 : .78});}
    }
    for(const evidence of brain.memory.recent(this.time,{kind:"sound-contact",minConfidence:.3}).filter(e=>e.position&&this.time-e.receivedAt<=24)){
      if(confirmedBomb)continue;
      const soundTag=evidence.tags?.find(tag=>String(tag).startsWith("sound:"));
      if(soundTag==="sound:gunshot"&&evidence.tags?.includes("sound:emitter-team:"+agent.team))continue;
      const urgentSound=["sound:plant","sound:defuse","sound:gunshot"].includes(soundTag);
      const soundPriority=soundTag==="sound:plant"||soundTag==="sound:defuse" ? .98 : soundTag==="sound:gunshot" ? .92 : soundTag==="sound:footsteps" ? .58 : clamp(evidence.confidence*.6);
      goals.push({id:"sound-lead:"+evidence.evidenceId,kind:"investigate",sound:true,position:evidence.position,moveAction:"investigate",priority:soundPriority,urgent:urgentSound,interrupt:urgentSound,confidence:evidence.confidence});
    }
    const known=brain.buildWorldModel(this.time,{self:{position:agent.position,health:agent.health,maxHealth:agent.maxHealth,ammo:agent.ammo,suppression:agent.suppression},visibleThreatIds:visibleIds});
    const safePositions=[],alreadyProtected=known.threats.length>0&&known.threats.every(threat=>blockedByGeometry(threat.position,agent.position,this.obstacles,"sight"));
    const visibleThreats=known.threats.filter(threat=>visibleIds.includes(threat.id)&&threat.position);
    if(visibleThreats.length&&!goals.some(goal=>goal.criticalObjective)&&known.healthRatio>.38){
      const threat=visibleThreats.slice().sort((a,b)=>distance(agent.position,a.position)-distance(agent.position,b.position))[0];
      const coverObstacles=this.obstacles.filter(o=>o.active&&o.cover>=.35).slice(0,12);
      for(const obstacle of coverObstacles){
        const cx=obstacle.x+obstacle.width/2,cz=obstacle.z+obstacle.depth/2,offset=1.6;
        const positions=[{x:obstacle.x-offset,z:cz},{x:obstacle.x+obstacle.width+offset,z:cz},{x:cx,z:obstacle.z-offset},{x:cx,z:obstacle.z+obstacle.depth+offset}];
        for(let side=0;side<positions.length;side++){
          const position=positions[side];
          if(position.x<1||position.z<1||position.x>this.width-1||position.z>this.height-1)continue;
          if(this.obstacles.some(o=>o.active&&obstacleBlocks(o,"movement")&&containsPoint(position,o)))continue;
          if(blockedByGeometry(position,threat.position,this.obstacles,"sight"))continue;
          if(distance(position,threat.position)<7||distance(position,threat.position)>WEAPONS[agent.weapon].range)continue;
          goals.push({id:"cover-fire:"+threat.id+":"+obstacle.id+":"+side,kind:"cover",position,moveAction:"team-move",priority:.86,coordinationMode:"spread",confidence:threat.confidence});
        }
      }
      const dx=threat.position.x-agent.position.x,dz=threat.position.z-agent.position.z,length=Math.hypot(dx,dz)||1;
      for(const side of [-1,1]){
        const position={x:threat.position.x+dx/length*9-dz/length*7*side,z:threat.position.z+dz/length*9+dx/length*7*side};
        if(position.x<2||position.z<2||position.x>this.width-2||position.z>this.height-2)continue;
        if(this.obstacles.some(o=>o.active&&obstacleBlocks(o,"movement")&&containsPoint(position,o)))continue;
        if(blockedByGeometry(agent.position,position,this.obstacles,"movement"))continue;
        goals.push({id:"flank:"+threat.id+":"+side,kind:"flank",position,moveAction:"team-move",priority:.72,coordinationMode:"spread",confidence:threat.confidence});
      }
    }
    if(!alreadyProtected&&known.threats.length&&(known.healthRatio<.8||known.suppression>.2||known.threats.some(threat=>visibleIds.includes(threat.id)))){
      const obstacles=this.obstacles.filter(o=>o.active&&o.cover>0).sort((a,b)=>distance(agent.position,{x:a.x+a.width/2,z:a.z+a.depth/2})-distance(agent.position,{x:b.x+b.width/2,z:b.z+b.depth/2})).slice(0,3);
      for(const obstacle of obstacles){
        const cx=obstacle.x+obstacle.width/2,cz=obstacle.z+obstacle.depth/2,offset=2;
        for(const [side,position] of [[0,{x:obstacle.x-offset,z:cz}],[1,{x:obstacle.x+obstacle.width+offset,z:cz}],[2,{x:cx,z:obstacle.z-offset}],[3,{x:cx,z:obstacle.z+obstacle.depth+offset}]]){
          if(position.x<1||position.z<1||position.x>this.width-1||position.z>this.height-1)continue;
          if(this.obstacles.some(o=>o.active&&position.x>=o.x&&position.x<=o.x+o.width&&position.z>=o.z&&position.z<=o.z+o.depth))continue;
          if(!known.threats.every(threat=>blockedByGeometry(threat.position,position,this.obstacles,"sight")))continue;
          safePositions.push({id:obstacle.id+":"+side,position,action:known.healthRatio<.35?"retreat":"take-cover"});
        }
      }
    }
    const weapon=WEAPONS[agent.weapon],ordnanceOptions=[];
    const concealedThreats=known.threats.filter(threat=>threat.position&&!visibleIds.includes(threat.id)&&blockedByGeometry(agent.position,threat.position,this.obstacles,"sight"));
    const overwatchThreat=concealedThreats.filter(threat=>distance(agent.position,threat.position)<=weapon.range)
      .sort((a,b)=>distance(agent.position,a.position)-distance(agent.position,b.position))[0];
    if(overwatchThreat&&!goals.some(goal=>goal.criticalObjective)&&
      (agent.overwatchTargetId!==overwatchThreat.id||this.time<(agent.overwatchUntil??-Infinity))){
      goals.push({id:"overwatch:"+overwatchThreat.id,kind:"overwatch",position:agent.position,moveAction:"hold",priority:.79,coordinationMode:"spread",confidence:overwatchThreat.confidence});
    }
    const defuseGoal=goals.find(goal=>goal.id==="bomb-response");
    if(defuseGoal&&(agent.ordnance?.smoke??0)>0&&visibleThreats.some(threat=>!blockedByGeometry(agent.position,threat.position,this.obstacles,"sight"))){
      const threat=visibleThreats.sort((a,b)=>distance(agent.position,a.position)-distance(agent.position,b.position))[0];
      ordnanceOptions.push({type:"smoke",goalId:defuseGoal.id,target:{x:(agent.position.x+defuseGoal.position.x)/2,z:(agent.position.z+defuseGoal.position.z)/2},utility:.95,risk:0,confidence:threat.confidence,urgent:true,interrupt:true});
    }
    if(!defuseGoal&&visibleThreats.length){
      const threat=visibleThreats.slice().sort((a,b)=>distance(agent.position,a.position)-distance(agent.position,b.position))[0];
      const range=TACTICAL_ORDNANCE_PROFILES.flash.range;
      if((agent.ordnance?.flash??0)>0&&distance(agent.position,threat.position)<=range){
        ordnanceOptions.push({type:"flash",goalId:threat.id,target:{...threat.position},utility:.78,risk:0,confidence:threat.confidence});
      }
      const smokeRange=TACTICAL_ORDNANCE_PROFILES.smoke.range;
      if((agent.ordnance?.smoke??0)>0&&(known.healthRatio<.68||known.suppression>.48)&&distance(agent.position,threat.position)<=smokeRange){
        const target={x:(agent.position.x+threat.position.x)/2,z:(agent.position.z+threat.position.z)/2};
        ordnanceOptions.push({type:"smoke",goalId:"escape-screen:"+threat.id,target,utility:.82,risk:0,confidence:threat.confidence});
      }
      const incendiaryRange=TACTICAL_ORDNANCE_PROFILES.incendiary.range;
      const incendiaryTarget={...threat.position};
      const friendlyRisk=[...this.agents.values()].some(ally=>ally.alive&&ally.team===agent.team&&ally.id!==agent.id&&distance(ally.position,incendiaryTarget)<=TACTICAL_ORDNANCE_PROFILES.incendiary.radius);
      if((agent.ordnance?.incendiary??0)>0&&!friendlyRisk&&distance(agent.position,threat.position)<=incendiaryRange){
        ordnanceOptions.push({type:"incendiary",goalId:threat.id,target:incendiaryTarget,utility:.76,risk:0,confidence:threat.confidence});
      }
    }
    const clustered=visibleThreats.filter(threat=>visibleThreats.some(other=>other.id!==threat.id&&distance(threat.position,other.position)<=7));
    if(!defuseGoal&&(agent.ordnance?.he??0)>0&&visibleThreats.length){
      const targets=clustered.length?clustered:visibleThreats.slice(0,1);
      const target={x:targets.reduce((sum,t)=>sum+t.position.x,0)/targets.length,z:targets.reduce((sum,t)=>sum+t.position.z,0)/targets.length};
      const friendlyRisk=[...brain.teammates.values()].some(ally=>ally.position&&distance(ally.position,target)<=8)||[...this.agents.values()].some(ally=>ally.alive&&ally.team===agent.team&&ally.id!==agent.id&&distance(ally.position,target)<=7&&!blockedByGeometry(agent.position,ally.position,this.obstacles,"sight"));
      if(!friendlyRisk)ordnanceOptions.push({type:"he",goalId:targets[0].id,target,utility:clustered.length?.88:.84,risk:0,confidence:Math.max(...targets.map(t=>t.confidence)),urgent:clustered.length>1});
    }
    const committedObjective=Boolean(round&&this.coordinator&&((agent.id===round.carrierId&&["attack","planting"].includes(round.phase))||(round.phase==="defusing"&&round.defuserId===agent.id)||goals.some(goal=>goal.criticalObjective===true)));
    return {committedObjective,goals,safePositions,ordnanceOptions,weapon:{canEngage:true,range:weapon.range,approachAction:"team-move",magazine:weapon.magazine,canReload:agent.ammo<weapon.magazine},learningContext:{role:agent.role,task:"autonomous"},maxTravelDistance:Math.hypot(this.width,this.height)*.6};
  }
  candidates(agent,visibleIds=[]) {
    const brain=this.runtime.getAgent(agent.id),perceptionRadius=Math.max(12,agent.sightRadius??18),cognitiveContext={self:{position:agent.position,health:agent.health,maxHealth:agent.maxHealth,ammo:agent.ammo,suppression:agent.suppression},
      allies:[...this.agents.values()].filter(other=>other.alive&&other.team===agent.team&&other.id!==agent.id&&distance(agent.position,other.position)<=perceptionRadius&&!blockedByGeometry(agent.position,other.position,this.obstacles,"sight")).map(other=>({id:other.id,position:other.position,role:other.role})),
      visibleThreatIds:visibleIds,bounds:{width:this.width,height:this.height},affordances:this.agentAffordances(agent,visibleIds)};
    return brain.generateCandidates(brain.buildWorldModel(this.time,cognitiveContext),cognitiveContext);
  }
  updateObjectives(dt) {
    for(const objective of this.objectives) {
      const nearby=[...this.agents.values()].filter(agent=>agent.alive&&distance(agent.position,objective.position)<=objective.captureRadius);
      const teams=new Map();
      for(const agent of nearby)teams.set(agent.team,(teams.get(agent.team)||0)+1);
      const contested=teams.size>1;
      if(contested!==objective.contested){objective.contested=contested;this.emit(contested?"objective-contested":"objective-uncontested",{objectiveId:objective.id,teams:[...teams.keys()]});}
      if(contested)continue;
      if(teams.size===1) {
        const [team]=teams.keys();
        if(objective.ownerTeam===team) {
          for(const key of Object.keys(objective.progress))objective.progress[key]=Math.max(0,objective.progress[key]-dt/objective.captureTime*.5);
          continue;
        }
        objective.progress[team]=Math.min(1,(objective.progress[team]||0)+dt/objective.captureTime);
        for(const key of Object.keys(objective.progress))if(key!==team)objective.progress[key]=Math.max(0,objective.progress[key]-dt/objective.captureTime);
        if(objective.progress[team]>=1) {
          const previousOwner=objective.ownerTeam;objective.ownerTeam=team;objective.progress={};this.emit("objective-captured",{objectiveId:objective.id,team,previousOwner});
        }
      } else {
        for(const key of Object.keys(objective.progress))objective.progress[key]=Math.max(0,objective.progress[key]-dt/objective.captureTime*.25);
      }
    }
  }
  updateCombatTimers(dt) {
    for(const agent of this.agents.values())if(agent.alive) {
      agent.flashRemaining=Math.max(0,(agent.flashRemaining??0)-dt);
      agent.fireCooldown=Math.max(0,agent.fireCooldown-dt);
      if(agent.reloadRemaining>0) {
        agent.reloadRemaining=Math.max(0,agent.reloadRemaining-dt);
        if(agent.reloadRemaining===0){agent.ammo=WEAPONS[agent.weapon].magazine;this.emit("weapon-reloaded",{agentId:agent.id,weapon:agent.weapon,ammo:agent.ammo});}
      }
      agent.suppression=Math.max(0,agent.suppression-dt*.08);
    }
  }
  reloadWeapon(agent) {
    const weapon=WEAPONS[agent.weapon];
    if(agent.ammo>=weapon.magazine)return {success:true,actualResult:{reloaded:false,reason:"magazine-full",ammo:agent.ammo}};
    if(agent.reloadRemaining<=0){agent.reloadRemaining=weapon.reloadTime;this.emit("weapon-reload-started",{agentId:agent.id,weapon:agent.weapon,remaining:agent.reloadRemaining});}
    return {success:true,actualResult:{reloading:true,remaining:agent.reloadRemaining,ammo:agent.ammo}};
  }
  fireWeapon(agent,intent) {
    const target=this.agents.get(String(intent.goalId)),weapon=WEAPONS[agent.weapon];
    if(!target||!target.alive)return {success:false,failureReason:"target-unavailable",actualResult:{fired:false}};
    if(!this.visible(agent,target)||distance(agent.position,target.position)>weapon.range)return {success:false,failureReason:"target-not-visible-or-out-of-range",actualResult:{fired:false,targetId:target.id}};
    agent.facingAngle=Math.atan2(target.position.z-agent.position.z,target.position.x-agent.position.x);
    if(agent.reloadRemaining>0||agent.ammo===0)return this.reloadWeapon(agent);
    if(agent.fireCooldown>0)return {success:true,actualResult:{fired:false,reason:"fire-cooldown",remaining:agent.fireCooldown,ammo:agent.ammo}};
    agent.ammo--;agent.fireCooldown=weapon.fireInterval;
    const rangeFactor=clamp(1-distance(agent.position,target.position)/weapon.range*.35,.5,1);
    const accuracy=clamp(weapon.accuracy*rangeFactor*(1-agent.suppression*.45),.05,.98);
    const hit=this.random.next()<accuracy,damage=hit?weapon.damage:0;
    if(hit){if(this.roundController?.phase==="planting"&&target.id===this.roundController.carrierId&&this.roundController.cancelPlant("carrier-hit"))this.emit("plant-cancelled",{agentId:target.id,reason:"carrier-hit"});if(this.roundController?.phase==="defusing"&&target.id===this.roundController.defuserId&&this.roundController.cancelDefuse("defuser-hit"))this.emit("defuse-cancelled",{agentId:target.id,reason:"defuser-hit"});target.health=Math.max(0,target.health-damage);this.applyConsequence(target.id,target.health<=0?"eliminated":"damaged");const shooterBrain=this.runtime.getAgent(agent.id),report=shooterBrain?.belief(target.id,"ally-reported-enemy");if(report?.sourceId&&report.sourceId!==agent.id){const reportKey=[report.sourceId,target.id,report.observedAt].join("|");if(!this.creditedReports.has(reportKey)){const reporter=this.agents.get(report.sourceId);if(reporter){this.creditedReports.add(reportKey);const feedback=this.runtime.learnFromFeedback(report.sourceId,"radio-report",.35,"verified-radio-report-led-to-damage",this.time,{role:reporter.role,task:"communication"});if(feedback?.agentId)this.emit("agent-learning-updated",feedback);}}}target.suppression=clamp(target.suppression+weapon.suppression,0,1);this.emit("weapon-hit",{shooterId:agent.id,targetId:target.id,damage,health:target.health,suppression:target.suppression});if(target.health<=0){target.alive=false;target.route=[];if(this.coordinator)this.refreshTeamAssignments(true);this.emit("agent-eliminated",{agentId:target.id,by:agent.id,weapon:agent.weapon});}}
    if(this.time-(this.lastGunshot.get(agent.id)??-Infinity)>=2){this.lastGunshot.set(agent.id,this.time);this.emit("noise-heard",{position:{...agent.position},radius:34,soundType:"gunshot",confidence:.72,claim:"possible-combat-nearby",sourceId:"sound:gunshot",emitterId:agent.id,emitterTeam:agent.team});}
    this.emit("weapon-fired",{agentId:agent.id,targetId:target.id,weapon:agent.weapon,hit,ammo:agent.ammo,accuracy});
    return {success:true,actualResult:{fired:true,hit,targetId:target.id,damage,targetHealth:target.health,ammo:agent.ammo,accuracy,suppression:target.suppression}};
  }
  recordRoundExperience(agent,intent,result,reward) {
    if(!this.roundController||!intent?.action||["move","team-move","approach","reposition","walk","run","sprint"].includes(String(intent.action).toLowerCase()))return null;
    let actions=this.roundExperience.get(agent.id);if(!actions){actions=new Map();this.roundExperience.set(agent.id,actions);}
    const context=intent.learningContext??{role:agent.role,task:agent.teamTask??"general"};
    const contextKey=[intent.action,context.role??agent.role,context.task??"general",context.healthBand??"unknown",context.dangerBand??"unknown",context.ammoBand??"unknown",context.supportBand??"unknown",context.threatBand??"unknown",context.uncertaintyBand??"unknown"].join("|");
    let entry=actions.get(contextKey);if(!entry){entry={action:intent.action,context:{role:context.role??agent.role,task:context.task??"general"},attempts:0,successes:0,rewardTotal:0,rewardSamples:0,damage:0,reached:0,failures:0,lastGoal:null,lastAt:this.time};actions.set(contextKey,entry);}
    const actual=result?.actualResult??{};entry.attempts++;if(result?.success)entry.successes++;else entry.failures++;if(finite(reward)){entry.rewardTotal+=reward;entry.rewardSamples++;}entry.damage+=Math.max(0,Number(actual.damage)||0);if(actual.reached===true)entry.reached++;entry.lastGoal=intent.goalId??entry.lastGoal;entry.lastAt=this.time;return entry;
  }
  settleRoundLearning(round) {
    if(!round?.winner)return[];const updates=[],events=Array.isArray(round.history)?round.history:[],plantStart=events.find(event=>event.type==="plant-started"),planted=events.find(event=>event.type==="bomb-planted"),defuseStart=events.find(event=>event.type==="defuse-started"),defused=events.find(event=>event.type==="bomb-defused");
    for(const [agentId,actions] of this.roundExperience){const agent=this.agents.get(agentId);if(!agent)continue;const roundOutcome=round.winner===agent.team?1:-1;
      for(const entry of actions.values()){let local=entry.rewardSamples?entry.rewardTotal/entry.rewardSamples:null;
        if(entry.action==="plant"&&plantStart?.data?.agentId===agentId&&planted)local=.9;
        if(entry.action==="defuse"&&defuseStart?.data?.agentId===agentId&&defused?.data?.defuserId===agentId)local=1;
        if(local===null)continue;
        const contribution=clamp(entry.damage/Math.max(1,agent.maxHealth),0,1),reward=clamp(local*.75+contribution*.15+roundOutcome*.1,-1,1);
        const feedback=this.runtime.learnFromFeedback(agentId,entry.action,reward,"verified-round-outcome",this.time,entry.context);if(feedback?.agentId){const update={...feedback,context:{...entry.context},roundNumber:this.coordinator?.roundNumber??null,attempts:entry.attempts,successes:entry.successes,failures:entry.failures,localOutcome:Number(local.toFixed(4)),roundOutcome,contribution:Number(contribution.toFixed(4)),credit:Number(reward.toFixed(4))};updates.push(update);this.emit("agent-learning-updated",update);}
      }
    }
    const captainEvaluations=this.evaluateCaptainLeadership(round);
    const roundRecord={roundNumber:this.coordinator?.roundNumber??null,winner:round.winner,reason:round.reason??null,siteId:round.siteId??null,plantCompleted:Boolean(planted),defuseCompleted:Boolean(defused),captainEvaluations,actions:[...this.roundExperience.entries()].flatMap(([agentId,actions])=>[...actions.values()].map(entry=>({agentId,action:entry.action,context:{...entry.context},attempts:entry.attempts,successes:entry.successes,failures:entry.failures,rewardSamples:entry.rewardSamples,localReward:entry.rewardSamples?Number((entry.rewardTotal/entry.rewardSamples).toFixed(4)):null,damage:entry.damage,lastGoal:entry.lastGoal}))),credits:updates.map(({agentId,action,context,attempts,credit,localOutcome,roundOutcome,contribution})=>({agentId,action,context,attempts,credit,localOutcome,roundOutcome,contribution}))};this.roundLearningHistory.push(roundRecord);if(this.roundLearningHistory.length>100)this.roundLearningHistory.splice(0,this.roundLearningHistory.length-100);
    this.lastRoundCredit=updates;this.roundExperience.clear();return updates;
  }
  learningReward(agent,intent,result,beforePosition,dt) {
    const navigationOnly=["move","team-move","approach","reposition","walk","run","sprint"].includes(String(intent?.action??"").toLowerCase());
    if(navigationOnly)return null;
    if(!result.success){const reason=String(result.failureReason??result.actualResult?.reason??"");if(["unsupported-action","invalid-target","plant-not-authorized"].includes(reason))return -.15;return null;}
    const actual=result.actualResult??{};
    if(intent.action==="engage"&&actual.fired)return actual.hit?0.75:-0.12;
    if(intent.action==="plant"||intent.action==="defuse"||intent.action==="throw-grenade")return null;
    // No generic success reward: only explicitly measured tactical outcomes qualify.
    return null;
  }
  // Only consequential tactical results update the cognitive policy; navigation remains separate.
  verifiedReward(agent,intent,result,reward) {
    if(reward==null)return null;
    if(["move","team-move","approach","reposition","walk","run","sprint"].includes(String(intent?.action??"").toLowerCase()))return null;
    if(!result.success||intent.action==="engage")return reward;
    return null;
  }
  applyConsequence(agentId,type) {
    const agent=this.agents.get(agentId),brain=this.runtime.getAgent(agentId);if(!agent||!brain)return;
    this.damagedAt.set(agentId,this.time);
    const feedback=brain.recordConsequence({type,now:this.time});
    if(feedback)this.emit("agent-learning-updated",feedback);
    if(type==="eliminated")for(const helper of this.agents.values())if(helper.alive&&helper.team===agent.team&&helper.id!==agentId&&helper.goal==="support:"+agentId){const helperBrain=this.runtime.getAgent(helper.id),lesson=helperBrain?.recordConsequence({type:"ally-eliminated",now:this.time,relatedAgentId:agentId});if(lesson)this.emit("agent-learning-updated",lesson);this.emit("ally-support-failed",{agentId:helper.id,allyId:agentId,reason:"ally-eliminated-before-support"});}
  }
  recordEffectiveSupport(helper,intent) {
    const goalId=String(intent?.goalId??"");if(!goalId.startsWith("support:"))return null;
    const allyId=goalId.slice(8),ally=this.agents.get(allyId);if(!ally?.alive||ally.team!==helper.team||distance(helper.position,ally.position)>6)return null;
    const key=[helper.id,allyId,this.roundController?.roundNumber??this.roundSequence].join("|");if(this.creditedSupport.has(key))return null;
    this.creditedSupport.add(key);const feedback=this.runtime.learnFromFeedback(helper.id,intent.action,.45,"verified-effective-help",this.time,{role:helper.role,task:"support"});
    if(feedback?.agentId)this.emit("agent-learning-updated",feedback);
    this.emit("team-support-effective",{agentId:helper.id,allyId,position:helper.position});return feedback;
  }
  resolveIntent(agent,intent,dt) {
    if(intent?.action==="plant") {
      if(!this.roundController||agent.team!==this.roundController.config.attackingTeam||agent.id!==this.roundController.carrierId||this.roundController.phase!=="attack")return {success:false,failureReason:"plant-not-authorized",actualResult:{success:false,reason:"plant-not-authorized"}};
      const site=this.objectives.find(o=>o.id===this.roundController?.siteId);
      const result=this.roundController?.startPlant(agent,site,this.time)??{success:false,reason:"round-disabled"};
      if(result.success)this.emit("plant-started",{agentId:agent.id,siteId:site.id});
      return {success:result.success,failureReason:result.reason,actualResult:result};
    }
    if(intent?.action==="throw-grenade") {
      const result=this.ordnance.throw(agent,intent.ordnanceType,intent.target,this.time,[...this.agents.values()],this.obstacles);
      if(result.success)this.emit("ordnance-thrown",{agentId:agent.id,ordnanceType:intent.ordnanceType,grenadeId:result.grenade.id,target:result.grenade.target,remaining:result.remaining});
      return {success:result.success,failureReason:result.reason,actualResult:result};
    }
    if(intent?.action==="defuse") {
      const site=this.objectives.find(o=>o.id===this.roundController?.siteId);
      const result=this.roundController?.startDefuse(agent,site?.position,this.time)??{success:false,reason:"round-disabled"};
      if(result.success){this.emit("defuse-started",{agentId:agent.id,siteId:site.id});this.emit("noise-heard",{position:{...agent.position},radius:16,soundType:"defuse",confidence:.7,claim:"possible-objective-interaction-nearby",sourceId:"sound:defuse",emitterId:agent.id});}
      return {success:result.success,failureReason:result.reason,actualResult:result};
    }
    if(intent?.action==="engage")return this.fireWeapon(agent,intent);
    if(intent?.action==="reload")return this.reloadWeapon(agent);
    return this.moveAgent(agent,intent,dt);
  }
  moveAgent(agent,intent,dt) {
    if(!intent||!["move","investigate","patrol","take-cover","capture","team-move","retreat","flank"].includes(intent.action)||!intent.target){agent.route=[];agent.navTarget=null;agent.navStuckTime=0;agent.navFailureCount=0;agent.navStallReported=false;return {success:true,actualResult:{stationary:true}};}
    const requestedTarget=point(intent.target);
    let target=requestedTarget;
    if(this.obstacles.some(o=>obstacleBlocks(o,"movement")&&containsPoint(requestedTarget,o))){
      let best=null;
      for(let radius=1.5;radius<=10&&!best;radius+=1.25)for(let angle=0;angle<Math.PI*2;angle+=Math.PI/8){
        const candidate={x:clamp(requestedTarget.x+Math.cos(angle)*radius,1,this.width-1),z:clamp(requestedTarget.z+Math.sin(angle)*radius,1,this.height-1)};
        if(this.obstacles.some(o=>obstacleBlocks(o,"movement")&&containsPoint(candidate,o)))continue;
        if(!best||distance(candidate,requestedTarget)<distance(best,requestedTarget))best=candidate;
      }
      if(best){target=best;this.emit("navigation-target-adjusted",{agentId:agent.id,requestedTarget,target,reason:"assigned-target-inside-blocking-geometry"});}
    }
    const targetChanged=!agent.navTarget||distance(agent.navTarget,target)>1;
    if(distance(agent.position,target)>.05)agent.facingAngle=Math.atan2(target.z-agent.position.z,target.x-agent.position.x);
    if(targetChanged){agent.navTarget={...target};agent.navStuckTime=0;agent.navFailureCount=0;agent.navStallReported=false;agent.route=[];agent.navPathIndex=0;}
    const fail=(reason,waypoint=null)=>{
      agent.navStuckTime=(agent.navStuckTime??0)+dt;agent.navFailureCount=(agent.navFailureCount??0)+1;
      if(reason==="blocked"||reason==="no-route")agent.navPathUpdatedAt=-Infinity;
      if(agent.navStuckTime>=1.5&&!agent.navStallReported){agent.navStallReported=true;this.emit("navigation-stalled",{agentId:agent.id,target,duration:agent.navStuckTime,failures:agent.navFailureCount,reason});}
      return {success:false,failureReason:reason,actualResult:{position:agent.position,target,waypoint,stuckTime:agent.navStuckTime,failures:agent.navFailureCount}};
    };
    const needsReplan=targetChanged||!agent.route?.length||agent.navPathRevision!==this.navigationRevision||
      this.time-(agent.navPathUpdatedAt??-Infinity)>=.75||agent.navStuckTime>=.75;
    let path=agent.route;
    if(needsReplan){
      path=this.findPath(agent.position,target,{riskAgent:agent});
      if(!path.length||agent.navStuckTime>=.75){
        const recovery=this.findPath(agent.position,target,{cellSize:1.5,clearance:.1,riskAgent:agent});
        if(recovery.length&&(!path.length||distance(recovery[0],path[0])>.75)){
          path=recovery;this.emit("navigation-replanned",{agentId:agent.id,target,reason:"fine-grid-recovery",cellSize:1.5});
        }else if(!path.length)path=recovery;
      }
      agent.route=path;agent.navPathIndex=0;agent.navPathRevision=this.navigationRevision;agent.navPathUpdatedAt=this.time;
    }
    if(!path.length){agent.route=[];return fail("no-route");}
    let pathIndex=Math.max(0,Math.min(path.length-1,agent.navPathIndex??0));
    while(pathIndex<path.length-1&&distance(agent.position,path[pathIndex+1])<distance(agent.position,path[pathIndex])-.05)pathIndex++;
    while(pathIndex<path.length-1&&distance(agent.position,path[pathIndex])<.25)pathIndex++;
    agent.navPathIndex=pathIndex;
    const waypoint=path[pathIndex],dx=waypoint.x-agent.position.x,dz=waypoint.z-agent.position.z,len=Math.hypot(dx,dz);
    if(len<.05){const reached=distance(agent.position,target)<.1;if(reached){agent.navStuckTime=0;agent.navFailureCount=0;agent.navStallReported=false;this.recordEffectiveSupport(agent,intent);return {success:true,actualResult:{reached:true,waypoint}};}return fail("waypoint-no-progress",waypoint);}
    const probe=nextPoint(agent.position,dx/len,dz/len,Math.min(len,agent.speed*dt));
    const waterCost=this.obstacles.filter(o=>o.active&&o.kind==="water"&&containsPoint(probe,o)).reduce((cost,o)=>Math.max(cost,o.movementCost),1);
    const effectiveSpeed=agent.speed*Math.max(.55,1-agent.suppression*.35),step=Math.min(len,effectiveSpeed*dt/waterCost),next={x:agent.position.x+dx/len*step,z:agent.position.z+dz/len*step};
    if(next.x<0||next.z<0||next.x>this.width||next.z>this.height||blockedByGeometry(agent.position,next,this.obstacles,"movement"))return fail("blocked",waypoint);
    if(distance(agent.position,next)<.05)return fail("no-progress",waypoint);
    agent.position=next;agent.navStuckTime=0;agent.navFailureCount=0;agent.navStallReported=false;agent.navLastProgressAt=this.time;
    agent.route=path;const reached=distance(next,target)<.1;if(reached)this.recordEffectiveSupport(agent,intent);return {success:true,actualResult:{position:next,reached,waypoint,movementCost:waterCost,pathLength:path.length}};
  }
  resolveBombBlast(round) {
    const site=this.objectives.find(objective=>objective.id===round.siteId);
    const position=point(this.roundController?.device?.position??site?.position??{x:this.width/2,z:this.height/2});
    const radius=finite(this.roundOptions.bombBlastRadius)&&this.roundOptions.bombBlastRadius>0?this.roundOptions.bombBlastRadius:18;
    const hits=[];
    for(const agent of this.agents.values()){
      if(!agent.alive)continue;
      const distanceToBomb=distance(position,agent.position);
      if(distanceToBomb>radius)continue;
      const falloff=distanceToBomb/radius;
      const occluded=blockedByGeometry(position,agent.position,this.obstacles,"sight");
      const baseDamage=Math.round(230-80*falloff);
      const damage=Math.max(0,Math.round(baseDamage*(occluded?.32:1)));
      if(damage<=0)continue;
      agent.health=Math.max(0,agent.health-damage);
      const eliminated=agent.health<=0;
      if(eliminated){agent.alive=false;agent.route=[];agent.navTarget=null;}
      this.applyConsequence(agent.id,eliminated?"eliminated":"damaged");
      const hit={agentId:agent.id,team:agent.team,position:{...agent.position},distance:Number(distanceToBomb.toFixed(2)),damage,health:agent.health,eliminated,occluded};
      hits.push(hit);this.emit("bomb-blast-hit",hit);
      if(eliminated)this.emit("agent-eliminated",{agentId:agent.id,by:"bomb",weapon:"bomb-explosion",damage});
    }
    const eliminatedIds=hits.filter(hit=>hit.eliminated).map(hit=>hit.agentId);
    if(eliminatedIds.length&&this.coordinator)this.refreshTeamAssignments(true);
    const effect={position,radius,hits,eliminatedIds,siteId:round.siteId,winner:round.winner,time:this.time};
    this.emit("bomb-blast",effect);
    return effect;
  }
  step(dt=0.25,{includeSnapshot=true}={}) {
    if(!finite(dt)||dt<=0||dt>2)throw new RangeError("step dt must be in (0, 2]");
    if(!this.running)return includeSnapshot?this.snapshot():null;
    const scaled=dt*this.speed;this.time=Number((this.time+scaled).toFixed(6));this.tick++;
    if(this.roundRestartAt!==null){
      if(this.time>=this.roundRestartAt)this.beginNextRound();
      else if(this.roundVictoryAt!==null&&this.time>=this.roundVictoryAt){this.emit("round-intermission-tick",{remaining:Math.max(0,this.roundRestartAt-this.time),phase:"victory-banner"});this.emit("simulation-tick",{tick:this.tick,agentCount:this.agents.size});return includeSnapshot?this.snapshot():null;}
    }
    this.updateCombatTimers(scaled);
    this.refreshTeamAssignments(false);
    const ordnanceHistoryStart=this.ordnance.history.length,detonatedEffects=this.ordnance.tick(scaled,this.time,[...this.agents.values()]);
    for(const event of this.ordnance.history.slice(ordnanceHistoryStart))if(event.type==="incendiary-damage")this.emit("incendiary-damage",event);
    for(const effect of detonatedEffects) {
      this.emit("ordnance-detonated",{effectId:effect.id,ordnanceType:effect.type,position:effect.position,hits:effect.hits??[]});
      this.trigger("noise",{position:effect.position,radius:30,sourceId:"ordnance:"+effect.id});
      for(const hit of effect.hits??[]) {
        if(hit.damage>0&&this.roundController?.phase==="planting"&&hit.agentId===this.roundController.carrierId&&this.roundController.cancelPlant("ordnance-hit"))this.emit("plant-cancelled",{agentId:hit.agentId,reason:"ordnance-hit"});
        if(hit.damage>0&&this.roundController?.phase==="defusing"&&hit.agentId===this.roundController.defuserId&&this.roundController.cancelDefuse("ordnance-hit"))this.emit("defuse-cancelled",{agentId:hit.agentId,reason:"ordnance-hit"});
        if(hit.damage>0)this.applyConsequence(hit.agentId,hit.eliminated?"eliminated":"damaged");
        if(hit.eliminated){if(this.coordinator)this.refreshTeamAssignments(true);this.emit("agent-eliminated",{agentId:hit.agentId,by:effect.ownerId,weapon:effect.type});}
      }
    }
    // No synthetic ambient noise: sensory events must have a traceable in-world cause.
    let visible=this.lastVisibleByAgent;
    if(!visible||this.time+1e-8>=this.nextPerceptionAt){visible=this.observe();this.lastVisibleByAgent=visible;this.nextPerceptionAt=this.time+this.perceptionIntervalSeconds;}
    const decisionOrder=[...this.agents.values()].sort((a,b)=>Number(b.captain)-Number(a.captain)||a.team.localeCompare(b.team)||a.id.localeCompare(b.id));
    for(const agent of decisionOrder) {
      if(!agent.alive)continue;
      const candidates=[],visibleIds=visible.get(agent.id)??[],brain=this.runtime.getAgent(agent.id),perceptionRadius=Math.max(12,agent.sightRadius??18);
      const freeMovementIntermission=this.roundRestartAt!==null&&this.roundVictoryAt!==null&&this.time<this.roundVictoryAt;
      if(agent.nextDecisionAt==null){agent.nextDecisionAt=this.time;agent.decisionPhaseOffset=0;agent.lastDecisionAt=null;}
      const shouldDecide=!freeMovementIntermission&&this.time+1e-8>=agent.nextDecisionAt;
      // Build expensive world-model affordances and occlusion-aware ally context only
      // when this agent is due to deliberate, not on every fixed simulation tick.
      const cognitiveContext=shouldDecide?{
        self:{position:agent.position,health:agent.health,maxHealth:agent.maxHealth,ammo:agent.ammo,suppression:agent.suppression},
        allies:[...this.agents.values()].filter(other=>other.alive&&other.team===agent.team&&other.id!==agent.id&&distance(agent.position,other.position)<=perceptionRadius&&!blockedByGeometry(agent.position,other.position,this.obstacles,"sight")).map(other=>({id:other.id,position:other.position,role:other.role})),
        visibleThreatIds:visibleIds,
        bounds:{width:this.width,height:this.height},
        affordances:this.agentAffordances(agent,visibleIds)
      }:null;
      let teamProposal=null;
      const captainId=this.coordinator?.getLeader(agent.team),captain=this.agents.get(String(captainId)),captainIntent=captain?.currentIntent;
      const affordanceGoals=cognitiveContext?.affordances.goals??[],criticalInteraction=affordanceGoals.some(goal=>goal.criticalObjective&&["plant","defuse"].includes(goal.action));
      const captainCombatOrder=["engage","suppress","throw-grenade"].includes(captainIntent?.action);
      const immediateThreat=visibleIds.length>0&&!captainCombatOrder,urgentPersonalGoal=affordanceGoals.some(goal=>goal.urgent||goal.interrupt)&&!captainCombatOrder;
      if(shouldDecide&&captain&&captain.id!==agent.id&&captainIntent?.intentId&&!criticalInteraction&&!immediateThreat&&!urgentPersonalGoal){
        const orderKey=[captain.id,captainIntent.goalId??captainIntent.goalKey,captainIntent.action,captainIntent.target?JSON.stringify(captainIntent.target):""].join("|");
        if(agent.captainOrderKey!==orderKey){
          agent.captainOrderKey=orderKey;agent.captainOrderResponseKey=null;
          const probability=this.captainComplianceChance(agent,captain),accepted=brain.random.next()<probability;
          agent.captainOrderAccepted=accepted;
          const observation=this.roundCaptainObservations.get(agent.id)??{orders:0,followed:0,adapted:0,declined:0};
          observation.orders++;if(!accepted)observation.declined++;this.roundCaptainObservations.set(agent.id,observation);
          this.emit("captain-order-received",{agentId:agent.id,captainId:captain.id,team:agent.team,probability:Number(probability.toFixed(3)),accepted,action:captainIntent.action,goalId:captainIntent.goalId});
          if(!accepted)this.emit("captain-order-declined",{agentId:agent.id,captainId:captain.id,reason:"independent-choice",probability:Number(probability.toFixed(3))});
        }
        if(agent.captainOrderAccepted){
          const goals=cognitiveContext.affordances.goals??[],availableActions=new Set(goals.flatMap(goal=>[goal.action,goal.moveAction]).filter(Boolean));
          const proposedAction=availableActions.has(captainIntent.action)?captainIntent.action:(availableActions.has("team-move")?"team-move":goals.find(goal=>goal.moveAction)?.moveAction??captainIntent.action);
          teamProposal={senderId:captain.id,action:proposedAction,task:"general"};
        }
      }
      let intent=agent.currentIntent;
      if(shouldDecide){if(this.coordinator)brain.config.decision.teamProposalThreshold=this.coordinator.roundNumber<=100?0:.56;intent=this.runtime.decide(agent.id,{now:this.time,candidates,cognitiveContext,...(teamProposal?{teamProposal}:{})});agent.currentIntent=intent;agent.nextDecisionAt=agent.lastDecisionAt==null?this.time+this.decisionIntervalSeconds+agent.decisionPhaseOffset:agent.nextDecisionAt+this.decisionIntervalSeconds;agent.lastDecisionAt=this.time;}
      if(shouldDecide&&agent.captain&&intent?.intentId){
        const issuedKey=[intent.goalId??intent.goalKey,intent.action,intent.target?JSON.stringify(intent.target):""].join("|");
        if(agent.captainOrderIssuedKey!==issuedKey){agent.captainOrderIssuedKey=issuedKey;this.emit("captain-order-issued",{captainId:agent.id,team:agent.team,roundNumber:this.coordinator?.roundNumber??null,action:intent.action,goalId:intent.goalId,target:intent.target});}
      }
      if(shouldDecide&&teamProposal&&agent.captainOrderKey&&agent.captainOrderResponseKey!==agent.captainOrderKey&&intent?.teamResponse){
        const observation=this.roundCaptainObservations.get(agent.id)??{orders:0,followed:0,adapted:0,declined:0};
        if(intent.teamResponse==="follow"){observation.followed++;this.emit("captain-order-followed",{agentId:agent.id,captainId:captain.id,team:agent.team,action:intent.action,goalId:intent.goalId});}
        else if(intent.teamResponse==="adapt"){observation.adapted++;this.emit("captain-order-adapted",{agentId:agent.id,captainId:captain.id,team:agent.team,action:intent.action,goalId:intent.goalId});}
        else {observation.declined++;this.emit("captain-order-declined",{agentId:agent.id,captainId:captain.id,reason:intent.teamResponse});}
        this.roundCaptainObservations.set(agent.id,observation);agent.captainOrderResponseKey=agent.captainOrderKey;
      }
      if(!intent?.intentId)continue;
      const navigationIntent=["move","team-move","approach","reposition","walk","run","sprint","investigate","patrol","take-cover","capture","retreat","flank"].includes(String(intent.action??"").toLowerCase());
      if(!shouldDecide&&!navigationIntent)continue;
      if(String(intent.goalId).startsWith("support:")&&agent.goal!==intent.goalId)this.emit("team-support-committed",{agentId:agent.id,allyId:String(intent.goalId).slice(8),basis:brain.teammates.get(String(intent.goalId).slice(8))?"radio":"sight"});
      if(agent.goal!==intent.goalId&&String(intent.goalId).startsWith("cover-fire:"))this.emit("stealth-cover-selected",{agentId:agent.id,targetId:String(intent.goalId).split(":")[1],position:intent.target,reason:"covered-firing-position"});
      if(agent.goal!==intent.goalId&&String(intent.goalId).startsWith("flank:"))this.emit("flank-approach-selected",{agentId:agent.id,targetId:String(intent.goalId).split(":")[1],position:intent.target,reason:"side-route-around-contact"});
      if(intent.action==="hold"&&String(intent.goalId).startsWith("overwatch:")&&agent.goal!==intent.goalId){
        agent.overwatchTargetId=String(intent.goalId).slice(10);agent.overwatchUntil=this.time+2.5;
        this.emit("overwatch-established",{agentId:agent.id,targetId:agent.overwatchTargetId,position:agent.position,duration:2.5});
      }
      if(agent.goal!==intent.goalId&&String(intent.goalId).startsWith("sound-lead:"))this.emit("sound-investigation-started",{agentId:agent.id,position:intent.target,goalId:intent.goalId,action:intent.action,reason:"heard-sound"});
      agent.lastIntentId=intent.intentId;agent.lastAction=intent.action;agent.goal=intent.goalId;
      const beforePosition={...agent.position},result=this.resolveIntent(agent,intent,scaled);
      const learningReward=this.learningReward(agent,intent,result,beforePosition,scaled);
      this.recordRoundExperience(agent,intent,result,learningReward);
      const verified=this.verifiedReward(agent,intent,result,learningReward);
      const outcome=shouldDecide?this.runtime.recordOutcome(agent.id,intent.intentId,{...result,...(verified==null?{}:{learningReward:verified,learningSource:"sandbox-verified-outcome"})},this.time):{accepted:false,learning:null};
      if(outcome.learning)this.emit("agent-learning-updated",outcome.learning);
      if(!result.success){if(intent.action==="throw-grenade")this.emit("ordnance-throw-failed",{agentId:agent.id,ordnanceType:intent.ordnanceType,target:intent.target,reason:result.failureReason});else this.emit("movement-failed",{agentId:agent.id,action:intent.action,reason:result.failureReason});}
      if(shouldDecide)this.emit("agent-decision",{agentId:agent.id,team:agent.team,intent,success:result.success,actualResult:result.actualResult,outcomeAccepted:outcome.accepted});
    }
    this.updateObjectives(scaled);
    if(this.roundController) {
      const counts={};if(this.coordinator){counts[this.coordinator.attackingTeam]=0;counts[this.coordinator.defendingTeam]=0;}for(const a of this.agents.values())if(a.alive)counts[a.team]=(counts[a.team]||0)+1;
      const before=this.roundController.phase;let round=this.roundController.tick(scaled,this.time,{aliveByTeam:counts});
      if(round.phase==="attack"&&this.roundDeadlineAt!==null&&this.time>=this.roundDeadlineAt){this.roundController.time=this.time;this.roundController.phase="time-expired";this.roundController.winner=this.roundController.config.defendingTeam;this.roundController.reason="round-time-expired";this.roundController.record("round-ended",{winner:this.roundController.winner,reason:this.roundController.reason});round=this.roundController.snapshot();}
      if(round.phase==="exploded"&&before!=="exploded")this.resolveBombBlast(round);
      if(before!==round.phase)this.emit(round.phase==="planted"?"bomb-planted":round.phase==="defused"?"bomb-defused":round.phase==="exploded"?"bomb-exploded":"round-phase-changed",{phase:round.phase,siteId:round.siteId,remaining:round.remaining,winner:round.winner,reason:round.reason});
      if(round.phase==="planted"&&before!=="planted")this.emit("post-plant-awaiting-confirmation",{siteId:round.siteId,recipientTeam:this.coordinator.defendingTeam});
      if(["defused","exploded","eliminated","time-expired"].includes(round.phase)&&this.roundRestartAt===null){this.teamScore[round.winner]=(this.teamScore[round.winner]??0)+1;this.lastRoundResult={roundNumber:this.coordinator?.roundNumber??null,winner:round.winner,reason:round.reason??null,siteId:round.siteId??null,time:this.time};const plantSucceeded=Array.isArray(round.history)&&round.history.some(event=>event.type==="bomb-planted");const strategyOutcome=this.coordinator?.recordRoundOutcome({siteId:round.siteId,winner:round.winner,now:this.time,plantSucceeded});if(strategyOutcome)this.emit("team-strategy-learned",strategyOutcome);const credits=this.settleRoundLearning(round);this.emit("round-ended",{winner:round.winner,reason:round.reason,roundNumber:this.coordinator?.roundNumber??null,score:{...this.teamScore}});this.emit("round-learning-settled",{roundNumber:this.coordinator?.roundNumber??null,winner:round.winner,creditedActions:credits.length,agents:new Set(credits.map(item=>item.agentId)).size,credits:credits.map(({agentId,action,context,attempts,credit,localOutcome,contribution})=>({agentId,action,context,attempts,credit,localOutcome,contribution}))});if(this.autoRestartRounds){this.roundVictoryAt=this.time+this.roundIntermissionSeconds;this.roundRestartAt=this.roundVictoryAt+this.roundVictoryBannerSeconds;this.emit("round-intermission-started",{movementUntil:this.roundVictoryAt,nextRoundAt:this.roundRestartAt,freeMovementSeconds:this.roundIntermissionSeconds,bannerSeconds:this.roundVictoryBannerSeconds,delay:this.roundIntermissionSeconds+this.roundVictoryBannerSeconds});}else this.running=false;}
      if(round.phase==="planted"&&this.roundController.device&&!this.roundController.device.position){
        const site=this.objectives.find(o=>o.id===round.siteId);this.roundController.device.position={...site.position};
        this.trigger("sound-event",{soundType:"plant",position:site.position,radius:18});
        this.emit("bomb-site-sound",{siteId:site.id,radius:18});
      }
    }
    this.emit("simulation-tick",{tick:this.tick,agentCount:this.agents.size});
    return includeSnapshot?this.snapshot():null;
  }
  advance(realSeconds,{maxSteps=1000,stepSeconds=.25,includeSnapshot=true}={}) {
    if(!finite(realSeconds)||realSeconds<0||!Number.isInteger(maxSteps)||maxSteps<1)throw new RangeError("invalid advance request");
    let remaining=realSeconds,steps=0;while(this.running&&remaining>0&&steps<maxSteps){const dt=Math.min(stepSeconds,remaining);this.step(dt,{includeSnapshot:false});remaining-=dt;steps++;}
    return {steps,remaining,snapshot:includeSnapshot?this.snapshot():null};
  }
  getAgent(id) {
    const a=this.agents.get(String(id));if(!a)return null;
    const brain=this.runtime.getAgent(a.id);
    return Object.freeze({...clone(a),learning:brain.learningSnapshot(),perception:Object.freeze({sightRadius:a.sightRadius,knowledge:brain.knowledge(this.time),knownEvidence:brain.memory.snapshot(this.time),beliefs:Object.freeze([...brain.beliefs.values()]),intent:brain.lastDecision??null})});
  }
  learningSummary(){
    const profiles=new Map();
    for(const agent of this.agents.values()){
      const brain=this.runtime.getAgent(agent.id);
      if(brain&&!profiles.has(brain.learningId))profiles.set(brain.learningId,brain.exportLearningState());
    }
    let samples=0,actions=0,agents=0,mistakes=0;
    for(const profile of profiles.values())if(profile?.samples||Object.keys(profile?.decisionMemory?.lessons??{}).length){
      agents++;samples+=profile.samples??0;actions+=Object.keys(profile.actions??{}).length;
      mistakes+=Object.values(profile.decisionMemory?.lessons??{}).reduce((sum,item)=>sum+item.count,0);
    }
    return Object.freeze({samples,agents,actions,mistakes,schema:"solo.wg.policy-learning/v1"});
  }
  exportLearningState(){
    const state=clone(this.runtime.exportLearningState()),roleProfiles=new Map();
    for(const agent of this.agents.values()){
      const personal=state.agents["agent:"+agent.id]??this.runtime.getAgent(agent.id)?.exportLearningState();
      if(!personal)continue;
      const key="team:"+agent.team+":role:"+agent.role;
      let profile=roleProfiles.get(key);
      if(!profile){profile={schema:state.schema,samples:0,actions:{},decisionMemory:{lessons:{}}};roleProfiles.set(key,profile);}
      profile.samples+=personal.samples??0;
      for(const [action,item] of Object.entries(personal.actions??{})){
        const prior=profile.actions[action];
        if(!prior)profile.actions[action]={...item};
        else{const samples=prior.samples+item.samples;profile.actions[action]={value:samples?(prior.value*prior.samples+item.value*item.samples)/samples:0,samples,lastReward:item.lastUpdatedAt>=prior.lastUpdatedAt?item.lastReward:prior.lastReward,lastUpdatedAt:Math.max(prior.lastUpdatedAt??0,item.lastUpdatedAt??0)};}
      }
      for(const [lesson,item] of Object.entries(personal.decisionMemory?.lessons??{})){
        const prior=profile.decisionMemory.lessons[lesson];
        profile.decisionMemory.lessons[lesson]=prior?{...item,count:Math.min(16,prior.count+item.count),lastFailedAt:Math.max(prior.lastFailedAt??0,item.lastFailedAt??0)}:{...item};
      }
    }
    for(const [key,profile] of roleProfiles)state.agents[key]=profile;
    const captainRelations={};for(const agent of this.agents.values()){const captainId=this.captainIds[agent.team];if(!captainId||captainId===agent.id)continue;const brain=this.runtime.getAgent(agent.id),belief=brain.social.get(captainId);captainRelations[agent.id]={captainId,trust:belief.trust,authority:belief.authority,respect:belief.respect,willingness:belief.willingness,competence:brain.social.competence(captainId,"general")};}return Object.freeze({...state,strategyMemory:clone(this.teamStrategyMemory),roundHistory:clone(this.roundLearningHistory),captainIds:{...this.captainIds},captainInitialized:true,captainRelations});
  }
  snapshot() {
    return Object.freeze({time:this.time,tick:this.tick,running:this.running,speed:this.speed,roundDeadlineAt:this.roundDeadlineAt,roundVictoryAt:this.roundVictoryAt,roundRestartAt:this.roundRestartAt,roundIntermissionRemaining:this.roundRestartAt===null?null:Math.max(0,this.roundRestartAt-this.time),roundVictoryRemaining:this.roundVictoryAt===null?null:Math.max(0,this.roundVictoryAt-this.time),roundIntermissionPhase:this.roundRestartAt===null?null:this.time<this.roundVictoryAt?"free-movement":"victory-banner",learning:this.learningSummary(),score:Object.freeze({...this.teamScore}),lastRoundResult:this.lastRoundResult?Object.freeze({...this.lastRoundResult}):null,world:Object.freeze({width:this.width,height:this.height,obstacles:clone(this.obstacles),objectives:clone(this.objectives)}),round:this.roundSnapshot(),ordnance:this.ordnance.snapshot(),agents:Object.freeze([...this.agents.values()].map(a=>this.getAgent(a.id))),events:Object.freeze(this.events.slice(-120))});
  }
}
