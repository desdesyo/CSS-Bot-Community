import test from "node:test";
import assert from "node:assert/strict";
import {AgentBrain,AgentMemory,CommunicationBus,DeterministicRandom,GameBrainRuntime,createEvidenceRecord,resolveTraversalFailure,EVIDENCE_SCHEMA,INTENT_SCHEMA,LEARNING_SCHEMA} from "./world-intelligence-core.mjs";

test("evidence is validated, immutable and provenance-aware",()=>{const e=createEvidenceRecord({evidenceId:"e1",kind:"visual-contact",observerId:"bot-1",sourceId:"sensor",observedAt:10,receivedAt:10,confidence:.9,subjectId:"enemy",claim:"seen",position:{x:2,z:4},relayChain:["bot-0"]});assert.equal(e.schema,EVIDENCE_SCHEMA);assert.equal(e.sourceId,"sensor");assert.deepEqual(e.position,{x:2,z:4});assert.ok(Object.isFrozen(e));assert.throws(()=>createEvidenceRecord({...e,confidence:2}),/confidence/);});
test("memory deduplicates and prunes by age and capacity",()=>{const m=new AgentMemory({maxEntries:2,maxAgeMs:20}),make=(id,t)=>createEvidenceRecord({evidenceId:id,kind:"test",observerId:"a",observedAt:t,receivedAt:t,confidence:.5});assert.equal(m.ingest(make("1",1),1),true);assert.equal(m.ingest(make("1",1),1),false);m.ingest(make("2",2),2);m.ingest(make("3",3),3);assert.deepEqual(m.snapshot(3).map(x=>x.evidenceId),["2","3"]);assert.deepEqual(m.snapshot(30),[]);});
test("selected tactical intent preserves grenade type for the action adapter",()=>{const a=new AgentBrain({id:"a",team:"blue"}),intent=a.decide({now:1,candidates:[{id:"smoke-screen",action:"throw-grenade",ordnanceType:"smoke",target:{x:4,z:6},urgent:true,scores:{survival:1,threat:1,resources:1}}]});assert.equal(intent.action,"throw-grenade");assert.equal(intent.ordnanceType,"smoke");assert.deepEqual(intent.target,{x:4,z:6});});
test("agent rejects evidence outside its knowledge boundary",()=>{const a=new AgentBrain({id:"a",team:"blue"}),r=a.ingestEvidence({evidenceId:"secret",kind:"enemy-location",observerId:"b",recipientId:"c",observedAt:1,receivedAt:1,confidence:1,subjectId:"enemy",claim:"seen"},1);assert.deepEqual(r,{accepted:false,reason:"outside-knowledge-boundary"});});
test("relayed messages preserve original provenance and latency",()=>{const bus=new CommunicationBus({seed:2});bus.send({senderId:"a",recipientIds:["b"],payload:{claim:"enemy-seen"},sentAt:10,latencyMs:20,parentEvidenceId:"e-original"});assert.equal(bus.deliver(29,"b").length,0);const [m]=bus.deliver(30,"b");assert.equal(m.originalMessageId,"e-original");assert.equal(m.receivedAt,30);});
test("message delivery is once per recipient while preserving other recipients",()=>{const bus=new CommunicationBus();bus.send({senderId:"a",recipientIds:["b","c"],payload:"hello",sentAt:0});assert.equal(bus.deliver(0,"b").length,1);assert.equal(bus.deliver(0,"b").length,0);assert.equal(bus.deliver(0,"c").length,1);assert.equal(bus.queue.length,0);});
test("communication loss, expiry and queue bounds are deterministic",()=>{const bus=new CommunicationBus({seed:1,maxQueue:1});bus.send({senderId:"a",recipientIds:["b"],payload:1,sentAt:0,lossProbability:1,ttlMs:5});assert.equal(bus.send({senderId:"a",recipientIds:["b"],payload:2,sentAt:0}).reason,"queue-full");assert.deepEqual(bus.deliver(6,"b"),[]);assert.equal(bus.queue.length,0);});
test("random streams reproduce equal seeds",()=>{const a=new DeterministicRandom("match"),b=new DeterministicRandom("match");assert.deepEqual(Array.from({length:8},()=>a.next()),Array.from({length:8},()=>b.next()));});
test("social beliefs are directional and task competence is distinct",()=>{const a=new AgentBrain({id:"a",team:"blue"}),b=new AgentBrain({id:"b",team:"blue"});a.social.adjust("b","trust",.3);a.social.adjust("b","competence",.4,{task:"navigation"});assert.equal(a.social.get("b").trust,.8);assert.equal(a.social.competence("b","navigation"),.9);assert.equal(b.social.get("a").trust,.5);});
test("planner selects highest-utility feasible candidate and applies safety veto",()=>{const a=new AgentBrain({id:"a",team:"blue"}),r=a.decide({now:10,candidates:[{action:"push",safetyVeto:true,scores:{objective:1}},{action:"hold",feasible:false,scores:{survival:1}},{action:"cover",scores:{survival:.9,route:.7}},{action:"rush",scores:{objective:.2}}]});assert.equal(r.action,"cover");assert.equal(r.schema,INTENT_SCHEMA);});
test("tied candidates resolve consistently regardless of input order",()=>{const c=[{id:"z",action:"z",scores:{objective:.5}},{id:"a",action:"a",scores:{objective:.5}}],a=new AgentBrain({id:"bot",team:"blue"}).decide({now:1,candidates:c}),b=new AgentBrain({id:"bot",team:"blue"}).decide({now:1,candidates:c.slice().reverse()});assert.equal(a.action,b.action);});
test("team proposal is voluntary and cannot force an infeasible action",()=>{const runtime=new GameBrainRuntime(),a=runtime.registerAgent({id:"recipient",team:"blue"});runtime.registerAgent({id:"captain",team:"blue"});for(const [d,n] of [["trust",.4],["authority",.4],["willingness",.4]])a.social.adjust("captain",d,n);a.social.adjust("captain","competence",.4,{task:"attack"});const r=runtime.decide("recipient",{now:1,teamProposal:{senderId:"captain",team:"blue",action:"push",task:"attack"},candidates:[{action:"push",feasible:false,scores:{objective:1}},{action:"hold",scores:{survival:.9}}]});assert.equal(r.action,"hold");assert.equal(r.teamResponse,"adapt");});
test("absence of leader does not stop independent behavior",()=>{const a=new AgentBrain({id:"solo",team:"blue"}),r=a.decide({now:1,candidates:[{action:"patrol",scores:{objective:.7}}]});assert.equal(r.action,"patrol");assert.equal(r.teamResponse,"independent");});
test("intent is not treated as successful until adapter outcome",()=>{const a=new AgentBrain({id:"a",team:"blue"}),i=a.decide({now:1,candidates:[{action:"jump",scores:{route:1}}]});assert.equal(a.recordOutcome(i.intentId,{success:false,failureReason:"blocked"},2).event.success,false);assert.equal(a.recordOutcome(i.intentId,{success:true},3).accepted,false);assert.equal(a.belief("a","action-failed").confidence,1);});
test("navigation failure chooses changed retry, alternate traversal, detour or blocked",()=>{assert.equal(resolveTraversalFailure({attemptedAction:"jump",changedRetry:{action:"jump",approach:"left"},alternateTraversal:{action:"mantle"}}).status,"retry");assert.equal(resolveTraversalFailure({attemptedAction:"jump",failureCount:1,maxRetries:1,alternateTraversal:{action:"mantle"}}).action,"mantle");assert.equal(resolveTraversalFailure({attemptedAction:"jump"}).status,"blocked");});
test("navigation recovery rejects an identical same-approach retry",()=>{const r=resolveTraversalFailure({attemptedAction:"jump",attemptedApproach:"center",changedRetry:{action:"jump",approach:"center"},alternateTraversal:{action:"mantle"}});assert.equal(r.status,"alternate-traversal");});
test("runtime maintains one persistent brain per registered agent",()=>{const r=new GameBrainRuntime({seed:7}),a=r.registerAgent({id:"a",team:"blue"});assert.equal(r.registerAgent({id:"a",team:"blue"}),a);assert.equal(r.getAgent("a"),a);assert.equal(r.removeAgent("a"),true);assert.equal(r.getAgent("a"),null);});
test("runtime routes addressed evidence to only one agent",()=>{const r=new GameBrainRuntime();r.registerAgent({id:"a",team:"blue"});r.registerAgent({id:"b",team:"blue"});assert.equal(r.ingest("a",{evidenceId:"e",kind:"sound",observerId:"b",recipientId:"a",observedAt:5,receivedAt:5,confidence:.4,claim:"nearby",subjectId:"unknown"},5).accepted,true);assert.equal(r.getAgent("b").memory.snapshot(5).length,0);});
test("invalid candidate score fails loudly",()=>{const a=new AgentBrain({id:"a",team:"blue"});assert.throws(()=>a.decide({now:1,candidates:[{action:"move",scores:{route:2}}]}),/must be in/);});
test("decision score retains named diagnostic reason",()=>{const a=new AgentBrain({id:"a",team:"blue"}),r=a.decide({now:1,candidates:[{action:"investigate",scores:{information:1,objective:.5}}]});assert.ok(r.decisionScore>0);assert.ok(r.reasonCodes.includes("highest-feasible-utility"));});

