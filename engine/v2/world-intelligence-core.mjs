/**
 * SOLO:WG World Intelligence core.
 * Engine-independent decision and knowledge contracts for SOLO's own game.
 * No Babylon.js, Source SDK, CS:S, DOM, network, or provider dependency.
 * The game adapter remains authoritative for physics and world mutations.
 */
export const WORLD_INTELLIGENCE_VERSION = "1.0.0";
export const EVIDENCE_SCHEMA = "solo.wg.evidence/v1";
export const INTENT_SCHEMA = "solo.wg.intent/v1";
export const LEARNING_SCHEMA = "solo.wg.policy-learning/v1";
const ENEMY_CLAIMS=Object.freeze(["enemy-visible","ally-reported-enemy","enemy-last-known","possible-enemy"]);
const THREAT_BELIEF_TTL=30;
const ALLY_STATUS_TTL=4;
const NAVIGATION_ONLY_ACTIONS=new Set(["move","team-move","approach","reposition","walk","run","sprint"]);
const isNavigationOnlyAction=action=>NAVIGATION_ONLY_ACTIONS.has(String(action??"").toLowerCase());
const NON_CAUSAL_CONSEQUENCE_ACTIONS=new Set(["move","team-move","approach","reposition","walk","run","sprint","retreat","take-cover","investigate","patrol","capture","throw-grenade","plant","defuse","flank","hold","reload","radio-report"]);
const DAMAGE_ATTRIBUTABLE_ACTIONS=new Set(["engage","suppress","attack","fire"]);
const LEARNING_CONFIDENCE_PRIOR=12;
const VERIFIED_TEAM_PROPOSAL = Symbol("verified-team-proposal");
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const finite=Number.isFinite;
const own=(v,k)=>Object.prototype.hasOwnProperty.call(v,k);
function requireId(v,label){if(typeof v!=="string"&&!Number.isInteger(v))throw new TypeError(label+" must be a string or integer");if(String(v).length===0)throw new TypeError(label+" must not be empty");return String(v);}
function hashSeed(value){let h=2166136261;for(const c of String(value))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0||0x9e3779b9;}
function immutableSnapshot(value,seen=new WeakSet()){
 if(value===null||["string","boolean","undefined"].includes(typeof value))return value;
 if(typeof value==="number"){if(!finite(value))throw new TypeError("payload numbers must be finite");return value;}
 if(typeof value!=="object")throw new TypeError("payloads must contain only data values");
 if(seen.has(value))throw new TypeError("cyclic payloads are not supported");
 seen.add(value);let copy;
 if(Array.isArray(value))copy=value.map(item=>immutableSnapshot(item,seen));
 else if(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null){copy={};for(const [key,item] of Object.entries(value))Object.defineProperty(copy,key,{value:immutableSnapshot(item,seen),enumerable:true,writable:false,configurable:false});}
 else throw new TypeError("payloads must contain only plain objects and arrays");
 seen.delete(value);return Object.freeze(copy);
}

export class DeterministicRandom{
 constructor(seed=1){this.state=hashSeed(seed);}
 next(){let x=this.state;x^=x<<13;x^=x>>>17;x^=x<<5;this.state=x>>>0;return this.state/0x100000000;}
 integer(maxExclusive){if(!Number.isInteger(maxExclusive)||maxExclusive<=0)throw new RangeError("maxExclusive must be positive");return Math.floor(this.next()*maxExclusive);}
}

export function createEvidenceRecord(input){
 if(!input||typeof input!=="object")throw new TypeError("evidence input is required");
 const evidenceId=requireId(input.evidenceId,"evidenceId"),observerId=requireId(input.observerId,"observerId");
 const sourceId=requireId(input.sourceId??observerId,"sourceId");
 if(typeof input.kind!=="string"||!input.kind)throw new TypeError("evidence kind is required");
 if(!finite(input.observedAt)||!finite(input.receivedAt)||input.observedAt<0||input.receivedAt<input.observedAt)throw new TypeError("evidence timestamps must be finite and ordered");
 if(!finite(input.confidence)||input.confidence<0||input.confidence>1)throw new RangeError("confidence must be in [0, 1]");
 const position=input.position==null?null:{x:Number(input.position.x),z:Number(input.position.z),...(finite(input.position.y)?{y:input.position.y}:{})};
 if(position&&(!finite(position.x)||!finite(position.z)))throw new TypeError("evidence position must contain finite x/z");
 if(input.expiresAt!=null&&(!finite(input.expiresAt)||input.expiresAt<input.receivedAt))throw new RangeError("evidence expiry must be finite and not precede receipt");
 return Object.freeze({
  schema:EVIDENCE_SCHEMA,evidenceId,kind:input.kind,sourceId,observerId,
  recipientId:input.recipientId==null?null:requireId(input.recipientId,"recipientId"),
  observedAt:input.observedAt,receivedAt:input.receivedAt,confidence:input.confidence,
  claim:input.claim==null?null:String(input.claim),subjectId:input.subjectId==null?null:String(input.subjectId),
  position:position?Object.freeze(position):null,
  parentEvidenceId:input.parentEvidenceId==null?null:requireId(input.parentEvidenceId,"parentEvidenceId"),
  relayChain:Object.freeze(Array.isArray(input.relayChain)?input.relayChain.map(String):[]),
  expiresAt:finite(input.expiresAt)?input.expiresAt:null,tags:Object.freeze(Array.isArray(input.tags)?input.tags.map(String):[])
 });
}

export class AgentMemory{
 constructor({maxEntries=256,maxAgeMs=120000}={}){if(!Number.isInteger(maxEntries)||maxEntries<1)throw new RangeError("maxEntries must be positive");if(!finite(maxAgeMs)||maxAgeMs<0)throw new RangeError("maxAgeMs must be non-negative");this.maxEntries=maxEntries;this.maxAgeMs=maxAgeMs;this.entries=[];this.ids=new Set();}
 ingest(record,now=record?.receivedAt){const validated=createEvidenceRecord(record);if(!finite(now)||now<validated.receivedAt)throw new RangeError("now precedes evidence receipt");if(this.ids.has(validated.evidenceId))return false;this.ids.add(validated.evidenceId);this.entries.push(validated);this.prune(now);return true;}
 prune(now){const cutoff=now-this.maxAgeMs;this.entries=this.entries.filter(e=>e.receivedAt>=cutoff&&(e.expiresAt==null||e.expiresAt>now)).slice(-this.maxEntries);this.ids=new Set(this.entries.map(e=>e.evidenceId));}
 recent(now,{subjectId=null,kind=null,minConfidence=0}={}){this.prune(now);return this.entries.filter(e=>(subjectId==null||e.subjectId===String(subjectId))&&(kind==null||e.kind===kind)&&e.confidence>=minConfidence);}
 snapshot(now){this.prune(now);return Object.freeze(this.entries.slice());}
}

const SOCIAL_DEFAULTS=Object.freeze({trust:.5,authority:.5,respect:0,affinity:0,rivalry:0,resentment:0,suspicion:0,willingness:.5});
export class SocialBeliefs{
 constructor(){this.byAgent=new Map();}
 get(agentId){const id=requireId(agentId,"agentId");if(!this.byAgent.has(id))this.byAgent.set(id,{...SOCIAL_DEFAULTS,competence:new Map()});const v=this.byAgent.get(id);return Object.freeze({...v,competence:Object.freeze(Object.fromEntries(v.competence))});}
 adjust(agentId,dimension,delta,{task=null}={}){const id=requireId(agentId,"agentId");if(!finite(delta))throw new TypeError("social delta must be finite");if(!this.byAgent.has(id))this.byAgent.set(id,{...SOCIAL_DEFAULTS,competence:new Map()});const v=this.byAgent.get(id);
  if(dimension==="competence"){if(typeof task!=="string"||!task)throw new TypeError("competence updates require a task");v.competence.set(task,clamp((v.competence.get(task)??.5)+delta));}
  else if(own(SOCIAL_DEFAULTS,dimension)){const signed=["respect","affinity","rivalry","resentment"].includes(dimension);v[dimension]=clamp(v[dimension]+delta,signed?-1:0,1);}
  else throw new RangeError("unknown social dimension: "+dimension);return this.get(id);}
 competence(agentId,task){return this.byAgent.get(String(agentId))?.competence.get(task)??.5;}
}

