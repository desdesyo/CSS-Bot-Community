import test from "node:test";
import assert from "node:assert/strict";
import { TacticalSandbox, captainObedienceProbability } from "./world-intelligence-sandbox-core.mjs";
import { createDarkTrainingScenario } from "./world-intelligence-dark-training-map.mjs";

const fixture=(extra={})=>new TacticalSandbox({seed:42,width:100,height:70,autoEvents:false,
  agents:[
    {id:"blue-1",team:"blue",position:{x:10,z:10},sightRadius:30,speed:4},
    {id:"red-1",team:"red",position:{x:25,z:10},sightRadius:30,speed:3}
  ],objectives:[{id:"A",position:{x:80,z:10}}],...extra});
const distanceForTest=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

test("captain obedience follows the staged round schedule and bottoms out at fifty percent",()=>{
 assert.equal(captainObedienceProbability(1),1);
 assert.equal(captainObedienceProbability(100),1);
 assert.equal(captainObedienceProbability(101),.9);
 assert.equal(captainObedienceProbability(200),.9);
 assert.equal(captainObedienceProbability(201),.85);
 assert.equal(captainObedienceProbability(301),.70);
 assert.equal(captainObedienceProbability(401),.62);
 assert.equal(captainObedienceProbability(750),.56);
 assert.equal(captainObedienceProbability(1000),.5);
 assert.equal(captainObedienceProbability(1200),.5);
 assert.throws(()=>captainObedienceProbability(0),/positive integer/);
});