test("configuration rejects invalid weights and proposal thresholds",()=>{
 assert.throws(()=>new AgentBrain({id:"a",team:"blue",config:{decision:{weights:{route:-1}}}}),/non-negative/);
 assert.throws(()=>new AgentBrain({id:"a",team:"blue",config:{decision:{teamProposalThreshold:2}}}),/teamProposalThreshold/);
});
test("pending intents are bounded and expire",()=>{
 const a=new AgentBrain({id:"a",team:"blue",config:{pending:{maxIntents:1,ttlMs:10}}});
 const candidate=[{action:"move",scores:{route:1}}];
 const first=a.decide({now:1,candidates:candidate});
 assert.ok(first.intentId);
 assert.equal(a.decide({now:2,candidates:candidate}).status,"intent-capacity-reached");
 assert.ok(a.decide({now:12,candidates:candidate}).intentId);
});
test("evidence carrying a schema marker is still fully validated",()=>{
 const a=new AgentBrain({id:"a",team:"blue"});
 assert.throws(()=>a.ingestEvidence({schema:EVIDENCE_SCHEMA,evidenceId:"bad",observerId:"a",kind:"sight",observedAt:2,receivedAt:1,confidence:.5},2),/timestamps/);
});
test("communication snapshots payloads instead of retaining caller-owned objects",()=>{
 const bus=new CommunicationBus(),payload={report:{enemy:"e1"}};
 bus.send({senderId:"a",recipientIds:["b"],payload,sentAt:0});
 payload.report.enemy="changed";
 const [message]=bus.deliver(0,"b");
 assert.equal(message.payload.report.enemy,"e1");
 assert.ok(Object.isFrozen(message.payload.report));
});
test("runtime rejects proposals from unregistered or opposing-team agents",()=>{
 const runtime=new GameBrainRuntime();
 const recipient=runtime.registerAgent({id:"r",team:"blue"});
 runtime.registerAgent({id:"enemy",team:"red"});
 recipient.social.adjust("enemy","trust",.5);
 const result=runtime.decide("r",{now:1,teamProposal:{senderId:"enemy",team:"blue",action:"rush"},candidates:[{action:"hold",scores:{survival:1}}]});
 assert.equal(result.teamResponse,"decline");
 assert.equal(result.action,"hold");
});

test("expired intents cannot be resolved by late adapter outcomes",()=>{
 const a=new AgentBrain({id:"a",team:"blue",config:{pending:{maxIntents:2,ttlMs:10}}});
 const intent=a.decide({now:1,candidates:[{action:"jump",scores:{route:1}}]});
 assert.deepEqual(a.recordOutcome(intent.intentId,{success:true},11),{accepted:false,reason:"intent-expired"});
 assert.equal(a.pendingIntents.has(intent.intentId),false);
});

test("intent target is detached from caller data and deeply immutable",()=>{
 const a=new AgentBrain({id:"a",team:"blue"}),target={position:{x:1,z:2},route:["north"]};
 const intent=a.decide({now:1,candidates:[{action:"move",target,scores:{route:1}}]});
 target.position.x=99;target.route.push("south");
 assert.deepEqual(intent.target,{position:{x:1,z:2},route:["north"]});
 assert.ok(Object.isFrozen(intent.target.position));assert.ok(Object.isFrozen(intent.target.route));
 assert.throws(()=>{intent.target.position.x=4;},TypeError);
});
test("AgentMemory validates direct inputs instead of trusting a schema marker",()=>{
 const memory=new AgentMemory();
 assert.throws(()=>memory.ingest({schema:EVIDENCE_SCHEMA,evidenceId:"x",observerId:"a",kind:"sight",observedAt:3,receivedAt:2,confidence:.5},3),/timestamps/);
 assert.equal(memory.snapshot(3).length,0);
});
test("AgentBrain rejects unverified team proposals outside the runtime boundary",()=>{
 const brain=new AgentBrain({id:"r",team:"blue"});
 brain.social.adjust("captain","trust",1);brain.social.adjust("captain","authority",1);brain.social.adjust("captain","willingness",1);
 const result=brain.decide({now:1,teamProposal:{senderId:"captain",team:"blue",action:"rush"},candidates:[{action:"hold",scores:{survival:1}}]});
 assert.equal(result.teamResponse,"decline");assert.equal(result.action,"hold");
});
test("immutable snapshots safely preserve an own __proto__ data key",()=>{
 const payload=JSON.parse('{"__proto__":{"polluted":true},"safe":1}');
 const bus=new CommunicationBus();bus.send({senderId:"a",recipientIds:["b"],payload,sentAt:0});
 const [message]=bus.deliver(0,"b");
 assert.equal(Object.getPrototypeOf(message.payload),Object.prototype);
 assert.equal(Object.prototype.hasOwnProperty.call(message.payload,"__proto__"),true);
 assert.equal(message.payload.__proto__.polluted,true);
 assert.equal({}.polluted,undefined);
});

