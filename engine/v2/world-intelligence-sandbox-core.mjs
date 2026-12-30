/**
 * SOLO:WG deterministic tactical sandbox simulation.
 * Runs the real World Intelligence Core against a small abstract world.
 * The sandbox owns simulation time, geometry, sensing, event injection and
 * movement outcomes; AgentBrain remains the only decision authority.
 */
import { GameBrainRuntime, DeterministicRandom, createEvidenceRecord } from "./world-intelligence-core.mjs";
import { TeamTacticalCoordinator, BombRoundController } from "./world-intelligence-tactical-round.mjs";
import { TacticalOrdnance } from "./world-intelligence-ordnance.mjs";

const finite = Number.isFinite;
const clone = value => structuredClone(value);
const idOf = value => {
  if ((typeof value !== "string" && !Number.isInteger(value)) || String(value).length === 0) throw new TypeError("id must be a non-empty string or integer");
  return String(value);
};
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const distanceToSegment=(p,a,b)=>{const dx=b.x-a.x,dz=b.z-a.z,len=dx*dx+dz*dz,t=len?clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/len,0,1):0;return Math.hypot(p.x-(a.x+t*dx),p.z-(a.z+t*dz));};
const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
const stableHash = value => { let h=2166136261; for(const c of String(value)) h=Math.imul(h^c.charCodeAt(0),16777619); return h>>>0; };
const point = p => ({x:Number(p.x),z:Number(p.z)});
const nextPoint = (p,dx,dz,step) => ({x:p.x+dx*step,z:p.z+dz*step});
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
function normalizeAgent(input) {
  const id=idOf(input.id),team=idOf(input.team),position=validatePoint(input.position,"agent position");
  const sightRadius=input.sightRadius??18,speed=input.speed??3,role=input.role??"rifle",weapon=input.weapon??(role==="scout"?"smg":"rifle");
  const profile=WEAPONS[weapon],maxHealth=input.maxHealth??100,health=input.health??maxHealth,ammo=input.ammo??profile?.magazine,ordnance={he:input.ordnance?.he??1,smoke:input.ordnance?.smoke??1,flash:input.ordnance?.flash??1,incendiary:input.ordnance?.incendiary??1};
  if(!finite(sightRadius)||sightRadius<=0||!finite(speed)||speed<0)throw new RangeError("agent sightRadius and speed are invalid");
  if(!["rifle","entry","support","anchor","scout"].includes(role))throw new RangeError("unsupported agent role: "+role);
  if(!profile)throw new RangeError("unsupported weapon: "+weapon);
  if(!finite(maxHealth)||maxHealth<=0||!finite(health)||health<0||health>maxHealth||!Number.isInteger(ammo)||ammo<0||ammo>profile.magazine)throw new RangeError("agent health or ammunition is invalid");
  if(Object.values(ordnance).some(value=>!Number.isInteger(value)||value<0||value>5))throw new RangeError("agent ordnance inventory must contain integer counts from 0 to 5");
  return {id,team,position,spawnPosition:{...position},sightRadius,speed,ordnance,spawnOrdnance:{...ordnance},flashRemaining:0,alive:input.alive!==false&&health>0,role,weapon,health,maxHealth,ammo,fireCooldown:0,reloadRemaining:0,suppression:0,lastAction:"spawn",lastIntentId:null,knownThreats:[],observedAt:0,goal:null,route:[],searchTarget:null,searchCycle:0};
}