test("each sandbox team starts with one experienced captain and inexperienced followers",()=>{
 const profile=(samples,value)=>({schema:"solo.wg.policy-learning/v1",samples,actions:{engage:{value,samples}},decisionMemory:{lessons:{}}});
 const learningState={schema:"solo.wg.policy-learning/v1",agents:{
  "agent:T-1":profile(3,.1),"agent:T-2":profile(20,.7),
  "agent:CT-1":profile(16,.6),"agent:CT-2":profile(2,.1)
 }};
 const sim=new TacticalSandbox({seed:82,width:100,height:64,autoEvents:false,roundMode:"demolition",learningState,
  agents:[{id:"T-1",team:"T",position:{x:10,z:10}},{id:"T-2",team:"T",position:{x:14,z:12}},{id:"CT-1",team:"CT",position:{x:90,z:10}},{id:"CT-2",team:"CT",position:{x:90,z:56}}],
  objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
 assert.equal(sim.captainIds.T,"T-2");assert.equal(sim.captainIds.CT,"CT-1");
 for(const team of ["T","CT"]){
  const members=[...sim.agents.values()].filter(agent=>agent.team===team);
  assert.equal(members.filter(agent=>agent.captain).length,1);
  const captain=members.find(agent=>agent.captain),followers=members.filter(agent=>!agent.captain);
  assert.ok(sim.runtime.getAgent(captain.id).learning.samples>0);
  assert.ok(followers.every(agent=>sim.runtime.getAgent(agent.id).learning.samples===0));
  assert.equal(sim.coordinator.getLeader(team),captain.id);
 }
 assert.deepEqual(sim.exportLearningState().captainIds,sim.captainIds);
});

test("captains issue real team proposals and each follower records an individual response",()=>{
 const sim=new TacticalSandbox({seed:83,width:100,height:64,autoEvents:false,roundMode:"demolition",
  agents:[{id:"T-1",team:"T",position:{x:10,z:10}},{id:"T-2",team:"T",position:{x:14,z:12}},{id:"CT-1",team:"CT",position:{x:90,z:10}},{id:"CT-2",team:"CT",position:{x:90,z:56}}],
  objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
 sim.start();sim.step(.1);
 const leaders=new Map(sim.roundSnapshot().leaders.map(item=>[item.team,item.leaderId]));
 for(const team of ["T","CT"]){
  const follower=[...sim.agents.values()].find(agent=>agent.team===team&&agent.id!==leaders.get(team));
  assert.ok(follower);
  const decision=sim.runtime.getAgent(follower.id).lastDecision;
  assert.ok(["follow","adapt"].includes(decision?.teamResponse),team+" follower should process its captain's proposal");
  assert.ok(sim.events.some(event=>event.type==="captain-order-followed"&&event.data.agentId===follower.id)||sim.events.some(event=>event.type==="captain-order-adapted"&&event.data.agentId===follower.id));
 }
 assert.ok(sim.events.some(event=>event.type==="captain-order-issued"));
});

test("every non-captain evaluates the captain individually without obedience penalties",()=>{
 const sim=new TacticalSandbox({seed:84,width:100,height:64,autoEvents:false,roundMode:"demolition",
  agents:[{id:"T-1",team:"T",position:{x:10,z:10}},{id:"T-2",team:"T",position:{x:14,z:12}},{id:"CT-1",team:"CT",position:{x:90,z:10}},{id:"CT-2",team:"CT",position:{x:90,z:56}}],
  objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
 const tCaptain=sim.captainIds.T,ctCaptain=sim.captainIds.CT,tFollower=[...sim.agents.values()].find(agent=>agent.team==="T"&&!agent.captain),ctFollower=[...sim.agents.values()].find(agent=>agent.team==="CT"&&!agent.captain);
 const tBrain=sim.runtime.getAgent(tFollower.id),ctBrain=sim.runtime.getAgent(ctFollower.id),tBefore=tBrain.social.get(tCaptain),ctBefore=ctBrain.social.get(ctCaptain);
 sim.roundCaptainObservations.set(tFollower.id,{orders:4,followed:2,adapted:1,declined:1});
 sim.roundCaptainObservations.set(ctFollower.id,{orders:4,followed:1,adapted:1,declined:2});
 const evaluations=sim.evaluateCaptainLeadership({winner:"T"});
 assert.equal(evaluations.length,2);
 assert.ok(tBrain.social.get(tCaptain).trust>tBefore.trust);
 assert.ok(ctBrain.social.get(ctCaptain).trust<ctBefore.trust);
 assert.equal(sim.captainRelations[tFollower.id].captainId,tCaptain);
 assert.equal(sim.captainRelations[ctFollower.id].captainId,ctCaptain);
 assert.equal(evaluations.find(item=>item.agentId===tFollower.id).declined,1,"refusing an order is recorded, not punished");
});

test("simulation is paused by default and advances only after start",()=>{
  const sim=fixture();assert.equal(sim.running,false);const before=sim.snapshot();
  assert.equal(sim.step(.25).tick,before.tick);sim.start();const after=sim.step(.25);
  assert.equal(after.tick,1);assert.equal(after.time,.25);
});

test("agents receive only their own observations, not omniscient world state",()=>{
  const sim=fixture();sim.start();const snap=sim.step(.25);
  const blue=snap.agents.find(a=>a.id==="blue-1"),red=snap.agents.find(a=>a.id==="red-1");
  assert.ok(blue.perception.knownEvidence.some(e=>e.subjectId==="red-1"));
  assert.ok(red.perception.knownEvidence.some(e=>e.subjectId==="blue-1"));
  assert.equal(blue.perception.knownEvidence.some(e=>e.subjectId==="unseen-third-party"),false);
});

test("active obstacle blocks visual contact and movement",()=>{
  const sim=fixture({obstacles:[{id:"wall",x:16,z:5,width:2,depth:10}]});
  sim.start();const snap=sim.step(.25),blue=snap.agents.find(a=>a.id==="blue-1");
  assert.equal(blue.perception.knownEvidence.some(e=>e.subjectId==="red-1"&&e.kind==="visual-contact"),false);
  assert.equal(snap.world.obstacles[0].active,true);
});

test("manual noise trigger creates sound evidence without revealing an enemy identity",()=>{
  const sim=fixture();sim.trigger("noise",{position:{x:12,z:12},radius:10,sourceId:"test-shot"});
  sim.start();const snap=sim.step(.25),blue=snap.agents.find(a=>a.id==="blue-1");
  assert.ok(blue.perception.knownEvidence.some(e=>e.kind==="sound-contact"&&e.subjectId==="unknown"));
  assert.equal(blue.perception.knownEvidence.some(e=>e.subjectId==="red-1"),true);
});

test("gunshot hearing persists as an actionable interrupt and emits an observable investigation",()=>{
  const sim=fixture({agents:[
    {id:"blue-1",team:"blue",position:{x:10,z:10},sightRadius:30,speed:4},
    {id:"red-1",team:"red",position:{x:85,z:60},sightRadius:30,speed:3}
  ],objectives:[]});
  const emitted=[];sim.subscribe(event=>emitted.push(event));
  sim.trigger("sound-event",{soundType:"gunshot",position:{x:24,z:10}});
  sim.start();const snap=sim.step(.1);
  const blue=snap.agents.find(agent=>agent.id==="blue-1");
  const evidence=blue.perception.knownEvidence.find(item=>item.kind==="sound-contact"&&item.tags?.includes("sound:gunshot"));
  assert.ok(evidence,"the listener must retain a sound evidence record");
  assert.ok(evidence.expiresAt-evidence.receivedAt>=20,"gunshot evidence must outlive a momentary reaction icon");
  const lead=sim.agentAffordances(sim.agents.get("blue-1"),[]).goals.find(goal=>goal.sound);
  assert.ok(lead,"heard gunshot must become a tactical investigation goal");
  assert.equal(lead.priority,.92);
  assert.equal(lead.urgent,true);
  assert.equal(lead.interrupt,true);
  assert.ok(emitted.some(event=>event.type==="sound-contact-heard"&&event.data.agentId==="blue-1"));
  assert.ok(emitted.some(event=>event.type==="sound-investigation-started"&&event.data.agentId==="blue-1"));
  assert.match(sim.agents.get("blue-1").goal,/^sound-lead:/);
});

test("enemy spawn trigger registers a live agent in the same brain runtime",()=>{
  const sim=fixture();const spawned=sim.trigger("enemy-spawn",{id:"red-2",team:"red",position:{x:60,z:40}});
  assert.equal(spawned.id,"red-2");assert.equal(sim.snapshot().agents.length,3);
  sim.start();assert.equal(sim.step(.25).agents.length,3);
});

test("obstacle triggers change visibility deterministically",()=>{
  const sim=fixture({obstacles:[{id:"gate",x:16,z:5,width:2,depth:10,active:true}]});
  sim.start();let snap=sim.step(.25);
  assert.equal(snap.agents.find(a=>a.id==="blue-1").perception.knownEvidence.some(e=>e.subjectId==="red-1"),false);
  sim.trigger("unblock-obstacle",{obstacleId:"gate"});snap=sim.step(.25);
  assert.equal(snap.agents.find(a=>a.id==="blue-1").perception.knownEvidence.some(e=>e.subjectId==="red-1"),true);
});

test("same seed and same inputs produce identical movement and decisions",()=>{
  const a=fixture({autoEvents:true,eventInterval:.5}),b=fixture({autoEvents:true,eventInterval:.5});
  a.start();b.start();
  for(let i=0;i<8;i++){a.step(.25);b.step(.25);}
  const project=s=>s.agents.map(x=>({id:x.id,position:x.position,lastAction:x.lastAction,goal:x.goal}));
  assert.deepEqual(project(a.snapshot()),project(b.snapshot()));
  assert.deepEqual(a.snapshot().events.map(e=>e.type),b.snapshot().events.map(e=>e.type));
});

test("pause freezes simulation and reset restores spawn positions and brain state",()=>{
  const sim=fixture();sim.start();sim.step(.5);sim.pause();const paused=sim.snapshot();
  sim.step(.5);assert.equal(sim.snapshot().time,paused.time);
  sim.reset();const reset=sim.snapshot();
  assert.equal(reset.time,0);assert.equal(reset.tick,0);
  assert.deepEqual(reset.agents.find(a=>a.id==="blue-1").position,{x:10,z:10});
  assert.equal(reset.agents.find(a=>a.id==="blue-1").perception.knownEvidence.length,0);
});

test("invalid geometry, speed and triggers are rejected",()=>{
  assert.throws(()=>fixture({width:-1}),/world dimensions/);
  const sim=fixture();assert.throws(()=>sim.setSpeed(0),/speed/);
  assert.throws(()=>sim.trigger("unknown"),/unknown sandbox trigger/);
  assert.throws(()=>sim.addObstacle({id:"bad",x:99,z:1,width:5,depth:2}),/outside world bounds/);
});

test("obstacle kinds have distinct sight, movement, water and elevation semantics",()=>{
  const sim=fixture({obstacles:[
    {id:"water",kind:"water",x:11,z:9,width:8,depth:5,movementCost:2},
    {id:"ridge",kind:"elevation",x:5,z:5,width:10,depth:10,elevation:3},
    {id:"gate",kind:"gate",x:16,z:5,width:2,depth:10}
  ]});
  assert.equal(sim.obstacles.find(o=>o.id==="water").blocksMovement,false);
  assert.equal(sim.obstacles.find(o=>o.id==="water").blocksSight,false);
  assert.equal(sim.obstacles.find(o=>o.id==="ridge").elevation,3);
  assert.equal(sim.visible(sim.agents.get("blue-1"),sim.agents.get("red-1")),false);
  sim.trigger("open-obstacle",{obstacleId:"gate"});
  assert.equal(sim.obstacles.find(o=>o.id==="gate").open,true);
  assert.equal(sim.visible(sim.agents.get("blue-1"),sim.agents.get("red-1")),true);
  sim.agents.get("red-1").alive=false;
  const mover=sim.agents.get("blue-1");
  const waterMove=sim.moveAgent(mover,{action:"move",target:{x:80,z:10}},.25);
  assert.equal(waterMove.actualResult.movementCost,2);
  assert.ok(waterMove.actualResult.position.x<11);
  sim.trigger("close-obstacle",{obstacleId:"gate"});
  assert.equal(sim.obstacles.find(o=>o.id==="gate").open,false);
  assert.throws(()=>sim.trigger("open-obstacle",{obstacleId:"water"}),/only doors and gates/);
});

test("agents, objectives, noise and obstacle flags stay inside validated world boundaries",()=>{
  const sim=fixture();
  assert.throws(()=>sim.addAgent({id:"outside",team:"blue",position:{x:101,z:10}}),/outside world bounds/);
  assert.throws(()=>sim.addObjective({id:"outside-objective",position:{x:10,z:71}}),/outside world bounds/);
  assert.throws(()=>sim.trigger("noise",{position:{x:-1,z:5}}),/outside world bounds/);
  assert.throws(()=>sim.addObstacle({id:"bad-flags",kind:"wall",x:2,z:2,width:2,depth:2,blocksSight:"yes"}),/blocking flags must be boolean/);
});


test("visual contacts are shared with allies only after communication latency",()=>{
  const sim=fixture({agents:[
    {id:"blue-1",team:"blue",position:{x:10,z:10},sightRadius:30,speed:4},
    {id:"blue-2",team:"blue",position:{x:10,z:42},sightRadius:12,speed:4},
    {id:"red-1",team:"red",position:{x:25,z:10},sightRadius:30,speed:3}
  ]});
  sim.start();let snap=sim.step(.25);
  let ally=snap.agents.find(a=>a.id==="blue-2");
  assert.equal(ally.perception.knownEvidence.some(e=>e.subjectId==="red-1"),false);
  snap=sim.step(.25);ally=snap.agents.find(a=>a.id==="blue-2");
  assert.ok(ally.perception.knownEvidence.some(e=>e.subjectId==="red-1"&&e.sourceId==="blue-1"&&e.kind==="visual-contact"));
  assert.ok(snap.events.some(e=>e.type==="team-report-received"&&e.data.recipientId==="blue-2"));
});

test("squad members independently infer the same objective from their local world views",()=>{
  const sim=fixture({agents:[
    {id:"blue-1",team:"blue",position:{x:10,z:10},sightRadius:12,speed:4},
    {id:"blue-2",team:"blue",position:{x:12,z:12},sightRadius:12,speed:4},
    {id:"red-1",team:"red",position:{x:85,z:60},sightRadius:12,speed:3}
  ]});
  sim.start();const snap=sim.step(.25);
  const leader=snap.agents.find(a=>a.id==="blue-1"),wing=snap.agents.find(a=>a.id==="blue-2");
  assert.equal(leader.lastAction,"move");
  assert.equal(leader.perception.intent.plan.steps.at(-1).action,"capture");
  assert.equal(wing.perception.intent.teamResponse,"independent");
  assert.equal(wing.perception.intent.goalId,"A");
  assert.ok(wing.perception.intent.reasonCodes.includes("brain-generated-goal"));
});

test("team reports never cross team boundaries",()=>{
  const sim=fixture({agents:[
    {id:"blue-1",team:"blue",position:{x:10,z:10},sightRadius:30,speed:4},
    {id:"red-1",team:"red",position:{x:25,z:10},sightRadius:30,speed:3},
    {id:"red-2",team:"red",position:{x:80,z:60},sightRadius:10,speed:3}
  ]});
  sim.start();sim.step(.25);const snap=sim.step(.25);
  const red= snap.agents.find(a=>a.id==="red-2");
  assert.equal(red.perception.knownEvidence.some(e=>e.subjectId==="red-1"&&e.sourceId==="blue-1"),false);
});


test("pathfinder routes around solid obstacles instead of leaving agents permanently blocked",()=>{
  const sim=fixture({obstacles:[{id:"wall",kind:"wall",x:16,z:5,width:2,depth:10}]});
  const route=sim.findPath({x:10,z:10},{x:25,z:10});
  assert.ok(route.length>1);
  assert.ok(route.some(p=>p.z<5||p.z>15));
  let agent=sim.agents.get("blue-1");
  let result;
  for(let i=0;i<60;i++){
    result=sim.moveAgent(agent,{action:"move",target:{x:25,z:10}},.25);
    if(!result.success)break;
    if(result.actualResult.reached)break;
  }
  assert.equal(result.success,true);
  assert.ok(agent.position.x>18);
  assert.ok(Array.isArray(agent.route));
});

test("cached navigation grid invalidates when a gate opens",()=>{
  const sim=fixture({obstacles:[{id:"gate",kind:"gate",x:45,z:10,width:2,depth:30,active:true,open:false}]});
  const before=sim.findPath({x:10,z:25},{x:80,z:25},{cellSize:1,clearance:.1});
  assert.ok(before.length>1,"closed gate requires a detour");
  sim.trigger("open-obstacle",{obstacleId:"gate"});
  const after=sim.findPath({x:10,z:25},{x:80,z:25},{cellSize:1,clearance:.1});
  assert.equal(after.length,1,"opened gate permits direct travel after cache invalidation");
});
 
test("pathfinder reports unreachable destinations and rejects invalid settings",()=>{
  const sim=fixture({obstacles:[{id:"divider",kind:"wall",x:20,z:0,width:4,depth:70}]});
  assert.deepEqual(sim.findPath({x:10,z:10},{x:30,z:10}),[]);
  assert.throws(()=>sim.findPath({x:1,z:1},{x:2,z:2},{cellSize:0}),/pathfinding/);
  assert.deepEqual(sim.findPath({x:-1,z:1},{x:2,z:2}),[]);
});


test("lost visual contact uses last-known evidence rather than the enemy's hidden live position",()=>{
  const sim=fixture();sim.observe();
  const enemy=sim.agents.get("red-1");enemy.position={x:85,z:60};
  const visible=sim.observe(),blue=sim.agents.get("blue-1");
  assert.equal(visible.get("blue-1").includes("red-1"),false);
  const search=sim.candidates(blue,visible.get("blue-1")).find(c=>c.reasonCodes?.includes("verify-last-known-contact"));
  assert.deepEqual(search.target,{x:25,z:10});
});

test("ally-reported contacts become actionable without revealing live hidden positions",()=>{
  const sim=fixture({agents:[
    {id:"blue-1",team:"blue",position:{x:10,z:10},sightRadius:30,speed:4},
    {id:"blue-2",team:"blue",position:{x:10,z:42},sightRadius:12,speed:4},
    {id:"red-1",team:"red",position:{x:25,z:10},sightRadius:30,speed:3}
  ]});
  sim.start();sim.step(.25);let snap=sim.step(.25);
  const ally=sim.agents.get("blue-2");
  sim.agents.get("red-1").position={x:85,z:60};
  const visible=sim.observe();
  const search=sim.candidates(ally,visible.get("blue-2")).find(c=>c.reasonCodes?.includes("verify-last-known-contact"));
  assert.deepEqual(search.target,{x:25,z:10});
  assert.ok(snap.agents.find(a=>a.id==="blue-2").perception.knownEvidence.some(e=>e.claim==="ally-reported-enemy"));
});

test("role profiles change risk priorities and cover is a feasible tactical action",()=>{
  const sim=fixture({agents:[
    {id:"blue-1",team:"blue",role:"anchor",position:{x:10,z:10},sightRadius:30,speed:4},
    {id:"red-1",team:"red",position:{x:25,z:10},sightRadius:30,speed:3}
  ]});
  sim.observe();
  sim.addObstacle({id:"sandbag",kind:"cover",x:16,z:15,width:2,depth:10});
  const visible=sim.observe(),anchor=sim.agents.get("blue-1");
  const candidates=sim.candidates(anchor,visible.get("blue-1"));
  const cover=candidates.find(c=>c.action==="take-cover");
  assert.ok(cover,"the brain should derive a reachable protected position from geometry and its threat beliefs");
  assert.ok(cover.reasonCodes.includes("brain-generated-survival-option"));
  assert.equal(sim.moveAgent(anchor,cover,.25).success,true);
});

test("agents stop selecting cover after reaching an occluded position",()=>{
  const sim=fixture({agents:[
    {id:"blue-1",team:"blue",role:"anchor",position:{x:10,z:10},sightRadius:30,speed:4},
    {id:"red-1",team:"red",position:{x:25,z:10},sightRadius:30,speed:3}
  ]});
  sim.observe();
  sim.addObstacle({id:"sandbag",kind:"cover",x:16,z:15,width:2,depth:10});
  let visible=sim.observe(),agent=sim.agents.get("blue-1");
  const cover=sim.candidates(agent,visible.get(agent.id)).find(c=>c.action==="take-cover");
  assert.ok(cover,"an exposed agent should initially seek cover");
  assert.equal(sim.moveAgent(agent,cover,1).success,true);
  for(let i=0;i<5&&distanceForTest(agent.position,cover.target)>.1;i++)
    assert.equal(sim.moveAgent(agent,cover,1).success,true);
  assert.ok(distanceForTest(agent.position,cover.target)<.1,"agent should reach the selected protected position");
  visible=sim.observe();
  assert.equal(sim.candidates(agent,visible.get(agent.id)).some(c=>c.action==="take-cover"),false,
    "already-occluded agents must not receive another cover objective");
});

test("danger assessment can select a retreat when an agent is critically wounded",()=>{
  const sim=fixture({agents:[
    {id:"blue-1",team:"blue",role:"anchor",position:{x:20,z:10},health:20,maxHealth:100,sightRadius:30,speed:4},
    {id:"red-1",team:"red",position:{x:30,z:10},sightRadius:30,speed:3}
  ],obstacles:[{id:"rear-cover",kind:"cover",x:18,z:13,width:2,depth:4}]});
  const visible=sim.observe(),agent=sim.agents.get("blue-1");
  const candidates=sim.candidates(agent,visible.get(agent.id));
  const retreat=candidates.find(c=>c.action==="retreat");
  assert.ok(retreat,"critical health under known enemy contact should create a retreat option");
  assert.equal(retreat.urgent,true);
  assert.ok(Math.hypot(retreat.target.x-agent.position.x,retreat.target.z-agent.position.z)>5);
  const decision=sim.runtime.decide(agent.id,{now:1,candidates,cognitiveContext:{self:{position:agent.position,health:agent.health,maxHealth:agent.maxHealth,ammo:agent.ammo,suppression:agent.suppression},visibleThreatIds:visible.get(agent.id),bounds:{width:sim.width,height:sim.height}}});
  assert.equal(decision.action,"retreat","critical survival pressure should override a routine engagement");
  const before={...agent.position};
  assert.equal(sim.moveAgent(agent,decision,.25).success,true);
  assert.ok(distanceForTest(before,agent.position)>0);
});

test("manageable contact pressure does not make a healthy agent abandon its position",()=>{
  const sim=fixture({agents:[
    {id:"blue-1",team:"blue",role:"anchor",position:{x:20,z:10},health:100,maxHealth:100,sightRadius:30,speed:4},
    {id:"red-1",team:"red",position:{x:30,z:10},sightRadius:30,speed:3},
    {id:"red-2",team:"red",position:{x:31,z:14},sightRadius:30,speed:3}
  ]});
  const agent=sim.agents.get("blue-1");agent.suppression=.4;
  const visible=sim.observe(),candidates=sim.candidates(agent,visible.get(agent.id));
  assert.equal(candidates.some(c=>c.action==="retreat"),false,
    "a healthy agent under manageable pressure should hold/engage or seek cover, not flee automatically");
});

test("critically wounded agent does not flee into open ground without protective cover",()=>{
  const sim=fixture({agents:[
    {id:"blue-1",team:"blue",role:"anchor",position:{x:20,z:10},health:20,maxHealth:100,sightRadius:30,speed:4},
    {id:"red-1",team:"red",position:{x:30,z:10},sightRadius:30,speed:3}
  ]});
  const agent=sim.agents.get("blue-1"),visible=sim.observe();
  assert.equal(sim.candidates(agent,visible.get(agent.id)).some(c=>c.action==="retreat"),false,
    "without a position protected from known threats, the agent should not run into open ground");
});

test("wounded agent does not retreat into another known enemy's firing lane",()=>{
  const sim=fixture({agents:[
    {id:"blue-1",team:"blue",role:"anchor",position:{x:20,z:10},health:20,maxHealth:100,sightRadius:30,speed:4},
    {id:"red-west",team:"red",position:{x:10,z:10},sightRadius:30,speed:3},
    {id:"red-east",team:"red",position:{x:30,z:10},sightRadius:30,speed:3}
  ]});
  const agent=sim.agents.get("blue-1"),visible=sim.observe();
  const candidates=sim.candidates(agent,visible.get(agent.id));
  assert.equal(candidates.some(c=>c.action==="retreat"),false,
    "retreat must be rejected when every candidate moves into another known threat");
});

test("visible out-of-range contact creates an approach intent from evidence",()=>{
  const sim=fixture({agents:[
    {id:"blue-1",team:"blue",role:"entry",weapon:"shotgun",position:{x:10,z:10},sightRadius:30,speed:4},
    {id:"red-1",team:"red",position:{x:30,z:10},sightRadius:30,speed:3}
  ]});
  const visible=sim.observe(),agent=sim.agents.get("blue-1");
  const candidates=sim.candidates(agent,visible.get(agent.id));
  const investigate=candidates.find(c=>c.reasonCodes?.includes("contact-outside-effective-range"));
  assert.ok(investigate,"a visible target outside weapon range should create an evidence-backed approach intent");
  assert.equal(investigate.action,"team-move");
  assert.equal(sim.moveAgent(agent,investigate,.25).success,true);
});

test("unseen nearby enemies do not inflate threat clusters or trigger cluster grenades",()=>{
  const sim=fixture({agents:[
    {id:"blue-1",team:"blue",position:{x:10,z:10},sightRadius:30,speed:4},
    {id:"red-visible",team:"red",position:{x:20,z:10},sightRadius:30,speed:3},
    {id:"red-hidden",team:"red",position:{x:22,z:16},sightRadius:30,speed:3}
  ],obstacles:[{id:"occluder",kind:"wall",x:15,z:12,width:2,depth:4}]});
  const visible=sim.observe();
  assert.ok(visible.get("blue-1").includes("red-visible"));
  assert.equal(visible.get("blue-1").includes("red-hidden"),false);
  const candidates=sim.candidates(sim.agents.get("blue-1"),visible.get("blue-1"));
  assert.equal(candidates.some(c=>c.action==="throw-grenade"&&c.ordnanceType==="he"),true,
    "one visible enemy is enough to offer a safe HE throw; hidden enemies must not be used to form the target");
  assert.ok(candidates.filter(c=>c.action==="throw-grenade").every(c=>c.goalId!=="red-hidden"),
    "ordnance decisions must target only currently visible enemies");
});

test("unsupported tactical roles are rejected",()=>{
  assert.throws(()=>fixture({agents:[{id:"x",team:"blue",position:{x:1,z:1},role:"commander"}]}),/unsupported agent role/);
});


test("visible targets can be engaged with deterministic damage, ammunition and suppression",()=>{
  const sim=fixture({agents:[
    {id:"blue-1",team:"blue",position:{x:10,z:10},sightRadius:30,speed:4,weapon:"sniper"},
    {id:"red-1",team:"red",position:{x:15,z:10},sightRadius:30,speed:3}
  ]});
  sim.observe();sim.random.next=()=>0;const shooter=sim.agents.get("blue-1"),target=sim.agents.get("red-1"),ammo=shooter.ammo;
  let result;
  for(let i=0;i<5&&target.health===target.maxHealth;i++){shooter.fireCooldown=0;result=sim.fireWeapon(shooter,{goalId:target.id});}
  assert.equal(result.success,true);
  assert.ok(shooter.ammo<ammo);
  assert.ok(target.health<target.maxHealth);
  assert.ok(target.suppression>0);
  assert.ok(sim.events.some(e=>e.type==="weapon-fired"));
  assert.ok(sim.events.some(e=>e.type==="weapon-hit"));
});

test("weapon fire is blocked by occlusion and cannot shoot through walls",()=>{
  const sim=fixture({obstacles:[{id:"wall",kind:"wall",x:16,z:5,width:2,depth:10}]});
  const shooter=sim.agents.get("blue-1"),ammo=shooter.ammo;
  const result=sim.fireWeapon(shooter,{goalId:"red-1"});
  assert.equal(result.success,false);
  assert.equal(result.failureReason,"target-not-visible-or-out-of-range");
  assert.equal(shooter.ammo,ammo);
});

test("empty magazines trigger timed reload even without known enemies",()=>{
  const sim=fixture({agents:[
    {id:"blue-1",team:"blue",position:{x:10,z:10},ammo:0},
    {id:"red-1",team:"red",position:{x:85,z:60}}
  ]});
  sim.start();sim.step(.25);
  const agent=sim.agents.get("blue-1");
  assert.ok(agent.reloadRemaining>0);
  sim.advance(2.5,{stepSeconds:.25});
  assert.equal(agent.reloadRemaining,0);
  assert.equal(agent.ammo,30);
  assert.ok(sim.events.some(e=>e.type==="weapon-reloaded"&&e.data.agentId==="blue-1"));
});

test("suppression reduces movement speed and decays over simulation time",()=>{
  const free=fixture(),suppressed=fixture();
  const a=free.agents.get("blue-1"),b=suppressed.agents.get("blue-1");
  b.suppression=1;
  free.moveAgent(a,{action:"move",target:{x:80,z:10}},.25);
  suppressed.moveAgent(b,{action:"move",target:{x:80,z:10}},.25);
  assert.ok(Math.hypot(b.position.x-10,b.position.z-10)<Math.hypot(a.position.x-10,a.position.z-10));
  suppressed.start();suppressed.step(.25);
  assert.ok(b.suppression<1);
});

test("weapon definitions and combat state are validated and reset",()=>{
  assert.throws(()=>fixture({agents:[{id:"bad",team:"blue",position:{x:1,z:1},weapon:"railgun"}]}),/unsupported weapon/);
  const sim=fixture();const agent=sim.agents.get("blue-1");
  agent.health=10;agent.ammo=1;agent.suppression=.8;agent.reloadRemaining=1;
  sim.reset();
  assert.equal(agent.health,100);assert.equal(agent.ammo,30);assert.equal(agent.suppression,0);assert.equal(agent.reloadRemaining,0);
});


test("control points capture for a single occupying team and emit ownership events",()=>{
  const sim=fixture({agents:[
    {id:"blue-1",team:"blue",position:{x:50,z:30},sightRadius:10,speed:3},
    {id:"red-1",team:"red",position:{x:85,z:60},sightRadius:10,speed:3}
  ],objectives:[{id:"A",position:{x:50,z:30},captureRadius:5,captureTime:2}]});
  sim.start();sim.advance(2,{stepSeconds:.25});
  const objective=sim.snapshot().world.objectives[0];
  assert.equal(objective.ownerTeam,"blue");
  assert.ok(sim.events.some(e=>e.type==="objective-captured"&&e.data.objectiveId==="A"&&e.data.team==="blue"));
});

test("contested control points stop progress until one team leaves",()=>{
  const sim=fixture({agents:[
    {id:"blue-1",team:"blue",position:{x:50,z:30},sightRadius:10,speed:3},
    {id:"red-1",team:"red",position:{x:50,z:31},sightRadius:10,speed:3}
  ],objectives:[{id:"A",position:{x:50,z:30},captureRadius:5,captureTime:2}]});
  sim.start();sim.advance(1,{stepSeconds:.25});
  let objective=sim.snapshot().world.objectives[0];
  assert.equal(objective.ownerTeam,null);
  assert.deepEqual(objective.progress,{});
  assert.equal(objective.contested,true);
  sim.agents.get("red-1").position={x:85,z:60};
  sim.advance(2,{stepSeconds:.25});
  objective=sim.snapshot().world.objectives[0];
  assert.equal(objective.ownerTeam,"blue");
  assert.ok(sim.events.some(e=>e.type==="objective-uncontested"));
});

test("agents select the nearest control point not already owned by their team",()=>{
  const sim=fixture({agents:[
    {id:"blue-1",team:"blue",position:{x:10,z:10}},
    {id:"red-1",team:"red",position:{x:90,z:60}}
  ],objectives:[
    {id:"A",position:{x:20,z:10},ownerTeam:"blue"},
    {id:"B",position:{x:70,z:50}}
  ]});
  const visible=sim.observe(),candidates=sim.candidates(sim.agents.get("blue-1"),visible.get("blue-1"));
  const objective=candidates.find(c=>c.goalId==="B");
  assert.equal(objective.action,"move");
  assert.equal(objective.plan.steps.at(-1).action,"capture");
  assert.equal(objective.target.x,70);
});

test("invalid control-point capture settings are rejected",()=>{
  assert.throws(()=>fixture({objectives:[{id:"bad",position:{x:10,z:10},captureRadius:0}]}),/capture radius and time/);
  assert.throws(()=>fixture({objectives:[{id:"bad",position:{x:10,z:10},captureTime:Infinity}]}),/capture radius and time/);
});


test("reset restores initial objective ownership and clears capture progress",()=>{
  const sim=fixture({agents:[
    {id:"blue-1",team:"blue",position:{x:50,z:30}},
    {id:"red-1",team:"red",position:{x:85,z:60}}
  ],objectives:[{id:"A",position:{x:50,z:30},captureTime:1}]});
  sim.start();sim.advance(1,{stepSeconds:.25});
  assert.equal(sim.objectives[0].ownerTeam,"blue");
  sim.reset();
  assert.equal(sim.objectives[0].ownerTeam,null);
  assert.deepEqual(sim.objectives[0].progress,{});
  assert.equal(sim.objectives[0].contested,false);
});


test("scenario editor can move agents and add/remove obstacles and objectives safely",()=>{
  const sim=fixture();
  const moved=sim.setAgentPosition("blue-1",{x:12,z:14});
  assert.deepEqual(moved.position,{x:12,z:14});
  assert.deepEqual(moved.spawnPosition,{x:12,z:14});
  const obstacle=sim.addObstacle({id:"editor-wall",kind:"wall",x:30,z:20,width:8,depth:4});
  assert.equal(sim.removeObstacle("editor-wall").id,obstacle.id);
  const objective=sim.addObjective({id:"editor-objective",position:{x:40,z:30}});
  assert.equal(sim.removeObjective("editor-objective").id,objective.id);
  assert.throws(()=>sim.setAgentPosition("blue-1",{x:101,z:14}),/outside world bounds/);
  sim.addObstacle({id:"editor-block",kind:"wall",x:20,z:20,width:8,depth:8});
  assert.throws(()=>sim.setAgentPosition("blue-1",{x:22,z:22}),/inside blocking geometry/);
});


test("demolition mode selects exactly one site and distributes team assignments",()=>{
  const sim=new TacticalSandbox({seed:17,width:100,height:70,autoEvents:false,roundMode:"demolition",
    agents:[
      {id:"T-1",team:"T",position:{x:10,z:10},role:"entry"},
      {id:"T-2",team:"T",position:{x:14,z:12},role:"support"},
      {id:"T-3",team:"T",position:{x:18,z:14},role:"anchor"},
      {id:"CT-1",team:"CT",position:{x:90,z:10}},
      {id:"CT-2",team:"CT",position:{x:90,z:60}},
      {id:"CT-3",team:"CT",position:{x:80,z:35}}
    ],objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:62}}]});
  const round=sim.snapshot().round;
  assert.ok(["A","B"].includes(round.siteId));
  assert.equal(round.phase,"attack");
  assert.equal(round.assignments.filter(a=>a.task==="bomb-carrier").length,1);
  assert.equal(new Set(round.assignments.filter(a=>a.team==="T").map(a=>a.siteId)).size,1);
  assert.equal(new Set(round.assignments.filter(a=>a.team==="CT").map(a=>a.siteId)).size,2);
  assert.ok(new Set(round.assignments.filter(a=>a.team==="T").map(a=>a.target.x+":"+a.target.z)).size>1);
  const attackers=[...sim.agents.values()].filter(agent=>agent.team==="T");
  assert.equal(attackers.filter(agent=>sim.agentAffordances(agent,[]).goals.some(goal=>goal.action==="plant")).length,1,"only the elected carrier may receive a plant affordance");
  const support=attackers.find(agent=>agent.id!==round.carrierId);
  const supportGoals=sim.agentAffordances(support,[]).goals;
  assert.equal(supportGoals.length,1,"non-carriers must receive one assigned formation position");
  assert.equal(supportGoals[0].position.x,support.teamTarget.x);
  assert.equal(supportGoals[0].position.z,support.teamTarget.z);
});

test("demolition sandbox routes the carrier to one site and exposes round state",()=>{
  const sim=new TacticalSandbox({seed:18,width:100,height:70,autoEvents:false,roundMode:"demolition",
    agents:[
      {id:"T-1",team:"T",position:{x:10,z:10}},
      {id:"T-2",team:"T",position:{x:14,z:12}},
      {id:"CT-1",team:"CT",position:{x:90,z:10}},
      {id:"CT-2",team:"CT",position:{x:90,z:60}}
    ],objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:62}}]});
  sim.start();const snap=sim.step(.25);
  const carrier=snap.agents.find(a=>a.id===snap.round.carrierId);
  assert.ok(carrier);
  assert.ok(["team-move","plant","hold"].includes(carrier.lastAction));
  assert.equal(snap.world.objectives.filter(o=>o.ownerTeam).length,0);
  assert.equal(snap.round.assignments.filter(a=>a.task==="bomb-carrier").length,1);
});