test("failed outcome snapshot does not consume pending intent",()=>{
 const a=new AgentBrain({id:"a",team:"blue"}),intent=a.decide({now:1,candidates:[{action:"move",scores:{route:1}}]});
 assert.throws(()=>a.recordOutcome(intent.intentId,{success:true,actualResult:{bad:Infinity}},2),/finite/);
 assert.equal(a.pendingIntents.has(intent.intentId),true);
 assert.equal(a.recordOutcome(intent.intentId,{success:true,actualResult:{ok:1}},3).accepted,true);
});
test("traversal recovery status cannot be overwritten by option data",()=>{
 assert.equal(resolveTraversalFailure({changedRetry:{status:"blocked",action:"jump",approach:"left"}}).status,"retry");
 assert.equal(resolveTraversalFailure({attemptedAction:"walk",alternateTraversal:{status:"retry",action:"climb"}}).status,"alternate-traversal");
 assert.equal(resolveTraversalFailure({attemptedAction:"walk",detour:{status:"retry",action:"walk-around"}}).status,"detour");
});
test("state updates are atomic when a later field is invalid",()=>{
 const a=new AgentBrain({id:"a",team:"blue"}),before=a.updateState({stress:.2,morale:.3});
 assert.throws(()=>a.updateState({stress:.9,morale:NaN}),/finite/);
 assert.deepEqual(a.updateState(),before);
});
test("candidate tie breaking uses locale-independent code-unit order",()=>{
 const a=new AgentBrain({id:"a",team:"blue"});
 const r=a.decide({now:1,candidates:[{id:"ä",action:"unicode",scores:{objective:.5}},{id:"z",action:"ascii",scores:{objective:.5}}]});
 assert.equal(r.action,"ascii");
});
test("registering an existing agent with a different team is rejected",()=>{
 const r=new GameBrainRuntime();const a=r.registerAgent({id:"same",team:"blue"});
 assert.throws(()=>r.registerAgent({id:"same",team:"red"}),/different team/);
 assert.equal(r.getAgent("same"),a);assert.equal(a.team,"blue");
});
test("communication rejects invalid recipients and non-finite payload numbers",()=>{
 const bus=new CommunicationBus();
 assert.throws(()=>bus.send({senderId:"a",recipientIds:[""],payload:"x",sentAt:0}),/recipient id/);
 assert.throws(()=>bus.send({senderId:"a",recipientIds:["b"],payload:{n:NaN},sentAt:0}),/finite/);
 assert.equal(bus.queue.length,0);
});
test("evidence expiry cannot precede receipt",()=>{
 assert.throws(()=>createEvidenceRecord({evidenceId:"expired",kind:"sight",observerId:"a",observedAt:2,receivedAt:5,expiresAt:4,confidence:.5}),/expiry/);
 assert.throws(()=>createEvidenceRecord({evidenceId:"bad-expiry",kind:"sight",observerId:"a",observedAt:2,receivedAt:5,expiresAt:Infinity,confidence:.5}),/expiry/);
});


test("agent beliefs retain last-known positions across later evidence without coordinates",()=>{
 const a=new AgentBrain({id:"blue-1",team:"blue"});
 a.ingestEvidence({evidenceId:"seen-1",kind:"visual-contact",observerId:"blue-1",sourceId:"blue-1",observedAt:1,receivedAt:1,confidence:1,subjectId:"red-1",claim:"enemy-visible",position:{x:25,z:10}},1);
 assert.deepEqual(a.belief("red-1","enemy-visible").position,{x:25,z:10});
 a.ingestEvidence({evidenceId:"heard-1",kind:"sound-contact",observerId:"blue-1",sourceId:"blue-1",observedAt:2,receivedAt:2,confidence:.5,subjectId:"red-1",claim:"enemy-visible"},2);
 assert.deepEqual(a.belief("red-1","enemy-visible").position,{x:25,z:10});
});


test("agent policy learns from verified action feedback and changes later choices",()=>{
 const a=new AgentBrain({id:"learner",team:"blue"});
 const candidates=[{id:"a-engage",action:"engage",scores:{objective:.5}},{id:"z-hold",action:"hold",scores:{objective:.5}}];
 for(let i=0;i<12;i++){
  const intent=a.decide({now:i*2,candidates:[{action:"engage",scores:{objective:.5}}]});
  const result=a.recordOutcome(intent.intentId,{success:false,failureReason:"target-not-visible",learningReward:-1,learningSource:"verified-test"},i*2+1);
  assert.equal(result.learning.action,"engage");
 }
 assert.ok(a.learningSnapshot().actions.engage.value<-.8);
 const next=a.decide({now:30,candidates});
 assert.equal(next.action,"hold");
 assert.ok(next.learningAdjustment===0);
});

test("runtime exports and restores learned policy profiles across agent recreation",()=>{
 const runtime=new GameBrainRuntime({seed:7}),brain=runtime.registerAgent({id:"persistent-bot",team:"blue"});
 const intent=runtime.decide("persistent-bot",{now:1,candidates:[{action:"engage",scores:{threat:1}}]});
 runtime.recordOutcome("persistent-bot",intent.intentId,{success:false,learningReward:-.8},2);
 const saved=runtime.exportLearningState();
 const restored=new GameBrainRuntime({seed:7,learningState:saved});
 const loaded=restored.registerAgent({id:"persistent-bot",team:"blue"});
 assert.equal(loaded.learningSnapshot().actions.engage.samples,1);
 assert.ok(Math.abs(loaded.learningSnapshot().actions.engage.value+.28)<1e-12);
 assert.equal(restored.learningSummary().samples,1);
});

test("ordinary action success is not mistaken for strategic learning feedback",()=>{
 const a=new AgentBrain({id:"neutral",team:"blue"});
 const intent=a.decide({now:1,candidates:[{action:"move",scores:{route:1}}]});
 const result=a.recordOutcome(intent.intentId,{success:true,actualResult:{position:{x:1,z:1}}},2);
 assert.equal(result.learning,null);
 assert.equal(a.learningSnapshot().samples,0);
});

test("invalid learning feedback is rejected without consuming the pending intent",()=>{
 const a=new AgentBrain({id:"safe",team:"blue"});
 const intent=a.decide({now:1,candidates:[{action:"engage",scores:{threat:1}}]});
 assert.throws(()=>a.recordOutcome(intent.intentId,{success:true,learningReward:2},2),/learning reward/);
 assert.equal(a.pendingIntents.has(intent.intentId),true);
});


test("runtime export retains learned profiles for agents from other scenarios",()=>{
 const profile={schema:LEARNING_SCHEMA,samples:2,actions:{engage:{value:-.3,samples:2,lastReward:-.5,lastUpdatedAt:12}}};
 const runtime=new GameBrainRuntime({learningState:{schema:LEARNING_SCHEMA,agents:{"old-scenario-bot":profile}}});
 runtime.registerAgent({id:"new-scenario-bot",team:"blue"});
 const exported=runtime.exportLearningState();
 assert.deepEqual(exported.agents["old-scenario-bot"],profile);
 assert.equal(runtime.learningSummary().samples,2);
});