const DEFAULT_CONFIG=Object.freeze({
 memory:Object.freeze({maxEntries:256,maxAgeMs:120000}),
 decision:Object.freeze({weights:Object.freeze({objective:1.2,threat:1.1,survival:1.4,information:.65,role:.45,resources:.35,route:.8,coordination:.45,commitment:.35}),teamProposalThreshold:.56,minimumCandidateScore:-Infinity,commitmentMs:3000,switchMargin:1.25,failurePenalty:.35,maxFailurePenalty:2.5,failureMemoryMs:60000}),
 communication:Object.freeze({maxQueue:512}),
 pending:Object.freeze({maxIntents:128,ttlMs:30000}),
 learning:Object.freeze({explorationRate:0,explorationMinSamples:0,explorationScoreWindow:0})
});
function mergeConfig(c={}){
 const config={memory:{...DEFAULT_CONFIG.memory,...(c.memory||{})},decision:{...DEFAULT_CONFIG.decision,...(c.decision||{}),weights:{...DEFAULT_CONFIG.decision.weights,...(c.decision?.weights||{})}},communication:{...DEFAULT_CONFIG.communication,...(c.communication||{})},pending:{...DEFAULT_CONFIG.pending,...(c.pending||{})},learning:{...DEFAULT_CONFIG.learning,...(c.learning||{})}};
 for(const [key,value] of Object.entries(config.decision.weights))if(!finite(value)||value<0)throw new RangeError("decision weight "+key+" must be finite and non-negative");
 if(!finite(config.decision.teamProposalThreshold)||config.decision.teamProposalThreshold<0||config.decision.teamProposalThreshold>1)throw new RangeError("teamProposalThreshold must be in [0, 1]");
 if(!(config.decision.minimumCandidateScore===-Infinity||finite(config.decision.minimumCandidateScore)))throw new RangeError("minimumCandidateScore must be finite or -Infinity");
 for(const key of ["commitmentMs","switchMargin","failurePenalty","maxFailurePenalty","failureMemoryMs"])if(!finite(config.decision[key])||config.decision[key]<0)throw new RangeError("decision "+key+" must be finite and non-negative");
 if(!Number.isInteger(config.pending.maxIntents)||config.pending.maxIntents<1)throw new RangeError("pending.maxIntents must be a positive integer");
 if(!finite(config.pending.ttlMs)||config.pending.ttlMs<0)throw new RangeError("pending.ttlMs must be non-negative");
 if(!finite(config.learning.explorationRate)||config.learning.explorationRate<0||config.learning.explorationRate>1)throw new RangeError("learning.explorationRate must be in [0, 1]");
 if(!Number.isInteger(config.learning.explorationMinSamples)||config.learning.explorationMinSamples<0)throw new RangeError("learning.explorationMinSamples must be a non-negative integer");
 if(!finite(config.learning.explorationScoreWindow)||config.learning.explorationScoreWindow<0)throw new RangeError("learning.explorationScoreWindow must be non-negative");
 return config;
}
function learningContextKey(action,context={}){const clean=(value,fallback,max)=>String(value??fallback).toLowerCase().replace(/[^a-z0-9_-]/g,"").slice(0,max)||fallback;return String(action)+"::"+clean(context?.role,"any",32);}
function learningFeatureKey(action,context={}){const clean=(value,fallback)=>String(value??fallback).toLowerCase().replace(/[^a-z0-9_-]/g,"").slice(0,20)||fallback;return "feature::"+String(action)+"::"+["healthBand","dangerBand","ammoBand","supportBand","threatBand","uncertaintyBand"].map(key=>clean(context?.[key],"unknown")).join("::");}
function scoreCandidate(c,w){let score=0;for(const key of ["objective","threat","survival","information","role","resources","route","coordination","commitment"]){const n=c.scores?.[key]??0;if(!finite(n)||n<0||n>1)throw new RangeError("candidate score "+key+" must be in [0, 1]");score+=n*w[key];}return score;}
function normalizeAgentLearningState(input){
 if(input==null)return{samples:0,actions:new Map(),lessons:new Map()};
 if(!input||input.schema!==LEARNING_SCHEMA||!input.actions||typeof input.actions!=="object"||Array.isArray(input.actions))throw new TypeError("invalid agent learning state");
 const actions=new Map();let samples=Number.isInteger(input.samples)&&input.samples>=0?input.samples:0,hasEligibleActions=false;
 for(const [action,item] of Object.entries(input.actions)){
  if(!action||!item||!finite(item.value)||item.value< -1||item.value>1||!Number.isInteger(item.samples)||item.samples<1)throw new TypeError("invalid learned action profile");
  const rawAction=action.startsWith("feature::")?action.split("::")[1]:action.split("::")[0];if(isNavigationOnlyAction(rawAction)){if(!action.includes("::"))samples=Math.max(0,samples-item.samples);continue;}hasEligibleActions=true;
  const contextParts=action.split("::"),key=contextParts.length===4||contextParts.length===3?contextParts.slice(0,2).join("::"):action,entry={value:NON_CAUSAL_CONSEQUENCE_ACTIONS.has(rawAction)?Math.max(0,item.value):item.value,samples:item.samples,lastReward:finite(item.lastReward)?item.lastReward:0,lastUpdatedAt:finite(item.lastUpdatedAt)?item.lastUpdatedAt:null},prior=actions.get(key);
  if(prior){const total=prior.samples+entry.samples;actions.set(key,{value:(prior.value*prior.samples+entry.value*entry.samples)/total,samples:total,lastReward:(entry.lastUpdatedAt??0)>=(prior.lastUpdatedAt??0)?entry.lastReward:prior.lastReward,lastUpdatedAt:Math.max(prior.lastUpdatedAt??0,entry.lastUpdatedAt??0)});}else actions.set(key,entry);
 }
 if(!hasEligibleActions)samples=0;
 const memory=input.decisionMemory??{};
 const lessons=new Map();
 if(memory.lessons!=null){if(!memory.lessons||typeof memory.lessons!=="object"||Array.isArray(memory.lessons))throw new TypeError("invalid learned mistake memory");for(const [legacyKey,item] of Object.entries(memory.lessons)){if(isNavigationOnlyAction(legacyKey.split("::")[0]))continue;if(!legacyKey||!item||!Number.isInteger(item.count)||item.count<1||item.count>16||!finite(item.lastFailedAt)||item.lastFailedAt<0)throw new TypeError("invalid learned mistake entry");const contextParts=legacyKey.split("::"),key=contextParts.length===4||contextParts.length===3?contextParts.slice(0,2).join("::"):legacyKey,prior=lessons.get(key),entry={count:item.count,lastFailedAt:item.lastFailedAt,lastReason:item.lastReason==null?null:String(item.lastReason),lastGoalKey:item.lastGoalKey==null?null:String(item.lastGoalKey)};if(prior){const latest=entry.lastFailedAt>=prior.lastFailedAt?entry:prior;lessons.set(key,{count:Math.min(16,prior.count+entry.count),lastFailedAt:latest.lastFailedAt,lastReason:latest.lastReason,lastGoalKey:latest.lastGoalKey});}else lessons.set(key,entry);}}
 return{samples,actions,lessons};
}
function normalizeRuntimeLearningState(input){
 if(input==null)return null;
 if(!input||input.schema!==LEARNING_SCHEMA||!input.agents||typeof input.agents!=="object"||Array.isArray(input.agents))throw new TypeError("invalid runtime learning state");
 return input;
}
function persistentAgentLearningState(input){const state=normalizeAgentLearningState(input),lessons=Object.fromEntries(state.lessons);return immutableSnapshot({schema:LEARNING_SCHEMA,samples:state.samples,actions:Object.fromEntries(state.actions),...(Object.keys(lessons).length?{decisionMemory:{lessons}}:{})});}