export class TacticalSandbox {
  constructor({seed=1,width=100,height=70,agents=[],obstacles=[],objectives=[],eventInterval=12,autoEvents=true,roundMode="none",roundOptions={},learningState=null,learningConfig={}}={}) {
    if(!finite(width)||!finite(height)||width<=0||height<=0)throw new RangeError("world dimensions must be positive");
    if(!finite(eventInterval)||eventInterval<=0)throw new RangeError("eventInterval must be positive");
    this.seed=seed;this.random=new DeterministicRandom(seed);this.roundSequence=0;this.width=width;this.height=height;this.roundMode=roundMode;this.roundOptions={...roundOptions};this.learningConfig={...learningConfig};
    this.time=0;this.tick=0;this.running=false;this.speed=1;this.eventInterval=eventInterval;this.nextAutoEvent=eventInterval;this.autoEvents=autoEvents;
    this.agents=new Map();this.obstacles=[];this.objectives=[];this.events=[];this.consumedNoise=new Set();this.eventSequence=0;this.evidenceSequence=0;this.listeners=new Set();
    this.runtime=new GameBrainRuntime({seed,learningState,config:{learning:this.learningConfig}});this.ordnance=new TacticalOrdnance({friendlyFire:false});this.lastShared=new Map();this.roundExperience=new Map();this.lastRoundCredit=[];
    for(const obstacle of obstacles)this.addObstacle(obstacle);
    for(const objective of objectives)this.addObjective(objective);
    for(const agent of agents)this.addAgent(agent);
    if(this.roundMode==="demolition")this.initializeRound();
    this.emit("sandbox-created",{seed,width,height,agentCount:this.agents.size});
  }
  initializeRound() {
    const sites=this.objectives.filter(o=>o.id==="A"||o.id==="B");
    if(sites.length!==2)throw new Error("demolition mode requires exactly two sites named A and B");
    for(const site of sites)site.kind="bomb-site";
    const teams=[...new Set([...this.agents.values()].map(a=>a.team))];
    const attackingTeam=this.roundOptions.attackingTeam??(teams.includes("T")?"T":teams[0]);
    const defendingTeam=this.roundOptions.defendingTeam??(teams.includes("CT")?"CT":teams.find(t=>t!==attackingTeam));
    if(!attackingTeam||!defendingTeam||attackingTeam===defendingTeam)throw new Error("demolition mode requires two distinct teams");
    this.coordinator=new TeamTacticalCoordinator({seed:this.seed,attackingTeam,defendingTeam,width:this.width,height:this.height,spacing:this.roundOptions.spacing??7,refreshSeconds:this.roundOptions.refreshSeconds??2.5});this.coordinator.roundNumber=this.roundSequence;
    this.roundController=new BombRoundController({...this.roundOptions,attackingTeam,defendingTeam});
    const plan=this.coordinator.beginRound([...this.agents.values()],sites,this.time);this.roundSequence=this.coordinator.roundNumber;
    const carrier=plan.assignments.find(a=>a.team===attackingTeam&&a.task==="bomb-carrier");
    if(!carrier)throw new Error("demolition round requires at least one attacker");
    this.roundController.begin({siteId:plan.siteId,carrierId:carrier.agentId,now:this.time});this.roundExperience=new Map();
    this.emit("round-started",{roundNumber:plan.roundNumber,attackingTeam,defendingTeam,siteId:plan.siteId,carrierId:carrier.agentId});
    this.applyTeamAssignments();
    return this.roundSnapshot();
  }
  applyTeamAssignments() {
    if(!this.coordinator)return;
    for(const agent of this.agents.values()) {
      const assignment=this.coordinator.get(agent.id);
      if(assignment){agent.teamTask=assignment.task;agent.teamTarget={...assignment.target};agent.assignedSiteId=assignment.siteId;}
      else {agent.teamTask=null;agent.teamTarget=null;agent.assignedSiteId=null;}
    }
  }
  roundSnapshot() {
    return this.roundController?Object.freeze({...this.roundController.snapshot(),assignments:this.coordinator.snapshot().assignments,leaders:this.coordinator.snapshot().leaders,roundNumber:this.coordinator.roundNumber,attackingTeam:this.coordinator.attackingTeam,defendingTeam:this.coordinator.defendingTeam}):null;
  }
  refreshTeamAssignments(force=false) {
    if(!this.coordinator)return;
    this.coordinator.electLeaders([...this.agents.values()],this.time);
    const sites=this.objectives.filter(o=>o.id==="A"||o.id==="B"),round=this.roundController;
    if(round&&["planted","defusing"].includes(round.phase)) {
      const informed=[...this.agents.values()].filter(a=>a.alive&&a.team===this.coordinator.defendingTeam&&this.runtime.getAgent(a.id).memory.recent(this.time,{kind:"objective-alert",minConfidence:.5}).some(e=>e.claim==="bomb-planted-at-site")).map(a=>a.id);
      const currentDefuser=[...this.agents.values()].find(a=>a.alive&&informed.includes(a.id)&&this.coordinator.get(a.id)?.task==="defuser");
      const needsAssignment=informed.some(agentId=>!["defuser","defuse-cover","retake-flank","reserve-retake"].includes(this.coordinator.get(agentId)?.task));
      if(informed.length&&(force||!currentDefuser||needsAssignment))this.coordinator.assignPostPlant([...this.agents.values()],this.objectives.find(o=>o.id===round.siteId),this.time,informed);
    } else if(round&&["attack","planting"].includes(round.phase)) {
      const defenders=[...this.agents.values()].filter(a=>a.alive&&a.team===this.coordinator.defendingTeam);
      const contacts=defenders.flatMap(observer=>this.runtime.getAgent(observer.id).memory.recent(this.time,{kind:"visual-contact",minConfidence:.65})
        .filter(e=>e.subjectId&&e.position&&this.time-e.observedAt<=4)
        .map(e=>({...e,observerId:observer.id})))
        .sort((a,b)=>b.observedAt-a.observedAt||b.confidence-a.confidence||String(a.observerId).localeCompare(String(b.observerId)));
      const contact=contacts.find(e=>sites.some(site=>distance(e.position,site.position)<=26));
      if(contact) {
        const previousContact=this.coordinator.contactId,previousRefresh=this.coordinator.nextRefresh;
        this.coordinator.assignContact([...this.agents.values()],{id:contact.subjectId,team:this.coordinator.defendingTeam,position:contact.position},this.time,force);
        if(this.coordinator.contactId!==previousContact||this.coordinator.nextRefresh!==previousRefresh)
          this.emit("defensive-contact-coordinated",{team:this.coordinator.defendingTeam,contactId:contact.subjectId,observerId:contact.observerId});
      } else this.coordinator.assign([...this.agents.values()],sites,this.time,force);
    } else this.coordinator.assign([...this.agents.values()],sites,this.time,force);
    this.applyTeamAssignments();
    if(round&&["attack","planting"].includes(round.phase)) {
      const carrier=this.agents.get(round.carrierId);
      if(!carrier?.alive) {
        const replacement=[...this.agents.values()].filter(a=>a.alive&&a.team===this.coordinator.attackingTeam).sort((a,b)=>distance(a.position,this.objectives.find(o=>o.id===round.siteId).position)-distance(b.position,this.objectives.find(o=>o.id===round.siteId).position))[0];
        if(replacement){const previousCarrierId=round.carrierId,planting=round.phase==="planting";round.transferCarrier(replacement.id);if(planting)this.emit("plant-cancelled",{agentId:previousCarrierId,reason:"carrier-transferred"});this.coordinator.assign([...this.agents.values()],sites,this.time,true);this.applyTeamAssignments();this.emit("bomb-carrier-transferred",{agentId:replacement.id,previousCarrierId});}
      }
    }
  }
  addAgent(input) {
    const agent=normalizeAgent(input);if(agent.position.x<0||agent.position.z<0||agent.position.x>this.width||agent.position.z>this.height)throw new RangeError("agent position is outside world bounds");if(this.agents.has(agent.id))throw new Error("duplicate sandbox agent: "+agent.id);
    this.runtime.registerAgent({id:agent.id,team:agent.team});this.agents.set(agent.id,agent);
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
      elevation:{blocksMovement:false,blocksSight:false,movementCost:1,cover:0}
    };
    if(!defaults[kind])throw new RangeError("unsupported obstacle kind: "+kind);
    const base=defaults[kind],movementCost=input.movementCost??base.movementCost,cover=input.cover??base.cover;
    if(!finite(movementCost)||movementCost<1||!finite(cover)||cover<0||cover>1)throw new RangeError("obstacle movementCost or cover is invalid");
    const o={id,x,z,width,depth,kind,active:input.active!==false,open:input.open===true,
      blocksMovement:input.blocksMovement??base.blocksMovement,blocksSight:input.blocksSight??base.blocksSight,
      movementCost,cover,elevation:input.elevation??(kind==="elevation"?2:0)};
    if(!finite(o.elevation)||o.elevation<0)throw new RangeError("obstacle elevation must be non-negative");
    if(typeof o.blocksMovement!=="boolean"||typeof o.blocksSight!=="boolean")throw new TypeError("obstacle blocking flags must be boolean");
    this.obstacles.push(o);return clone(o);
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
    agent.position=p;if(updateSpawn)agent.spawnPosition={...p};agent.route=[];
    this.emit("agent-moved",{agentId:agent.id,position:p,updateSpawn});return this.getAgent(agent.id);
  }
  removeObstacle(obstacleId) {
    const index=this.obstacles.findIndex(o=>o.id===idOf(obstacleId));
    if(index<0)throw new RangeError("unknown obstacle: "+obstacleId);
    const [removed]=this.obstacles.splice(index,1);this.emit("obstacle-removed",{obstacleId:removed.id});return clone(removed);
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
    this.running=false;this.time=0;this.tick=0;this.nextAutoEvent=this.eventInterval;this.events=[];this.consumedNoise.clear();this.eventSequence=0;this.evidenceSequence=0;
    for(const a of this.agents.values()){a.position={...a.spawnPosition};a.alive=true;a.health=a.maxHealth;a.ammo=WEAPONS[a.weapon].magazine;a.fireCooldown=0;a.reloadRemaining=0;a.suppression=0;a.flashRemaining=0;a.ordnance={...a.spawnOrdnance};a.lastAction="spawn";a.lastIntentId=null;a.knownThreats=[];a.goal=null;a.route=[];a.searchTarget=null;a.searchCycle=0;}
    for(const objective of this.objectives){objective.ownerTeam=objective.spawnOwnerTeam;objective.progress={};objective.contested=false;}
    this.roundController=null;this.coordinator=null;this.ordnance=new TacticalOrdnance({friendlyFire:false});
    const learningState=this.runtime.exportLearningState();this.runtime=new GameBrainRuntime({seed:this.seed,learningState,config:{learning:this.learningConfig}});this.lastShared=new Map();for(const a of this.agents.values())this.runtime.registerAgent({id:a.id,team:a.team});
    if(!keepAgents){this.agents.clear();this.runtime=new GameBrainRuntime({seed:this.seed,learningState,config:{learning:this.learningConfig}});}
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
      obstacle.active=true;this.emit("obstacle-blocked",{obstacleId:obstacle.id});return true;
    }
    if(type==="unblock-obstacle") {
      const obstacle=this.obstacles.find(o=>o.id===idOf(payload.obstacleId));if(!obstacle)throw new RangeError("unknown obstacle");
      obstacle.active=false;this.emit("obstacle-cleared",{obstacleId:obstacle.id});return true;
    }
    if(type==="open-obstacle"||type==="close-obstacle") {
      const obstacle=this.obstacles.find(o=>o.id===idOf(payload.obstacleId));if(!obstacle)throw new RangeError("unknown obstacle");
      if(obstacle.kind!=="door"&&obstacle.kind!=="gate")throw new RangeError("only doors and gates can be opened or closed");
      obstacle.open=type==="open-obstacle";this.emit(obstacle.open?"obstacle-opened":"obstacle-closed",{obstacleId:obstacle.id});return true;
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
        const position=visible?enemy.position:belief?.position;
        if(position)threats.push({position,range:WEAPONS[enemy.weapon]?.range??24,weight:visible?1:.55});
      }
    }
    const riskAt=p=>threats.reduce((sum,t)=>sum+Math.max(0,1-distance(p,t.position)/t.range)*t.weight,0);
    const bombRunner=Boolean(riskAgent&&this.roundController&&["planted","defusing"].includes(this.roundController.phase)&&this.coordinator?.get(riskAgent.id)?.task==="defuser"),riskScale=bombRunner?5.6:2.4;
    const coverAt=p=>this.obstacles.filter(o=>o.active&&o.cover>0).reduce((best,o)=>{
      const dx=Math.max(o.x-p.x,0,p.x-(o.x+o.width)),dz=Math.max(o.z-p.z,0,p.z-(o.z+o.depth));
      const d=Math.hypot(dx,dz);return d<5?Math.max(best,o.cover*(1-d/5)):best;
    },0);
    const hazardAt=p=>this.ordnance.effects.filter(e=>e.type==="incendiary"&&e.expiresAt>this.time).reduce((sum,e)=>sum+Math.max(0,1-distance(p,e.position)/e.radius),0);
    const directHazard=Array.from({length:Math.max(2,Math.ceil(distance(start,target)/2))},(_,i)=>hazardAt({x:start.x+(target.x-start.x)*i/Math.max(1,Math.ceil(distance(start,target)/2)-1),z:start.z+(target.z-start.z)*i/Math.max(1,Math.ceil(distance(start,target)/2)-1)})).reduce((a,b)=>a+b,0)/Math.max(2,Math.ceil(distance(start,target)/2));
    const directRisk=riskAgent?Array.from({length:Math.max(2,Math.ceil(distance(start,target)/2))},(_,i)=>riskAt({x:start.x+(target.x-start.x)*i/Math.max(1,Math.ceil(distance(start,target)/2)-1),z:start.z+(target.z-start.z)*i/Math.max(1,Math.ceil(distance(start,target)/2)-1)})).reduce((a,b)=>a+b,0)/Math.max(2,Math.ceil(distance(start,target)/2)):0;
    const inside=p=>p.x>=0&&p.z>=0&&p.x<=this.width&&p.z<=this.height;
    if(!inside(start)||!inside(target))return [];
    if(!blockedByGeometry(start,target,this.obstacles,"movement")&&directRisk<.08&&directHazard<.02)return [{x:target.x,z:target.z}];
    const cols=Math.ceil(this.width/cellSize),rows=Math.ceil(this.height/cellSize);
    const index=(x,z)=>z*cols+x,coords=i=>({x:i%cols,z:Math.floor(i/cols)});
    const center=(x,z)=>({x:Math.min(this.width,(x+.5)*cellSize),z:Math.min(this.height,(z+.5)*cellSize)});
    const blocked=(x,z)=>{
      if(x<0||z<0||x>=cols||z>=rows)return true;
      const p=center(x,z);
      return this.obstacles.some(o=>obstacleBlocks(o,"movement")&&p.x>=o.x-clearance&&p.x<=o.x+o.width+clearance&&p.z>=o.z-clearance&&p.z<=o.z+o.depth+clearance);
    };
    const cell=p=>({x:Math.min(cols-1,Math.floor(p.x/cellSize)),z:Math.min(rows-1,Math.floor(p.z/cellSize))});
    const from=cell(start),to=cell(target);
    if(blocked(from.x,from.z)||blocked(to.x,to.z))return [];
    const startId=index(from.x,from.z),goalId=index(to.x,to.z);
    if(startId===goalId)return [{x:target.x,z:target.z}];
    const open=new Set([startId]),came=new Map(),g=new Map([[startId,0]]),fScore=new Map([[startId,Math.hypot(to.x-from.x,to.z-from.z)]]);
    const baseDirs=[[-1,0,1],[1,0,1],[0,-1,1],[0,1,1],[-1,-1,Math.SQRT2],[1,-1,Math.SQRT2],[-1,1,Math.SQRT2],[1,1,Math.SQRT2]],salt=stableHash(`${this.seed}:${riskAgent?.id??"world"}:${target.x.toFixed(2)}:${target.z.toFixed(2)}:${cellSize}`),rotation=salt%baseDirs.length,dirs=[...baseDirs.slice(rotation),...baseDirs.slice(0,rotation)];
    let found=false,iterations=0;
    while(open.size&&iterations++<cols*rows){
      let current=null,best=Infinity;
      for(const id of open){const score=(fScore.get(id)??Infinity)+((stableHash(`${salt}:${id}`)%1000)*1e-8);if(score<best){best=score;current=id;}}
      if(current===goalId){found=true;break;}
      open.delete(current);const c=coords(current);
      for(const [dx,dz,cost] of dirs){
        const nx=c.x+dx,nz=c.z+dz;if(blocked(nx,nz))continue;
        if(dx&&dz&&(blocked(c.x+dx,c.z)||blocked(c.x,c.z+dz)))continue;
        const next=index(nx,nz),p=center(nx,nz),riskPenalty=riskAgent?riskAt(p)*riskScale:0,hazardPenalty=hazardAt(p)*12,coverDiscount=riskAgent?coverAt(p)*.22:0,tentative=(g.get(current)??Infinity)+cost+riskPenalty+hazardPenalty-coverDiscount;
        if(tentative>=(g.get(next)??Infinity))continue;
        came.set(next,current);g.set(next,tentative);
        fScore.set(next,tentative+Math.hypot(to.x-nx,to.z-nz));
        open.add(next);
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
  visible(observer,target) {
    const observerHeight=this.obstacles.filter(o=>o.active&&o.kind==="elevation"&&containsPoint(observer.position,o)).reduce((h,o)=>Math.max(h,o.elevation),0);
    const targetHeight=this.obstacles.filter(o=>o.active&&o.kind==="elevation"&&containsPoint(target.position,o)).reduce((h,o)=>Math.max(h,o.elevation),0);
    const effectiveRange=observer.sightRadius+observerHeight*3-targetHeight;
    const smoke=this.ordnance?.effects?.some(e=>e.type==="smoke"&&distanceToSegment(e.position,observer.position,target.position)<=e.radius);
    return observer.alive&&observer.flashRemaining<=0&&target.alive&&observer.team!==target.team&&distance(observer.position,target.position)<=effectiveRange&&!smoke&&!blockedByGeometry(observer.position,target.position,this.obstacles,"sight");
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
    }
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
      const accepted=this.runtime.ingest(message.recipientId,{evidenceId:"relay:"+message.messageId+":"+message.recipientId,kind:payload.kind,observerId:message.recipientId,recipientId:message.recipientId,sourceId:message.senderId,observedAt:payload.observedAt,receivedAt:this.time,confidence:payload.confidence,claim:payload.claim,subjectId:payload.subjectId,position:payload.position,parentEvidenceId:message.originalMessageId,relayChain:[message.senderId],expiresAt:message.expiresAt,tags:payload.tags??[]},this.time);
      if(accepted.accepted)this.emit(payload.kind==="sound-contact"?"team-sound-report-received":"team-report-received",{senderId:message.senderId,recipientId:message.recipientId,subjectId:payload.subjectId});
    }
    for(const event of this.events)if(event.type==="noise-heard"&&event.time<=this.time&&!this.consumedNoise.has(event.id)) {
      this.consumedNoise.add(event.id);
      for(const a of this.agents.values())if(a.alive&&distance(a.position,event.data.position)<=event.data.radius) {
        const soundEvidence={evidenceId:"sim-evidence:"+(++this.evidenceSequence),kind:"sound-contact",observerId:a.id,sourceId:event.data.sourceId,observedAt:event.time,receivedAt:this.time,confidence:event.data.confidence??.45,claim:event.data.claim??"possible-enemy-nearby",subjectId:"unknown",position:event.data.position,expiresAt:this.time+(event.data.soundType==="explosion"?6:10),tags:["sound:"+String(event.data.soundType??"unknown")]};
        const accepted=this.runtime.ingest(a.id,soundEvidence,this.time);
        const shareKey="sound:"+event.id+":"+a.id,last=this.lastShared.get(shareKey)??-Infinity;
        if(accepted.accepted&&this.time-last>=2) {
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
  agentAffordances(agent) {
    const brain=this.runtime.getAgent(agent.id),goals=[],round=this.roundController,sites=this.objectives.filter(o=>o.id==="A"||o.id==="B");
    if(round&&this.coordinator){
      const attacking=agent.team===this.coordinator.attackingTeam,site=this.objectives.find(o=>o.id===round.siteId);
      if(["attack","planting"].includes(round.phase)&&site){
        if(attacking){
          goals.push({id:site.id,kind:"objective",position:site.position,action:agent.id===round.carrierId&&round.phase==="attack"?"plant":null,moveAction:"team-move",interactionRange:round.config.plantRadius,priority:agent.id===round.carrierId ? .98 : .72,urgent:agent.id===round.carrierId});
        }else for(const option of sites)goals.push({id:"defend:"+option.id,kind:"defend",position:option.position,moveAction:"team-move",priority:option.id===site.id ? .78 : .58});
      }else if(["planted","defusing"].includes(round.phase)&&site){
        if(attacking)goals.push({id:"postplant:"+site.id,kind:"defend",position:site.position,moveAction:"team-move",priority:.86});
        else{
          const bomb=brain.belief("bomb","bomb-planted-at-site");
          if(bomb?.position){
            goals.push({id:"bomb-response",kind:"objective",position:bomb.position,action:agent.id===round.defuserId&&round.phase==="planted"?"defuse":null,moveAction:"team-move",interactionRange:round.config.defuseRadius,priority:agent.id===round.defuserId ? .99 : .84,urgent:agent.id===round.defuserId});
          }else for(const option of sites)goals.push({id:"search-site:"+option.id,kind:"investigate",position:option.position,moveAction:"team-move",priority:.62});
        }
      }
    }else{
      for(const objective of this.objectives)if(objective.ownerTeam!==agent.team)goals.push({id:objective.id,kind:"objective",position:objective.position,action:"capture",moveAction:"move",interactionRange:objective.captureRadius,priority:.78});
    }
    const known=brain.buildWorldModel(this.time,{self:{position:agent.position,health:agent.health,maxHealth:agent.maxHealth,ammo:agent.ammo,suppression:agent.suppression}});
    const safePositions=[];
    if(known.healthRatio<.8||known.threats.length||known.suppression>.2){
      const obstacles=this.obstacles.filter(o=>o.active&&o.cover>0).sort((a,b)=>distance(agent.position,{x:a.x+a.width/2,z:a.z+a.depth/2})-distance(agent.position,{x:b.x+b.width/2,z:b.z+b.depth/2})).slice(0,3);
      for(const obstacle of obstacles){
        const cx=obstacle.x+obstacle.width/2,cz=obstacle.z+obstacle.depth/2,offset=2;
        for(const [side,position] of [[0,{x:obstacle.x-offset,z:cz}],[1,{x:obstacle.x+obstacle.width+offset,z:cz}],[2,{x:cx,z:obstacle.z-offset}],[3,{x:cx,z:obstacle.z+obstacle.depth+offset}]]){
          if(position.x<1||position.z<1||position.x>this.width-1||position.z>this.height-1)continue;
          if(this.obstacles.some(o=>o.active&&position.x>=o.x&&position.x<=o.x+o.width&&position.z>=o.z&&position.z<=o.z+o.depth))continue;
          safePositions.push({id:obstacle.id+":"+side,position});
        }
      }
    }
    const weapon=WEAPONS[agent.weapon];
    return {goals,safePositions,weapon:{canEngage:true,range:weapon.range,canReload:agent.ammo<weapon.magazine},maxTravelDistance:Math.hypot(this.width,this.height)*.6};
  }
  candidates(agent,visibleIds) {
    const brain=this.runtime.getAgent(agent.id),known=[];
    for(const enemy of this.agents.values())if(enemy.team!==agent.team&&enemy.alive) {
      const visible=visibleIds.includes(enemy.id);
      const belief=brain.belief(enemy.id,"enemy-visible")??brain.belief(enemy.id,"ally-reported-enemy");
      const position=visible?enemy.position:belief?.position;
      if(belief&&position)known.push({enemy,belief,visible,position});
    }
    const nearest=known.sort((a,b)=>distance(agent.position,a.position)-distance(agent.position,b.position))[0];
    // Tactical assessment must use only contacts in this agent's evidence/belief set.
    // Counting live but unseen opponents here would leak omniscient world state.
    const enemyCluster=nearest?known.filter(contact=>distance(contact.position,nearest.position)<=7).length:0;
    const localAllies=[...this.agents.values()].filter(a=>a.alive&&a.team===agent.team&&distance(a.position,agent.position)<=12).length;
    const healthRatio=agent.maxHealth>0?agent.health/agent.maxHealth:0;
    const nearestDistance=nearest?distance(agent.position,nearest.position):Infinity;
    const enemyAdvantage=nearest?Math.max(0,enemyCluster-localAllies):0;
    const danger=nearest?clamp((1-nearestDistance/28)*.42+enemyAdvantage*.16+(1-healthRatio)*.28+agent.suppression*.18,0,1):0;
    const sound=brain.memory.recent(this.time,{kind:"sound-contact",minConfidence:.3}).filter(e=>e.position).sort((a,b)=>b.receivedAt-a.receivedAt||String(b.evidenceId).localeCompare(String(a.evidenceId),undefined,{numeric:true}))[0];
    const confirmedBomb=brain.belief("bomb","bomb-planted-at-site"),confirmedPlantSound=Boolean(confirmedBomb&&sound&&(sound.claim==="possible-objective-interaction-nearby"||sound.tags?.includes("sound:plant")));
    const defuserDuty=Boolean(this.roundController&&["planted","defusing"].includes(this.roundController.phase)&&this.coordinator&&agent.team===this.coordinator.defendingTeam&&((this.coordinator.get(agent.id)?.task==="defuser"&&confirmedBomb?.position)||agent.id===this.roundController.defuserId));

    const profiles={
      rifle:{objective:.8,threat:.8,survival:.55,information:.65,route:.7,role:.6,coordination:.55,cover:.65},
      entry:{objective:.9,threat:.95,survival:.3,information:.65,route:.8,role:.9,coordination:.5,cover:.45},
      support:{objective:.6,threat:.55,survival:.7,information:.9,route:.65,role:.9,coordination:.95,cover:.9},
      anchor:{objective:.75,threat:.6,survival:.95,information:.6,route:.5,role:.95,coordination:.7,cover:1},
      scout:{objective:.55,threat:.7,survival:.5,information:.98,route:.95,role:.9,coordination:.45,cover:.5}
    };
    const profile=profiles[agent.role]??profiles.rifle;
    const candidates=[{id:"hold",action:"hold",target:agent.position,scores:{survival:profile.survival,information:profile.information*.3,role:profile.role,commitment:.25},reasonCodes:["maintain-position","role:"+agent.role]}];
    const knownCapturedObjectives=brain.memory.recent(this.time,{kind:"objective-alert",minConfidence:.7})
      .filter(e=>e.claim==="enemy-captured-objective"&&e.subjectId&&e.position)
      .sort((a,b)=>b.receivedAt-a.receivedAt);
    for(const report of knownCapturedObjectives) {
      const captured=this.objectives.find(o=>o.id===report.subjectId);
      if(!captured||captured.ownerTeam===agent.team)continue;
      candidates.push({id:"retake-captured:"+captured.id,action:"team-move",goalId:captured.id,target:report.position,
        plan:{id:"retake-objective:"+captured.id,steps:[{id:"move-to-captured-objective",action:"team-move",target:report.position},{id:"secure-captured-objective",action:"capture",target:report.position}]},
        scores:{objective:1,threat:.8,information:1,route:1,role:profile.role,coordination:1,commitment:1},
        reasonCodes:["enemy-objective-capture-reported","retake-initiative","objective:"+captured.id,"role:"+agent.role]});
    }
    const objectives=this.objectives.filter(o=>o.ownerTeam===null)
      .sort((a,b)=>distance(agent.position,a.position)-distance(agent.position,b.position));
    const objective=objectives[0];
    if(objective)candidates.push({id:"capture:"+objective.id,action:"capture",goalId:objective.id,target:objective.position,plan:{id:"objective-control:"+objective.id,steps:[{id:"approach-control-point",action:"capture",target:objective.position},{id:"hold-control-point",action:"capture",target:objective.position}]},scores:{objective:profile.objective,route:profile.route,role:profile.role,coordination:profile.coordination,commitment:.65},reasonCodes:["capture-control-point","objective:"+objective.id,"role:"+agent.role]});
    if(sound&&!confirmedPlantSound&&(!nearest||!nearest.visible)&&this.time-sound.receivedAt<=10)candidates.push({id:"investigate-sound:"+sound.evidenceId,action:"investigate",goalId:"unknown-sound",target:sound.position,scores:{objective:.15,information:1,route:1,threat:.65,survival:.8,role:profile.role,coordination:.6,commitment:.75},reasonCodes:["sound-only-evidence","uncertain-source","investigate-last-known-sound"]});
    if(nearest) {
      const retreatNeeded=danger>=.72||(healthRatio<=.35&&nearestDistance<=26),emergencyRetreat=danger>=.92||healthRatio<=.12||(defuserDuty&&nearest.visible&&nearestDistance<=18);
      if((!defuserDuty&&retreatNeeded)||(defuserDuty&&emergencyRetreat)) {
        const awayX=agent.position.x-nearest.position.x,awayZ=agent.position.z-nearest.position.z,awayLength=Math.hypot(awayX,awayZ)||1;
        const ax=awayX/awayLength,az=awayZ/awayLength,px=-az,pz=ax;
        const retreatPoints=[
          {x:agent.position.x+ax*11,z:agent.position.z+az*11},
          {x:agent.position.x+ax*8+px*7,z:agent.position.z+az*8+pz*7},
          {x:agent.position.x+ax*8-px*7,z:agent.position.z+az*8-pz*7}
        ];
        const currentMinThreatDistance=known.length?Math.min(...known.map(contact=>distance(agent.position,contact.position))):nearestDistance;
        const safeRetreats=retreatPoints.filter(p=>p.x>=0&&p.z>=0&&p.x<=this.width&&p.z<=this.height)
          .map(target=>({target,path:this.findPath(agent.position,target,{riskAgent:agent})}))
          .filter(item=>item.path.length>0)
          .map(item=>{
            const minThreatDistance=known.length?Math.min(...known.map(contact=>distance(item.target,contact.position))):distance(item.target,nearest.position);
            const occludedThreats=known.filter(contact=>blockedByGeometry(contact.position,item.target,this.obstacles,"sight")).length;
            const routeLength=item.path.reduce((sum,p,i)=>sum+distance(i?item.path[i-1]:agent.position,p),0);
            return{...item,minThreatDistance,occludedThreats,value:minThreatDistance+occludedThreats*6-routeLength*.25};
          })
          .filter(item=>item.occludedThreats===known.length&&item.minThreatDistance>=currentMinThreatDistance-1)
          .sort((a,b)=>b.value-a.value);
        if(safeRetreats.length) {
          const target=safeRetreats[0].target;
          candidates.push({id:"retreat-from:"+nearest.enemy.id,action:"retreat",goalId:nearest.enemy.id,target,urgent:danger>=.78||healthRatio<=.22||(defuserDuty&&nearest.visible&&nearestDistance<=18),
            scores:{survival:1,threat:danger,resources:1-healthRatio,route:1,role:profile.cover,coordination:.9,commitment:1},
            reasonCodes:["enemy-contact","danger-assessment","retreat-to-safer-position",...(healthRatio<=.35?["low-health-under-contact"]:[]),...(enemyAdvantage>0?["outnumbered-by-known-enemies"]:[])]});
        }
      }
      const currentlyProtected=blockedByGeometry(nearest.position,agent.position,this.obstacles,"sight");
      if(currentlyProtected&&!nearest.visible&&!defuserDuty) {
        const dx=nearest.position.x-agent.position.x,dz=nearest.position.z-agent.position.z,len=Math.hypot(dx,dz)||1,px=-dz/len,pz=dx/len;
        const repositionPoints=[
          {x:agent.position.x+px*8,z:agent.position.z+pz*8},
          {x:agent.position.x-px*8,z:agent.position.z-pz*8},
          {x:agent.position.x+px*5-dx/len*4,z:agent.position.z+pz*5-dz/len*4},
          {x:agent.position.x-px*5-dx/len*4,z:agent.position.z-pz*5-dz/len*4}
        ];
        const reposition=safeFlankPoint(repositionPoints,this.width,this.height,p=>!blockedByGeometry(nearest.position,p,this.obstacles,"sight")&&this.findPath(agent.position,p,{riskAgent:agent}).length>0);
        if(reposition)candidates.push({id:"cover-reposition:"+nearest.enemy.id,action:"flank",goalId:nearest.enemy.id,target:reposition,
          scores:{objective:.62,threat:.9,information:1,survival:.82,route:1,role:profile.role,coordination:.9,commitment:.92},
          reasonCodes:["reposition-from-cover","avoid-cover-camping","seek-new-line-of-sight","search-known-threat"]});
      }
      if(!defuserDuty&&(nearest.visible||currentlyProtected)&&nearestDistance>WEAPONS[agent.weapon].range&&nearestDistance<=Math.min(agent.sightRadius,WEAPONS[agent.weapon].range*2.5)) {
        const dx=nearest.position.x-agent.position.x,dz=nearest.position.z-agent.position.z,len=Math.hypot(dx,dz)||1;
        const fx=dx/len,fz=dz/len,px=-fz,pz=fx;
        const flankPoints=[
          {x:nearest.position.x-fx*2+px*8,z:nearest.position.z-fz*2+pz*8},
          {x:nearest.position.x-fx*2-px*8,z:nearest.position.z-fz*2-pz*8}
        ];
        const flank=safeFlankPoint(flankPoints, this.width, this.height, p=>this.findPath(agent.position,p,{riskAgent:agent}).length>0);
        if(flank)candidates.push({id:"flank:"+nearest.enemy.id,action:"flank",goalId:nearest.enemy.id,target:flank, 
          scores:{objective:.25,threat:.92,information:.95,survival:.85,route:1,role:profile.role,coordination:.9,commitment:.9},
          reasonCodes:["enemy-contact","weapon-out-of-range","seek-flanking-angle","use-known-contact-position",...(currentlyProtected?["reposition-from-cover","avoid-cover-camping"]:[])]});
      }
      if(defuserDuty&&nearest.visible&&enemyCluster>=2&&nearestDistance<=22&&(agent.ordnance?.smoke??0)>0) {
        const target={x:(agent.position.x+nearest.position.x)/2,z:(agent.position.z+nearest.position.z)/2};
        candidates.push({id:"defuser-smoke-screen:"+nearest.enemy.id,action:"throw-grenade",ordnanceType:"smoke",goalId:nearest.enemy.id,target,urgent:true,
          scores:{objective:.95,threat:.85,survival:1,information:.3,role:profile.role,resources:.9,route:.8,coordination:1,commitment:1},
          reasonCodes:["enemy-contact","defuse-approach-screen","break-enemy-line-of-sight","defuser-objective-priority"]});
      }
      if(!defuserDuty)for(const type of ["he","smoke","flash","incendiary"])if((agent.ordnance?.[type]??0)>0&&distance(agent.position,nearest.position)<=({he:24,smoke:22,flash:22,incendiary:18}[type])&&(!nearest.visible||enemyCluster>=2)&&!((type==="he"||type==="incendiary")&&[...this.agents.values()].some(a=>a.alive&&a.team===agent.team&&distance(a.position,nearest.position)<=({he:7,incendiary:6}[type]))))candidates.push({id:"ordnance:"+type+":"+nearest.enemy.id,action:"throw-grenade",ordnanceType:type,goalId:nearest.enemy.id,target:nearest.position,scores:{threat:type==="he"?.9:type==="incendiary"?.72:type==="flash"?.55:.35,objective:type==="incendiary"?.8:.55,survival:type==="he"?.4:type==="incendiary"?.5:.65,information:.45,role:profile.role,resources:.45,coordination:.5},reasonCodes:["enemy-evidence", "ordnance-utility:"+type,"check-friendly-risk-before-throw"]});
      if(nearest.visible&&distance(agent.position,nearest.position)<=WEAPONS[agent.weapon].range&&agent.ammo>0&&agent.reloadRemaining<=0&&(!defuserDuty||nearestDistance<=5))
        candidates.push({id:"engage:"+nearest.enemy.id,action:"engage",goalId:nearest.enemy.id,target:nearest.position,urgent:true,scores:{threat:1,survival:.9,resources:1,role:profile.role,coordination:profile.coordination,commitment:1},reasonCodes:["visible-contact","weapon-in-range","engage-before-investigate","role:"+agent.role]});
      else if(nearest.visible&&!defuserDuty)candidates.push({id:"investigate-contact",action:"investigate",goalId:nearest.enemy.id,target:nearest.position,scores:{objective:.25,threat:1,information:.85,survival:.85,route:1,role:profile.role,coordination:profile.coordination,commitment:.8},reasonCodes:["visual-contact-outside-weapon-range","role:"+agent.role]});
      else if(!defuserDuty)candidates.push({id:"search-last-known",action:"investigate",goalId:nearest.enemy.id,target:nearest.position,scores:{objective:.2,threat:.7,information:.95,survival:.85,route:1,role:profile.role,coordination:profile.coordination,commitment:.8},reasonCodes:["search-last-known-position","ally-intelligence-or-memory"]});
      // Cover is a transition, not a permanent objective: once occluded from
      // the last-known threat, the agent should resume objective/team decisions.
      if(!currentlyProtected&&!defuserDuty)for(const obstacle of this.obstacles)if(obstacle.active&&obstacle.cover>0) {
        const cx=obstacle.x+obstacle.width/2,cz=obstacle.z+obstacle.depth/2,offset=2;
        const positions=[
          {x:obstacle.x-offset,z:cz},{x:obstacle.x+obstacle.width+offset,z:cz},
          {x:cx,z:obstacle.z-offset},{x:cx,z:obstacle.z+obstacle.depth+offset}
        ];
        for(let side=0;side<positions.length;side++) {
          const position=positions[side];
          if(position.x<0||position.z<0||position.x>this.width||position.z>this.height)continue;
          if(!blockedByGeometry(nearest.position,position,this.obstacles,"sight"))continue;
          if(!this.findPath(agent.position,position).length)continue;
          candidates.push({id:"cover:"+obstacle.id+":"+side,action:"take-cover",goalId:obstacle.id,target:position,scores:{survival:1,threat:.72,route:.45,role:profile.cover,coordination:profile.coordination},reasonCodes:["seek-cover-from-contact","line-of-sight-blocked","role:"+agent.role]});
        }
      }
    } else candidates.push({id:"patrol",action:"patrol",target:{x:this.width*.5,z:this.height*.5},scores:{information:profile.information,route:profile.route,role:profile.role,objective:.25},reasonCodes:["no-known-contact","role:"+agent.role]});
    if(agent.ammo===0||agent.reloadRemaining>0)candidates.push({id:"reload",action:"reload",target:agent.position,urgent:true,scores:{resources:1,survival:1,role:1,commitment:1,objective:.5,route:.5},reasonCodes:[agent.reloadRemaining>0?"reload-in-progress":"empty-magazine"]});
    if(this.roundController&&this.coordinator) {
      const round=this.roundController,assignment=this.coordinator.get(agent.id),attacking=agent.team===this.coordinator.attackingTeam;
      const site=this.objectives.find(o=>o.id===round.siteId);
      if(round.phase==="attack"||round.phase==="planting") {
        if(attacking) {
          const target=assignment?.target??site.position;
          if(agent.id===round.carrierId) {
            if(round.phase==="planting")candidates.push({id:"hold-plant:"+site.id,action:"hold",goalId:site.id,target:agent.position,scores:{objective:1,survival:1,role:1,commitment:1},reasonCodes:["plant-in-progress","maintain-interaction"]});
            else if(round.phase==="attack"&&distance(agent.position,site.position)<=round.config.plantRadius)
              candidates.push({id:"plant:"+site.id,action:"plant",goalId:site.id,target:agent.position,urgent:true,plan:{id:"demolition:"+site.id,steps:[{id:"reach-selected-site",action:"team-move",target:site.position},{id:"plant-device",action:"plant",target:site.position}]},scores:{objective:1,role:1,coordination:1,commitment:1,survival:.8},reasonCodes:["single-round-objective","assigned-bomb-carrier","inside-plant-zone"]});
            else candidates.push({id:"reach-plant:"+site.id,action:"team-move",goalId:site.id,target:site.position,plan:{id:"demolition:"+site.id,steps:[{id:"reach-selected-site",action:"team-move",target:site.position},{id:"plant-device",action:"plant",target:site.position}]},scores:{objective:1,route:1,role:1,coordination:1,commitment:1},reasonCodes:["assigned-bomb-carrier","move-to-selected-site"]});
          } else candidates.push({id:"team-task:"+agent.id,action:"team-move",goalId:round.siteId,target:target,scores:{objective:.9,route:1,role:1,coordination:1,commitment:.9},reasonCodes:["team-assignment:"+String(assignment?.task??"support"),"single-selected-site"]});
        } else if(["contact-lead","support-cover","flank","reserve","observer"].includes(assignment?.task)) {
          candidates.push({id:"contact-response:"+assignment.task,action:"team-move",goalId:"contact:"+assignment.siteId,target:assignment.target,scores:{objective:.85,threat:.9,route:.95,role:1,coordination:1,commitment:.9},reasonCodes:["team-assignment:"+assignment.task,"respond-to-known-contact","defend-nearby-site"]});
        } else {
          const defendSite=this.objectives.find(o=>o.id===assignment?.siteId)??site;
          let searchTarget=agent.searchTarget;
          if(!searchTarget||distance(agent.position,searchTarget)<3) {
            const cycle=(agent.searchCycle??0)+1,searchSeed=stableHash(`${this.seed}:ct-search:${round.roundNumber}:${agent.id}:${cycle}`),angle=(searchSeed%6283)/1000,radius=7+((searchSeed>>>8)%10),origin=assignment?.target??defendSite.position;
            searchTarget={x:clamp(origin.x+Math.cos(angle)*radius,2,this.width-2),z:clamp(origin.z+Math.sin(angle)*radius,2,this.height-2)};
            if(!this.findPath(agent.position,searchTarget,{riskAgent:agent}).length)searchTarget={...origin};
            agent.searchTarget={...searchTarget};agent.searchCycle=cycle;
          }
          candidates.push({id:"search-terrorists:"+defendSite.id+":"+(agent.searchCycle??0),action:"team-move",goalId:"search:"+defendSite.id,target:searchTarget,scores:{objective:.88,threat:.78,information:1,route:.98,role:1,coordination:.9,commitment:.85},reasonCodes:["defensive-site-assignment","search-for-terrorists","sweep-defensive-sector","look-for-bomb-carrier"]});
        }
      } else if(["planted","defusing"].includes(round.phase)) {
        if(attacking) {
          const offset=assignment?.target??site.position;
          candidates.push({id:"defend-device:"+site.id,action:"team-move",goalId:site.id,target:offset,scores:{objective:1,threat:.7,route:.8,role:1,coordination:1,commitment:1},reasonCodes:["defend-planted-device","protect-post-plant-area"]});
        } else {
          const alert=brain.belief("bomb","bomb-planted-at-site"),knownPosition=alert?.position;
          if(round.phase==="defusing"&&agent.id===round.defuserId)
            candidates.push({id:"hold-defuse:"+site.id,action:"hold",goalId:site.id,target:agent.position,scores:{objective:1,survival:1,role:1,commitment:1},reasonCodes:["defuse-in-progress","maintain-interaction"]});
          else if(assignment?.task==="defuser"&&knownPosition&&round.phase==="planted"&&distance(agent.position,knownPosition)<=round.config.defuseRadius)
            candidates.push({id:"defuse:"+site.id,action:"defuse",goalId:site.id,target:agent.position,urgent:true,plan:{id:"retake:"+site.id,steps:[{id:"reach-device",action:"team-move",target:knownPosition},{id:"defuse-device",action:"defuse",target:knownPosition}]},scores:{objective:1,survival:.9,role:1,coordination:1,commitment:1},reasonCodes:["bomb-site-alert-received","assigned-single-defuser","within-defuse-radius"]});
          else if(assignment?.task==="defuser"&&knownPosition)
            candidates.push({id:"reach-device:"+site.id,action:"team-move",goalId:site.id,target:knownPosition,urgent:true,plan:{id:"retake:"+site.id,steps:[{id:"reach-device",action:"team-move",target:knownPosition},{id:"defuse-device",action:"defuse",target:knownPosition}]},scores:{objective:1,information:1,route:.9,role:1,coordination:1,commitment:1},reasonCodes:["bomb-site-alert-received","assigned-single-defuser","defuser-objective-priority","reach-device"]});
          else if(knownPosition)
            candidates.push({id:"cover-device:"+site.id,action:"team-move",goalId:site.id,target:assignment?.target??knownPosition,scores:{objective:.9,threat:.7,route:.9,role:1,coordination:1,commitment:1},reasonCodes:["bomb-site-alert-received","assigned-cover-or-retake","protect-defuser-lane"]});
          else {
            const plantSound=brain.memory.recent(this.time,{kind:"sound-contact",minConfidence:.25}).filter(e=>e.claim==="possible-objective-interaction-nearby"&&e.position&&this.time-e.receivedAt<=12).sort((a,b)=>b.receivedAt-a.receivedAt)[0];
            if(plantSound)candidates.push({id:"investigate-plant-sound",action:"investigate",goalId:"unknown-plant-sound",target:plantSound.position,scores:{objective:.95,information:1,route:.95,threat:.25,survival:.72,role:.85,coordination:.8,commitment:.9},reasonCodes:["heard-possible-plant-interaction","no-confirmed-bomb-location","investigate-uncertain-sound"]});
            else if(assignment?.siteId)candidates.push({id:"continue-site-watch:"+assignment.siteId,action:"team-move",goalId:assignment.siteId,target:assignment.target,scores:{objective:.55,information:.25,route:.6,role:.9,coordination:.65,commitment:.55},reasonCodes:["maintain-preassigned-site-watch","no-bomb-evidence"]});
          }
        }
      }
    }
    for(const candidate of candidates){const codes=candidate.reasonCodes??[],assignment=codes.find(code=>code.startsWith("team-assignment:")),task=assignment?assignment.slice("team-assignment:".length):codes.some(code=>code.includes("retake"))?"retake":codes.some(code=>code.includes("defuse")||code.includes("bomb"))?"bomb-response":codes.some(code=>code.includes("capture")||code.includes("objective"))?"objective":codes.some(code=>code.includes("cover"))?"cover":codes.some(code=>code.includes("contact")||code.includes("enemy"))?"combat":"general";candidate.learningContext={role:agent.role,mode:this.roundMode,task};}
    return candidates;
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
    if(agent.reloadRemaining>0||agent.ammo===0)return this.reloadWeapon(agent);
    if(agent.fireCooldown>0)return {success:true,actualResult:{fired:false,reason:"fire-cooldown",remaining:agent.fireCooldown,ammo:agent.ammo}};
    agent.ammo--;agent.fireCooldown=weapon.fireInterval;
    const rangeFactor=clamp(1-distance(agent.position,target.position)/weapon.range*.35,.5,1);
    const accuracy=clamp(weapon.accuracy*rangeFactor*(1-agent.suppression*.45),.05,.98);
    const hit=this.random.next()<accuracy,damage=hit?weapon.damage:0;
    if(hit){if(this.roundController?.phase==="planting"&&target.id===this.roundController.carrierId&&this.roundController.cancelPlant("carrier-hit"))this.emit("plant-cancelled",{agentId:target.id,reason:"carrier-hit"});if(this.roundController?.phase==="defusing"&&target.id===this.roundController.defuserId&&this.roundController.cancelDefuse("defuser-hit"))this.emit("defuse-cancelled",{agentId:target.id,reason:"defuser-hit"});target.health=Math.max(0,target.health-damage);target.suppression=clamp(target.suppression+weapon.suppression,0,1);this.emit("weapon-hit",{shooterId:agent.id,targetId:target.id,damage,health:target.health,suppression:target.suppression});if(target.health<=0){target.alive=false;target.route=[];if(this.coordinator)this.refreshTeamAssignments(true);this.emit("agent-eliminated",{agentId:target.id,by:agent.id,weapon:agent.weapon});}}
    this.emit("weapon-fired",{agentId:agent.id,targetId:target.id,weapon:agent.weapon,hit,ammo:agent.ammo,accuracy});
    return {success:true,actualResult:{fired:true,hit,targetId:target.id,damage,targetHealth:target.health,ammo:agent.ammo,accuracy,suppression:target.suppression}};
  }
  recordRoundExperience(agent,intent,result,reward) {
    if(!this.roundController||!intent?.action)return null;
    let actions=this.roundExperience.get(agent.id);if(!actions){actions=new Map();this.roundExperience.set(agent.id,actions);}
    const context=intent.learningContext??{role:agent.role,mode:this.roundMode,task:agent.teamTask??"general"};
    const contextKey=[intent.action,context.role??agent.role,context.task??"general",context.mode??this.roundMode,context.healthBand??"unknown",context.dangerBand??"unknown",context.ammoBand??"unknown",context.supportBand??"unknown",context.threatBand??"unknown",context.uncertaintyBand??"unknown"].join("|");
    let entry=actions.get(contextKey);if(!entry){entry={action:intent.action,context:{role:context.role??agent.role,task:context.task??"general",mode:context.mode??this.roundMode},attempts:0,successes:0,rewardTotal:0,rewardSamples:0,damage:0,reached:0,failures:0,lastGoal:null,lastAt:this.time};actions.set(contextKey,entry);}
    const actual=result?.actualResult??{};entry.attempts++;if(result?.success)entry.successes++;else entry.failures++;if(finite(reward)){entry.rewardTotal+=reward;entry.rewardSamples++;}entry.damage+=Math.max(0,Number(actual.damage)||0);if(actual.reached===true)entry.reached++;entry.lastGoal=intent.goalId??entry.lastGoal;entry.lastAt=this.time;return entry;
  }
  settleRoundLearning(round) {
    const winner=round?.winner;if(!winner)return[];const updates=[];
    for(const [agentId,actions] of this.roundExperience){const agent=this.agents.get(agentId);if(!agent)continue;const outcome=winner===agent.team?1:-1;
      for(const entry of actions.values()){const local=entry.rewardSamples?entry.rewardTotal/entry.rewardSamples:0,contribution=clamp(entry.damage/Math.max(1,agent.maxHealth)+entry.reached/Math.max(1,entry.attempts)*.35,0,1),reward=clamp(local*.65+outcome*.25+contribution*.1,-1,1);
        const feedback=this.runtime.learnFromFeedback(agentId,entry.action,reward,"verified-round-outcome",this.time,entry.context);if(feedback?.agentId){const update={...feedback,context:{...entry.context},roundNumber:this.coordinator?.roundNumber??null,attempts:entry.attempts,successes:entry.successes,failures:entry.failures,localOutcome:Number(local.toFixed(4)),roundOutcome:outcome,contribution:Number(contribution.toFixed(4)),credit:Number(reward.toFixed(4))};updates.push(update);this.emit("agent-learning-updated",update);}
      }
    }
    this.lastRoundCredit=updates;this.roundExperience.clear();return updates;
  }
  learningReward(agent,intent,result,beforePosition,dt) {
    if(!result.success)return -0.35;
    const actual=result.actualResult??{};
    if(intent.action==="engage"&&actual.fired)return actual.hit?0.75:-0.12;
    if(intent.action==="plant"||intent.action==="defuse")return null;
    if(intent.action==="throw-grenade")return null;
    const target=intent.target&&finite(intent.target.x)&&finite(intent.target.z)?intent.target:agent.teamTarget;
    if(target&&["team-move","move","investigate","patrol","take-cover","capture"].includes(intent.action)){
      const before=distance(beforePosition,target),after=distance(agent.position,target);
      if(actual.reached)return 0.45;
      const progress=before-after;
      if(Math.abs(progress)>0.01)return clamp(progress/Math.max(0.25,agent.speed*dt)*0.12,-0.2,0.2);
    }
    if(actual.reached)return 0.4;
    return null;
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
      if(result.success)this.emit("defuse-started",{agentId:agent.id,siteId:site.id});
      return {success:result.success,failureReason:result.reason,actualResult:result};
    }
    if(intent?.action==="engage")return this.fireWeapon(agent,intent);
    if(intent?.action==="reload")return this.reloadWeapon(agent);
    return this.moveAgent(agent,intent,dt);
  }
  moveAgent(agent,intent,dt) {
    if(!intent||!["move","investigate","patrol","take-cover","capture","team-move","retreat","flank"].includes(intent.action)||!intent.target){agent.route=[];agent.navTarget=null;agent.navStuckTime=0;agent.navFailureCount=0;agent.navStallReported=false;return {success:true,actualResult:{stationary:true}};}
    const target=point(intent.target),targetChanged=!agent.navTarget||distance(agent.navTarget,target)>1;
    if(targetChanged){agent.navTarget={...target};agent.navStuckTime=0;agent.navFailureCount=0;agent.navStallReported=false;}
    const fail=(reason,waypoint=null)=>{
      agent.navStuckTime=(agent.navStuckTime??0)+dt;agent.navFailureCount=(agent.navFailureCount??0)+1;
      if(agent.navStuckTime>=1.5&&!agent.navStallReported){agent.navStallReported=true;this.emit("navigation-stalled",{agentId:agent.id,target,duration:agent.navStuckTime,failures:agent.navFailureCount,reason});}
      return {success:false,failureReason:reason,actualResult:{position:agent.position,target,waypoint,stuckTime:agent.navStuckTime,failures:agent.navFailureCount}};
    };
    let path=this.findPath(agent.position,target,{riskAgent:agent});
    if(!path.length||agent.navStuckTime>=.75) {
      const recovery=this.findPath(agent.position,target,{cellSize:1.5,clearance:.1,riskAgent:agent});
      if(recovery.length&&(!path.length||distance(recovery[0],path[0])>.75)) {
        path=recovery;this.emit("navigation-replanned",{agentId:agent.id,target,reason:"fine-grid-recovery",cellSize:1.5});
      } else if(!path.length)path=recovery;
    }
    if(!path.length){agent.route=[];return fail("no-route");}
    const waypoint=path[0],dx=waypoint.x-agent.position.x,dz=waypoint.z-agent.position.z,len=Math.hypot(dx,dz);
    if(len<.05){const reached=distance(agent.position,target)<.1;if(reached){agent.navStuckTime=0;agent.navFailureCount=0;agent.navStallReported=false;return {success:true,actualResult:{reached:true,waypoint}};}return fail("waypoint-no-progress",waypoint);}
    const probe=nextPoint(agent.position,dx/len,dz/len,Math.min(len,agent.speed*dt));
    const waterCost=this.obstacles.filter(o=>o.active&&o.kind==="water"&&containsPoint(probe,o)).reduce((cost,o)=>Math.max(cost,o.movementCost),1);
    const effectiveSpeed=agent.speed*Math.max(.55,1-agent.suppression*.35),step=Math.min(len,effectiveSpeed*dt/waterCost),next={x:agent.position.x+dx/len*step,z:agent.position.z+dz/len*step};
    if(next.x<0||next.z<0||next.x>this.width||next.z>this.height||blockedByGeometry(agent.position,next,this.obstacles,"movement"))return fail("blocked",waypoint);
    if(distance(agent.position,next)<.05)return fail("no-progress",waypoint);
    agent.position=next;agent.navStuckTime=0;agent.navFailureCount=0;agent.navStallReported=false;agent.navLastProgressAt=this.time;
    agent.route=this.findPath(next,target,{riskAgent:agent});return {success:true,actualResult:{position:next,reached:distance(next,target)<.1,waypoint,movementCost:waterCost,pathLength:path.length}};
  }
  step(dt=0.25) {
    if(!finite(dt)||dt<=0||dt>2)throw new RangeError("step dt must be in (0, 2]");
    if(!this.running)return this.snapshot();
    const scaled=dt*this.speed;this.time=Number((this.time+scaled).toFixed(6));this.tick++;this.updateCombatTimers(scaled);
    this.refreshTeamAssignments(false);
    const ordnanceHistoryStart=this.ordnance.history.length,detonatedEffects=this.ordnance.tick(scaled,this.time,[...this.agents.values()]);
    for(const event of this.ordnance.history.slice(ordnanceHistoryStart))if(event.type==="incendiary-damage")this.emit("incendiary-damage",event);
    for(const effect of detonatedEffects) {
      this.emit("ordnance-detonated",{effectId:effect.id,ordnanceType:effect.type,position:effect.position,hits:effect.hits??[]});
      this.trigger("noise",{position:effect.position,radius:30,sourceId:"ordnance:"+effect.id});
      for(const hit of effect.hits??[]) {
        if(hit.damage>0&&this.roundController?.phase==="planting"&&hit.agentId===this.roundController.carrierId&&this.roundController.cancelPlant("ordnance-hit"))this.emit("plant-cancelled",{agentId:hit.agentId,reason:"ordnance-hit"});
        if(hit.damage>0&&this.roundController?.phase==="defusing"&&hit.agentId===this.roundController.defuserId&&this.roundController.cancelDefuse("ordnance-hit"))this.emit("defuse-cancelled",{agentId:hit.agentId,reason:"ordnance-hit"});
        if(hit.eliminated){if(this.coordinator)this.refreshTeamAssignments(true);this.emit("agent-eliminated",{agentId:hit.agentId,by:effect.ownerId,weapon:effect.type});}
      }
    }
    if(this.autoEvents&&this.time>=this.nextAutoEvent) {
      const live=[...this.agents.values()].filter(a=>a.alive);
      if(live.length){const a=live[this.random.integer(live.length)],angle=this.random.next()*Math.PI*2,radius=8+this.random.next()*12;
        this.trigger("noise",{position:{x:clamp(a.position.x+Math.cos(angle)*radius,0,this.width),z:clamp(a.position.z+Math.sin(angle)*radius,0,this.height)},radius:18,sourceId:"ambient-event"});}
      this.nextAutoEvent+=this.eventInterval;
    }
    const visible=this.observe();
    for(const agent of this.agents.values()) {
      if(!agent.alive)continue;
      const candidates=this.candidates(agent,visible.get(agent.id)??[]);
      const electedLeaderId=this.coordinator?.getLeader(agent.team);
      const commander=electedLeaderId?this.agents.get(electedLeaderId):[...this.agents.values()].filter(a=>a.alive&&a.team===agent.team&&a.id!==agent.id&&a.lastIntentId).sort((a,b)=>a.id.localeCompare(b.id))[0];
      const leaderIntent=commander&&commander.id!==agent.id?this.runtime.getAgent(commander.id)?.lastDecision:null;
      const urgentEvidence=candidates.some(candidate=>candidate.action==="engage"||candidate.reasonCodes?.some(code=>["visual-contact-outside-weapon-range","search-last-known-position","sound-only-evidence","heard-possible-plant-interaction","bomb-site-alert-received"].includes(code)));const teamProposal=leaderIntent&&!urgentEvidence?{senderId:commander.id,action:leaderIntent.action,goalId:leaderIntent.goalId,task:"tactical-coordination"}:null;
      const cognitiveContext={
        self:{position:agent.position,health:agent.health,maxHealth:agent.maxHealth,ammo:agent.ammo,suppression:agent.suppression},
        allies:[...this.agents.values()].filter(other=>other.alive&&other.team===agent.team&&other.id!==agent.id).map(other=>({id:other.id,position:other.position,goalId:other.goal,role:other.role})),
        visibleThreatIds:visible.get(agent.id)??[],
        bounds:{width:this.width,height:this.height},
        affordances:this.agentAffordances(agent)
      };
      const intent=this.runtime.decide(agent.id,{now:this.time,candidates,teamProposal,cognitiveContext});
      if(!intent?.intentId)continue;
      agent.lastIntentId=intent.intentId;agent.lastAction=intent.action;agent.goal=intent.goalId;
      const beforePosition={...agent.position},result=this.resolveIntent(agent,intent,scaled);
      const learningReward=this.learningReward(agent,intent,result,beforePosition,scaled);
      this.recordRoundExperience(agent,intent,result,learningReward);
      const outcome=this.runtime.recordOutcome(agent.id,intent.intentId,{...result,...(learningReward==null?{}:{learningReward,learningSource:"sandbox-verified-outcome"})},this.time);
      if(outcome.learning)this.emit("agent-learning-updated",outcome.learning);
      if(!result.success)this.emit("movement-failed",{agentId:agent.id,action:intent.action,reason:result.failureReason});
      this.emit("agent-decision",{agentId:agent.id,team:agent.team,intent,success:result.success,actualResult:result.actualResult,outcomeAccepted:outcome.accepted});
    }
    this.updateObjectives(scaled);
    if(this.roundController) {
      const counts={};if(this.coordinator){counts[this.coordinator.attackingTeam]=0;counts[this.coordinator.defendingTeam]=0;}for(const a of this.agents.values())if(a.alive)counts[a.team]=(counts[a.team]||0)+1;
      const before=this.roundController.phase,round=this.roundController.tick(scaled,this.time,{aliveByTeam:counts});
      if(before!==round.phase)this.emit(round.phase==="planted"?"bomb-planted":round.phase==="defused"?"bomb-defused":round.phase==="exploded"?"bomb-exploded":"round-phase-changed",{phase:round.phase,siteId:round.siteId,remaining:round.remaining,winner:round.winner,reason:round.reason});
      if(round.phase==="planted"&&before!=="planted")this.emit("post-plant-awaiting-confirmation",{siteId:round.siteId,recipientTeam:this.coordinator.defendingTeam});
      if(["defused","exploded","eliminated"].includes(round.phase)){this.running=false;this.emit("round-ended",{winner:round.winner,reason:round.reason,roundNumber:this.coordinator?.roundNumber??null});const credits=this.settleRoundLearning(round);this.emit("round-learning-settled",{roundNumber:this.coordinator?.roundNumber??null,winner:round.winner,creditedActions:credits.length,agents:new Set(credits.map(item=>item.agentId)).size,credits:credits.map(({agentId,action,context,attempts,credit,localOutcome,contribution})=>({agentId,action,context,attempts,credit,localOutcome,contribution}))});}
      if(round.phase==="planted"&&this.roundController.device&&!this.roundController.device.position){
        const site=this.objectives.find(o=>o.id===round.siteId);this.roundController.device.position={...site.position};
        this.trigger("sound-event",{soundType:"plant",position:site.position,radius:18});
        this.emit("bomb-site-sound",{siteId:site.id,radius:18});
      }
    }
    this.emit("simulation-tick",{tick:this.tick,agentCount:this.agents.size});
    return this.snapshot();
  }
  advance(realSeconds,{maxSteps=1000,stepSeconds=.25}={}) {
    if(!finite(realSeconds)||realSeconds<0||!Number.isInteger(maxSteps)||maxSteps<1)throw new RangeError("invalid advance request");
    let remaining=realSeconds,steps=0;while(this.running&&remaining>0&&steps<maxSteps){const dt=Math.min(stepSeconds,remaining);this.step(dt);remaining-=dt;steps++;}
    return {steps,remaining,snapshot:this.snapshot()};
  }
  getAgent(id) {
    const a=this.agents.get(String(id));if(!a)return null;
    const brain=this.runtime.getAgent(a.id);
    return Object.freeze({...clone(a),learning:brain.learningSnapshot(),perception:Object.freeze({sightRadius:a.sightRadius,knownEvidence:brain.memory.snapshot(this.time),beliefs:Object.freeze([...brain.beliefs.values()]),intent:brain.lastDecision??null})});
  }
  exportLearningState(){return this.runtime.exportLearningState();}
  snapshot() {
    return Object.freeze({time:this.time,tick:this.tick,running:this.running,speed:this.speed,learning:this.runtime.learningSummary(),world:Object.freeze({width:this.width,height:this.height,obstacles:clone(this.obstacles),objectives:clone(this.objectives)}),round:this.roundSnapshot(),ordnance:this.ordnance.snapshot(),agents:Object.freeze([...this.agents.values()].map(a=>this.getAgent(a.id))),events:Object.freeze(this.events.slice(-120))});
  }
}