test("invalid adapter payload cannot mutate learned policy before outcome validation",()=>{
 const a=new AgentBrain({id:"atomic",team:"blue"});
 const intent=a.decide({now:1,candidates:[{action:"engage",scores:{threat:1}}]});
 assert.throws(()=>a.recordOutcome(intent.intentId,{success:true,learningReward:1,actualResult:{bad:Infinity}},2),/finite/);
 assert.equal(a.learningSnapshot().samples,0);
 assert.equal(a.pendingIntents.has(intent.intentId),true);
});


test("strategic goal commitment prevents low-value oscillation but yields to urgent combat",()=>{
 const a=new AgentBrain({id:"committed",team:"blue"});
 const candidates=(aScore,bScore)=>[
  {id:"move-a",action:"move",goalId:"site-a",scores:{objective:aScore}},
  {id:"move-b",action:"move",goalId:"site-b",scores:{objective:bScore}}
 ];
 const first=a.decide({now:1,candidates:candidates(1,.7)});
 assert.equal(first.goalId,"site-a");
 const held=a.decide({now:2,candidates:candidates(.7,1)});
 assert.equal(held.goalId,"site-a");
 assert.equal(held.commitment.held,true);
 const urgent=a.decide({now:2.25,candidates:[...candidates(.7,1),{id:"engage-red",action:"engage",goalId:"enemy-red",urgent:true,scores:{threat:1}}]});
 assert.equal(urgent.action,"engage");
 assert.equal(urgent.goalId,"enemy-red");
});

test("verified repeated route failure penalizes the failed goal and permits replanning",()=>{
 const a=new AgentBrain({id:"replanner",team:"blue"});
 const candidates=[
  {id:"route-a",action:"team-move",goalId:"route-a",scores:{objective:1,route:1}},
  {id:"route-b",action:"team-move",goalId:"route-b",scores:{objective:.9,route:1}}
 ];
 const first=a.decide({now:1,candidates});
 assert.equal(first.goalId,"route-a");
 assert.equal(a.recordOutcome(first.intentId,{success:false,failureReason:"blocked"},2).accepted,true);
 const next=a.decide({now:2.25,candidates});
 assert.equal(next.goalId,"route-b");
 assert.ok(next.reasonCodes.includes("strategic-goal-selected"));
});

test("multi-step tactical plan advances only after confirmed completion and is not restored across sessions",()=>{
 const runtime=new GameBrainRuntime();
 runtime.registerAgent({id:"planner",team:"blue"});
 const plan={id:"reach-and-plant",steps:[{id:"reach",action:"team-move",target:{x:10,z:10}},{id:"plant",action:"plant",target:{x:10,z:10}}]};
 const first=runtime.decide("planner",{now:1,candidates:[{id:"reach",action:"team-move",goalId:"site-a",target:{x:10,z:10},plan,scores:{objective:1}}]});
 assert.equal(first.plan.currentStep,0);
 runtime.recordOutcome("planner",first.intentId,{success:true,actualResult:{reached:true}},2);
 const second=runtime.decide("planner",{now:2.25,candidates:[{id:"plant",action:"plant",goalId:"site-a",target:{x:10,z:10},plan,scores:{objective:1}}]});
 assert.equal(second.plan.currentStep,1);
 const restored=new GameBrainRuntime({learningState:runtime.exportLearningState()});
 const brain=restored.registerAgent({id:"planner",team:"blue"});
 assert.equal(brain.activePlan,null);
 assert.equal(brain.goalCommitment,null);
 assert.equal(brain.failureMemory.size,0);
});

test("episode failure memory expires in-session and is never exported as durable policy",()=>{
 const a=new AgentBrain({id:"memory",team:"blue"});
 const intent=a.decide({now:1,candidates:[{action:"move",goalId:"lane-a",scores:{route:1}}]});
 a.recordOutcome(intent.intentId,{success:false,failureReason:"blocked"},2);
 const exported=a.exportLearningState();
 assert.equal(Object.hasOwn(exported.decisionMemory,"failures"),false);
 const restored=new AgentBrain({id:"memory",team:"blue",learningState:exported});
 assert.equal(restored.failureMemory.size,0);
 a.decide({now:70000,candidates:[{action:"move",goalId:"lane-a",scores:{route:1}}]});
 assert.equal(a.failureMemory.size,0);
});


test("bots learn a repeated tactical failure across different goals and preserve the lesson",()=>{
 const context={role:"entry",task:"retake",mode:"demolition"};
 const a=new AgentBrain({id:"mistake-learner",team:"CT",config:{decision:{commitmentMs:0}}});
 const candidates=goal=>[
  {id:"move-"+goal,action:"team-move",goalId:goal,learningContext:context,scores:{objective:.6,route:.5}},
  {id:"hold-"+goal,action:"hold",goalId:"hold-"+goal,learningContext:context,scores:{objective:.8}}
 ];
 const first=a.decide({now:1,candidates:candidates("lane-a")});
 assert.equal(first.action,"team-move");
 a.recordOutcome(first.intentId,{success:false,failureReason:"blocked"},2);
 const second=a.decide({now:3,candidates:candidates("lane-b")});
 assert.equal(second.action,"team-move","one isolated failure should not make the bot abandon a useful tactic");
 a.recordOutcome(second.intentId,{success:false,failureReason:"no-route"},4);
 const third=a.decide({now:5,candidates:candidates("lane-c")});
 assert.equal(third.action,"hold","repeated failures in the same role/task should make the bot choose a different action, even for a new goal");
 assert.ok(third.reasonCodes.includes("learned-from-repeated-failure"));
 const exported=a.exportLearningState();
 assert.equal(Object.values(exported.decisionMemory.lessons??{}).length,0,"route-only mistakes are not exported as cognitive lessons");
 const restored=new AgentBrain({id:"mistake-learner",team:"CT",learningState:exported});
 assert.equal(restored.learningSnapshot().decisionMemory.diagnostics.learnedMistakes,0);
 assert.equal(restored.mistakeMemory.size,0);
});

test("urgent tactical actions are not suppressed by learned failure penalties",()=>{
 const context={role:"entry",task:"combat",mode:"demolition"};
 const a=new AgentBrain({id:"urgent-learner",team:"CT",config:{decision:{commitmentMs:0}}});
 for(let i=0;i<3;i++){
  const intent=a.decide({now:i*2+1,candidates:[{action:"engage",goalId:"enemy-"+i,learningContext:context,scores:{threat:.7}}]});
  a.recordOutcome(intent.intentId,{success:false,failureReason:"target-not-visible"},i*2+2);
 }
 const urgent=a.decide({now:9,candidates:[
  {action:"engage",goalId:"urgent-enemy",urgent:true,learningContext:context,scores:{threat:.7}},
  {action:"hold",goalId:"hold",learningContext:context,scores:{survival:.4}}
 ]});
 assert.equal(urgent.action,"engage");
 assert.equal(urgent.lessonPenalty,0);
});