test("completed demolition rounds automatically restart without pausing the simulation",()=>{
 const sim=new TacticalSandbox({seed:181,width:100,height:64,autoEvents:false,roundMode:"demolition",roundIntermissionSeconds:.5,roundVictoryBannerSeconds:0,
  agents:[{id:"T-1",team:"T",position:{x:10,z:10},speed:.1},{id:"CT-1",team:"CT",position:{x:90,z:10},speed:.1}],
  objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
 const firstRound=sim.snapshot().round.roundNumber;
 sim.roundController.phase="defused";sim.roundController.winner="CT";sim.roundController.reason="test-complete";
 sim.start();sim.step(.25);
 assert.equal(sim.running,true,"round completion must not pause the simulation");
 assert.ok(sim.roundRestartAt!==null,"the intermission must schedule the next round");
 sim.step(.25);sim.step(.25);
 assert.equal(sim.snapshot().round.roundNumber,firstRound+1);
 assert.equal(sim.snapshot().round.phase,"attack");
 assert.equal(sim.running,true,"the next round must continue without another manual start");
 assert.ok(sim.events.some(event=>event.type==="round-ended"));
 assert.ok(sim.events.some(event=>event.type==="round-started"&&event.data.roundNumber===firstRound+1));
});

test("demolition reset restores a single fresh round and bomb carrier",()=>{
  const sim=new TacticalSandbox({seed:18,width:100,height:70,autoEvents:false,roundMode:"demolition",
    agents:[{id:"T-1",team:"T",position:{x:10,z:10}},{id:"CT-1",team:"CT",position:{x:90,z:10}}],
    objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:62}}]});
  const first=sim.snapshot().round;
  sim.start();sim.step(.5);const reset=sim.reset().round;
  assert.equal(reset.phase,"attack");
  assert.equal(reset.roundNumber,first.roundNumber+1,"reset must begin a new round rather than replaying round one");
  assert.ok(["A","B"].includes(reset.siteId));
  assert.equal(reset.assignments.filter(a=>a.task==="bomb-carrier").length,1);
  assert.equal(reset.device,null);
});


test("sandbox grenade intent spends inventory and resolves a safe HE blast",()=>{
  const sim=new TacticalSandbox({seed:71,width:50,height:30,autoEvents:false,
    agents:[
      {id:"T-1",team:"T",position:{x:2,z:5},ordnance:{he:1,smoke:1,flash:1}},
      {id:"CT-1",team:"CT",position:{x:12,z:5}}
    ]});
  const thrower=sim.agents.get("T-1");
  const result=sim.resolveIntent(thrower,{action:"throw-grenade",ordnanceType:"he",target:{x:12,z:5}},.25);
  assert.equal(result.success,true);
  assert.equal(thrower.ordnance.he,0);
  sim.ordnance.tick(2.4,2.4,[...sim.agents.values()]);
  assert.ok(sim.agents.get("CT-1").health<100);
});

test("sandbox rejects HE grenade when a teammate is inside blast radius",()=>{
  const sim=new TacticalSandbox({seed:72,width:50,height:30,autoEvents:false,
    agents:[
      {id:"T-1",team:"T",position:{x:2,z:5}},
      {id:"T-2",team:"T",position:{x:12,z:5}},
      {id:"CT-1",team:"CT",position:{x:15,z:5}}
    ]});
  const result=sim.resolveIntent(sim.agents.get("T-1"),{action:"throw-grenade",ordnanceType:"he",target:{x:15,z:5}},.25);
  assert.equal(result.success,false);
  assert.equal(result.failureReason,"friendly-risk");
  assert.equal(sim.agents.get("T-1").ordnance.he,1);
});


test("agent ordnance inventory rejects invalid counts",()=>{
  assert.throws(()=>new TacticalSandbox({agents:[{id:"bad",team:"T",position:{x:1,z:1},ordnance:{he:-1}}]}),/ordnance inventory/);
  assert.throws(()=>new TacticalSandbox({agents:[{id:"bad",team:"T",position:{x:1,z:1},ordnance:{flash:1.5}}]}),/ordnance inventory/);
});


test("round reset restores ordnance inventory and clears active grenade effects",()=>{
  const sim=new TacticalSandbox({seed:73,width:50,height:30,autoEvents:false,
    agents:[{id:"T-1",team:"T",position:{x:2,z:5}},{id:"CT-1",team:"CT",position:{x:12,z:5}}]});
  const t=sim.agents.get("T-1");
  assert.equal(sim.resolveIntent(t,{action:"throw-grenade",ordnanceType:"he",target:{x:12,z:5}},0).success,true);
  assert.equal(t.ordnance.he,0);
  sim.reset();
  assert.equal(sim.agents.get("T-1").ordnance.he,1);
  assert.equal(sim.snapshot().ordnance.active.length,0);
  assert.equal(sim.snapshot().ordnance.effects.length,0);
});


test("smoke blocks sight and flash temporarily blinds the affected observer",()=>{
  const sim=new TacticalSandbox({seed:74,width:50,height:30,autoEvents:false,
    agents:[{id:"T-1",team:"T",position:{x:2,z:5}},{id:"CT-1",team:"CT",position:{x:10,z:5}}]});
  const t=sim.agents.get("T-1"),ct=sim.agents.get("CT-1");
  assert.equal(sim.visible(t,ct),true);
  assert.equal(sim.ordnance.throw(t,"smoke",{x:10,z:5},0,[t,ct]).success,true);
  sim.ordnance.tick(1.6,1.6,[t,ct]);
  assert.equal(sim.visible(t,ct),false);
  sim.ordnance.tick(12,13.6,[t,ct]);
  assert.equal(sim.visible(t,ct),true);
  assert.equal(sim.ordnance.throw(t,"flash",{x:10,z:5},13.6,[t,ct]).success,true);
  sim.ordnance.tick(1.4,15,[t,ct]);
  assert.ok(ct.flashRemaining>0);
  assert.equal(sim.visible(ct,t),false);
  sim.updateCombatTimers(3.1);
  assert.equal(sim.visible(ct,t),true);
});


test("sound-only evidence creates an investigation intent without revealing an enemy",()=>{
  const sim=new TacticalSandbox({seed:75,width:50,height:30,autoEvents:false,
    agents:[{id:"CT-1",team:"CT",position:{x:5,z:5}},{id:"T-1",team:"T",position:{x:40,z:25}}]});
  sim.trigger("noise",{position:{x:10,z:5},radius:20,sourceId:"distant-shot"});
  const visible=sim.observe().get("CT-1"),brain=sim.runtime.getAgent("CT-1");
  const candidate=sim.candidates(sim.agents.get("CT-1"),visible).find(c=>c.reasonCodes?.includes("goal-kind:investigate"));
  assert.ok(candidate);
  assert.ok(candidate.goalId.startsWith("sound-lead:"));
  assert.deepEqual(candidate.target,{x:10,z:5});
  assert.equal(brain.belief("T-1","enemy-visible"),null);
});


test("risk-aware navigation detours around a visible threat using agent knowledge",()=>{
  const sim=new TacticalSandbox({seed:76,width:60,height:30,autoEvents:false,
    agents:[
      {id:"T-1",team:"T",position:{x:5,z:15},sightRadius:40},
      {id:"CT-1",team:"CT",position:{x:30,z:15},sightRadius:40}
    ]});
  const agent=sim.agents.get("T-1"),path=sim.findPath(agent.position,{x:55,z:15},{riskAgent:agent});
  assert.ok(path.length>1);
  assert.ok(path.some(p=>Math.abs(p.z-15)>=2.5));
  assert.equal(sim.findPath(agent.position,{x:55,z:15}).length,1);
});