export class AgentBrain{
 constructor({id,team,seed=1,config={},learningState=null,learningId=id}){this.id=requireId(id,"agent id");this.team=requireId(team,"team");this.learningId=requireId(learningId,"learning profile id");this.config=mergeConfig(config);this.random=new DeterministicRandom(String(seed)+":"+this.id);this.memory=new AgentMemory(this.config.memory);this.social=new SocialBeliefs();this.beliefs=new Map();this.pendingIntents=new Map();this.sequence=0;this.dynamicState={stress:0,confidence:.5,morale:.5,pressure:0};this.lastDecision=null;this.teammates=new Map();this.learning=normalizeAgentLearningState(learningState);this.goalCommitment=null;this.failureMemory=new Map();this.mistakeMemory=new Map(this.learning.lessons??[]);this.decisionHistory=[];this.activePlan=null;this.lastExplorationAt=-Infinity;this.lastConsequenceIntentId=null;}
 learningFeatures(world,candidate={}){const target=candidate.target&&finite(candidate.target.x)&&finite(candidate.target.z)?candidate.target:null;let exposure=0;if(target)for(const threat of world.threats)exposure=Math.max(exposure,clamp(1-Math.hypot(target.x-threat.position.x,target.z-threat.position.z)/30)*threat.confidence);const healthBand=world.healthRatio<.2?"critical":world.healthRatio<.5?"low":world.healthRatio<.8?"hurt":"healthy",ammoBand=world.ammo==null?"unknown":world.ammo===0?"empty":world.ammo<=2?"scarce":world.ammo<=8?"low":"stocked",dangerBand=exposure+world.suppression*.25>=.7?"high":exposure+world.suppression*.25>=.3?"medium":"low",supportBand=world.allies.length===0?"isolated":world.allies.length===1?"single":"group",threatBand=world.visibleThreatIds.length?"visible":world.threats.length?"known":"none",uncertaintyBand=world.threats.some(t=>t.confidence<.55)?"uncertain":"clear";return{healthBand,ammoBand,dangerBand,supportBand,threatBand,uncertaintyBand};}
 learningBias(action,context={}){const confidenceWeighted=(entry,weight)=>entry?entry.value*weight*(entry.samples/(entry.samples+LEARNING_CONFIDENCE_PRIOR)):0,global=this.learning.actions.get(String(action)),contextual=this.learning.actions.get(learningContextKey(action,context)),feature=this.learning.actions.get(learningFeatureKey(action,context));return confidenceWeighted(global,.1)+confidenceWeighted(contextual,.3)+confidenceWeighted(feature,.75);}
 learnFromFeedback(action,reward,source="adapter-outcome",now=0,context={}){
  if(typeof action!=="string"||!action)throw new TypeError("learned action must be a non-empty string");
  if(!finite(reward)||reward< -1||reward>1)throw new RangeError("learning reward must be in [-1, 1]");
  if(typeof source!=="string"||!source)throw new TypeError("learning source must be a non-empty string");
  if(isNavigationOnlyAction(action)&&!source.startsWith("verified-damaged")&&!source.startsWith("verified-eliminated")&&!source.startsWith("verified-ally-eliminated")&&!source.startsWith("verified-effective-help"))return null;
  if(!finite(now)||now<0)throw new TypeError("learning time must be finite and non-negative");
  const prior=this.learning.actions.get(action)??{value:0,samples:0,lastReward:0,lastUpdatedAt:null};
  const value=clamp(prior.value*.65+reward*.35,-1,1),entry={value,samples:prior.samples+1,lastReward:reward,lastUpdatedAt:now};
  this.learning.actions.set(action,entry);const contextKey=learningContextKey(action,context),priorContext=this.learning.actions.get(contextKey)??{value:0,samples:0,lastReward:0,lastUpdatedAt:null},contextValue=clamp(priorContext.value*.65+reward*.35,-1,1);this.learning.actions.set(contextKey,{value:contextValue,samples:priorContext.samples+1,lastReward:reward,lastUpdatedAt:now});
  const featureKey=learningFeatureKey(action,context);let featureValue=null;if(["healthBand","dangerBand","ammoBand","supportBand","threatBand","uncertaintyBand"].every(key=>context?.[key]!=null)){const priorFeature=this.learning.actions.get(featureKey)??{value:0,samples:0,lastReward:0,lastUpdatedAt:null};featureValue=clamp(priorFeature.value*.65+reward*.35,-1,1);this.learning.actions.set(featureKey,{value:featureValue,samples:priorFeature.samples+1,lastReward:reward,lastUpdatedAt:now});}
  this.learning.samples++;
  return Object.freeze({agentId:this.id,action,contextKey,featureKey:featureValue==null?null:featureKey,reward,value:contextValue,featureValue,globalValue:value,samples:entry.samples,totalSamples:this.learning.samples,source,at:now});
 }
 learningSnapshot(){
  const actions=Object.fromEntries([...this.learning.actions.entries()].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0).map(([action,item])=>[action,{...item}]));
  const goalSwitches=this.decisionHistory.slice(1).reduce((count,entry,index)=>count+(entry.goalKey===this.decisionHistory[index].goalKey?0:1),0);
  const diagnostics=Object.freeze({decisions:this.decisionHistory.length,goalSwitches,goalSwitchRate:this.decisionHistory.length>1?goalSwitches/(this.decisionHistory.length-1):0});
  const lessons=Object.fromEntries([...this.mistakeMemory.entries()].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0).map(([key,item])=>[key,{...item}]));
   const mistakeCount=[...this.mistakeMemory.values()].reduce((sum,item)=>sum+item.count,0);
   return immutableSnapshot({schema:LEARNING_SCHEMA,samples:this.learning.samples,actions,decisionMemory:{failures:Object.fromEntries(this.failureMemory),lessons,commitment:this.goalCommitment?{...this.goalCommitment}:null,plan:this.activePlan?{...this.activePlan}:null,diagnostics:{...diagnostics,learnedMistakes:this.mistakeMemory.size,mistakeCount}}});
 }
 exportLearningState(){const snapshot=this.learningSnapshot(),{diagnostics,failures,commitment,plan,...decisionMemory}=snapshot.decisionMemory;decisionMemory.lessons=Object.fromEntries(Object.entries(decisionMemory.lessons??{}).filter(([key])=>!isNavigationOnlyAction(key.split("::")[0])));return immutableSnapshot({...snapshot,decisionMemory});}
 ingestEvidence(input,now=input?.receivedAt){
  const r=createEvidenceRecord(input);
  if(r.observerId!==this.id&&r.recipientId!==this.id)return{accepted:false,reason:"outside-knowledge-boundary"};
  if(!this.memory.ingest(r,now))return{accepted:false,reason:"duplicate"};
  if(r.kind==="ally-status"&&r.sourceId!==this.id){
   const prior=this.teammates.get(r.sourceId);
   if(!prior||r.observedAt>=prior.observedAt){
    const tag=name=>r.tags.find(t=>t.startsWith(name+":"))?.slice(name.length+1)??null,aim=tag("at")?.split(",").map(Number);
    this.teammates.set(r.sourceId,Object.freeze({id:r.sourceId,position:r.position,goalKey:tag("goal"),target:aim&&aim.every(finite)?Object.freeze({x:aim[0],z:aim[1]}):null,role:tag("role"),needsHelp:r.claim==="ally-needs-help",observedAt:r.observedAt,receivedAt:r.receivedAt,confidence:r.confidence}));
   }
   return{accepted:true,record:r};
  }
  if(r.subjectId&&r.claim){
   const key=r.subjectId+"|"+r.claim,p=this.beliefs.get(key);
   // A late or relayed report must never overwrite a newer observation.
   if(!p||r.observedAt>=p.observedAt){
    const weight=r.confidence*(r.observedAt===r.receivedAt?1:.85);
    this.beliefs.set(key,Object.freeze({subjectId:r.subjectId,claim:r.claim,confidence:p?clamp(p.confidence*.55+weight*.45):weight,position:r.position??p?.position??null,lastEvidenceId:r.evidenceId,observedAt:r.observedAt,receivedAt:r.receivedAt,sourceId:r.sourceId,expiresAt:r.expiresAt}));
   }
  }
  return{accepted:true,record:r};}
 // The agent looked straight at a remembered position and nobody was there.
 observeAbsence(subjectId,now){let removed=0;for(const [key,belief] of this.beliefs)if(belief.subjectId===String(subjectId)&&ENEMY_CLAIMS.includes(belief.claim)&&belief.observedAt<=now){this.beliefs.delete(key);removed++;}return removed;}
 pruneKnowledge(now){
  for(const [key,belief] of this.beliefs)if(ENEMY_CLAIMS.includes(belief.claim)&&now-belief.observedAt>THREAT_BELIEF_TTL)this.beliefs.delete(key);
  for(const [id,mate] of this.teammates)if(now-mate.observedAt>ALLY_STATUS_TTL)this.teammates.delete(id);
 }
 // Owner-scoped, provenance-labelled view of everything this agent may act on.
 knowledge(now){
  this.pruneKnowledge(now);
  const basis=(source,claim)=>claim.startsWith("possible-")||claim==="explosion-heard"?"heard":source===this.id||source.startsWith("visual-")?"observed":"reported";
  const facts=[...this.beliefs.values()].filter(b=>!b.claim.startsWith("action-")).map(b=>({owner:this.id,subjectId:b.subjectId,claim:b.claim,basis:basis(b.sourceId,b.claim),source:b.sourceId,observedAt:b.observedAt,receivedAt:b.receivedAt,age:Math.max(0,now-b.observedAt),expiresAt:ENEMY_CLAIMS.includes(b.claim)?b.observedAt+THREAT_BELIEF_TTL:b.expiresAt??null,confidence:clamp(b.confidence*(ENEMY_CLAIMS.includes(b.claim)?Math.exp(-Math.max(0,now-b.observedAt)/12):1)),position:b.position}));
  for(const mate of this.teammates.values())facts.push({owner:this.id,subjectId:mate.id,claim:mate.needsHelp?"ally-needs-help":"ally-status",basis:"reported",source:mate.id,observedAt:mate.observedAt,receivedAt:mate.receivedAt,age:Math.max(0,now-mate.observedAt),expiresAt:mate.observedAt+ALLY_STATUS_TTL,confidence:mate.confidence,position:mate.position});
  return immutableSnapshot(facts);
 }
 // Time-bound intentions do not survive a new round; durable lessons do.
 beginEpisode(){
  this.goalCommitment=null;this.activePlan=null;this.failureMemory.clear();this.pendingIntents.clear();this.beliefs.clear();this.teammates.clear();this.memory.entries=[];this.memory.ids.clear();this.decisionHistory=[];this.lastDecision=null;this.lastExplorationAt=-Infinity;this.lastConsequenceIntentId=null;
  for(const [key,lesson] of this.mistakeMemory)this.mistakeMemory.set(key,{...lesson,lastFailedAt:0});
 }
 // Learning from a verified consequence this agent felt itself: being hurt or eliminated.
 recordConsequence({type,now,relatedAgentId=null}){
  if(!["damaged","eliminated","ally-eliminated"].includes(type))throw new RangeError("unsupported consequence: "+type);
  if(!finite(now))throw new TypeError("consequence requires finite time");
  const last=this.decisionHistory.at(-1),supportDecision=type==="ally-eliminated"&&relatedAgentId!=null&&last?.goalId==="support:"+String(relatedAgentId);
  if(!last?.action||(now-last.at>1.5&&!supportDecision)||this.lastConsequenceIntentId===last.intentId||(!DAMAGE_ATTRIBUTABLE_ACTIONS.has(String(last.action).toLowerCase())&&!supportDecision))return null;
  this.lastConsequenceIntentId=last.intentId;
  const reward=type==="eliminated"?-.9:type==="ally-eliminated"?-.75:-.45;
  return this.learnFromFeedback(last.action,reward,"verified-"+type,now,last.learningContext??{});
 }
 belief(subjectId,claim){return this.beliefs.get(String(subjectId)+"|"+String(claim))??null;}
 updateState(patch={}){if(!patch||typeof patch!=="object"||Array.isArray(patch))throw new TypeError("state patch must be an object");const next={...this.dynamicState};for(const k of ["stress","confidence","morale","pressure"])if(own(patch,k)){if(!finite(patch[k]))throw new TypeError(k+" must be finite");next[k]=clamp(patch[k]);}this.dynamicState=next;return Object.freeze({...next});}
 buildWorldModel(now,context={}) {
  const self=context.self??{},position=self.position&&finite(self.position.x)&&finite(self.position.z)?{x:self.position.x,z:self.position.z}:null;
  const healthRatio=finite(self.health)&&finite(self.maxHealth)&&self.maxHealth>0?clamp(self.health/self.maxHealth):1;
  const suppression=finite(self.suppression)?clamp(self.suppression):0;
  const threats=[];
  for(const belief of this.beliefs.values()){
   if(!["enemy-visible","ally-reported-enemy","enemy-last-known","possible-enemy"].includes(belief.claim)||!belief.position)continue;
   const age=Math.max(0,now-belief.observedAt);if(age>THREAT_BELIEF_TTL)continue;const freshness=Math.exp(-age/12),sourceReliability=belief.claim==="ally-reported-enemy" ? (.35+this.social.get(belief.sourceId).trust*.65) : 1,confidence=clamp(belief.confidence*freshness*sourceReliability);
   if(confidence>=.08)threats.push({id:belief.subjectId,position:belief.position,confidence,age,claim:belief.claim});
  }
  threats.sort((a,b)=>b.confidence-a.confidence);
  const seen=new Set(),unique=[];for(const threat of threats)if(!seen.has(threat.id)){seen.add(threat.id);unique.push(threat);}
  const sighted=Array.isArray(context.allies)?context.allies.filter(a=>a&&a.position&&finite(a.position.x)&&finite(a.position.z)).map(a=>({id:String(a.id),position:{x:a.position.x,z:a.position.z},goalId:a.goalId??null,role:a.role??null})): [];
  const byId=new Map(sighted.map(a=>[a.id,{...a,basis:"observed",needsHelp:false,target:null}]));
  for(const mate of this.teammates.values()){
   if(now-mate.observedAt>ALLY_STATUS_TTL||!mate.position)continue;
   const visible=byId.get(mate.id);
   byId.set(mate.id,{id:mate.id,position:visible?.position??{x:mate.position.x,z:mate.position.z},goalId:mate.goalKey?.startsWith("goal:")?mate.goalKey.slice(5):visible?.goalId??null,role:mate.role??visible?.role??null,basis:visible?"observed":"reported",needsHelp:mate.needsHelp,target:mate.target});
  }
  const allies=[...byId.values()];
  return immutableSnapshot({position,healthRatio,suppression,ammo:finite(self.ammo)?Math.max(0,self.ammo):null,threats:unique,allies,bounds:context.bounds??null,visibleThreatIds:Array.isArray(context.visibleThreatIds)?context.visibleThreatIds.map(String):[]});
 }
 inferGoalHypotheses(candidates,world) {
  const groups=new Map();
  for(const candidate of candidates){
   const key=candidate.goalId!=null?"goal:"+String(candidate.goalId):"candidate:"+String(candidate.id??candidate.action);
   const scores=candidate.scores??{},priority=(scores.objective??0)*1.15+(scores.threat??0)*.95+(scores.survival??0)*1.25+(scores.information??0)*.7+(scores.coordination??0)*.45+(scores.role??0)*.25;
   const prior=groups.get(key)??{goalKey:key,goalId:candidate.goalId??null,priority:0,options:0,actions:[]};
   prior.priority=Math.max(prior.priority,priority);prior.options++;if(!prior.actions.includes(candidate.action))prior.actions.push(candidate.action);groups.set(key,prior);
  }
  const inferred=[...groups.values()].map(goal=>{
   const threatRelevant=world.threats.some(t=>goal.goalId!=null&&String(goal.goalId)===t.id);
   return {...goal,priority:goal.priority+(threatRelevant ? .05 : 0),evidenceBacked:threatRelevant,source:"affordance"};
  });
  const survivalPressure=clamp((.78-world.healthRatio)/.78);
  if(survivalPressure>.05)inferred.push({goalKey:"intrinsic:survival",goalId:null,priority:survivalPressure*1.35,options:candidates.filter(c=>["retreat","take-cover","cover","hold"].includes(String(c.action).toLowerCase())).length,actions:["retreat","take-cover","cover","hold"],source:"internal-state",evidenceBacked:false});
  if(world.ammo!=null&&world.ammo<=3)inferred.push({goalKey:"intrinsic:resource-conservation",goalId:null,priority:clamp((4-world.ammo)/4)*.85,options:candidates.filter(c=>["reload","retreat","take-cover"].includes(String(c.action).toLowerCase())).length,actions:["reload","retreat","take-cover"],source:"internal-state",evidenceBacked:false});
  if(world.threats.length)inferred.push({goalKey:"intrinsic:threat-response",goalId:null,priority:Math.max(...world.threats.map(t=>t.confidence))*.72,options:candidates.filter(c=>["engage","suppress","take-cover","retreat","investigate"].includes(String(c.action).toLowerCase())).length,actions:["engage","suppress","take-cover","retreat","investigate"],source:"belief-state",evidenceBacked:true});
  const uncertainThreats=world.threats.filter(t=>t.confidence<.55).length;
  if(uncertainThreats)inferred.push({goalKey:"intrinsic:verify-intelligence",goalId:null,priority:Math.min(.7,uncertainThreats*.16),options:candidates.filter(c=>["investigate","search","scout","patrol"].includes(String(c.action).toLowerCase())).length,actions:["investigate","search","scout","patrol"],source:"belief-state",evidenceBacked:true});
  const ranked=inferred.sort((a,b)=>b.priority-a.priority||(a.goalKey<b.goalKey?-1:a.goalKey>b.goalKey?1:0));
  return immutableSnapshot(ranked.slice(0,12));
 }
 generateCandidates(world,context={}) {
  if(!context.affordances)return[];
  const affordances=context.affordances,generated=[],self=affordances.self??context.self??{},position=world.position;
  const maxTravel=finite(affordances.maxTravelDistance)?Math.max(1,affordances.maxTravelDistance):Math.max(20,Math.hypot(world.bounds?.width??100,world.bounds?.height??100)*.55);
  const exposureAt=target=>{if(!target)return 0;return world.threats.reduce((value,threat)=>Math.max(value,clamp(1-Math.hypot(target.x-threat.position.x,target.z-threat.position.z)/30)*threat.confidence),0);};
  for(const goal of Array.isArray(affordances.goals)?affordances.goals:[]){
   if(!goal||goal.available===false||goal.feasible===false||!goal.position||!finite(goal.position.x)||!finite(goal.position.z))continue;
   // A noise where a teammate reports standing is that teammate, not a lead.
   if(goal.sound&&world.allies.some(ally=>Math.hypot(goal.position.x-ally.position.x,goal.position.z-ally.position.z)<=5))continue;
   const target={x:goal.position.x,z:goal.position.z},distance=position?Math.hypot(target.x-position.x,target.z-position.z):0,interactionRange=finite(goal.interactionRange)?Math.max(0,goal.interactionRange):2,interacting=Boolean(goal.action)&&distance<=interactionRange,action=interacting?String(goal.action):String(goal.moveAction??"move"),kind=String(goal.kind??"objective"),priority=finite(goal.priority)?clamp(goal.priority):kind==="objective" ? .82 : kind==="survival" ? .9 : kind==="investigate" ? .62 : .55,risk=exposureAt(target),allyCrowding=world.allies.filter(ally=>Math.hypot(target.x-ally.position.x,target.z-ally.position.z)<=12).length,crowdingPenalty=goal.coordinationMode==="spread"?Math.min(.9,allyCrowding*.22):0,claimed=goal.coordinationMode==="spread"||goal.sound?world.allies.filter(ally=>ally.id<this.id&&(ally.goalId===String(goal.id)||(goal.sound&&ally.target&&Math.hypot(target.x-ally.target.x,target.z-ally.target.z)<=8))).length:0,route=clamp(1-distance/maxTravel-crowdingPenalty),safe=1-risk;
   const steps=[];if(goal.action){if(distance>interactionRange)steps.push({id:"approach:"+String(goal.id),action:String(goal.moveAction??"move"),target});steps.push({id:"complete:"+String(goal.id),action:String(goal.action),target});}else steps.push({id:"reach:"+String(goal.id),action,target});const coordination=goal.coordinationMode==="spread"?clamp(1-allyCrowding*.18):kind==="defend"?clamp(1-allyCrowding*.32):kind==="objective"?clamp(.45+Math.min(3,allyCrowding)*.16):.45;
   generated.push({id:"brain-goal:"+String(goal.id),action,goalId:String(goal.id),target,plan:{id:"brain-plan:"+String(goal.id),steps},learningContext:{...(affordances.learningContext??{}),task:kind},scores:{objective:priority,threat:safe,survival:safe,information:kind==="investigate" ? .9 : kind==="recon" ? .8 : .25,route,role:.5,coordination,commitment:.55,resources:goal.action? .8:.45},expectedOutcome:{progress:route,risk,informationGain:(kind==="investigate"||kind==="recon") ? .75 : .2,resourceCost:goal.resourceCost??0,confidence:finite(goal.confidence)?clamp(goal.confidence):.8},urgent:Boolean(goal.urgent),criticalObjective:Boolean(goal.criticalObjective),interrupt:Boolean(goal.interrupt),scoreAdjustment:(goal.criticalObjective?1.25:0)-Math.min(1.8,claimed*(goal.sound?.9:1.4)),reasonCodes:["brain-generated-goal","brain-generated-plan","goal-kind:"+kind,...(claimed?["teammate-already-covering"]:[])]});
  }
  if(position&&world.healthRatio>=.35&&!affordances.committedObjective){
   const caller=world.allies.filter(ally=>ally.needsHelp&&ally.basis&&Math.hypot(ally.position.x-position.x,ally.position.z-position.z)<=45).sort((a,b)=>Math.hypot(a.position.x-position.x,a.position.z-position.z)-Math.hypot(b.position.x-position.x,b.position.z-position.z)||(a.id<b.id?-1:1))[0];
   // Only the two best placed teammates answer; the rest keep their own tasks.
   const closer=caller?world.allies.filter(ally=>ally.id!==caller.id&&ally.target&&ally.goalId==="support:"+caller.id&&ally.id<this.id).length:0;
   if(caller&&closer<2){
    const dx=position.x-caller.position.x,dz=position.z-caller.position.z,length=Math.hypot(dx,dz)||1,side=this.id.charCodeAt(this.id.length-1)%2?1:-1,target={x:caller.position.x+dx/length*3-dz/length*3*side,z:caller.position.z+dz/length*3+dx/length*3*side},goalId="support:"+caller.id,distance=Math.hypot(target.x-position.x,target.z-position.z);
    generated.push({id:"brain-support:"+caller.id,action:"team-move",goalId,target,plan:{id:"brain-plan:"+goalId,steps:[{id:"reach:"+goalId,action:"team-move",target}]},scores:{objective:.75,threat:1-exposureAt(target),survival:.6,information:.3,route:clamp(1-distance/maxTravel),role:affordances.learningContext?.role==="support"?1:.6,coordination:1,commitment:.6,resources:.6},expectedOutcome:{progress:clamp(1-distance/maxTravel),risk:exposureAt(target),informationGain:.3,confidence:.8},learningContext:{...(affordances.learningContext??{}),task:"support"},scoreAdjustment:.9,reasonCodes:["brain-generated-support","answering-ally-radio-call"]});
   }
  }
  const weapon=affordances.weapon??{},canEngage=weapon.canEngage!==false,weaponRange=finite(weapon.range)?weapon.range:0;
  for(const threat of world.threats){
   if(!threat.position)continue;
   const visible=world.visibleThreatIds.includes(String(threat.id)),distance=position?Math.hypot(threat.position.x-position.x,threat.position.z-position.z):Infinity;
   if(visible&&canEngage&&world.ammo!==0&&distance<=weaponRange){
    generated.push({id:"brain-engage:"+threat.id,action:"engage",goalId:String(threat.id),target:threat.position,plan:{id:"brain-plan:threat:"+threat.id,steps:[{id:"approach:"+threat.id,action:String(weapon.approachAction??"investigate"),target:threat.position},{id:"engage:"+threat.id,action:"engage",target:threat.position}]},urgent:distance<=weaponRange*.55,interrupt:distance<=weaponRange*.55,scores:{threat:threat.confidence,survival:1-exposureAt(threat.position)*.35,information:.75,resources:world.ammo!=null&&world.ammo<=2?.2:.8,route:clamp(1-distance/Math.max(1,weaponRange)),coordination:world.allies.length ? .7 : .35,commitment:.7},expectedOutcome:{progress:.65,risk:exposureAt(threat.position),informationGain:.4,resourceCost:world.ammo!=null&&world.ammo<=2?.8:.25,confidence:threat.confidence},learningContext:{...(affordances.learningContext??{}),task:"combat"},reasonCodes:["brain-generated-threat-response","direct-evidence-engagement"]});
   }else{
    const approachAction=visible?String(weapon.approachAction??"investigate"):"investigate",threatSteps=approachAction==="investigate"?[{id:"investigate:"+threat.id,action:approachAction,target:threat.position}]:[{id:"approach:"+threat.id,action:approachAction,target:threat.position},{id:"engage:"+threat.id,action:"engage",target:threat.position}];generated.push({id:"brain-investigate:"+threat.id,action:approachAction,goalId:String(threat.id),target:threat.position,plan:{id:"brain-plan:threat:"+threat.id,steps:threatSteps},scores:{threat:threat.confidence*.7,information:visible?.25:.95,survival:1-exposureAt(threat.position),route:clamp(1-distance/maxTravel),role:.5,coordination:.4,commitment:.45},expectedOutcome:{progress:.25,risk:exposureAt(threat.position),informationGain:visible?.1:.85,confidence:threat.confidence},learningContext:{...(affordances.learningContext??{}),task:visible?"combat":"investigate"},reasonCodes:["brain-generated-threat-response",visible?"contact-outside-effective-range":"verify-last-known-contact"]});
   }
  }
  const danger=clamp((1-world.healthRatio)*.8+world.suppression*.45+world.threats.reduce((n,t)=>Math.max(n,exposureAt(t.position)),0)*.35);
  if(danger>.28)for(const safePosition of Array.isArray(affordances.safePositions)?affordances.safePositions:[]){
   if(!safePosition?.position||!finite(safePosition.position.x)||!finite(safePosition.position.z))continue;
   const target={x:safePosition.position.x,z:safePosition.position.z},risk=exposureAt(target),distance=position?Math.hypot(target.x-position.x,target.z-position.z):0;
   const priorityCover=Boolean(safePosition.urgent);generated.push({id:"brain-cover:"+String(safePosition.id??generated.length),action:String(safePosition.action??"take-cover"),goalId:String(safePosition.id??"survival"),target,plan:{id:"brain-plan:cover:"+String(safePosition.id??generated.length),steps:[{id:"reach-cover:"+String(safePosition.id??generated.length),action:String(safePosition.action??"take-cover"),target}]},urgent:priorityCover||danger>.8,scores:{survival:priorityCover?1:clamp(.65+danger*.35),threat:clamp(1-risk+(priorityCover ? .25 : 0)),route:priorityCover?1:clamp(1-distance/maxTravel),objective:priorityCover ? .35 : .25,role:priorityCover ? .7 : .6,coordination:priorityCover ? .85 : .4,commitment:priorityCover ? 1 : .7},expectedOutcome:{progress:.35,risk,informationGain:.1,resourceCost:.05,confidence:.75},learningContext:{...(affordances.learningContext??{}),task:"survival"},reasonCodes:["brain-generated-survival-option","predicted-exposure-reduction"]});
  }
  if(world.ammo===0&&affordances.weapon?.canReload!==false)generated.push({id:"brain-reload",action:"reload",goalId:"resource-recovery",target:position,plan:{id:"brain-plan:resource-recovery",steps:[{id:"reload",action:"reload",target:position}]},scores:{resources:1,survival:.85,objective:.25,route:1,role:.6,coordination:.35,commitment:.7},expectedOutcome:{progress:.2,risk:danger,resourceCost:0,confidence:1},urgent:true,learningContext:{...(affordances.learningContext??{}),task:"resource"},reasonCodes:["brain-generated-resource-recovery"]});
  for(const option of Array.isArray(affordances.ordnanceOptions)?affordances.ordnanceOptions:[]){
   if(!option||typeof option.type!=="string"||!option.target||!finite(option.target.x)||!finite(option.target.z))continue;
   const type=option.type,target={x:option.target.x,z:option.target.z},utility=clamp(finite(option.utility)?option.utility:.5),risk=clamp(finite(option.risk)?option.risk:0);
   generated.push({id:"brain-ordnance:"+type+":"+String(option.goalId??"contact"),action:"throw-grenade",ordnanceType:type,goalId:String(option.goalId??"contact"),target,plan:{id:"brain-plan:ordnance:"+type+":"+String(option.goalId??"contact"),steps:[{id:"throw:"+type,action:"throw-grenade",target}]},urgent:Boolean(option.urgent),interrupt:Boolean(option.interrupt),learningContext:{...(affordances.learningContext??{}),task:"ordnance"},scores:{objective:type==="smoke"?.92:utility,threat:utility,survival:type==="smoke"?.95:1-risk,information:.35,resources:.75,route:.8,coordination:.65,commitment:.6},expectedOutcome:{progress:utility*.6,risk,informationGain:.25,resourceCost:.35,confidence:finite(option.confidence)?clamp(option.confidence):.75},reasonCodes:["brain-generated-ordnance-choice","world-state-utility:"+type]});
  }
  return generated;
 }
 deliberateCandidate(candidate,world,baseScore) {
  const action=String(candidate.action).toLowerCase(),target=candidate.target&&finite(candidate.target.x)&&finite(candidate.target.z)?candidate.target:null;
  const combat=["engage","suppress","attack","fire","throw-grenade"].includes(action),defensive=["retreat","take-cover","cover","hold"].includes(action)||candidate.learningContext?.task==="cover"||candidate.learningContext?.task==="overwatch"||String(candidate.goalId??"").startsWith("cover-fire:"),informational=["investigate","search","scout","patrol"].includes(action);
  let exposure=0,nearestThreat=null;
  if(target)for(const threat of world.threats){
   const distance=Math.hypot(target.x-threat.position.x,target.z-threat.position.z),proximity=clamp(1-distance/30);
   const contribution=proximity*threat.confidence;
   if(contribution>exposure){exposure=contribution;nearestThreat=threat;}
  }
  const healthRisk=(1-world.healthRatio)*1.25+world.suppression*.35,survivalPressure=clamp((.78-world.healthRatio)/.78),uncertainThreats=world.threats.filter(t=>t.confidence<.55).length;
  const threatPenalty=exposure*(.18+healthRisk*.72)*(combat?-.25:defensive?.25:1);
  const nearbySupport=target?world.allies.reduce((n,ally)=>n+(Math.hypot(target.x-ally.position.x,target.z-ally.position.z)<=14?1:0),0):0;
  const supportBonus=combat?Math.min(.24,nearbySupport*.08):0;
  const isolationPenalty=combat&&nearbySupport===0&&world.healthRatio<.55?.18:0;
  const ammoPenalty=combat&&world.ammo!=null&&world.ammo<=2?.22:0;
  const distancePenalty=target&&world.position&&world.bounds?clamp(Math.hypot(target.x-world.position.x,target.z-world.position.z)/Math.max(1,Math.hypot(world.bounds.width,world.bounds.height)))*.16:0;
  const expected=candidate.expectedOutcome??candidate.prediction??{};
  const progress=finite(expected.progress)?clamp(expected.progress):0;
  const informationGain=finite(expected.informationGain)?clamp(expected.informationGain):0;
  const predictedRisk=finite(expected.risk)?clamp(expected.risk):0;
  const resourceCost=finite(expected.resourceCost)?clamp(expected.resourceCost):0;
  const uncertainty=finite(expected.confidence)?1-clamp(expected.confidence):0;
  const predictionValue=progress*.3+informationGain*.2-predictedRisk*.45-resourceCost*.2-uncertainty*.08;
  const defensiveValue=defensive?exposure*(.12+healthRisk*.18):0;
  const survivalGoalBias=defensive?survivalPressure*.65:combat?-survivalPressure*.25:0,informationGoalBias=informational?Math.min(.18,uncertainThreats*.06):0;
  const cognitiveAdjustment=supportBonus+defensiveValue+survivalGoalBias+informationGoalBias-threatPenalty-isolationPenalty-ammoPenalty-distancePenalty+predictionValue;
  return Object.freeze({score:baseScore+cognitiveAdjustment,cognitiveAdjustment,threatExposure:exposure,nearestThreatId:nearestThreat?.id??null,nearbySupport,reasonCodes:Object.freeze([
   ...(exposure>=.35&& !combat?["world-model-threat-exposure"]:[]),
   ...(combat&&nearbySupport>0?["deliberated-team-support"]:[]),
   ...(combat&&nearbySupport===0&&world.healthRatio<.55?["deliberated-isolation-risk"]:[]),
   ...(ammoPenalty>0?["deliberated-low-ammunition"]:[]),
   ...(predictionValue!==0?["predicted-outcome-evaluated"]:[])
  ])});
 }
 decide({now,candidates,teamProposal=null,cognitiveContext={}}={}){if(!finite(now)||now<0)throw new TypeError("decision time must be finite and non-negative");if(!Array.isArray(candidates))throw new TypeError("candidates must be an array");if(!cognitiveContext||typeof cognitiveContext!=="object"||Array.isArray(cognitiveContext))throw new TypeError("cognitiveContext must be an object");
  const goalKeyOf=c=>c.goalId!=null?"goal:"+String(c.goalId):"candidate:"+String(c.id??c.action);
  for(const [key,entry] of this.failureMemory)if(now-entry.lastFailedAt>this.config.decision.failureMemoryMs)this.failureMemory.delete(key);
   for(const [key,entry] of this.mistakeMemory)if(now-entry.lastFailedAt>this.config.decision.failureMemoryMs)this.mistakeMemory.delete(key);
  const cognitiveWorld=this.buildWorldModel(now,cognitiveContext),generatedCandidates=this.generateCandidates(cognitiveWorld,cognitiveContext),decisionCandidates=[...generatedCandidates,...candidates],goalHypotheses=this.inferGoalHypotheses(decisionCandidates.filter(c=>c&&c.feasible!==false&&c.safetyVeto!==true),cognitiveWorld),goalByKey=new Map(goalHypotheses.map(goal=>[goal.goalKey,goal]));
  const feasible=decisionCandidates.filter(c=>{if(!c||typeof c.action!=="string"||!c.action)throw new TypeError("each candidate requires an action");return c.feasible!==false&&c.safetyVeto!==true;}).map(candidate=>{const learningContext={...(candidate.learningContext??{}),...this.learningFeatures(cognitiveWorld,candidate)},goalKey=goalKeyOf(candidate),failure=this.failureMemory.get(candidate.action+"|"+goalKey),age=failure?Math.max(0,now-failure.lastFailedAt):Infinity,penalty=failure?Math.min(this.config.decision.maxFailurePenalty,failure.count*this.config.decision.failurePenalty)*Math.max(0,1-age/this.config.decision.failureMemoryMs):0,lesson=this.mistakeMemory.get(learningContextKey(candidate.action,learningContext)),lessonAge=lesson?Math.max(0,now-lesson.lastFailedAt):Infinity,lessonPenalty=lesson&&lesson.count>=2&&!candidate.urgent&&!candidate.interrupt?Math.min(.9,(lesson.count-1)*.18)*Math.max(0,1-lessonAge/this.config.decision.failureMemoryMs):0;const goal=goalByKey.get(goalKey),strategicGoalAdjustment=(goal?.evidenceBacked ? .05 : 0)+Math.min(.06,Math.max(0,(goal?.options??1)-1)*.03),baseScore=scoreCandidate(candidate,this.config.decision.weights)+this.learningBias(candidate.action,learningContext)-penalty-lessonPenalty+strategicGoalAdjustment+(candidate.scoreAdjustment??0),deliberation=this.deliberateCandidate(candidate,cognitiveWorld,baseScore);return{candidate,learningContext,goalKey,failurePenalty:penalty,lessonPenalty,score:deliberation.score,deliberation};}).filter(x=>x.score>=this.config.decision.minimumCandidateScore).sort((a,b)=>b.score-a.score||(String(a.candidate.id??a.candidate.action)<String(b.candidate.id??b.candidate.action)?-1:String(a.candidate.id??a.candidate.action)>String(b.candidate.id??b.candidate.action)?1:0));
  if(!feasible.length){this.lastDecision=Object.freeze({status:"no-feasible-action",agentId:this.id,at:now});return this.lastDecision;}
  const worldModel=cognitiveWorld;
  const cutoff=now-this.config.pending.ttlMs;
  for(const [id,pending] of this.pendingIntents)if(pending.createdAt+this.config.pending.ttlMs<=now)this.pendingIntents.delete(id);
  if(this.pendingIntents.size>=this.config.pending.maxIntents){this.lastDecision=Object.freeze({status:"intent-capacity-reached",agentId:this.id,at:now});return this.lastDecision;}
  const best=feasible[0];
  const committed=this.goalCommitment&&this.goalCommitment.until>now?feasible.find(x=>x.goalKey===this.goalCommitment.goalKey):null;
  const urgent=x=>Boolean(x?.candidate.interrupt||x?.candidate.urgent);
  const criticalObjective=feasible.filter(x=>x.candidate.criticalObjective===true).sort((a,b)=>b.score-a.score)[0]??null;
  const urgentChoice=feasible.filter(urgent).filter(x=>!criticalObjective||x.candidate.interrupt===true).sort((a,b)=>b.score-a.score)[0];
  const interrupt=urgentChoice&&urgentChoice.score>=best.score-this.config.decision.switchMargin?urgentChoice:null;
  const held=committed&&committed.failurePenalty<this.config.decision.failurePenalty*.95&&!interrupt&&!criticalObjective&&best.score<committed.score+this.config.decision.switchMargin?committed:null;
  const hasActiveCommitment=Boolean(this.goalCommitment&&this.goalCommitment.until>now),explorationPool=feasible.filter(x=>!urgent(x)&&(hasActiveCommitment?x.goalKey!==this.goalCommitment.goalKey:x!==best)&&best.score-x.score<=this.config.learning.explorationScoreWindow);
  const exploration=!criticalObjective&&!interrupt&&this.learning.samples<this.config.learning.explorationMinSamples&&now-this.lastExplorationAt>=2.5&&explorationPool.length>0&&this.random.next()<this.config.learning.explorationRate?explorationPool[this.random.integer(explorationPool.length)]:null;
  const preferred=interrupt??criticalObjective??exploration??held??best;
  let teamResponse="independent",proposalScore=null,requested=null;
  if(teamProposal&&teamProposal.senderId!=null){
   if(teamProposal[VERIFIED_TEAM_PROPOSAL]!==true||teamProposal.team!==this.team)teamResponse="decline";
   else{const sender=String(teamProposal.senderId),s=this.social.get(sender),competence=this.social.competence(sender,teamProposal.task||"general");proposalScore=s.trust*.35+s.authority*.25+competence*.2+s.willingness*.2;
    requested=feasible.find(x=>(teamProposal.action&&x.candidate.action===teamProposal.action)||(teamProposal.goalId&&x.candidate.goalId===teamProposal.goalId));
    if(requested&&proposalScore>=this.config.decision.teamProposalThreshold)teamResponse="follow";else if(proposalScore>=this.config.decision.teamProposalThreshold)teamResponse="adapt";else teamResponse="decline";
   }
  }
  const selected=teamResponse==="follow"?(requested||preferred):preferred,selectedGoal=goalByKey.get(selected.goalKey);if(exploration&&selected===exploration)this.lastExplorationAt=now;const intentId=this.id+":"+(++this.sequence);
  const goalKey=selected.goalKey,previousGoal=this.goalCommitment?.goalKey??null,switched=previousGoal!==goalKey;
  if(switched||!this.goalCommitment)this.goalCommitment={goalKey,action:selected.candidate.action,score:selected.score,since:now,until:now+this.config.decision.commitmentMs,target:selected.candidate.target??null};
  else this.goalCommitment={...this.goalCommitment,action:selected.candidate.action,score:selected.score,until:now+this.config.decision.commitmentMs,target:selected.candidate.target??this.goalCommitment.target};
  const suppliedPlan=selected.candidate.plan;
  if(suppliedPlan!=null){if(!suppliedPlan||typeof suppliedPlan!=="object"||!Array.isArray(suppliedPlan.steps)||!suppliedPlan.steps.length)throw new TypeError("candidate plan requires non-empty steps");this.activePlan={id:String(suppliedPlan.id??goalKey),goalKey,steps:immutableSnapshot(suppliedPlan.steps),startedAt:this.activePlan?.goalKey===goalKey?this.activePlan.startedAt:now,currentStep:Math.min(this.activePlan?.goalKey===goalKey?this.activePlan.currentStep??0:0,Math.max(0,suppliedPlan.steps.length-1))};}
  else if(switched)this.activePlan=null;
  const intent=Object.freeze({schema:INTENT_SCHEMA,intentId,agentId:this.id,team:this.team,action:selected.candidate.action,ordnanceType:selected.candidate.ordnanceType??null,target:immutableSnapshot(selected.candidate.target??null),goalId:selected.candidate.goalId??null,goalKey,createdAt:now,decisionScore:selected.score,learningAdjustment:this.learningBias(selected.candidate.action,selected.learningContext),learningContext:immutableSnapshot(selected.learningContext),learningExploration:Boolean(exploration),failurePenalty:selected.failurePenalty,lessonPenalty:selected.lessonPenalty,cognitiveAdjustment:selected.deliberation.cognitiveAdjustment,threatExposure:selected.deliberation.threatExposure,nearbySupport:selected.deliberation.nearbySupport,goalHypotheses,worldModel:Object.freeze({knownThreats:worldModel.threats.length,visibleThreats:worldModel.visibleThreatIds.length,healthRatio:worldModel.healthRatio}),commitment:Object.freeze({held:Boolean(held),since:this.goalCommitment.since,until:this.goalCommitment.until}),plan:this.activePlan?immutableSnapshot(this.activePlan):null,teamResponse,proposalScore,reasonCodes:Object.freeze(["highest-feasible-utility",...(interrupt?["urgent-tactical-interrupt"]:[]),...(held?["goal-commitment-held"]:[]),...(switched?["strategic-goal-selected"]:[]),...(exploration?["learning-exploration"]:[]),...(feasible.some(item=>item.lessonPenalty>0)?["learned-from-repeated-failure"]:[]),...selected.deliberation.reasonCodes,...(selectedGoal?.evidenceBacked?["evidence-backed-strategic-goal"]:[]),...(feasible.some(item=>item.deliberation.threatExposure>=.35)?["world-model-threat-exposure"]:[]),...(worldModel.healthRatio<.35?["self-preservation-priority"]:[]),...(worldModel.ammo!=null&&worldModel.ammo<=2?["low-ammunition-conservation"]:[]),...(teamResponse==="follow"?["team-proposal-accepted"]:[]),...(teamResponse==="adapt"?["team-proposal-adapted"]:[]),...(teamResponse==="decline"?["team-proposal-declined"]:[]),...(selected.candidate.reasonCodes||[])])});
  this.pendingIntents.set(intentId,{...intent,goalKey});this.decisionHistory.push({at:now,intentId,goalId:intent.goalId??null,goalKey,action:intent.action,score:intent.decisionScore,learningContext:intent.learningContext});if(this.decisionHistory.length>64)this.decisionHistory.shift();this.lastDecision=intent;return intent;}
 discardIntent(intentId){return this.pendingIntents.delete(requireId(intentId,"intentId"));}
 recordOutcome(intentId,outcome,now){
  const id=requireId(intentId,"intentId");
  if(!finite(now)||now<0)throw new TypeError("outcome time must be finite and non-negative");
  const intent=this.pendingIntents.get(id);if(!intent)return{accepted:false,reason:"unknown-or-already-resolved-intent"};
  if(now<intent.createdAt)throw new TypeError("outcome time precedes intent creation");
  if(now>=intent.createdAt+this.config.pending.ttlMs){this.pendingIntents.delete(id);return{accepted:false,reason:"intent-expired"};}
  if(!outcome||typeof outcome.success!=="boolean")throw new TypeError("outcome requires boolean success");
  if(outcome.learningReward!=null&&(!finite(outcome.learningReward)||outcome.learningReward< -1||outcome.learningReward>1))throw new RangeError("learning reward must be in [-1, 1]");
  const actualResult=immutableSnapshot(outcome.actualResult??null);
  const navigationOnly=isNavigationOnlyAction(intent.action);
  const learning=outcome.learningReward==null||navigationOnly?null:this.learnFromFeedback(intent.action,outcome.learningReward,outcome.learningSource??"adapter-outcome",now,intent.learningContext??{});
  const failureKey=intent.action+"|"+(intent.goalKey??(intent.goalId!=null?"goal:"+intent.goalId:"candidate:"+intent.action));
  const lessonKey=learningContextKey(intent.action,intent.learningContext??{}),lesson=this.mistakeMemory.get(lessonKey);
  if(!outcome.success){const reason=outcome.failureReason==null?"unspecified":String(outcome.failureReason),prior=this.failureMemory.get(failureKey)??{count:0,lastFailedAt:now,lastReason:null};this.failureMemory.set(failureKey,{count:Math.min(8,prior.count+1),lastFailedAt:now,lastReason:reason});this.mistakeMemory.set(lessonKey,{count:Math.min(16,(lesson?.count??0)+1),lastFailedAt:now,lastReason:reason,lastGoalKey:intent.goalKey??null});if(this.mistakeMemory.size>64){const oldest=[...this.mistakeMemory.entries()].sort((a,b)=>a[1].lastFailedAt-b[1].lastFailedAt)[0];if(oldest)this.mistakeMemory.delete(oldest[0]);}}if(!outcome.success&&this.activePlan?.goalKey===intent.goalKey)this.activePlan=null;if(!outcome.success&&this.goalCommitment?.goalKey===intent.goalKey)this.goalCommitment={...this.goalCommitment,until:now};
  else {const prior=this.failureMemory.get(failureKey);if(prior){if(prior.count<=1)this.failureMemory.delete(failureKey);else this.failureMemory.set(failureKey,{...prior,count:prior.count-1});}if(lesson){if(lesson.count<=1)this.mistakeMemory.delete(lessonKey);else this.mistakeMemory.set(lessonKey,{...lesson,count:lesson.count-1});}}
  if(this.activePlan&&intent.goalKey===this.activePlan.goalKey){const currentStep=this.activePlan.currentStep??0,stepIndex=this.activePlan.steps.findIndex((step,index)=>index>=currentStep&&step?.action===intent.action),movementActions=["move","team-move","approach","reposition","investigate","patrol","flank","retreat","take-cover"],completed=actualResult?.planStepCompleted===true||actualResult?.reached===true||(outcome.success&&stepIndex>=0&&!movementActions.includes(intent.action));if(completed)this.activePlan={...this.activePlan,currentStep:Math.min(this.activePlan.steps.length-1,Math.max(currentStep,(stepIndex>=0?stepIndex:currentStep)+1))};}
  const event=Object.freeze({kind:"action-outcome",intentId:id,agentId:this.id,action:intent.action,goalKey:intent.goalKey??null,success:outcome.success,failureReason:outcome.failureReason==null?null:String(outcome.failureReason),completedAt:now,actualResult,learning,learningSuppressedReason:navigationOnly?"navigation-skill-not-cognitive":null});
  this.ingestEvidence({evidenceId:"outcome:"+id,kind:"action-outcome",sourceId:"game-adapter",observerId:this.id,observedAt:now,receivedAt:now,confidence:1,claim:outcome.success?"action-succeeded":"action-failed",subjectId:this.id,tags:[intent.action,...(outcome.failureReason?[String(outcome.failureReason)]:[])]},now);
  this.pendingIntents.delete(id);return{accepted:true,event,learning};
 }
}