test("goal-switch diagnostics count actual strategic changes rather than repeated decisions",()=>{
 const a=new AgentBrain({id:"switch-meter",team:"blue"});
 const candidates=(urgent=false)=>[
  {id:"site-a",action:"move",goalId:"site-a",scores:{objective:1}},
  {id:"site-b",action:"move",goalId:"site-b",urgent,scores:{objective:.7}}
 ];
 a.decide({now:1,candidates:candidates()});
 a.decide({now:2,candidates:candidates()});
 a.decide({now:3,candidates:[{id:"site-a",action:"move",goalId:"site-a",scores:{objective:.7}},{id:"site-b",action:"move",goalId:"site-b",urgent:true,scores:{objective:1}}]});
 const diagnostics=a.learningSnapshot().decisionMemory.diagnostics;
 assert.equal(diagnostics.decisions,3);
 assert.equal(diagnostics.goalSwitches,1);
 assert.equal(diagnostics.goalSwitchRate,.5);
});


test("contextual policy learns a role-specific tactic without poisoning unrelated roles",()=>{
 const a=new AgentBrain({id:"context-learner",team:"blue"});
 const entry={role:"entry",task:"retake",mode:"demolition"},support={role:"support",task:"defend",mode:"demolition"};
 for(let i=0;i<12;i++){const intent=a.decide({now:i*2,candidates:[{id:"route-entry",action:"team-move",goalId:"route-"+i,learningContext:entry,scores:{objective:.7}}]});a.recordOutcome(intent.intentId,{success:false,failureReason:"blocked"},i*2+1);}
 const trained=a.learningSnapshot();
 assert.equal(trained.samples,0,"route failures must not become cognitive policy samples");
 assert.equal(a.mistakeMemory.size,1,"route memory remains available inside the active scenario");
 const retake=a.decide({now:30,candidates:[{id:"a-team-move",action:"team-move",learningContext:entry,scores:{objective:.5}},{id:"z-hold",action:"hold",learningContext:entry,scores:{objective:.5}}]});
 assert.equal(retake.action,"hold");
 a.goalCommitment=null;
 const unrelated=a.decide({now:31,candidates:[{id:"a-team-move",action:"team-move",goalId:"defend-site",learningContext:support,scores:{objective:.8}},{id:"z-hold",action:"hold",learningContext:support,scores:{objective:.5}}]});
 assert.equal(unrelated.action,"team-move");
 const restored=new GameBrainRuntime({learningState:{schema:LEARNING_SCHEMA,agents:{"context-learner":a.exportLearningState()}}});
 const loaded=restored.registerAgent({id:"context-learner",team:"blue"});
 assert.equal(loaded.learningSnapshot().samples,0,"route-only failures are not cognitive policy samples");
 assert.equal(loaded.learningSnapshot().samples,0);
 assert.equal(loaded.mistakeMemory.size,0,"navigation memory must not transfer as portable intelligence");
});


test("sandbox exploration samples near-equal safe alternatives and stops at the training budget",()=>{
 const a=new AgentBrain({id:"explorer",team:"blue",seed:19,config:{decision:{commitmentMs:0},learning:{explorationRate:1,explorationMinSamples:2,explorationScoreWindow:1}}});
 const context={role:"scout",task:"investigate",mode:"sandbox"};
 const candidates=[
  {id:"a-hold",action:"hold",learningContext:{role:"scout",task:"hold",mode:"sandbox"},scores:{objective:1}},
  {id:"z-investigate",action:"investigate",learningContext:context,scores:{objective:.7}}
 ];
 const exploratory=a.decide({now:1,candidates});
 assert.equal(exploratory.action,"investigate");
 assert.equal(exploratory.learningExploration,true);
 assert.ok(exploratory.reasonCodes.includes("learning-exploration"));
 a.learnFromFeedback("investigate",-1,"verified-exploration-result",2,context);
 a.learnFromFeedback("investigate",-1,"verified-exploration-result",3,context);
 const trained=a.decide({now:4,candidates});
 assert.equal(trained.learningExploration,false);
 assert.equal(trained.action,"hold");
});


test("paced exploration can challenge a still-active strategic commitment",()=>{
 const a=new AgentBrain({id:"commit-explorer",team:"blue",seed:23,config:{learning:{explorationRate:1,explorationMinSamples:20,explorationScoreWindow:1}}});
 const candidates=[{id:"a-hold",action:"hold",scores:{objective:.8}},{id:"z-investigate",action:"investigate",goalId:"noise-lead",scores:{objective:.7}}];
 const first=a.decide({now:1,candidates});
 assert.equal(first.action,"investigate");
 const second=a.decide({now:4,candidates});
 assert.equal(second.learningExploration,true);
 assert.equal(second.action,"hold");
});


test("AgentBrain independently models known threat exposure and prefers a safer equally valuable goal",()=>{
 const a=new AgentBrain({id:"world-model",team:"blue"});
 a.ingestEvidence({evidenceId:"enemy-east",kind:"visual-contact",observerId:"world-model",sourceId:"world-model",observedAt:1,receivedAt:1,confidence:1,subjectId:"red-1",claim:"enemy-visible",position:{x:80,z:50}},1);
 const result=a.decide({now:2,cognitiveContext:{self:{position:{x:50,z:50},health:100,maxHealth:100},bounds:{width:100,height:100}},candidates:[
  {id:"exposed",action:"team-move",goalId:"exposed-lane",target:{x:80,z:50},scores:{objective:.7,route:.5}},
  {id:"safe",action:"team-move",goalId:"safe-lane",target:{x:20,z:50},scores:{objective:.7,route:.5}}
 ]});
 assert.equal(result.goalId,"safe-lane");
 assert.equal(result.worldModel.knownThreats,1);
 assert.ok(result.reasonCodes.includes("world-model-threat-exposure"));
 assert.ok(result.goalHypotheses.length>=2);
});

test("AgentBrain changes tactical judgement when isolated and critically vulnerable",()=>{
 const candidates=[
  {id:"engage",action:"engage",goalId:"enemy",target:{x:60,z:50},scores:{objective:.5,threat:.5}},
  {id:"retreat",action:"retreat",goalId:"safety",target:{x:20,z:50},scores:{objective:.5,threat:.5}}
 ];
 const healthy=new AgentBrain({id:"healthy",team:"blue"}).decide({now:2,candidates,cognitiveContext:{self:{position:{x:50,z:50},health:100,maxHealth:100,ammo:20},bounds:{width:100,height:100}}});
 const injuredBrain=new AgentBrain({id:"injured",team:"blue"});
 injuredBrain.ingestEvidence({evidenceId:"close-enemy",kind:"visual-contact",observerId:"injured",sourceId:"injured",observedAt:1,receivedAt:1,confidence:1,subjectId:"red",claim:"enemy-visible",position:{x:60,z:50}},1);
 const injured=injuredBrain.decide({now:2,candidates,cognitiveContext:{self:{position:{x:50,z:50},health:12,maxHealth:100,ammo:2,suppression:.7},bounds:{width:100,height:100}}});
 assert.equal(healthy.action,"engage");
 assert.equal(injured.action,"retreat");
 assert.ok(injured.goalHypotheses.some(goal=>goal.goalKey==="intrinsic:survival"&&goal.source==="internal-state"));
 assert.ok(injured.goalHypotheses.some(goal=>goal.goalKey==="intrinsic:resource-conservation"));
 assert.ok(injured.reasonCodes.includes("self-preservation-priority"));
 assert.ok(injured.reasonCodes.includes("low-ammunition-conservation"));
});