test("smoke volume blocks a sight ray passing through it even when endpoints are outside",()=>{
  const sim=new TacticalSandbox({seed:77,width:50,height:30,autoEvents:false,
    agents:[{id:"T-1",team:"T",position:{x:2,z:5},sightRadius:40},{id:"CT-1",team:"CT",position:{x:28,z:5},sightRadius:40}]});
  const t=sim.agents.get("T-1"),ct=sim.agents.get("CT-1");
  assert.equal(sim.visible(t,ct),true);
  assert.equal(sim.ordnance.throw(t,"smoke",{x:15,z:5},0,[t,ct]).success,true);
  sim.ordnance.tick(1.6,1.6,[t,ct]);
  assert.equal(sim.visible(t,ct),false);
});


test("planted-site response creates one CT defuse intent while teammates cover separate lanes",()=>{
  const sim=new TacticalSandbox({seed:78,width:100,height:64,autoEvents:false,roundMode:"demolition",
    roundOptions:{plantDuration:1,bombTimer:20,defuseDuration:2},
    agents:[
      {id:"T-1",team:"T",position:{x:10,z:10}},
      {id:"T-2",team:"T",position:{x:14,z:12}},
      {id:"CT-1",team:"CT",position:{x:50,z:8}},
      {id:"CT-2",team:"CT",position:{x:90,z:56}},
      {id:"CT-3",team:"CT",position:{x:80,z:30}}
    ],objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
  const site=sim.objectives.find(o=>o.id===sim.roundController.siteId),carrier=sim.agents.get(sim.roundController.carrierId);
  carrier.position={...site.position};sim.agents.get("CT-1").position={...site.position};
  assert.equal(sim.roundController.startPlant(carrier,site,0).success,true);
  sim.roundController.tick(1,1);
  sim.coordinator.assignPostPlant([...sim.agents.values()],site,1);sim.applyTeamAssignments();
  for(const ct of [...sim.agents.values()].filter(a=>a.team==="CT"))sim.runtime.getAgent(ct.id).ingestEvidence({
    evidenceId:"test-bomb-alert:"+ct.id,kind:"objective-alert",observerId:ct.id,sourceId:"round-announcer",observedAt:1,receivedAt:1,confidence:1,
    claim:"bomb-planted-at-site",subjectId:"bomb",position:site.position
  },1);
  const defenders=[...sim.agents.values()].filter(a=>a.team==="CT");
  const actions=defenders.map(a=>({agent:a.id,task:a.teamTask,candidates:sim.candidates(a,[])}));
  assert.equal(actions.filter(x=>x.candidates.some(c=>c.action==="defuse")).length,1);
  assert.ok(actions.filter(x=>!x.candidates.some(c=>c.action==="defuse")).every(x=>x.candidates.some(c=>c.action==="team-move"&&c.reasonCodes.includes("brain-generated-goal"))));
});


test("planted T carrier leaves the device and takes a reachable covered overwatch position",()=>{
 const sim=new TacticalSandbox({seed:7812,width:100,height:64,autoEvents:false,roundMode:"demolition",
  agents:[{id:"T-1",team:"T",position:{x:10,z:10}},{id:"T-2",team:"T",position:{x:14,z:12}},{id:"CT-1",team:"CT",position:{x:90,z:10}},{id:"CT-2",team:"CT",position:{x:90,z:56}}],
  obstacles:[{id:"A-crate",kind:"crate",x:36,z:6,width:4,depth:4},{id:"B-crate",kind:"crate",x:36,z:54,width:4,depth:4}],
  objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
 const site=sim.objectives.find(objective=>objective.id===sim.roundController.siteId);
 sim.roundController.phase="planted";sim.roundController.device={id:"test-bomb",siteId:site.id,plantedAt:1,position:{...site.position}};sim.roundController.remaining=30;
 sim.refreshTeamAssignments(true);
 const attackers=[...sim.agents.values()].filter(agent=>agent.team==="T"&&agent.alive);
 assert.equal(attackers.length,2);
 const targets=attackers.map(agent=>sim.coordinator.get(agent.id));
 assert.ok(targets.every(assignment=>assignment.watchPosition&&assignment.target));
 assert.ok(targets.every(assignment=>distanceForTest(assignment.target,site.position)>=7&&distanceForTest(assignment.target,site.position)<=15),"no T bot should remain on top of the bomb");
 assert.ok(new Set(targets.map(assignment=>Math.round(assignment.target.x)+":"+Math.round(assignment.target.z))).size===2,"attackers should spread across watch angles");
 assert.ok(targets.some(assignment=>assignment.coverId),"watch positions should prefer available cover");
 for(const assignment of targets){
  assert.ok(sim.findPath(site.position,assignment.target).length>0,"watch position must be reachable");
  assert.equal(sim.canSeePoint({alive:true,flashRemaining:0,sightRadius:100,position:assignment.target},site.position),true,"watch position must retain line of sight to the bomb");
  assert.ok(!sim.obstacles.some(obstacle=>obstacle.active!==false&&obstacle.blocksMovement&&assignment.target.x>=obstacle.x&&assignment.target.x<=obstacle.x+obstacle.width&&assignment.target.z>=obstacle.z&&assignment.target.z<=obstacle.z+obstacle.depth));
 }
 assert.ok(sim.events.some(event=>event.type==="bomb-overwatch-position-selected"));
});

test("post-plant watch-position pathfinding is throttled while CT has not discovered the bomb",()=>{
 const sim=new TacticalSandbox({seed:7813,width:100,height:64,autoEvents:false,roundMode:"demolition",
  agents:[{id:"T-1",team:"T",position:{x:10,z:10}},{id:"T-2",team:"T",position:{x:14,z:12}},{id:"CT-1",team:"CT",position:{x:90,z:10}},{id:"CT-2",team:"CT",position:{x:90,z:56}}],
  objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
 const site=sim.objectives.find(objective=>objective.id===sim.roundController.siteId);
 sim.roundController.phase="planted";sim.roundController.device={id:"test-bomb",siteId:site.id,plantedAt:0,position:{...site.position}};sim.roundController.remaining=30;
 let pathCalls=0,postPlantRoleAssignments=0;
 sim.findPath=()=>{pathCalls++;return[];};
 const assign=sim.coordinator.assignPostPlant.bind(sim.coordinator);
 sim.coordinator.assignPostPlant=(...args)=>{postPlantRoleAssignments++;return assign(...args);};
 sim.refreshTeamAssignments(true);
 const initialPathCalls=pathCalls;
 assert.ok(initialPathCalls>0,"the first watch-position attempt should evaluate reachable candidates");
 assert.equal(postPlantRoleAssignments,0,"CT without confirmed bomb knowledge must not repeatedly reset attacker watch assignments");
 for(let i=0;i<6;i++){sim.time+=.1;sim.refreshTeamAssignments(false);}
 assert.equal(pathCalls,initialPathCalls,"failed pathfinding must wait for the strategic retry interval instead of repeating every simulation tick");
 assert.equal(postPlantRoleAssignments,0);
 assert.ok(sim.nextBombWatchRetryAt>sim.time);
});

test("assigned CT defuser keeps bomb priority over a flank when contact is visible",()=>{
  const sim=new TacticalSandbox({seed:781,width:100,height:64,autoEvents:false,roundMode:"demolition",
    roundOptions:{plantDuration:1,bombTimer:20,defuseDuration:2},
    agents:[
      {id:"T-1",team:"T",position:{x:10,z:10}},
      {id:"T-2",team:"T",position:{x:14,z:12}},
      {id:"CT-1",team:"CT",weapon:"shotgun",ordnance:{he:1,smoke:1,flash:1},position:{x:30,z:8},sightRadius:40},
      {id:"CT-2",team:"CT",position:{x:90,z:56}}
    ],objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
  const site=sim.objectives.find(o=>o.id===sim.roundController.siteId),carrier=sim.agents.get(sim.roundController.carrierId),defuser=sim.agents.get("CT-1");
  carrier.position={...site.position};
  const secondAttacker=[...sim.agents.values()].find(a=>a.team==="T"&&a.id!==carrier.id);
  secondAttacker.position={x:site.position.x+2,z:site.position.z+2};
  defuser.position={x:site.position.x-20,z:site.position.z};
  assert.equal(sim.roundController.startPlant(carrier,site,0).success,true);
  sim.roundController.tick(1,1);
  sim.coordinator.assignPostPlant([...sim.agents.values()],site,1,["CT-1"]);
  sim.applyTeamAssignments();
  sim.runtime.getAgent("CT-1").ingestEvidence({
    evidenceId:"defuser-priority-alert",kind:"objective-alert",observerId:"CT-1",sourceId:"round-announcer",
    observedAt:1,receivedAt:1,confidence:1,claim:"bomb-planted-at-site",subjectId:"bomb",position:site.position
  },1);
  const visible=sim.observe(),candidates=sim.candidates(defuser,visible.get(defuser.id));
  const reach=candidates.find(c=>c.goalId==="bomb-response"&&c.action==="team-move");
  assert.ok(reach,"the informed agent should plan a route to the known device");
  assert.equal(candidates.some(c=>c.action==="flank"),false,"the agent should not abandon the device to flank");
  const screen=sim.runtime.decide("CT-1",{now:2,candidates});
  assert.equal(screen.action,"throw-grenade","defuser should screen a concentrated visible threat before crossing its firing lane");
  assert.equal(screen.ordnanceType,"smoke");
  assert.equal(sim.resolveIntent(defuser,screen,.25).success,true);
  const afterScreen=sim.candidates(defuser,sim.observe().get(defuser.id));
  assert.equal(sim.runtime.decide("CT-1",{now:3,candidates:afterScreen}).action,"team-move","after screening the lane, defuser should resume the device route");
});

test("typed footsteps, gunshot and objective sounds create distinct bounded evidence without source identity",()=>{
 const sim=fixture({agents:[
  {id:"blue-1",team:"blue",position:{x:10,z:10},sightRadius:4,speed:4},
  {id:"red-1",team:"red",position:{x:90,z:60},sightRadius:4,speed:3}
 ]});
 sim.trigger("sound-event",{soundType:"footsteps",position:{x:12,z:10}});
 sim.trigger("sound-event",{soundType:"gunshot",position:{x:15,z:10}});
 sim.trigger("sound-event",{soundType:"plant",position:{x:14,z:10}});
 sim.start();const snap=sim.step(.25),blue=snap.agents.find(a=>a.id==="blue-1");
 const sounds=blue.perception.knownEvidence.filter(e=>e.kind==="sound-contact");
 assert.equal(sounds.length,3);
 assert.deepEqual(new Set(sounds.map(e=>e.tags[0])),new Set(["sound:footsteps","sound:gunshot","sound:plant"]));
 assert.ok(sounds.find(e=>e.tags[0]==="sound:gunshot").confidence>sounds.find(e=>e.tags[0]==="sound:footsteps").confidence);
 assert.ok(sounds.every(e=>e.subjectId==="unknown"&&e.sourceId!=="red-1"));
 assert.ok(sounds.some(e=>e.claim==="possible-objective-interaction-nearby"));
 const agent=sim.agents.get("blue-1"),cognitiveContext={self:{position:agent.position,health:agent.health,maxHealth:agent.maxHealth,ammo:agent.ammo,suppression:agent.suppression},visibleThreatIds:[],bounds:{width:sim.width,height:sim.height},affordances:sim.agentAffordances(agent,[])},investigation=sim.runtime.decide(agent.id,{now:sim.time,candidates:[],cognitiveContext});
 assert.ok(investigation.reasonCodes.includes("brain-generated-goal"),"agent should form an investigation action from uncertain sound evidence");
 assert.equal(investigation.action,"investigate");
 assert.deepEqual(investigation.target,{x:14,z:10});
 sim.runtime.discardIntent(agent.id,investigation.intentId);
});

test("typed sound events reject unknown event types and out-of-world positions",()=>{
 const sim=fixture();
 assert.throws(()=>sim.trigger("sound-event",{soundType:"telepathy",position:{x:10,z:10}}),/unsupported sound/);
 assert.throws(()=>sim.trigger("sound-event",{soundType:"gunshot",position:{x:101,z:10}}),/outside world bounds/);
});


test("sound contacts are shared with teammates as uncertain reports without revealing a shooter",()=>{
 const sim=fixture({agents:[
  {id:"blue-1",team:"blue",position:{x:10,z:10},sightRadius:4,speed:4},
  {id:"blue-2",team:"blue",position:{x:60,z:10},sightRadius:4,speed:4},
  {id:"red-1",team:"red",position:{x:90,z:60},sightRadius:4,speed:3}
 ]});
 sim.trigger("sound-event",{soundType:"gunshot",position:{x:12,z:10}});
 sim.start();sim.step(.25);const snap=sim.step(.25);
 const recipient=snap.agents.find(a=>a.id==="blue-2");
 const report=recipient.perception.knownEvidence.find(e=>e.kind==="sound-contact");
 assert.ok(report,"teammate should receive delayed sound report");
 assert.equal(report.subjectId,"unknown");
 assert.equal(report.sourceId,"blue-1");
 assert.equal(report.tags[0],"sound:gunshot");
 assert.ok(report.confidence<.72);
 assert.deepEqual(report.position,{x:12,z:10});
 assert.ok(snap.events.some(e=>e.type==="team-sound-report-sent"));
 assert.ok(snap.events.some(e=>e.type==="team-sound-report-received"));
});


test("heard plant sound triggers local investigation but uninformed CT holds its assigned sector",()=>{
 const sim=new TacticalSandbox({seed:82,width:100,height:64,autoEvents:false,roundMode:"demolition",roundOptions:{plantDuration:.25,bombTimer:30},
  agents:[
   {id:"T-carrier",team:"T",position:{x:50,z:8},sightRadius:4,speed:0},
   {id:"CT-near",team:"CT",position:{x:60,z:8},sightRadius:4,speed:0},
   {id:"CT-far",team:"CT",position:{x:85,z:8},sightRadius:4,speed:0}
  ],objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
 const site=sim.objectives.find(o=>o.id===sim.roundController.siteId),carrier=sim.agents.get("T-carrier");
 carrier.position={...site.position};
 assert.equal(sim.roundController.startPlant(carrier,site,0).success,true);
 sim.start();sim.step(.25);sim.step(.25);
 const near=sim.getAgent("CT-near"),far=sim.getAgent("CT-far");
 assert.ok(near.perception.knownEvidence.some(e=>e.kind==="sound-contact"&&e.claim==="possible-objective-interaction-nearby"));
 assert.equal(far.perception.knownEvidence.some(e=>e.kind==="sound-contact"),false);
 assert.equal(sim.runtime.getAgent("CT-near").belief("bomb","bomb-planted-at-site"),null);
 assert.equal(sim.runtime.getAgent("CT-far").belief("bomb","bomb-planted-at-site"),null);
 assert.ok(sim.candidates(sim.agents.get("CT-near"),[]).some(c=>c.reasonCodes.includes("goal-kind:investigate")),"the CT that heard the plant should investigate its local sound lead");
 const farCandidates=sim.candidates(sim.agents.get("CT-far"),[]);
 assert.ok(farCandidates.some(c=>c.reasonCodes.includes("goal-kind:defend")),"the uninformed CT should keep its assigned sector");
 assert.equal(farCandidates.some(c=>c.reasonCodes.includes("goal-kind:investigate")),false,"a distant CT must not receive the plant location without evidence");
 assert.equal(sim.snapshot().events.some(e=>e.type==="bomb-site-alert"),false);
});

test("CT must visually discover the device before receiving a defuser assignment",()=>{
 const sim=new TacticalSandbox({seed:83,width:100,height:64,autoEvents:false,roundMode:"demolition",roundOptions:{plantDuration:.25,bombTimer:30},
  agents:[
   {id:"T-carrier",team:"T",position:{x:50,z:8},sightRadius:4,speed:0},
   {id:"CT-visual",team:"CT",position:{x:50,z:8},sightRadius:6,speed:0,ammo:0}
  ],objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
 const site=sim.objectives.find(o=>o.id===sim.roundController.siteId),carrier=sim.agents.get("T-carrier");
 carrier.position={...site.position};sim.agents.get("CT-visual").position={...site.position};
 assert.equal(sim.roundController.startPlant(carrier,site,0).success,true);
 sim.start();sim.step(.25);
 assert.equal(sim.runtime.getAgent("CT-visual").belief("bomb","bomb-planted-at-site"),null);
 carrier.position={x:90,z:60};const visualBrain=sim.runtime.getAgent("CT-visual");visualBrain.memory.entries=[];visualBrain.memory.ids.clear();visualBrain.beliefs.clear();
 sim.step(.25);
 assert.ok(sim.runtime.getAgent("CT-visual").belief("bomb","bomb-planted-at-site"));
 assert.notEqual(sim.coordinator.get("CT-visual")?.task,"defuser");
 sim.step(.25);
 assert.equal(sim.coordinator.get("CT-visual")?.task,"defuser");
 const visible=sim.observe(),postPlantActions=sim.candidates(sim.agents.get("CT-visual"),visible.get("CT-visual"));
 assert.ok(sim.roundController.defuserId==="CT-visual"||postPlantActions.some(candidate=>candidate.action==="defuse"),"confirmed bomb knowledge and defuser assignment must start or expose defusing: "+JSON.stringify({round:sim.roundController.snapshot(),assignment:sim.coordinator.get("CT-visual"),belief:sim.runtime.getAgent("CT-visual").belief("bomb","bomb-planted-at-site"),memory:sim.runtime.getAgent("CT-visual").memory.recent(sim.time,{kind:"objective-alert"}),actions:postPlantActions,decision:sim.runtime.getAgent("CT-visual").lastDecision,events:sim.events.slice(-15)}));
});


test("CT contact reports coordinate only the assigned local sector and preserve remote site assignments",()=>{
  const sim=new TacticalSandbox({seed:91,width:100,height:70,autoEvents:false,roundMode:"demolition",
    agents:[
      {id:"T-1",team:"T",position:{x:10,z:10},sightRadius:30},
      {id:"T-2",team:"T",position:{x:14,z:12},sightRadius:30},
      {id:"CT-1",team:"CT",position:{x:90,z:10},sightRadius:30},
      {id:"CT-2",team:"CT",position:{x:90,z:56},sightRadius:30}
    ],objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
  const site=sim.objectives.find(o=>o.id===sim.roundController.siteId),carrier=sim.agents.get(sim.roundController.carrierId);
  carrier.position={x:site.position.x,z:site.position.z};
  const second=[...sim.agents.values()].find(a=>a.team==="T"&&a.id!==carrier.id);
  second.position={x:site.position.x+3,z:site.position.z+2};
  const before=sim.coordinator.snapshot().assignments.filter(a=>a.team==="CT"),localIds=before.filter(a=>a.siteId===site.id).map(a=>a.agentId);
  const remote=before.filter(a=>a.siteId!==site.id);
  const localObserver=sim.agents.get(localIds[0]);localObserver.position={x:site.position.x,z:site.position.z+10};
  const visible=sim.observe();sim.start();sim.step(.25);sim.pause();sim.refreshTeamAssignments(true);
  const after=sim.coordinator.snapshot().assignments.filter(a=>a.team==="CT");
  assert.ok(after.some(assignment=>["contact-lead","support-cover","flank","reserve","observer"].includes(assignment.task)),"a CT sector with evidence should respond to the contact");
  for(const assignment of after){
    const original=before.find(item=>item.agentId===assignment.agentId),assignedSite=sim.objectives.find(objective=>objective.id===original.siteId);
    assert.equal(assignment.siteId,original.siteId,"contact coordination must never move a defender to the other bomb site");
    assert.ok(Math.hypot(assignment.target.x-assignedSite.position.x,assignment.target.z-assignedSite.position.z)<=sim.coordinator.spacing*2.5+.01,"contact response must remain local to the assigned site sector");
  }
  assert.equal(sim.coordinator.get(carrier.id)?.task,"bomb-carrier","defensive contact must not erase the attacker's carrier assignment");
  const responderId=after.find(assignment=>assignment.task==="contact-lead")?.agentId??after.find(assignment=>assignment.task==="support-cover")?.agentId;
  assert.ok(responderId,"the contact must produce an assigned local responder");
  const candidates=sim.candidates(sim.agents.get(responderId),visible.get(responderId));
  assert.ok(candidates.some(candidate=>candidate.reasonCodes.includes("brain-generated-threat-response")||candidate.reasonCodes.includes("brain-generated-goal")));
  assert.ok(sim.snapshot().events.some(event=>event.type==="defensive-contact-coordinated"&&event.data.responders>=1));
});

test("visual bomb discovery is shared with the CT team before post-plant role expansion",()=>{
 const sim=new TacticalSandbox({seed:84,width:100,height:64,autoEvents:false,roundMode:"demolition",roundOptions:{plantDuration:.25,bombTimer:30},
  agents:[
   {id:"T-carrier",team:"T",position:{x:50,z:8},sightRadius:4,speed:0,ammo:0},
   {id:"CT-spotter",team:"CT",position:{x:50,z:8},sightRadius:6,speed:0,ammo:0},
   {id:"CT-support",team:"CT",position:{x:85,z:8},sightRadius:4,speed:0,ammo:0}
  ],objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
 const site=sim.objectives.find(o=>o.id===sim.roundController.siteId),carrier=sim.agents.get("T-carrier");
 carrier.position={...site.position};sim.agents.get("CT-spotter").position={...site.position};
 assert.equal(sim.roundController.startPlant(carrier,site,0).success,true);
 sim.start();sim.step(.25);sim.step(.25);
 assert.ok(sim.runtime.getAgent("CT-spotter").belief("bomb","bomb-planted-at-site"));
 assert.equal(sim.runtime.getAgent("CT-support").belief("bomb","bomb-planted-at-site"),null);
 sim.step(.25);
 assert.ok(sim.runtime.getAgent("CT-support").belief("bomb","bomb-planted-at-site"));
 sim.step(.25);
 assert.ok(["defuser","defuse-cover","retake-flank","reserve-retake"].includes(sim.coordinator.get("CT-support")?.task));
 assert.ok(sim.snapshot().events.some(e=>e.type==="team-report-received"&&e.data?.recipientId==="CT-support"));
});


test("navigation detours around an active incendiary hazard instead of crossing it",()=>{
 const sim=fixture({agents:[
  {id:"blue-1",team:"blue",position:{x:10,z:15},sightRadius:4,speed:4},
  {id:"red-1",team:"red",position:{x:90,z:60},sightRadius:4,speed:3}
 ]});
 sim.ordnance.effects.push({id:"fire-test",type:"incendiary",position:{x:25,z:15},radius:6,expiresAt:20});
 const path=sim.findPath({x:10,z:15},{x:40,z:15},{cellSize:2,clearance:.2,riskAgent:sim.agents.get("blue-1")});
 assert.ok(path.length>1);
 assert.ok(Math.min(...path.map(p=>Math.hypot(p.x-25,p.z-15)))>=5.5,"path should stay outside the active fire radius");
});


test("incendiary damage is surfaced as a tactical event for the inspector feed",()=>{
 const sim=fixture({agents:[
  {id:"blue-1",team:"blue",position:{x:25,z:15},sightRadius:4,speed:0,ammo:0},
  {id:"red-1",team:"red",position:{x:90,z:60},sightRadius:4,speed:0,ammo:0}
 ]});
 sim.ordnance.effects.push({id:"fire-feed",type:"incendiary",team:"red",position:{x:25,z:15},radius:6,expiresAt:10,nextDamageAt:0,damageTicks:0});
 sim.start();const snap=sim.step(.25);
 assert.ok(snap.events.some(e=>e.type==="incendiary-damage"&&e.data?.agentId==="blue-1"));
 assert.equal(sim.agents.get("blue-1").health,92);
});


test("navigation detects no progress, reports a stall once, and recovers when movement resumes",()=>{
 const sim=fixture({agents:[
  {id:"blue-1",team:"blue",position:{x:10,z:10},sightRadius:4,speed:0},
  {id:"red-1",team:"red",position:{x:90,z:60},sightRadius:4,speed:3}
 ]});
 const agent=sim.agents.get("blue-1"),intent={action:"team-move",target:{x:50,z:10}};
 for(let i=0;i<8;i++)sim.moveAgent(agent,intent,.25);
 assert.equal(agent.navStuckTime,2);
 assert.equal(sim.events.filter(e=>e.type==="navigation-stalled").length,1);
 agent.speed=4;
 const before={...agent.position},result=sim.moveAgent(agent,intent,.25);
 assert.equal(result.success,true);
 assert.ok(distanceForTest(before,agent.position)>.05);
 assert.equal(agent.navStuckTime,0);
 assert.equal(agent.navFailureCount,0);
});


test("sandbox agents receive a validated incendiary grenade by default",()=>{
 const sim=fixture();
 assert.equal(sim.agents.get("blue-1").ordnance.incendiary,1);
});


test("false plant sound creates an investigation lead without confirming the decoy site",()=>{
 const sim=new TacticalSandbox({seed:85,width:100,height:64,autoEvents:false,roundMode:"demolition",
  agents:[
   {id:"T-1",team:"T",position:{x:10,z:10},sightRadius:4,speed:0,ammo:0},
   {id:"CT-1",team:"CT",position:{x:60,z:56},sightRadius:4,speed:0,ammo:0}
  ],objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
 const decoy=sim.objectives.find(o=>o.id!==sim.roundController.siteId);
 sim.agents.get("CT-1").position={x:decoy.position.x+10,z:decoy.position.z};
 sim.trigger("sound-event",{soundType:"plant",position:decoy.position,radius:18});
 sim.start();sim.step(.25);
 const ct=sim.agents.get("CT-1"),brain=sim.runtime.getAgent("CT-1");
 const lead=sim.candidates(ct,[]).find(candidate=>candidate.reasonCodes.includes("goal-kind:investigate"));
 assert.ok(lead);
 assert.equal(lead.action,"investigate");
 assert.deepEqual(lead.target,decoy.position);
 assert.equal(brain.belief("bomb","bomb-planted-at-site"),null);
 assert.notEqual(sim.coordinator.get("CT-1")?.task,"defuser");
});


test("sandbox commander succession updates after the elected leader is eliminated",()=>{
 const sim=new TacticalSandbox({seed:86,width:100,height:64,autoEvents:false,roundMode:"demolition",
  agents:[
   {id:"T-entry",team:"T",role:"entry",position:{x:10,z:10}},
   {id:"T-support",team:"T",role:"support",position:{x:12,z:12}},
   {id:"T-anchor",team:"T",role:"anchor",position:{x:15,z:14}},
   {id:"CT-entry",team:"CT",role:"entry",position:{x:90,z:10}},
   {id:"CT-support",team:"CT",role:"support",position:{x:90,z:56}}
  ],objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
 assert.equal(sim.coordinator.getLeader("T"),"T-support");
 sim.agents.get("T-support").alive=false;
 sim.refreshTeamAssignments(true);
 assert.equal(sim.coordinator.getLeader("T"),"T-anchor");
});


test("sandbox keeps learned agent policy through reset and exposes learning diagnostics",()=>{
 const sim=fixture();
 const intent=sim.runtime.decide("blue-1",{now:1,candidates:[{action:"engage",scores:{threat:1}}]});
 sim.runtime.recordOutcome("blue-1",intent.intentId,{success:false,learningReward:-.7,learningSource:"sandbox-test"},2);
 const before=sim.exportLearningState();
 sim.reset();
 // Experience survives the reset; time-bound intentions of the finished episode do not.
 const durable=state=>Object.fromEntries(Object.entries(state.agents).map(([id,p])=>[id,{samples:p.samples,actions:p.actions,lessonCounts:Object.values(p.decisionMemory?.lessons??{}).map(l=>l.count)}]));
 assert.deepEqual(durable(sim.exportLearningState()),durable(before));
 assert.equal(sim.runtime.getAgent("blue-1").goalCommitment,null);
 assert.equal(sim.runtime.getAgent("blue-1").failureMemory.size,0);
 assert.equal(sim.snapshot().learning.samples,1);
 assert.equal(sim.getAgent("blue-1").learning.actions.engage.samples,1);
});

test("ordinary movement never produces cognitive learning rewards",()=>{
 const sim=fixture(),agent=sim.agents.get("blue-1"),before={...agent.position};
 agent.position={x:12,z:10};
 const reward=sim.learningReward(agent,{action:"team-move",target:{x:25,z:10}},{success:true,actualResult:{position:agent.position}},before,.25);
 assert.equal(reward,null);
 const away=sim.learningReward(agent,{action:"team-move",target:{x:5,z:10}},{success:true,actualResult:{position:agent.position}},before,.25);
 assert.equal(away,null);
 assert.equal(sim.learningReward(agent,{action:"engage"},{success:true,actualResult:{fired:true,hit:true}},before,.25),.75);
});


test("live sandbox agents hold a strategic objective and make steady progress instead of oscillating",()=>{
 const sim=new TacticalSandbox({seed:901,width:100,height:64,autoEvents:false,
  agents:[
   {id:"blue-planner",team:"blue",role:"entry",position:{x:10,z:10},sightRadius:4,speed:4},
   {id:"red-distant",team:"red",role:"anchor",position:{x:90,z:60},sightRadius:4,speed:0}
  ],
  objectives:[
   {id:"A",position:{x:80,z:10},captureTime:20},
   {id:"B",position:{x:80,z:55},captureTime:20}
  ]});
 sim.start();
 const goals=[],positions=[];
 for(let i=0;i<16;i++){
  const snap=sim.step(.25),agent=snap.agents.find(item=>item.id==="blue-planner");
  goals.push(agent.goal);positions.push(agent.position);
 }
 assert.ok(goals.every(goal=>goal==="A"),"agent should retain the nearest strategic objective: "+JSON.stringify(goals));
 for(let i=1;i<positions.length;i++)assert.ok(positions[i].x>=positions[i-1].x-.001,"agent should keep progressing toward A, not reverse direction: "+JSON.stringify(positions));
 const diagnostics=sim.getAgent("blue-planner").learning.decisionMemory.diagnostics;
 assert.equal(diagnostics.decisions,16);
 assert.equal(diagnostics.goalSwitches,0);
 assert.equal(diagnostics.goalSwitchRate,0);
});


test("a CT spotter reports a visibly captured objective and teammates independently initiate a retake",()=>{
  const sim=new TacticalSandbox({seed:902,width:100,height:70,autoEvents:false,
    agents:[
      {id:"CT-spotter",team:"CT",role:"scout",position:{x:50,z:30},sightRadius:16,speed:4},
      {id:"CT-support",team:"CT",role:"support",position:{x:88,z:60},sightRadius:8,speed:4},
      {id:"T-occupier",team:"T",role:"anchor",position:{x:52,z:30},sightRadius:8,speed:0}
    ],
    objectives:[{id:"A",position:{x:50,z:30},ownerTeam:"T",captureTime:2}]});
  const spotter=sim.agents.get("CT-spotter"),support=sim.agents.get("CT-support");
  const visible=sim.observe();
  assert.ok(sim.runtime.getAgent(spotter.id).belief("A","enemy-captured-objective"),
    "the visible CT should recognize the enemy-held objective");
  assert.equal(sim.runtime.getAgent(support.id).belief("A","enemy-captured-objective"),null,
    "the distant teammate must not gain the information before the radio report arrives");
  assert.equal(sim.candidates(support,visible.get(support.id)).some(c=>c.goalId==="A"),false,"enemy-held objective remains unknown until the report arrives");
  assert.ok(sim.events.some(e=>e.type==="team-objective-report-sent"&&e.data.senderId==="CT-spotter"));

  sim.time=.25;
  sim.observe();
  assert.ok(sim.runtime.getAgent(support.id).belief("A","enemy-captured-objective"),
    "the teammate should learn the capture after communication latency");
  assert.ok(sim.events.some(e=>e.type==="team-report-received"&&e.data.recipientId==="CT-support"));
  for(const agent of [spotter,support]) {
    const report=sim.candidates(agent,[]);
    const retake=report.find(c=>c.goalId==="A");
    assert.ok(retake,"informed CT agents should independently form an objective-retake goal");
    assert.equal(retake.plan.steps.at(-1).action,"capture");
    assert.deepEqual(retake.target,{x:50,z:30});
  }
});


test("sandbox tags every candidate with role and tactical context for policy learning",()=>{
 const sim=fixture({roundMode:"none",agents:[
  {id:"entry-learner",team:"blue",role:"entry",position:{x:10,z:10},sightRadius:30,speed:4},
  {id:"red-learner",team:"red",role:"anchor",position:{x:25,z:10},sightRadius:30,speed:3}
 ]});
 const agent=sim.agents.get("entry-learner"),visible=sim.observe().get(agent.id),candidates=sim.candidates(agent,visible);
 assert.ok(candidates.length>0);
 assert.ok(candidates.every(candidate=>candidate.learningContext?.role==="entry"));
 assert.ok(candidates.every(candidate=>candidate.learningContext?.mode==null));
 assert.ok(candidates.some(candidate=>candidate.learningContext?.task==="combat"));
});

test("plant and grenade initiation alone do not create misleading positive learning rewards",()=>{
 const sim=fixture();
 const agent=sim.agents.get("blue-1");
 assert.equal(sim.learningReward(agent,{action:"plant"},{success:true,actualResult:{success:true}},agent.position,.25),null);
 assert.equal(sim.learningReward(agent,{action:"defuse"},{success:true,actualResult:{success:true}},agent.position,.25),null);
 assert.equal(sim.learningReward(agent,{action:"throw-grenade"},{success:true,actualResult:{success:true}},agent.position,.25),null);
});


test("round settlement credits only locally verified tactical outcomes, never route progress",()=>{
 const sim=new TacticalSandbox({seed:101,width:100,height:64,autoEvents:false,roundMode:"demolition",
  agents:[{id:"T-last",team:"T",role:"entry",position:{x:10,z:10}},{id:"CT-last",team:"CT",role:"support",position:{x:90,z:10}}],
  objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
 const before=new Map([...sim.agents.keys()].map(id=>[id,sim.runtime.getAgent(id).learning.samples]));
 sim.recordRoundExperience(sim.agents.get("T-last"),{action:"team-move",goalId:"A",learningContext:{role:"entry",task:"approach"}},{success:true,actualResult:{reached:true}},.2);
 sim.recordRoundExperience(sim.agents.get("T-last"),{action:"engage",goalId:"CT-last",learningContext:{role:"entry",task:"combat"}},{success:true,actualResult:{fired:true,hit:true,damage:28}},.75);
 sim.recordRoundExperience(sim.agents.get("CT-last"),{action:"team-move",goalId:"A",learningContext:{role:"support",task:"retake"}},{success:false,failureReason:"no-route"},-.35);
 sim.recordRoundExperience(sim.agents.get("CT-last"),{action:"defuse",goalId:"A",learningContext:{role:"support",task:"bomb-response"}},{success:true,actualResult:{started:true}},null);
 const updates=sim.settleRoundLearning({winner:"CT"});
 assert.equal(updates.length,1,"only the action with attributable verified feedback receives credit");
 assert.equal(updates[0].agentId,"T-last");assert.equal(updates[0].action,"engage");
 assert.equal(updates[0].roundOutcome,-1,"team result is diagnostic, not blanket reward");
 assert.equal(sim.runtime.getAgent("T-last").learning.samples,before.get("T-last")+1);
 assert.equal(sim.runtime.getAgent("CT-last").learning.samples,before.get("CT-last"));
});

test("agents carry tactical lessons across consecutive completed rounds and change a repeated losing choice",()=>{
 const sim=new TacticalSandbox({seed:118,width:100,height:64,autoEvents:false,roundMode:"demolition",
  agents:[{id:"T-learner",team:"T",role:"entry",position:{x:10,z:10}},{id:"CT-opponent",team:"CT",role:"support",position:{x:90,z:10}}],
  objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
 const context={role:"entry",task:"approach",mode:"demolition"};
 const loseRound=round=>{
  const brain=sim.runtime.getAgent("T-learner"),agent=sim.agents.get("T-learner");
  const intent=brain.decide({now:.01,candidates:[
   {action:"engage",goalId:"blocked-lane-"+round,learningContext:context,scores:{objective:.8,route:.8}},
   {action:"hold",goalId:"safe-hold-"+round,learningContext:{...context,task:"wait"},scores:{objective:.75,survival:.4}}
  ]});
  assert.equal(intent.action,"engage","the first isolated failure should not erase a useful action");
  const outcome={success:false,failureReason:"repeated-no-route",actualResult:{position:agent.position}};
  brain.recordOutcome(intent.intentId,{...outcome,learningReward:-.25,learningSource:"verified-failed-engagement"},.02);
  sim.recordRoundExperience(agent,intent,outcome,-.25);
  agent.alive=false;
  sim.roundController.tick=()=>({phase:"defused",winner:"T",reason:"verified-round-"+round});
  sim.start();sim.step(.25);
  assert.ok(sim.events.some(event=>event.type==="round-learning-settled"&&event.data.roundNumber===round));
 };
 loseRound(1);
 assert.equal(sim.runtime.getAgent("T-learner").mistakeMemory.size,1);
 sim.reset();
 assert.equal(sim.snapshot().round.roundNumber,2);
 assert.equal([...sim.runtime.getAgent("T-learner").mistakeMemory.values()][0].count,1);
 loseRound(2);
 sim.reset();
 assert.equal(sim.snapshot().round.roundNumber,3);
 const learned=sim.runtime.getAgent("T-learner").decide({now:.01,candidates:[
  {action:"engage",goalId:"new-blocked-lane",learningContext:context,scores:{objective:.8,route:.8}},
  {action:"hold",goalId:"new-safe-hold",learningContext:{...context,task:"wait"},scores:{objective:.75,survival:.4}}
 ]});
 assert.equal(learned.action,"hold","after the same tactical failure across two rounds the agent must change its choice");
 assert.ok(learned.reasonCodes.includes("learned-from-repeated-failure"));
 assert.equal(sim.runtime.getAgent("T-learner").mistakeMemory.values().next().value.count,2);
});

test("seeded path randomization produces varied but repeatable obstacle routes",()=>{
  const routeFor=seed=>new TacticalSandbox({seed,width:40,height:40,autoEvents:false,
    obstacles:[{id:"divider",kind:"wall",x:18,z:8,width:4,depth:24}]})
    .findPath({x:10,z:20},{x:30,z:20});
  const first=routeFor(11),repeat=routeFor(11),other=routeFor(12);
  assert.ok(first.length>1&&other.length>1);
  assert.deepEqual(first,repeat,"same seed must reproduce the same route");
  assert.notDeepEqual(first,other,"different seeds should explore different equal-cost lanes");
});

test("when bomb knowledge is already confirmed, CT roles prioritize the device and only the defuser interacts",()=>{
  const sim=new TacticalSandbox({seed:914,width:100,height:64,autoEvents:false,roundMode:"demolition",
    roundOptions:{plantDuration:.25,bombTimer:30,defuseDuration:2},
    agents:[
      {id:"T-carrier",team:"T",position:{x:10,z:10},sightRadius:4,speed:3,ammo:0},
      {id:"CT-nearest",team:"CT",position:{x:50,z:8},sightRadius:4,speed:3},
      {id:"CT-support",team:"CT",position:{x:88,z:60},sightRadius:4,speed:3},
      {id:"CT-flank",team:"CT",position:{x:88,z:8},sightRadius:4,speed:3}
    ],objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
  const site=sim.objectives.find(o=>o.id===sim.roundController.siteId),empty=sim.objectives.find(o=>o.id!==site.id),carrier=sim.agents.get("T-carrier");
  carrier.position={...site.position};
  assert.equal(sim.roundController.startPlant(carrier,site,0).success,true);
  sim.roundController.tick(.25,.25);
  sim.roundController.device.position={...site.position};
  for(const ct of [...sim.agents.values()].filter(a=>a.team==="CT")){
    sim.runtime.getAgent(ct.id).ingestEvidence({evidenceId:"known-device:"+ct.id,kind:"objective-alert",observerId:ct.id,sourceId:"verified-team-report",
      observedAt:.25,receivedAt:.25,confidence:1,claim:"bomb-planted-at-site",subjectId:"bomb",position:site.position},.25);
  }
  sim.refreshTeamAssignments(true);sim.applyTeamAssignments();
  const defenders=[...sim.agents.values()].filter(a=>a.team==="CT");
  assert.equal(defenders.filter(a=>sim.coordinator.get(a.id)?.task==="defuser").length,1);
  for(const ct of defenders){
    const candidates=sim.candidates(ct,[]);
    const wrongSite={id:"wrong-site-choice",action:"team-move",goalId:"empty-site:"+empty.id,target:empty.position,
      scores:{objective:1,threat:1,survival:1,information:1,route:1,role:1,coordination:1,commitment:1}};
    const intent=sim.runtime.decide(ct.id,{now:.5,candidates:[...candidates,wrongSite]});
    assert.notEqual(intent.goalId,wrongSite.goalId,"known bomb must outrank the empty site for "+ct.id);
    assert.ok(intent.reasonCodes.includes("brain-generated-goal"));
    if(sim.coordinator.get(ct.id)?.task==="defuser"){
      assert.equal(candidates.some(c=>c.action==="defuse"),true);
      assert.equal(intent.goalId,"bomb-response");
    }else{
      assert.ok(["bomb-cover:"+ct.id,"bomb-response"].includes(intent.goalId),"support must take a bomb perimeter role: "+ct.id+" got "+intent.goalId);
      assert.ok(Math.hypot(intent.target.x-site.position.x,intent.target.z-site.position.z)<=18,"support target must remain around the planted site");
      assert.equal(candidates.some(c=>c.action==="defuse"),false,"only the assigned defuser should initiate the interaction");
    }
  }
});

test("CT actively holds one assigned defensive sector, cannot plant, and remains the defending side",()=>{
  const sim=new TacticalSandbox({seed:913,width:100,height:64,autoEvents:false,roundMode:"demolition",roundOptions:{attackingTeam:"CT",defendingTeam:"T"},
    agents:[
      {id:"T-carrier",team:"T",position:{x:10,z:10},sightRadius:8},
      {id:"CT-searcher",team:"CT",position:{x:90,z:10},sightRadius:8}
    ],objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
  assert.equal(sim.snapshot().round.attackingTeam,"T","map or scenario options must never reverse canonical CS demolition sides");
  assert.equal(sim.snapshot().round.defendingTeam,"CT");
  const ct=sim.agents.get("CT-searcher"),candidates=sim.candidates(ct,[]);
  assert.equal(candidates.some(candidate=>candidate.action==="plant"),false);
  const search=candidates.find(candidate=>candidate.reasonCodes?.includes("goal-kind:defend"));
  assert.ok(search,"CT should independently select a defensive objective from map affordances");
  assert.equal(search.action,"team-move");
  assert.equal(sim.agentAffordances(ct,[]).goals.length,1,"CT must receive one assigned sector, not competing A and B goals");
  assert.deepEqual(search.target,ct.teamTarget,"the brain must use its stable coordinator sector");
  assert.equal(sim.resolveIntent(ct,{action:"plant"},.25).failureReason,"plant-not-authorized","CT must be rejected by the action executor even if a plant intent is forced");
  assert.ok(search.target.x>=0&&search.target.x<=100&&search.target.z>=0&&search.target.z<=64);
});

test("an agent behind cover repositions toward a new line of sight instead of camping",()=>{
  const sim=fixture();
  sim.observe();
  sim.addObstacle({id:"short-cover",kind:"cover",x:16,z:9,width:2,depth:2});
  const agent=sim.agents.get("blue-1"),visible=sim.observe();
  assert.equal(visible.get(agent.id).includes("red-1"),false);
  const reposition=sim.candidates(agent,visible.get(agent.id)).find(candidate=>candidate.reasonCodes?.includes("verify-last-known-contact"));
  assert.ok(reposition,"a protected agent should continue reasoning from its last-known contact rather than receive omniscient updates");
  assert.equal(reposition.action,"investigate");
});


test("hot simulation steps can skip expensive snapshots without skipping agent decisions",()=>{const sim=fixture();sim.start();let snapshots=0;const original=sim.snapshot.bind(sim);sim.snapshot=()=>{snapshots++;return original();};const result=sim.step(.05,{includeSnapshot:false});assert.equal(result,null);assert.equal(snapshots,0);assert.equal(sim.tick,1);assert.ok(sim.runtime.getAgent("blue-1").lastDecision);});

test("advance skips discarded per-step snapshots and returns one snapshot only when requested",()=>{const sim=fixture();sim.start();let snapshots=0;const original=sim.snapshot.bind(sim);sim.snapshot=()=>{snapshots++;return original();};const lean=sim.advance(.1,{stepSeconds:.05,includeSnapshot:false});assert.equal(lean.steps,2);assert.equal(lean.snapshot,null);assert.equal(snapshots,0);assert.equal(sim.tick,2);const full=sim.advance(.05,{stepSeconds:.05});assert.equal(full.steps,1);assert.equal(snapshots,1);assert.equal(full.snapshot.tick,3);});


test("role policy learning transfers across different map layouts and different agent IDs",()=>{
 const first=new TacticalSandbox({seed:42,width:100,height:70,autoEvents:false,roundMode:"demolition",
  agents:[{id:"blue-1",team:"blue",role:"entry",position:{x:10,z:10}},{id:"red-1",team:"red",position:{x:25,z:10}}],
  objectives:[{id:"A",position:{x:80,z:10}},{id:"B",position:{x:80,z:60}}]});
 const trained=first.runtime.getAgent("blue-1");
 trained.learnFromFeedback("engage",.8,"verified-hit",1,{role:"entry",task:"advance",mode:"demolition"});
 const state=first.exportLearningState();
 const second=new TacticalSandbox({seed:99,width:160,height:90,autoEvents:false,roundMode:"none",learningState:state,
  agents:[{id:"blue-map-b-agent",team:"blue",role:"entry",position:{x:10,z:10}},{id:"red-map-b-agent",team:"red",position:{x:130,z:70}}],
  objectives:[{id:"A",position:{x:140,z:10}}]});
 const transferred=second.runtime.getAgent("blue-map-b-agent");
 assert.equal(transferred.learningBias("engage",{role:"entry",task:"defend",mode:"skirmish"}),trained.learningBias("engage",{role:"entry",task:"advance",mode:"demolition"}));
 assert.equal(Object.hasOwn(transferred.exportLearningState().decisionMemory,"hazards"),false);
 assert.equal(second.snapshot().learning.samples,1);
});


test("planted-bomb response uses live plant action, visual discovery, radio, role assignment and real defuse",()=>{
 const sim=new TacticalSandbox({seed:915,width:100,height:64,autoEvents:false,roundMode:"demolition",autoRestartRounds:false,
  roundOptions:{plantDuration:.25,bombTimer:10,defuseDuration:.5},
  agents:[
   {id:"T-carrier",team:"T",position:{x:10,z:10},sightRadius:4,speed:3,ammo:0},
   {id:"CT-nearest",team:"CT",position:{x:90,z:8},sightRadius:10,speed:3,ammo:0},
   {id:"CT-support",team:"CT",position:{x:90,z:56},sightRadius:4,speed:3,ammo:0},
   {id:"CT-flank",team:"CT",position:{x:10,z:56},sightRadius:4,speed:3,ammo:0}
  ],objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
 const site=sim.objectives.find(o=>o.id===sim.roundController.siteId),carrier=sim.agents.get("T-carrier"),nearest=sim.agents.get("CT-nearest");
 carrier.position={...site.position};nearest.position={...site.position};
 let bombReports=0,plantStarts=[],defuseStarts=[];
 sim.subscribe(event=>{if(event.type==="team-bomb-report-sent")bombReports++;if(event.type==="plant-started")plantStarts.push(event.data.agentId);if(event.type==="defuse-started")defuseStarts.push(event.data.agentId);});
 sim.start();sim.step(.25);
 assert.equal(sim.roundController.phase,"planted","the actual carrier decision and action adapter must plant the device");
 assert.deepEqual(plantStarts,["T-carrier"]);
 assert.equal(sim.events.some(event=>event.type==="plant-started"&&event.data.agentId.startsWith("CT-")),false);
 for(let i=0;i<5&&sim.roundController.phase!=="defused";i++)sim.step(.25);
 const defenders=[...sim.agents.values()].filter(agent=>agent.team==="CT");
 assert.equal(bombReports,1,"the visually informed CT must broadcast the installed device");
 for(const ct of defenders)assert.ok(sim.runtime.getAgent(ct.id).belief("bomb","bomb-planted-at-site"),"confirmed installation must reach "+ct.id+" through observation/radio");
 assert.equal(defenders.filter(agent=>sim.coordinator.get(agent.id)?.task==="defuser").length,1);
 assert.equal(defuseStarts.length,1,"only one CT must begin the actual defuse interaction");
 assert.equal(defuseStarts[0],"CT-nearest");
 assert.equal(sim.roundController.phase,"defused","the assigned CT must complete the defuse through simulation ticks");
 assert.equal(sim.roundController.winner,"CT");
 assert.equal(sim.running,false,"auto-restart is disabled only for this focused lifecycle test");
});



test("ordinary navigation does not create cognitive policy samples",()=>{
  const sim=new TacticalSandbox({seed:77,width:100,height:70,agents:[
    {id:"blue-walker",team:"blue",position:{x:5,z:5},sightRadius:5,speed:4},
    {id:"red-walker",team:"red",position:{x:90,z:60},sightRadius:5,speed:4}
  ],objectives:[{id:"A",position:{x:80,z:10}}]});
  sim.start();
  const snap=sim.step(.25);
  assert.equal(snap.learning.samples,0,"route progress must not be counted as cognitive learning");
  assert.equal(snap.agents.reduce((sum,agent)=>sum+agent.learning.samples,0),0);
});

test("ambient synthetic noise is disabled by default; sensory events need a cause",()=>{
  const sim=fixture();
  assert.equal(sim.autoEvents,false);
  sim.start();
  for(let i=0;i<60;i++)sim.step(.25);
  assert.equal(sim.snapshot().events.some(event=>event.data?.sourceId==="ambient-event"),false);
});


test("a helper learns when the supported ally dies before help arrives",()=>{
 const sim=new TacticalSandbox({seed:42,width:100,height:70,autoEvents:false,agents:[{id:"helper",team:"blue",position:{x:10,z:10}},{id:"ally",team:"blue",position:{x:13,z:10}},{id:"enemy",team:"red",position:{x:80,z:60}}]}),helper=sim.agents.get("helper"),ally=sim.agents.get("ally"),brain=sim.runtime.getAgent("helper");
 const intent=sim.runtime.decide("helper",{now:1,candidates:[{action:"team-move",goalId:"support:"+ally.id,learningContext:{role:"support",task:"help"},scores:{objective:1}}]});
 helper.goal=intent.goalId;sim.time=1.25;sim.applyConsequence(ally.id,"eliminated");
 assert.equal(brain.learning.samples,1);
 assert.equal(brain.learning.actions.get("team-move").lastReward,-.75);
 assert.ok(sim.events.some(event=>event.type==="ally-support-failed"&&event.data.allyId===ally.id));
});

test("only verified arrival to a living ally earns effective-help learning, once",()=>{
 const sim=new TacticalSandbox({seed:42,width:100,height:70,autoEvents:false,agents:[{id:"helper",team:"blue",position:{x:10,z:10}},{id:"ally",team:"blue",position:{x:13,z:10}},{id:"enemy",team:"red",position:{x:80,z:60}}]}),helper=sim.agents.get("helper"),ally=sim.agents.get("ally"),brain=sim.runtime.getAgent("helper");
 helper.position={x:10,z:10};ally.position={x:13,z:10};
 const intent=sim.runtime.decide("helper",{now:1,candidates:[{action:"team-move",goalId:"support:"+ally.id,learningContext:{role:"support",task:"help"},scores:{objective:1}}]});
 const feedback=sim.recordEffectiveSupport(helper,intent);
 assert.ok(feedback);assert.equal(feedback.reward,.45);assert.equal(brain.learning.samples,1);
 assert.equal(sim.recordEffectiveSupport(helper,intent),null,"one support arrival can only be credited once");
 assert.ok(sim.events.some(event=>event.type==="team-support-effective"&&event.data.allyId===ally.id));
});


test("visible contact creates covered firing positions and two flank routes",()=>{
 const sim=fixture({obstacles:[{id:"low-cover",kind:"cover",x:10,z:14,width:8,depth:2,cover:.8}]});
 sim.observe();
 const agent=sim.agents.get("blue-1"),affordances=sim.agentAffordances(agent,["red-1"]);
 const cover=affordances.goals.filter(goal=>goal.kind==="cover"&&goal.id.startsWith("cover-fire:red-1:"));
 const flank=affordances.goals.filter(goal=>goal.kind==="flank"&&goal.id.startsWith("flank:red-1:"));
 assert.ok(cover.length>0,"agent should identify a firing position beside cover with line of sight");
 assert.equal(flank.length,2,"agent should consider both sides of the visible threat");
 for(const goal of cover){
  assert.ok(goal.position.x>=0&&goal.position.x<=sim.width&&goal.position.z>=0&&goal.position.z<=sim.height);
  assert.equal(sim.obstacles.some(o=>o.active&&o.blocksMovement&&o.x<=goal.position.x&&goal.position.x<=o.x+o.width&&o.z<=goal.position.z&&goal.position.z<=o.z+o.depth),false);
 }
});

test("movement reuses cached tactical routes and invalidates them when geometry changes",()=>{
 const sim=fixture({agents:[
  {id:"blue-1",team:"blue",position:{x:10,z:10},sightRadius:8,speed:4},
  {id:"red-1",team:"red",position:{x:90,z:60},sightRadius:8,speed:3}
 ],objectives:[]});
 const agent=sim.agents.get("blue-1"),intent={action:"move",goalId:"test-route",target:{x:80,z:60}};
 let calls=0;const findPath=sim.findPath.bind(sim);sim.findPath=(...args)=>{calls++;return findPath(...args);};
 sim.moveAgent(agent,intent,.05);const initialCalls=calls;assert.ok(initialCalls>0,"first movement must build a route");
 sim.time=.1;sim.moveAgent(agent,intent,.05);assert.equal(calls,initialCalls,"unchanged route should be reused between tactical refreshes");
 sim.addObstacle({id:"route-cache-invalidator",kind:"wall",x:48,z:30,width:2,depth:2});
 sim.time=.15;sim.moveAgent(agent,intent,.05);assert.ok(calls>initialCalls,"geometry changes must invalidate cached routes");
});

test("visible threats unlock flash, incendiary and emergency smoke; occluded contacts unlock overwatch",()=>{
 const sim=fixture({agents:[
  {id:"blue-1",team:"blue",position:{x:10,z:10},sightRadius:30,speed:4,health:55},
  {id:"red-1",team:"red",position:{x:25,z:10},sightRadius:30,speed:3}
 ],objectives:[]});
 const agent=sim.agents.get("blue-1");
 sim.observe();
 const visible=sim.agentAffordances(agent,["red-1"]);
 assert.ok(visible.ordnanceOptions.some(option=>option.type==="flash"),"visible contact should enable flash use");
 assert.ok(visible.ordnanceOptions.some(option=>option.type==="incendiary"),"clear friendly-safe contact should enable incendiary use");
 assert.ok(visible.ordnanceOptions.some(option=>option.type==="smoke"),"low health under fire should enable smoke escape screening");
 sim.addObstacle({id:"contact-wall",kind:"wall",x:17,z:5,width:2,depth:10});
 sim.observe();
 const concealed=sim.agentAffordances(agent,[]);
 assert.ok(concealed.goals.some(goal=>goal.kind==="overwatch"&&goal.moveAction==="hold"),"a recently observed enemy hidden behind cover should create a timed overwatch option");
});

test("real observation-to-decision-to-fire pipeline produces a firefight without spawn deaths",()=>{
 const sim=fixture({decisionIntervalSeconds:.05,agents:[
  {id:"blue-1",team:"blue",position:{x:10,z:10},sightRadius:30,speed:4,weapon:"rifle"},
  {id:"red-1",team:"red",position:{x:25,z:10},sightRadius:30,speed:4,weapon:"rifle"}
 ],objectives:[]});
 sim.start();
 for(let i=0;i<10;i++)sim.step(.05);
 assert.equal([...sim.agents.values()].filter(agent=>agent.alive).length,2,"both agents must survive the initial observation and first exchange");
 assert.ok(sim.events.some(event=>event.type==="weapon-fired"),"visible contact should result in real weapon actions");
 for(let i=0;i<36;i++)sim.step(.05);
 assert.ok(sim.events.some(event=>event.type==="weapon-hit"),"combat must resolve through hit, damage and consequence adapters");
 assert.ok(sim.events.some(event=>event.type==="agent-decision"&&event.data.intent?.action==="engage"),"engagement must come from the agent brain decision pipeline");
});


test("failed investigation and movement attempts without attributable policy error do not create negative learning",()=>{
 const sim=fixture();
 const agent=sim.agents.get("blue-1");
 const before={...agent.position};
 for(const action of ["investigate","capture","retreat","team-move"]){
  const reward=sim.learningReward(agent,{action,target:{x:40,z:40}},{success:false,failureReason:"no-route",actualResult:{reason:"blocked"}},before,.25);
  assert.equal(reward,null,action+" should not be penalized for a transient route failure");
 }
 assert.equal(sim.learningReward(agent,{action:"engage"},{success:false,failureReason:"unsupported-action"},before,.25),-.15);
});

test("completed plant and defuse receive verified objective credit; round outcome stays a small contextual signal",()=>{
 const sim=new TacticalSandbox({seed:17,width:100,height:70,autoEvents:false,roundMode:"demolition",autoRestartRounds:false,
  agents:[{id:"T-carrier",team:"T",role:"entry",position:{x:10,z:10}},{id:"CT-defuser",team:"CT",role:"support",position:{x:90,z:10}}],
  objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
 const context={role:"entry",task:"objective"};
 sim.recordRoundExperience(sim.agents.get("T-carrier"),{action:"plant",learningContext:context},{success:true,actualResult:{started:true}},null);
 sim.recordRoundExperience(sim.agents.get("CT-defuser"),{action:"defuse",learningContext:{role:"support",task:"bomb-response"}},{success:true,actualResult:{started:true}},null);
 const round={winner:"CT",reason:"bomb-defused",siteId:"A",history:[
  {type:"plant-started",data:{agentId:"T-carrier"}},{type:"bomb-planted",data:{siteId:"A"}},
  {type:"defuse-started",data:{agentId:"CT-defuser"}},{type:"bomb-defused",data:{defuserId:"CT-defuser"}}
 ]};
 const updates=sim.settleRoundLearning(round);
 assert.equal(updates.length,2);
 const plant=updates.find(update=>update.action==="plant"),defuse=updates.find(update=>update.action==="defuse");
 assert.ok(plant&&plant.credit>0&&plant.credit<.9,"completed plant receives positive but outcome-adjusted credit");
 assert.ok(defuse&&defuse.credit>0,"CT defuse completion receives positive credit");
 const saved=sim.exportLearningState();
 assert.equal(saved.roundHistory.length,1);assert.equal(saved.roundHistory[0].plantCompleted,true);assert.equal(saved.roundHistory[0].defuseCompleted,true);
 assert.equal(saved.roundHistory[0].actions.length,2,"round record retains all attempted action aggregates, not only credited actions");
});

test("strategic site memory and bounded round history survive export and reload",()=>{
 const sim=fixture({roundMode:"demolition",agents:[{id:"T-1",team:"T",role:"entry",position:{x:10,z:10}},{id:"CT-1",team:"CT",role:"support",position:{x:90,z:10}}],objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
 sim.coordinator.recordRoundOutcome({siteId:"A",winner:"T",now:10,plantSucceeded:true});
 sim.roundLearningHistory.push({roundNumber:1,winner:"T",reason:"test",siteId:"A",credits:[]});
 const exported=sim.exportLearningState();
 assert.equal(exported.strategyMemory.rounds,1);assert.equal(exported.roundHistory.length,1);
 const restored=fixture({learningState:exported,roundMode:"demolition",agents:[{id:"T-2",team:"T",role:"entry",position:{x:10,z:10}},{id:"CT-2",team:"CT",role:"support",position:{x:90,z:10}}],objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
 assert.deepEqual(restored.exportStrategyMemory(),exported.strategyMemory);
 assert.deepEqual(restored.exportLearningState().roundHistory,exported.roundHistory);
});

test("bomb is not handed off in normal conditions, but transfers to a safer nearby T teammate under pressure",()=>{
 const create=()=>new TacticalSandbox({seed:23,width:100,height:70,autoEvents:false,roundMode:"demolition",autoRestartRounds:false,
  agents:[{id:"T-one",team:"T",role:"entry",position:{x:10,z:10}},{id:"T-two",team:"T",role:"support",position:{x:12,z:10}},{id:"CT-one",team:"CT",role:"support",position:{x:90,z:10}}],
  objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
 const normal=create(),normalCarrier=normal.agents.get(normal.roundController.carrierId);
 normal.refreshTeamAssignments(true);
 assert.equal(normal.roundController.carrierTransferCount,0,"a healthy carrier keeps the bomb");
 const pressured=create(),carrier=pressured.agents.get(pressured.roundController.carrierId),mate=[...pressured.agents.values()].find(agent=>agent.team==="T"&&agent.id!==carrier.id);
 carrier.position={x:10,z:10};mate.position={x:12,z:10};carrier.health=25;mate.health=100;
 pressured.damagedAt.set(carrier.id,pressured.time);
 pressured.refreshTeamAssignments(true);
 assert.equal(pressured.roundController.carrierId,mate.id);
 assert.equal(pressured.roundController.carrierTransferCount,1);
 assert.ok(pressured.roundController.history.some(event=>event.type==="bomb-carrier-transferred"&&event.data.reason==="carrier-critical-health"));
});


test("planted bomb explosion damages and eliminates nearby bots and increments the attacking team score",()=>{
 const sim=new TacticalSandbox({seed:71,width:100,height:70,autoEvents:false,roundMode:"demolition",autoRestartRounds:false,
  agents:[
   {id:"T-near",team:"T",position:{x:10,z:10},speed:0,ammo:0},
   {id:"CT-near",team:"CT",position:{x:12,z:10},speed:0,ammo:0},
   {id:"CT-far",team:"CT",position:{x:90,z:60},speed:0,ammo:0}
  ],objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
 const site=sim.objectives.find(objective=>objective.id===sim.roundController.siteId),blastPosition={...site.position};
 sim.agents.get("T-near").position={x:blastPosition.x+1,z:blastPosition.z};
 sim.agents.get("CT-near").position={x:blastPosition.x+2,z:blastPosition.z};
 sim.roundController.phase="planted";sim.roundController.device={id:"test-bomb",siteId:site.id,plantedAt:0,position:blastPosition};sim.roundController.remaining=.05;
 sim.start();sim.step(.1);
 const snap=sim.snapshot();
 assert.equal(sim.agents.get("T-near").alive,false,"nearby T bot must die in the blast");
 assert.equal(sim.agents.get("CT-near").alive,false,"nearby CT bot must die in the blast");
 assert.equal(sim.agents.get("CT-far").alive,true,"a bot outside the blast radius must survive");
 assert.equal(snap.round.phase,"exploded");assert.equal(snap.round.winner,"T");
 assert.equal(snap.score.T,1);assert.equal(snap.score.CT,0);assert.equal(snap.lastRoundResult.winner,"T");
 const blast=snap.events.findLast(event=>event.type==="bomb-blast");assert.ok(blast,"simulation must publish the visual blast event");
 assert.deepEqual(new Set(blast.data.eliminatedIds),new Set(["T-near","CT-near"]));
});

test("darkness and flashlight cone control detection",()=>{
 const sim=fixture({obstacles:[{id:"dark-room",kind:"darkness",x:5,z:0,width:35,depth:30}],agents:[
  {id:"blue-1",team:"blue",position:{x:10,z:10},sightRadius:30,speed:4,flashlight:{equipped:true,enabled:true,range:28,coneAngle:Math.PI/10},facingAngle:0},
  {id:"red-1",team:"red",position:{x:27,z:10},sightRadius:30,speed:3}
 ]});
 assert.equal(sim.visible(sim.agents.get("blue-1"),sim.agents.get("red-1")),true);
 sim.agents.get("red-1").position={x:22,z:22};
 assert.equal(sim.visible(sim.agents.get("blue-1"),sim.agents.get("red-1")),false,"a target outside the narrow beam must remain hidden");
 sim.agents.get("red-1").position={x:27,z:10};
 sim.agents.get("blue-1").facingAngle=Math.PI;
 assert.equal(sim.visible(sim.agents.get("blue-1"),sim.agents.get("red-1")),false);
 sim.agents.get("blue-1").flashlight.enabled=false;
 assert.equal(sim.visible(sim.agents.get("blue-1"),sim.agents.get("red-1")),false);
 sim.agents.get("red-1").position={x:14,z:10};
 assert.equal(sim.visible(sim.agents.get("blue-1"),sim.agents.get("red-1")),true);
});
test("single underground blacksite map has distinct geometry, traversable darkness and equipped bots",()=>{
 const config=createDarkTrainingScenario(77),sim=new TacticalSandbox({...config,autoRestartRounds:false}),kinds=new Set(sim.obstacles.map(o=>o.kind));
 for(const kind of ["darkness","wall","cover","barrier","door","gate","water","elevation","container","crate","vehicle","pillar","rubble"])assert.ok(kinds.has(kind),"missing "+kind);
 assert.ok(sim.obstacles.length>=65);assert.equal(sim.agents.size,12);assert.equal([...sim.agents.values()].filter(agent=>agent.team==="T").length,6);assert.equal([...sim.agents.values()].filter(agent=>agent.team==="CT").length,6);assert.equal(config.scenarioId,"subterranean-blacksite-v2");assert.equal(config.mapVersion,"subterranean-blacksite/v2");assert.equal(kinds.has("building"),false,"no city-block building footprints remain");
 assert.ok(sim.findPath({x:7,z:43},{x:22,z:85}).length>0,"T spawn must reach the server-vault objective through the open airlock");
 assert.ok([...sim.agents.values()].every(a=>a.flashlight.equipped&&a.flashlight.enabled));
 const dark=sim.obstacles.filter(o=>o.kind==="darkness");assert.ok(dark.length>=4&&dark.every(o=>!o.blocksMovement&&!o.blocksSight));
});

test("directed firefight resolves damage into a real elimination event",()=>{
 const sim=fixture({agents:[
  {id:"blue-shooter",team:"blue",position:{x:10,z:10},sightRadius:30,speed:0,health:100},
  {id:"red-target",team:"red",position:{x:15,z:10},sightRadius:30,speed:0,health:1}
 ],objectives:[]});
 sim.random.next=()=>0;
 const shooter=sim.agents.get("blue-shooter"),target=sim.agents.get("red-target");
 const result=sim.fireWeapon(shooter,{goalId:target.id});
 assert.equal(result.actualResult.hit,true);
 assert.equal(target.alive,false);
 assert.ok(sim.events.some(event=>event.type==="agent-eliminated"&&event.data.agentId===target.id));
});


test("sandbox gives every bot an independent persistent learning profile",()=>{
 const agents=[
  {id:"T-entry-1",team:"T",role:"entry",position:{x:10,z:10}},
  {id:"T-entry-2",team:"T",role:"entry",position:{x:12,z:10}},
  {id:"CT-entry-1",team:"CT",role:"entry",position:{x:88,z:54}}
 ];
 const sim=new TacticalSandbox({seed:771,width:100,height:64,autoEvents:false,agents});
 const first=sim.runtime.getAgent("T-entry-1"),second=sim.runtime.getAgent("T-entry-2");
 assert.notEqual(first.learning,second.learning,"same-team, same-role bots must not share a policy object");
 sim.runtime.learnFromFeedback("T-entry-1","engage",.9,"verified-test-outcome",1,{role:"entry",task:"combat"});
 assert.equal(first.learning.samples,1);
 assert.equal(second.learning.samples,0,"one bot's experience must not mutate its teammate's personal profile");
 const saved=sim.exportLearningState();
 assert.ok(saved.agents["agent:T-entry-1"]);
 assert.ok(!saved.agents["agent:T-entry-2"]||saved.agents["agent:T-entry-2"].samples===0);
 const restored=new TacticalSandbox({seed:771,width:100,height:64,autoEvents:false,agents,learningState:saved});
 assert.equal(restored.runtime.getAgent("T-entry-1").learning.samples,1);
 assert.equal(restored.runtime.getAgent("T-entry-2").learning.samples,1,"same-role bots may bootstrap from exported team knowledge, but own separate copies");
 assert.notEqual(restored.runtime.getAgent("T-entry-1").learning,restored.runtime.getAgent("T-entry-2").learning);
 restored.runtime.learnFromFeedback("T-entry-1","engage",-.8,"verified-independent-outcome",2,{role:"entry",task:"combat"});
 assert.equal(restored.runtime.getAgent("T-entry-1").learning.samples,2);
 assert.equal(restored.runtime.getAgent("T-entry-2").learning.samples,1,"subsequent personal learning must not leak between bots");
 assert.equal(restored.runtime.getAgent("CT-entry-1").learning.samples,0);
 assert.equal(restored.exportLearningState().schema,saved.schema);
});


test("sandbox round clock expires unplanted rounds and uses 7 seconds movement plus 3 seconds victory banner",()=>{
 const sim=new TacticalSandbox({seed:802,width:100,height:64,autoEvents:false,roundMode:"demolition",roundDurationSeconds:.3,roundIntermissionSeconds:7,roundVictoryBannerSeconds:3,
  agents:[{id:"T-1",team:"T",position:{x:10,z:10},speed:4},{id:"CT-1",team:"CT",position:{x:90,z:10},speed:4}],
  objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
 assert.equal(sim.snapshot().round.roundTimeRemaining,.3);
 sim.start();for(let i=0;i<3;i++)sim.step(.1);
 let snap=sim.snapshot();
 assert.equal(snap.round.phase,"time-expired");
 assert.equal(snap.round.winner,"CT");
 assert.equal(snap.round.reason,"round-time-expired");
 assert.equal(snap.roundIntermissionPhase,"free-movement");
 assert.ok(Math.abs((sim.roundRestartAt-sim.roundVictoryAt)-3)<1e-8);
 const t=sim.agents.get("T-1"),before={...t.position};
 t.currentIntent={intentId:"intermission-move",action:"team-move",goalId:"intermission-test",target:{x:35,z:10}};
 t.nextDecisionAt=sim.time+99;
 sim.step(.1);
 assert.ok(distanceForTest(before,t.position)>.05,"bots keep moving during the first seven seconds");
 for(let i=0;i<69;i++)sim.step(.1);
 snap=sim.snapshot();
 assert.equal(snap.roundIntermissionPhase,"victory-banner");
 assert.ok(snap.roundVictoryRemaining<=0.1);
 for(let i=0;i<31;i++)sim.step(.1);
 assert.equal(sim.snapshot().round.roundNumber,2);
 assert.equal(sim.snapshot().round.phase,"attack");
 assert.equal(sim.snapshot().roundIntermissionPhase,null);
});
test("sandbox runs six agents per team with 5 Hz deliberation and perception while movement stays at 10 Hz",()=>{
 const config=createDarkTrainingScenario(812);
 assert.equal(config.agents.length,12);
 assert.equal(config.agents.filter(agent=>agent.team==="T").length,6);
 assert.equal(config.agents.filter(agent=>agent.team==="CT").length,6);
 const sim=new TacticalSandbox({...config,decisionIntervalSeconds:.2,perceptionIntervalSeconds:.2,autoRestartRounds:false});
 let observations=0,affordanceBuilds=0;
 const observe=sim.observe.bind(sim),affordances=sim.agentAffordances.bind(sim);
 sim.observe=(...args)=>{observations++;return observe(...args);};
 sim.agentAffordances=(...args)=>{affordanceBuilds++;return affordances(...args);};
 sim.start();for(let i=0;i<10;i++)sim.step(.1);
 const counts=new Map([...sim.agents.keys()].map(id=>[id,0]));
 for(const event of sim.events)if(event.type==="agent-decision")counts.set(event.data.agentId,(counts.get(event.data.agentId)||0)+1);
 assert.ok([...counts.values()].every(count=>count>=4&&count<=5),"each agent receives five decisions per simulated second: "+JSON.stringify([...counts]));
 assert.equal(observations,5,"perception refreshes at 5 Hz rather than every 10 Hz movement tick");
 assert.equal(affordanceBuilds,60,"expensive affordance generation runs only on the five deliberation ticks");
 assert.ok([...sim.agents.values()].some(agent=>distanceForTest(agent.position,agent.spawnPosition)>1),"movement continues between deliberation ticks");
});
test("navigation recovers when a team assignment lands inside blocking geometry",()=>{
 const sim=fixture({obstacles:[{id:"blocked-goal",kind:"wall",x:28,z:7,width:8,depth:8}]});
 const agent=sim.agents.get("blue-1");
 const result=sim.moveAgent(agent,{action:"team-move",goalId:"bad-target",target:{x:32,z:10}},.25);
 assert.equal(result.success,true);
 assert.ok(sim.events.some(event=>event.type==="navigation-target-adjusted"&&event.data.agentId===agent.id));
 assert.ok(distanceForTest(agent.position,{x:10,z:10})>0);
});
test("safe HE affordance is restored for one visible threat and never targets hidden enemies",()=>{
 const sim=fixture({agents:[
  {id:"blue-1",team:"blue",position:{x:10,z:10},sightRadius:30,speed:4,ordnance:{he:1,smoke:1,flash:1}},
  {id:"red-visible",team:"red",position:{x:20,z:10},sightRadius:30,speed:3},
  {id:"red-hidden",team:"red",position:{x:22,z:16},sightRadius:30,speed:3}
 ],obstacles:[{id:"occluder",kind:"wall",x:15,z:12,width:2,depth:4}]});
 const visible=sim.observe().get("blue-1"),options=sim.agentAffordances(sim.agents.get("blue-1"),visible).ordnanceOptions;
 const he=options.find(option=>option.type==="he");
 assert.ok(he,"a single visible threat should create a safe HE option");
 assert.equal(he.goalId,"red-visible");
 assert.ok(!he.target||distanceForTest(he.target,sim.agents.get("red-hidden").position)>0.1);
});


test("all assigned sandbox squads leave their spawns instead of camping on blocked formation targets",()=>{
 const config=createDarkTrainingScenario(813),sim=new TacticalSandbox({...config,autoRestartRounds:false});
 sim.start();for(let i=0;i<50;i++)sim.step(.1);
 const diagnostics=[...sim.agents.values()].map(agent=>({id:agent.id,team:agent.team,moved:distanceForTest(agent.position,agent.spawnPosition),target:agent.teamTarget,stuck:agent.navStuckTime??0,failures:agent.navFailureCount??0}));
 const moved=diagnostics.filter(agent=>agent.moved>2);
 assert.ok(moved.length>=9,"at least 9 of 12 agents must leave spawn and make meaningful progress: "+JSON.stringify(diagnostics));
 assert.ok(diagnostics.filter(agent=>agent.stuck>=1.5).length<=4,"persistent navigation stalls must not strand most of a squad: "+JSON.stringify(diagnostics));
});


test("dark training map gives both demolition sites equivalent spawn access and preserves the B vault",()=>{
 const config=createDarkTrainingScenario(20270102);
 const t=config.agents.filter(agent=>agent.team==="T"),ct=config.agents.filter(agent=>agent.team==="CT");
 const a=config.objectives.find(site=>site.id==="A"),b=config.objectives.find(site=>site.id==="B");
 const mean=(agents,site)=>agents.reduce((sum,agent)=>sum+distanceForTest(agent.position,site.position),0)/agents.length;
 const spread=[mean(t,a),mean(t,b),mean(ct,a),mean(ct,b)];
 assert.ok(Math.abs(spread[0]-spread[1])<2,"T must not have a deterministic closer site: "+JSON.stringify(spread));
 assert.ok(Math.abs(spread[2]-spread[3])<2,"CT must not have a deterministic closer site: "+JSON.stringify(spread));
 assert.ok(Math.abs(spread[0]-spread[2])<2,"the two teams must have comparable access to A: "+JSON.stringify(spread));
 assert.ok(Math.abs(spread[1]-spread[3])<2,"the two teams must have comparable access to B: "+JSON.stringify(spread));
 assert.ok(config.obstacles.some(obstacle=>obstacle.id==="bunker-vault-west"&&obstacle.x===91));
 assert.ok(b.position.x>=94&&b.position.x<=114&&b.position.z>=76&&b.position.z<=92);
});