export class CommunicationBus{
 constructor({seed=1,maxQueue=512}={}){if(!Number.isInteger(maxQueue)||maxQueue<1)throw new RangeError("maxQueue must be positive");this.random=new DeterministicRandom(seed);this.maxQueue=maxQueue;this.queue=[];this.sequence=0;}
 send({senderId,recipientIds,payload,sentAt,latencyMs=0,lossProbability=0,ttlMs=15000,parentEvidenceId=null}){requireId(senderId,"senderId");if(!Array.isArray(recipientIds)||!recipientIds.length)throw new TypeError("recipientIds must be non-empty");const recipients=recipientIds.map(id=>requireId(id,"recipient id"));if(!finite(sentAt)||!finite(latencyMs)||latencyMs<0||!finite(ttlMs)||ttlMs<0)throw new RangeError("invalid message timing");if(!finite(lossProbability)||lossProbability<0||lossProbability>1)throw new RangeError("lossProbability must be in [0, 1]");if(this.queue.length>=this.maxQueue)return{accepted:false,reason:"queue-full"};
  const id="msg:"+(++this.sequence),safePayload=immutableSnapshot(payload),m=Object.freeze({messageId:id,originalMessageId:parentEvidenceId||id,senderId:String(senderId),recipientIds:Object.freeze([...new Set(recipients)]),payload:safePayload,sentAt,deliverAt:sentAt+latencyMs,expiresAt:sentAt+latencyMs+ttlMs,dropped:this.random.next()<lossProbability,relayChain:Object.freeze(parentEvidenceId?[String(senderId)]:[])});this.queue.push(m);return{accepted:true,messageId:id};}
 deliver(now,recipientId=null){if(!finite(now))throw new TypeError("delivery time must be finite");const recipient=recipientId==null?null:String(recipientId),delivered=[],remaining=[];
  for(const m of this.queue){if(m.expiresAt<=now)continue;if(m.deliverAt>now||m.dropped||(recipient&&!m.recipientIds.includes(recipient))){remaining.push(m);continue;}for(const id of recipient?[recipient]:m.recipientIds)delivered.push(Object.freeze({messageId:m.messageId,originalMessageId:m.originalMessageId,senderId:m.senderId,recipientId:id,payload:m.payload,sentAt:m.sentAt,receivedAt:now,expiresAt:m.expiresAt,relayChain:m.relayChain}));if(recipient){const left=m.recipientIds.filter(id=>id!==recipient);if(left.length)remaining.push(Object.freeze({...m,recipientIds:Object.freeze(left)}));}}
  this.queue=remaining;return delivered;}
}