test("AgentBrain weighs team support as evidence before committing to a risky action",()=>{
 const a=new AgentBrain({id:"supported",team:"blue"});
 const candidates=[
  {id:"engage",action:"engage",goalId:"contact",target:{x:55,z:50},scores:{objective:.5,threat:.5}},
  {id:"hold",action:"hold",goalId:"hold",target:{x:50,z:50},scores:{objective:.55,threat:.5}}
 ];
 const unsupported=a.decide({now:1,candidates,cognitiveContext:{self:{position:{x:50,z:50},health:100,maxHealth:100,ammo:20},bounds:{width:100,height:100}}});
 const supported=new AgentBrain({id:"supported-2",team:"blue"}).decide({now:1,candidates,cognitiveContext:{self:{position:{x:50,z:50},health:100,maxHealth:100,ammo:20},allies:[{id:"ally",position:{x:54,z:50}}],bounds:{width:100,height:100}}});
 assert.equal(unsupported.action,"hold");
 assert.equal(supported.action,"engage");
 assert.ok(supported.nearbySupport>unsupported.nearbySupport);
 assert.ok(supported.reasonCodes.includes("deliberated-team-support"));
});

test("predicted consequences participate in independent candidate deliberation",()=>{
 const a=new AgentBrain({id:"forecaster",team:"blue"});
 const result=a.decide({now:1,candidates:[
  {id:"quick",action:"move",goalId:"quick",scores:{objective:.6},expectedOutcome:{progress:.1,risk:.9,confidence:.9}},
  {id:"sound",action:"move",goalId:"sound",scores:{objective:.6},expectedOutcome:{progress:.8,risk:.1,confidence:.9}}
 ]});
 assert.equal(result.goalId,"sound");
 assert.ok(result.reasonCodes.includes("predicted-outcome-evaluated"));
});

test("AgentBrain discounts untrusted relayed reports and decays old threat evidence",()=>{
 const a=new AgentBrain({id:"skeptic",team:"blue"});
 a.social.adjust("untrusted-ally","trust",-.5);
 a.ingestEvidence({evidenceId:"relay",kind:"visual-contact",observerId:"skeptic",sourceId:"untrusted-ally",observedAt:1,receivedAt:1,confidence:1,subjectId:"red-relayed",claim:"ally-reported-enemy",position:{x:10,z:10}},1);
 a.ingestEvidence({evidenceId:"direct",kind:"visual-contact",observerId:"skeptic",sourceId:"skeptic",observedAt:1,receivedAt:1,confidence:1,subjectId:"red-direct",claim:"enemy-visible",position:{x:20,z:20}},1);
 const fresh=a.buildWorldModel(2,{});
 assert.ok(fresh.threats.find(t=>t.id==="red-direct").confidence>fresh.threats.find(t=>t.id==="red-relayed").confidence);
 const stale=a.buildWorldModel(40,{});
 assert.ok(stale.threats.every(t=>t.confidence<.1));
});

test("learned tactical mistakes transfer to a different mode and task with the same observed state",()=>{
 const learner=new AgentBrain({id:"transfer-learner",team:"blue"});
 const riskyContext={self:{health:18,maxHealth:100,ammo:1,suppression:.8},allies:[],visibleThreatIds:["enemy-1"]};
 learner.ingestEvidence({evidenceId:"transfer-threat",kind:"visual-contact",observerId:"transfer-learner",sourceId:"transfer-learner",observedAt:0,receivedAt:0,confidence:1,subjectId:"enemy-1",claim:"enemy-visible",position:{x:80,z:50}},0);
 for(let i=0;i<8;i++){
  const intent=learner.decide({now:i*2,cognitiveContext:riskyContext,candidates:[{id:"bad-advance",action:"advance",learningContext:{role:"entry",task:"push",mode:"demolition"},scores:{objective:.8}}]});
  learner.recordOutcome(intent.intentId,{success:false,failureReason:"exposed-and-outnumbered",learningReward:-1,learningSource:"verified-round-result"},i*2+1);
 }
 const restored=new AgentBrain({id:"transfer-learner",team:"blue",learningState:learner.exportLearningState()});
 restored.ingestEvidence({evidenceId:"new-mode-threat",kind:"visual-contact",observerId:"transfer-learner",sourceId:"transfer-learner",observedAt:20,receivedAt:20,confidence:1,subjectId:"enemy-2",claim:"enemy-visible",position:{x:80,z:50}},20);
 const sameSituation=restored.decide({now:21,cognitiveContext:{self:{health:18,maxHealth:100,ammo:1,suppression:.8},allies:[],visibleThreatIds:["enemy-2"],bounds:{width:300,height:200}},candidates:[
  {id:"a-advance",action:"advance",learningContext:{role:"anchor",task:"flank",mode:"skirmish"},scores:{objective:.8}},
  {id:"z-hold",action:"hold",learningContext:{role:"anchor",task:"flank",mode:"skirmish"},scores:{objective:.3}}
 ]});
 assert.equal(sameSituation.action,"hold");
 assert.ok(Object.entries(restored.learningSnapshot().actions).some(([key,value])=>key.startsWith("feature::advance::")&&value.value<-.5));
 restored.goalCommitment=null;
 const safeSituation=restored.decide({now:22,candidates:[
  {id:"a-advance",action:"advance",learningContext:{role:"anchor",task:"flank",mode:"skirmish"},scores:{objective:.8}},
  {id:"z-hold",action:"hold",learningContext:{role:"anchor",task:"flank",mode:"skirmish"},scores:{objective:.3}}
 ],cognitiveContext:{self:{health:100,maxHealth:100,ammo:30,suppression:0},allies:[{id:"ally",position:{x:52,z:50}}],visibleThreatIds:[]}});
 assert.equal(safeSituation.action,"advance");
 assert.ok(Object.keys(restored.learningSnapshot().actions).some(key=>key.startsWith("feature::advance::")));
});

