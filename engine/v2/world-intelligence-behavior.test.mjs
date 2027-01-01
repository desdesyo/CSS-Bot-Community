import test from "node:test";
import assert from "node:assert/strict";
import { GameBrainRuntime } from "./world-intelligence-core.mjs";
import { TacticalSandbox } from "./world-intelligence-sandbox-core.mjs";

const SECONDS={memory:{maxAgeMs:120},decision:{commitmentMs:3,failureMemoryMs:90},pending:{ttlMs:30}};
const duo=(extra={})=>new TacticalSandbox({seed:5,width:100,height:64,autoEvents:false,agents:[
 {id:"b-1",team:"blue",position:{x:10,z:32},sightRadius:6},
 {id:"b-2",team:"blue",role:"support",position:{x:40,z:32},sightRadius:6},
 {id:"r-1",team:"red",position:{x:95,z:5},sightRadius:4,speed:0}],...extra});
const run=(sim,seconds)=>{sim.start();sim.advance(seconds,{stepSeconds:.25});return sim;};

test("teammate knowledge arrives only by delayed radio and is labelled as reported",()=>{
 const sim=duo(),b2=sim.runtime.getAgent("b-2");
 run(sim,.25);assert.equal(b2.teammates.size,0,"a message cannot arrive before its latency");
 run(sim,.5);
 const fact=b2.knowledge(sim.time).find(f=>f.subjectId==="b-1");
 assert.equal(fact.basis,"reported");assert.equal(fact.source,"b-1");assert.equal(fact.owner,"b-2");
 assert.ok(fact.receivedAt>fact.observedAt&&fact.expiresAt>sim.time);
 assert.equal(sim.runtime.getAgent("r-1").teammates.size,0,"the other team never hears it");
});

test("a help call changes a teammate's plan, and without the message it does not",()=>{
 const play=radio=>{
  const sim=duo();if(!radio)sim.runtime.communication.send=()=>({accepted:false});
  sim.agents.get("b-1").suppression=.9;run(sim,1.5);return sim;
 };
 const heard=play(true),silent=play(false);
 assert.equal(heard.runtime.getAgent("b-2").lastDecision?.goalId,"support:b-1");
 assert.ok(heard.events.some(e=>e.type==="team-support-committed"&&e.data.agentId==="b-2"));
 assert.ok(heard.agents.get("b-2").position.x<40,"the supporter actually moved toward the caller");
 assert.notEqual(silent.runtime.getAgent("b-2").lastDecision?.goalId,"support:b-1");
});

test("a hidden opponent stays unknown and an old contact expires",()=>{
 const sim=duo({obstacles:[{id:"w",kind:"wall",x:60,z:0,width:4,depth:64}]});run(sim,3);
 const b1=sim.runtime.getAgent("b-1");
 assert.ok(!b1.knowledge(sim.time).some(f=>f.subjectId==="r-1"));
 b1.ingestEvidence({evidenceId:"old",kind:"visual-contact",observerId:"b-1",sourceId:"b-1",observedAt:sim.time,receivedAt:sim.time,confidence:1,subjectId:"r-1",claim:"enemy-visible",position:{x:90,z:5}},sim.time);
 assert.equal(b1.buildWorldModel(sim.time+1,{}).threats.length,1);
 assert.equal(b1.buildWorldModel(sim.time+31,{}).threats.length,0);
});

test("a late report cannot overwrite a newer observation and duplicates form one threat",()=>{
 const brain=new GameBrainRuntime({config:SECONDS}).registerAgent({id:"a",team:"t"});
 const see=(evidenceId,observedAt,x,claim,sourceId)=>brain.ingestEvidence({evidenceId,kind:"visual-contact",observerId:"a",sourceId,observedAt,receivedAt:10,confidence:1,subjectId:"e",claim,position:{x,z:0}},10);
 see("new",9,20,"ally-reported-enemy","m");see("stale",2,5,"ally-reported-enemy","n");see("own",9.5,21,"enemy-visible","a");
 assert.equal(brain.belief("e","ally-reported-enemy").position.x,20);
 assert.equal(brain.buildWorldModel(10,{}).threats.length,1);
});