export function resolveTraversalFailure({failureCount=0,attemptedAction="walk",attemptedApproach=null,attemptedTrajectory=null,changedRetry=null,alternateTraversal=null,detour=null,maxRetries=1}={}){if(!Number.isInteger(failureCount)||failureCount<0||!Number.isInteger(maxRetries)||maxRetries<0)throw new RangeError("failureCount and maxRetries must be non-negative integers");const differentAction=o=>o&&typeof o.action==="string"&&o.action!==attemptedAction;const changedApproach=changedRetry&&typeof changedRetry.action==="string"&&((changedRetry.action!==attemptedAction)||(changedRetry.approach!=null&&changedRetry.approach!==attemptedApproach)||(changedRetry.trajectoryId!=null&&changedRetry.trajectoryId!==attemptedTrajectory));
 if(failureCount<maxRetries&&changedApproach)return Object.freeze({...changedRetry,status:"retry",reason:"changed-approach"});if(differentAction(alternateTraversal))return Object.freeze({...alternateTraversal,status:"alternate-traversal",reason:"different-traversal-action"});if(differentAction(detour))return Object.freeze({...detour,status:"detour",reason:"alternate-route"});return Object.freeze({status:"blocked",action:"replan",reason:"no-recovery-option"});}

export class GameBrainRuntime{
 constructor({seed=1,config={},learningState=null}={}){this.seed=seed;this.config=mergeConfig(config);this.agents=new Map();this.communication=new CommunicationBus({seed,maxQueue:this.config.communication.maxQueue});this.learningState=normalizeRuntimeLearningState(learningState);this.learningProfiles=Object.fromEntries(Object.entries(this.learningState?.agents??{}).map(([id,state])=>[id,persistentAgentLearningState(state)]));this.sharedLearningProfiles=new Map();}
 registerAgent({id,team,seed=this.seed,learningId=id,legacyLearningId=null}){const key=requireId(id,"agent id");if(this.agents.has(key)){const existing=this.agents.get(key);if(existing.team!==requireId(team,"team"))throw new Error("agent is already registered with a different team");return existing;}const profileId=requireId(learningId,"learning profile id"),legacyKey=legacyLearningId==null?null:String(legacyLearningId);let shared=this.sharedLearningProfiles.get(profileId);const legacyState=legacyKey&&legacyKey!==profileId?this.learningProfiles[legacyKey]:null;if(!shared){const source=this.learningProfiles[profileId]??legacyState??null;const brain=new AgentBrain({id:key,team,seed,config:this.config,learningState:source,learningId:profileId});shared={learning:brain.learning,mistakeMemory:brain.mistakeMemory};this.sharedLearningProfiles.set(profileId,shared);/* Keep the legacy team/role profile as a bootstrap source: each individual agent receives its own copy. */this.agents.set(key,brain);return brain;}if(legacyState){const incoming=normalizeAgentLearningState(legacyState);for(const [action,item] of incoming.actions){const prior=shared.learning.actions.get(action);if(!prior)shared.learning.actions.set(action,{...item});else{const total=prior.samples+item.samples;shared.learning.actions.set(action,{value:(prior.value*prior.samples+item.value*item.samples)/total,samples:total,lastReward:item.lastUpdatedAt>=prior.lastUpdatedAt?item.lastReward:prior.lastReward,lastUpdatedAt:Math.max(prior.lastUpdatedAt??0,item.lastUpdatedAt??0)});}}shared.learning.samples+=incoming.samples;for(const [key,item] of incoming.lessons){const prior=shared.mistakeMemory.get(key);shared.mistakeMemory.set(key,prior?{...item,count:Math.min(16,prior.count+item.count),lastFailedAt:Math.max(prior.lastFailedAt,item.lastFailedAt)}:{...item});}}const brain=new AgentBrain({id:key,team,seed,config:this.config,learningId:profileId});brain.learning=shared.learning;brain.mistakeMemory=shared.mistakeMemory;this.agents.set(key,brain);return brain;}
 removeAgent(id){return this.agents.delete(String(id));}
 getAgent(id){return this.agents.get(String(id))??null;}
 ingest(agentId,evidence,now){const brain=this.getAgent(agentId);return brain?brain.ingestEvidence(evidence,now):{accepted:false,reason:"unknown-agent"};}
 decide(agentId,input){const brain=this.getAgent(agentId);if(!brain)throw new RangeError("unknown agent: "+agentId);
  const proposal=input?.teamProposal;
  if(proposal){const sender=this.getAgent(proposal.senderId);if(!sender||sender.team!==brain.team)return brain.decide({...input,teamProposal:{...proposal,team:"__unverified__"}});const verified={...proposal,team:sender.team};Object.defineProperty(verified,VERIFIED_TEAM_PROPOSAL,{value:true});return brain.decide({...input,teamProposal:verified});}
  return brain.decide(input);}
 recordOutcome(agentId,intentId,outcome,now){const brain=this.getAgent(agentId);return brain?brain.recordOutcome(intentId,outcome,now):{accepted:false,reason:"unknown-agent"};}
 discardIntent(agentId,intentId){const brain=this.getAgent(agentId);return brain?brain.discardIntent(intentId):false;}
 learnFromFeedback(agentId,action,reward,source="world-outcome",now=0,context={}){const brain=this.getAgent(agentId);return brain?brain.learnFromFeedback(action,reward,source,now,context):{accepted:false,reason:"unknown-agent"};}
 exportLearningState(){const agents={...this.learningProfiles},written=new Set();for(const brain of this.agents.values()){const profileId=brain.learningId;if(written.has(profileId))continue;written.add(profileId);if(brain.learning.samples>0||brain.mistakeMemory.size>0)agents[profileId]=brain.exportLearningState();}return immutableSnapshot({schema:LEARNING_SCHEMA,agents});}
 learningSummary(){const profiles={...this.learningProfiles},written=new Set();for(const brain of this.agents.values()){const profileId=brain.learningId;if(written.has(profileId))continue;written.add(profileId);if(brain.learning.samples>0||brain.mistakeMemory.size>0)profiles[profileId]=brain.exportLearningState();}let samples=0,actions=0,agents=0,mistakes=0;for(const [profileId,profile] of Object.entries(profiles)){if(profileId.startsWith("team:"))continue;if(profile?.samples||Object.keys(profile?.decisionMemory?.lessons??{}).length){agents++;samples+=profile.samples??0;actions+=Object.keys(profile.actions??{}).length;mistakes+=Object.values(profile.decisionMemory?.lessons??{}).reduce((sum,item)=>sum+item.count,0);}}return Object.freeze({samples,agents,actions,mistakes,schema:LEARNING_SCHEMA});}
}