test("AgentBrain generates its own multi-step goal plan from neutral world affordances",()=>{
 const a=new AgentBrain({id:"planner",team:"blue"});
 const intent=a.decide({now:1,candidates:[],cognitiveContext:{self:{position:{x:10,z:10},health:100,maxHealth:100,ammo:30},bounds:{width:100,height:100},affordances:{goals:[{id:"site-alpha",kind:"objective",position:{x:10,z:10},action:"plant",moveAction:"move",interactionRange:2,priority:.95}]}}});
 assert.equal(intent.action,"plant");
 assert.equal(intent.goalId,"site-alpha");
 assert.ok(intent.reasonCodes.includes("brain-generated-goal"));
 assert.ok(intent.reasonCodes.includes("brain-generated-plan"));
 assert.equal(intent.plan.steps.at(-1).action,"plant");
});

test("AgentBrain independently proposes a safe route and contact response from beliefs",()=>{
 const a=new AgentBrain({id:"autonomous-planner",team:"blue"});
 a.ingestEvidence({evidenceId:"known-contact",kind:"visual-contact",observerId:"autonomous-planner",sourceId:"autonomous-planner",observedAt:1,receivedAt:1,confidence:1,subjectId:"enemy",claim:"enemy-visible",position:{x:20,z:10}},1);
 const intent=a.decide({now:2,candidates:[],cognitiveContext:{self:{position:{x:10,z:10},health:25,maxHealth:100,ammo:3,suppression:.7},visibleThreatIds:["enemy"],bounds:{width:100,height:100},affordances:{weapon:{canEngage:true,range:20,canReload:true},safePositions:[{id:"hard-cover",position:{x:8,z:20}}]}}});
 assert.ok(intent.reasonCodes.includes("brain-generated-survival-option")||intent.goalHypotheses.some(goal=>goal.goalKey==="intrinsic:survival"));
 assert.ok(intent.goalHypotheses.some(goal=>goal.goalKey==="intrinsic:threat-response"));
});

test("failed action consequences release the old plan and force immediate replanning",()=>{
 const a=new AgentBrain({id:"replanner",team:"blue"});
 const first=a.decide({now:1,candidates:[{id:"bad-route",action:"move",goalId:"blocked-goal",target:{x:80,z:80},plan:{id:"blocked-plan",steps:[{action:"move",target:{x:80,z:80}}]},scores:{objective:.9,route:.9}}]});
 assert.equal(a.activePlan.id,"blocked-plan");
 a.recordOutcome(first.intentId,{success:false,failureReason:"route-blocked",learningReward:-1},2);
 assert.equal(a.activePlan,null);
 assert.equal(a.goalCommitment.until,2);
 const next=a.decide({now:2.1,candidates:[
  {id:"bad-route",action:"move",goalId:"blocked-goal",target:{x:80,z:80},scores:{objective:.9,route:.9}},
  {id:"alternate",action:"investigate",goalId:"alternate-lead",target:{x:20,z:20},scores:{objective:.7,route:.8}}
 ]});
 assert.equal(next.goalId,"alternate-lead");
 assert.equal(a.failureMemory.size,1);
});

test("a successful but incomplete movement does not advance the brain's multi-step plan",()=>{
 const a=new AgentBrain({id:"waypoint-planner",team:"blue"});
 const intent=a.decide({now:1,candidates:[{id:"plant-site",action:"move",goalId:"site",target:{x:50,z:50},plan:{id:"site-plan",steps:[{action:"move",target:{x:50,z:50}},{action:"plant",target:{x:50,z:50}}]},scores:{objective:.9,route:.8}}]});
 a.recordOutcome(intent.intentId,{success:true,actualResult:{reached:false,progress:.4}},2);
 assert.equal(a.activePlan.currentStep,0);
 const interaction=a.decide({now:2.1,candidates:[{id:"plant-site",action:"plant",goalId:"site",target:{x:50,z:50},plan:{id:"site-plan",steps:[{action:"move",target:{x:50,z:50}},{action:"plant",target:{x:50,z:50}}]},scores:{objective:.9,route:.8}}]});
 a.recordOutcome(interaction.intentId,{success:true,actualResult:{planStepCompleted:true}},3);
 assert.equal(a.activePlan.currentStep,1);
});

test("brain spreads defensive search using locally perceived ally crowding without a leader assignment",()=>{
 const a=new AgentBrain({id:"ct-scout",team:"CT"});
 const goals=[
  {id:"search-site:A",kind:"investigate",position:{x:30,z:10},moveAction:"team-move",priority:.62,coordinationMode:"spread"},
  {id:"search-site:B",kind:"investigate",position:{x:30,z:47},moveAction:"team-move",priority:.62,coordinationMode:"spread"}
 ];
 const allies=Array.from({length:4},(_,i)=>({id:"ct-"+i,position:{x:30+i*.5,z:47+i*.3}}));
 const intent=a.decide({now:1,candidates:[],cognitiveContext:{self:{position:{x:30,z:47},health:100,maxHealth:100},allies,bounds:{width:100,height:64},affordances:{goals,maxTravelDistance:64}}});
 assert.equal(intent.goalId,"search-site:A");
 assert.equal(intent.teamResponse,"independent");
 assert.ok(intent.reasonCodes.includes("brain-generated-goal"));
});


test("policy learning is shared across runtime modes and migrates legacy mode-specific profiles",()=>{
 const legacy={schema:LEARNING_SCHEMA,samples:4,actions:{
  "engage::entry::advance::demolition":{value:.8,samples:2,lastReward:.8,lastUpdatedAt:2},
  "engage::entry::advance::skirmish":{value:-.2,samples:2,lastReward:-.2,lastUpdatedAt:3}
 }};
 const brain=new AgentBrain({id:"universal-policy",team:"blue",learningState:legacy});
 const key="engage::entry";
 assert.equal(brain.learning.actions.get(key).samples,4);
 assert.ok(Math.abs(brain.learning.actions.get(key).value-.3)<1e-12);
 const demolition=brain.learningBias("engage",{role:"entry",task:"advance",mode:"demolition"});
 const skirmish=brain.learningBias("engage",{role:"entry",task:"defend",mode:"skirmish"});
 assert.equal(demolition,skirmish);
 assert.equal(Object.keys(brain.exportLearningState().decisionMemory).includes("hazards"),false);
});


test("legacy map-specific plans, commitments and episode failures are ignored when importing policy",()=>{
 const legacy={schema:LEARNING_SCHEMA,samples:1,actions:{move:{value:.4,samples:1,lastReward:.4,lastUpdatedAt:1}},decisionMemory:{
  failures:{"move|site-A":{count:3,lastFailedAt:10,lastReason:"blocked"}},
  commitment:{goalKey:"old-map-site-A",since:2,until:20},
  plan:{id:"old-map-plan",goalKey:"old-map-site-A",steps:[{id:"old-step"}],startedAt:2,currentStep:0},
  lessons:{"move::entry::advance::demolition":{count:2,lastFailedAt:10,lastReason:"no-route"}}
 }};
 const runtime=new GameBrainRuntime({learningState:{schema:LEARNING_SCHEMA,agents:{"map-switch":legacy}}});
 const brain=runtime.registerAgent({id:"map-switch",team:"CT"});
 assert.equal(brain.goalCommitment,null);
 assert.equal(brain.activePlan,null);
 assert.equal(brain.failureMemory.size,0);
 assert.equal(brain.mistakeMemory.size,0,"legacy navigation mistakes are not cognitive lessons");
 const exported=runtime.exportLearningState().agents["map-switch"]??{};const decisionMemory=exported.decisionMemory??{};
 assert.equal(Object.hasOwn(decisionMemory,"commitment"),false);
 assert.equal(Object.hasOwn(decisionMemory,"plan"),false);
 assert.equal(Object.hasOwn(decisionMemory,"failures"),false);
});