test("looking at an empty remembered position disproves the contact",()=>{
 const sim=duo(),brain=sim.runtime.getAgent("b-1");run(sim,.25);
 brain.ingestEvidence({evidenceId:"wrong",kind:"visual-contact",observerId:"b-1",recipientId:"b-1",sourceId:"b-2",observedAt:0,receivedAt:sim.time,confidence:.8,subjectId:"r-1",claim:"ally-reported-enemy",position:{x:13,z:32}},sim.time);
 run(sim,1);
 assert.equal(brain.belief("r-1","ally-reported-enemy"),null);
 assert.ok(sim.events.some(e=>e.type==="contact-disproved"&&e.data.observerId==="b-1"));
});

test("commitment is measured in seconds and does not survive into the next round",()=>{
 const sim=duo({objectives:[{id:"A",position:{x:25,z:10}}]});run(sim,1);
 const brain=sim.runtime.getAgent("b-1");
 assert.ok(brain.goalCommitment.until-sim.time<=3);
 brain.failureMemory.set("team-move|goal:A",{count:3,lastFailedAt:sim.time,lastReason:"no-route"});
 sim.reset();
 const fresh=sim.runtime.getAgent("b-1");
 assert.equal(fresh.goalCommitment,null);assert.equal(fresh.failureMemory.size,0);
});

test("verified damage updates a shared combat policy profile without map-scoped hazard memory",()=>{
 const context={role:"entry",task:"advance"};
 const train=(hits,mapKey)=>{
  const runtime=new GameBrainRuntime({config:SECONDS}),brain=runtime.registerAgent({id:"a",team:"t"});
  brain.beginEpisode();
  for(let i=0;i<hits;i++){
   brain.decide({now:i*2+1,candidates:[{id:"engage",action:"engage",goalId:"lane",learningContext:context,scores:{objective:.8,route:.8}}],cognitiveContext:{mapKey,self:{position:{x:0,z:0}}}});
   brain.recordConsequence({type:"damaged",now:i*2+2});
  }
  return{runtime,brain,state:runtime.exportLearningState()};
 };
 const one=train(1,"map-a"),two=train(2,"map-a");
 assert.ok(one.brain.learningBias("engage",context)<0);
 assert.ok(two.brain.learningBias("engage",context)<one.brain.learningBias("engage",context));
 const restored=new GameBrainRuntime({config:SECONDS,learningState:two.state}).registerAgent({id:"a",team:"t"});
 assert.equal(restored.learningBias("engage",{role:"entry",task:"defend",mode:"different-system"}),two.brain.learningBias("engage",context),"portable combat policy transfers across maps and task names");
 assert.equal(Object.hasOwn(two.state.agents.a.decisionMemory,"hazards"),false);
});

test("team strategy memory survives round reset and can be exported",()=>{
 const sim=new TacticalSandbox({seed:9,width:100,height:64,autoEvents:false,roundMode:"demolition",autoRestartRounds:false,agents:[
  {id:"t",team:"T",position:{x:8,z:8}},{id:"ct",team:"CT",position:{x:92,z:8}}
 ],objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
 const siteId=sim.coordinator.siteId;
 sim.coordinator.recordRoundOutcome({siteId,winner:"CT",now:1,plantSucceeded:false});
 sim.reset();
 const memory=sim.exportStrategyMemory();
 assert.equal(memory.rounds,1);
 assert.equal(memory.sites[siteId].failure,1);
 assert.ok(sim.coordinator.strategyMemory===sim.teamStrategyMemory);
});

test("walking alone does not inflate the learned policy; arrival is credited once",()=>{
 const sim=duo({objectives:[{id:"A",position:{x:30,z:32},captureTime:30}]});run(sim,8);
 assert.ok(sim.runtime.getAgent("b-1").learning.samples<=2);
});

test("a gunshot is heard as an uncertain location, never as the shooter's identity",()=>{
 const sim=new TacticalSandbox({seed:3,width:100,height:64,autoEvents:false,obstacles:[{id:"w",kind:"wall",x:30,z:0,width:2,depth:64}],agents:[
  {id:"s",team:"red",position:{x:10,z:10},speed:0},{id:"t",team:"blue",position:{x:20,z:10},speed:0},{id:"l",team:"blue",position:{x:40,z:10},speed:0,sightRadius:5}]});
 run(sim,1);
 const facts=sim.runtime.getAgent("l").memory.snapshot(sim.time).filter(e=>e.sourceId==="sound:gunshot");
 assert.ok(facts.length>0&&facts.every(e=>e.subjectId==="unknown"));
});