test("movement failure updates only local route memory, not cognitive policy",()=>{
  const runtime=new GameBrainRuntime({seed:19});
  const brain=runtime.registerAgent({id:"walker",team:"T"});
  const intent=runtime.decide("walker",{now:1,candidates:[{id:"walk-to-site",action:"move",goalId:"site",target:{x:10,z:10},scores:{objective:.8,route:.8}}]});
  const outcome=runtime.recordOutcome("walker",intent.intentId,{success:false,failureReason:"blocked",learningReward:-.9},1.5);
  assert.equal(outcome.learning,null);
  assert.equal(brain.learning.samples,0);
  assert.equal(brain.mistakeMemory.size,1,"route-specific failure memory remains available during the scenario");
});

test("verified damage can teach about the immediately preceding combat decision",()=>{
  const runtime=new GameBrainRuntime({seed:20});
  const brain=runtime.registerAgent({id:"risky",team:"T"});
  runtime.decide("risky",{now:1,candidates:[{id:"advance-under-fire",action:"engage",goalId:"contact",target:{x:10,z:10},scores:{objective:.8,threat:.8},learningContext:{role:"entry",task:"combat"}}]});
  const feedback=brain.recordConsequence({type:"damaged",now:1.4});
  assert.ok(feedback);
  assert.equal(feedback.reward,-.45);
  assert.equal(brain.learning.samples,1);
});


test("damage and elimination do not automatically punish retreat, cover, investigation or movement",()=>{
 for(const action of ["retreat","take-cover","investigate","team-move"]){
  const runtime=new GameBrainRuntime({seed:91});const brain=runtime.registerAgent({id:"safe-"+action,team:"T"});
  runtime.decide("safe-"+action,{now:1,candidates:[{action,goalId:"survive",target:{x:5,z:5},scores:{objective:.8,survival:.9,route:.8}}]});
  assert.equal(brain.recordConsequence({type:"damaged",now:1.2}),null,action+" must not inherit unrelated damage as a negative action reward");
  assert.equal(brain.learning.samples,0);
 }
});


test("legacy negative retreat and investigation values are neutralized without deleting samples",()=>{
 const brain=new AgentBrain({id:"legacy-safe",team:"T",learningState:{schema:LEARNING_SCHEMA,samples:12,actions:{
  retreat:{value:-.9,samples:5,lastReward:-.9,lastUpdatedAt:10},
  investigate:{value:-.7,samples:4,lastReward:-.45,lastUpdatedAt:10},
  "take-cover":{value:-.6,samples:2,lastReward:-.45,lastUpdatedAt:10},
  engage:{value:-.2,samples:1,lastReward:-.2,lastUpdatedAt:10}
 }}});
 assert.equal(brain.learning.actions.get("retreat").value,0);
 assert.equal(brain.learning.actions.get("investigate").value,0);
 assert.equal(brain.learning.actions.get("take-cover").value,0);
 assert.equal(brain.learning.actions.get("engage").value,-.2,"unrelated action history remains unchanged");
 assert.equal(brain.learning.actions.get("retreat").samples,5,"historical sample counts are retained");
});


test("damage and elimination feedback is restricted to attributable combat decisions",()=>{
 const nonCombat=["retreat","take-cover","investigate","team-move","capture","patrol","throw-grenade","plant","defuse","flank","hold","reload","radio-report"];
 for(const action of nonCombat){
  const brain=new AgentBrain({id:"noncombat-"+action,team:"T"});
  brain.decide({now:1,candidates:[{action,goalId:"task",target:{x:5,z:5},scores:{objective:.8,survival:.8,route:.8}}]});
  assert.equal(brain.recordConsequence({type:"damaged",now:1.2}),null,action+" must not inherit unrelated damage");
  assert.equal(brain.learning.samples,0);
 }
 const combat=new AgentBrain({id:"combat-engage",team:"T"});
 combat.decide({now:1,candidates:[{action:"engage",goalId:"enemy",target:{x:5,z:5},scores:{threat:1}}]});
 assert.equal(combat.recordConsequence({type:"damaged",now:1.2}).reward,-.45);
});

test("legacy negative values from non-combat consequences are neutralized while positive verified values survive",()=>{
 const actions={};
 for(const action of ["retreat","take-cover","investigate","capture","patrol","throw-grenade","plant","defuse","flank","hold","reload"]){
  actions[action]={value:-.8,samples:3,lastReward:-.45,lastUpdatedAt:10};
 }
 actions["radio-report"]={value:.35,samples:4,lastReward:.35,lastUpdatedAt:11};
 actions.engage={value:-.2,samples:5,lastReward:-.45,lastUpdatedAt:12};
 actions["team-move"]={value:-.8,samples:3,lastReward:-.45,lastUpdatedAt:10};
 const brain=new AgentBrain({id:"legacy-migration",team:"T",learningState:{schema:LEARNING_SCHEMA,samples:40,actions}});
 for(const action of Object.keys(actions).filter(action=>action!=="radio-report"&&action!=="engage"&&action!=="team-move")){
  assert.equal(brain.learning.actions.get(action).value,0,action+" legacy damage bias should be neutralized");
  assert.equal(brain.learning.actions.get(action).samples,3,"historical samples must be retained");
 }
 assert.equal(brain.learning.actions.has("team-move"),false,"navigation-only learning is discarded as non-cognitive");
 assert.equal(brain.learning.actions.get("radio-report").value,.35,"positive verified learning must survive migration");
 assert.equal(brain.learning.actions.get("engage").value,-.2,"combat learning must survive migration");
});

test("learning bias is confidence-weighted so one-off feature samples cannot dominate policy",()=>{
 const brain=new AgentBrain({id:"confidence-weighted",team:"T"});
 const context={role:"entry",task:"combat",healthBand:"healthy",dangerBand:"high",ammoBand:"stocked",supportBand:"group",threatBand:"visible",uncertaintyBand:"clear"};
 brain.learnFromFeedback("engage",-.9,"verified-combat",1,context);
 const oneSampleBias=brain.learningBias("engage",context);
 for(let i=2;i<=40;i++)brain.learnFromFeedback("engage",-.9,"verified-combat",i,context);
 const matureBias=brain.learningBias("engage",context);
 assert.ok(oneSampleBias<0&&Math.abs(oneSampleBias)<.1,"one sample should have only a small effect");
 assert.ok(Math.abs(matureBias)>Math.abs(oneSampleBias)*5,"repeated consistent evidence should gain influence");
 assert.ok(matureBias<-.5,"well-supported repeated evidence should still meaningfully shape decisions");
});
