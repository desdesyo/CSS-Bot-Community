import { GameBrainRuntime, createEvidenceRecord } from "./world-intelligence-core.mjs?v=20261231-useful-learning-r1";
import { TeamTacticalCoordinator } from "./world-intelligence-tactical-round.mjs?v=20261231-local-contact-r2";

const clamp=(value,min=0,max=1)=>Math.max(min,Math.min(max,value));
const botAgentId=bot=>"bot-"+String(bot.id);
const targetId=target=>target.kind==="player"?"player":botAgentId(target.bot);

export class WorldIntelligenceGameAdapter {
  constructor({seed=20261230,reportLatency=.18,reportTtl=2.4,learningState=null}={}) {
    if(!Number.isFinite(reportLatency)||reportLatency<0||!Number.isFinite(reportTtl)||reportTtl<=0)throw new RangeError("game adapter communication timing is invalid");
    this.seed=seed;this.reportLatency=reportLatency;this.reportTtl=reportTtl;this.learningState=learningState;this.reset();
  }
  reset({learningState}={}) {
    const preserved=learningState===undefined?(this.runtime?.exportLearningState?.()??this.learningState??null):learningState;
    this.learningState=preserved;this.runtime=new GameBrainRuntime({seed:this.seed,learningState:preserved});
    this.teamCoordinators=new Map();
    this.bots=new Map();this.lastObserved=new Map();this.lastShared=new Map();this.pendingOutcomes=new Map();this.evidenceSequence=0;this.lastFrameTime=-Infinity;
  }
  syncBots(bots=[]) {
    for(const bot of bots) {
      const id=botAgentId(bot);
      this.bots.set(id,bot);
      if(!this.runtime.getAgent(id))this.runtime.registerAgent({id,team:bot.team,learningId:"team:"+String(bot.team)+":role:"+String(bot.role??"general"),legacyLearningId:id});
    }
  }
  exportLearningState(){this.learningState=this.runtime.exportLearningState();return this.learningState;}
  learningSummary(){return this.runtime.learningSummary();}
  beginFrame(bots=[],now=0) {
    if(!Number.isFinite(now)||now<this.lastFrameTime)throw new RangeError("game adapter time must be monotonic");
    this.lastFrameTime=now;this.syncBots(bots);this.settlePendingOutcomes(bots,now);
    for(const [team,coordinator] of this.teamCoordinators)coordinator.electLeaders(bots.filter(bot=>bot.alive&&bot.team===team).map(bot=>({id:botAgentId(bot),team:bot.team,role:bot.role,alive:bot.alive})),now);
    const delivered=this.runtime.communication.deliver(now);
    for(const message of delivered) {
      const payload=message.payload,recipient=this.bots.get(message.recipientId);
      const accepted=this.runtime.ingest(message.recipientId,createEvidenceRecord({
        evidenceId:"game-relay:"+message.messageId+":"+message.recipientId,
        kind:"visual-contact",observerId:message.recipientId,recipientId:message.recipientId,
        sourceId:message.senderId,observedAt:payload.observedAt,receivedAt:now,
        confidence:payload.confidence,subjectId:payload.subjectId,claim:"ally-reported-enemy",
        position:payload.position,parentEvidenceId:message.originalMessageId,
        relayChain:[message.senderId],expiresAt:message.expiresAt
      }),now);
      if(accepted.accepted&&recipient) {
        recipient.lastThreatPosition={x:payload.position.x,y:0,z:payload.position.z};
        recipient.lastThreatAt=now*1000;recipient.lastThreatId=payload.subjectId;
        recipient.lastThreatSourceId=message.senderId;
      }
    }
    return {delivered:delivered.length};
  }
  settlePendingOutcomes(bots,now) {
    for(const [agentId,pending] of this.pendingOutcomes){
      const bot=this.bots.get(agentId),elapsed=now-pending.startedAt;
      if(!bot||elapsed<.45)continue;
      const position=bot.root?.position??bot.position??{x:0,z:0},target=pending.targetRef;
      const targetPosition=target?.root?.position??pending.targetPositionRef??null;
      const distanceNow=targetPosition?Math.hypot(position.x-targetPosition.x,position.z-targetPosition.z):null;
      const goalDistanceNow=pending.intentTarget?Math.hypot(position.x-pending.intentTarget.x,position.z-pending.intentTarget.z):null;
      const progress=pending.startGoalDistance!=null&&goalDistanceNow!=null?pending.startGoalDistance-goalDistanceNow:pending.startDistance!=null&&distanceNow!=null?pending.startDistance-distanceNow:0;
      const damageDealt=target&&Number.isFinite(pending.targetHealth)&&Number.isFinite(target.health)?Math.max(0,pending.targetHealth-target.health):target&&!target.alive?100:0;
      const damageTaken=Number.isFinite(pending.startHealth)&&Number.isFinite(bot.health)?Math.max(0,pending.startHealth-bot.health):0;
      const ammoSpent=Number.isFinite(pending.startAmmo)&&Number.isFinite(bot.ammo)?Math.max(0,pending.startAmmo-bot.ammo):0,ammoGained=Number.isFinite(pending.startAmmo)&&Number.isFinite(bot.ammo)?Math.max(0,bot.ammo-pending.startAmmo):0;
      let reward=null,reason="no-measurable-effect";
      if(damageDealt>0&&ammoSpent>0){reward=clamp(.45+damageDealt/100,0,1);reason="measured-damage-dealt";}
      else if(damageTaken>0){reward=-.65;reason="verified-damage-during-decision-window";}
      else if(pending.action==="reload"&&ammoGained>0){reward=.2;reason="verified-ammunition-recovery";}
      else if(pending.action==="engage"&&ammoSpent>0){reward=-.18;reason="ammunition-spent-without-hit";}
      else if(pending.action==="engage"&&elapsed>=1.2){reward=-.3;reason="verified-unproductive-engagement-window";}
      // Distance travelled and ordinary route progress are navigation telemetry, not intelligence feedback.
      // Damage received remains a valid negative tactical signal, including when caused by a risky move.
      if(reward==null&&elapsed<1.2)continue;
      this.runtime.recordOutcome(agentId,pending.intentId,{success:reward==null||reward>=0,failureReason:reward!=null&&reward<0?reason:undefined,
        ...(reward==null?{}:{learningReward:reward,learningSource:"measured-live-game-outcome"}),
        actualResult:{elapsed,progress:+progress.toFixed(3),damageDealt,damageTaken,ammoSpent,reason}},now);
      this.pendingOutcomes.delete(agentId);
    }
  }
  observeVisibleContacts(bot,visibleTargets,bots,now) {
    const observerId=botAgentId(bot);
    for(const target of visibleTargets) {
      const subjectId=targetId(target),position={x:target.position.x,z:target.position.z},key=observerId+":"+subjectId;
      const lastObserved=this.lastObserved.get(key)??-Infinity;
      if(now-lastObserved>=.55) {
        this.runtime.ingest(observerId,createEvidenceRecord({
          evidenceId:"game-visual:"+(++this.evidenceSequence),kind:"visual-contact",
          observerId,sourceId:observerId,observedAt:now,receivedAt:now,confidence:1,
          subjectId,claim:"enemy-visible",position
        }),now);
        this.lastObserved.set(key,now);
      }
      const lastShared=this.lastShared.get(key)??-Infinity;
      const recipients=bots.filter(ally=>ally.alive&&ally.team===bot.team&&ally.id!==bot.id).map(botAgentId);
      if(recipients.length&&now-lastShared>=1.1) {
        const sent=this.runtime.communication.send({
          senderId:observerId,recipientIds:recipients,sentAt:now,latencyMs:this.reportLatency,
          ttlMs:this.reportTtl,payload:{kind:"visual-contact",subjectId,position,observedAt:now,confidence:.82}
        });
        if(sent.accepted)this.lastShared.set(key,now);
      }
    }
  }
  cognitiveContext(bot,bots,now,visibleThreatIds=[],{coverPlan=null,combatPlan=null,chosen=null}={}) {
    const selfPosition=bot.root?.position??bot.position??{x:0,z:0},activeWeapon=String(bot.activeWeapon??bot.weaponType??"rifle"),perceptionRadius=Number.isFinite(bot.communicationRange)?bot.communicationRange:Number.isFinite(bot.sightRadius)?bot.sightRadius:24;
    const weaponRange=Number.isFinite(bot.weaponRange)?bot.weaponRange:Number.isFinite(bot.currentWeapon?.range)?bot.currentWeapon.range:activeWeapon==="knife"?3.2:activeWeapon==="pistol"?22:36;
    const goals=[];
    if(chosen?.kind==="suppression")goals.push({id:String(chosen.threatId??"reported-threat"),kind:"threat-response",position:{x:chosen.position.x,z:chosen.position.z},action:"suppress",moveAction:"suppress",interactionRange:9999,priority:.96,urgent:true});
    else if(combatPlan?.goal&&["approach","reposition"].includes(combatPlan.mode))goals.push({id:"combat-position:"+String(chosen?targetId(chosen):"contact"),kind:"combat-position",position:{x:combatPlan.goal.x,z:combatPlan.goal.z},moveAction:combatPlan.mode,priority:combatPlan.mode==="approach" ? .94 : .88});
    const safePositions=coverPlan?[{id:String(coverPlan.id??"cover"),position:{x:coverPlan.x,z:coverPlan.z},action:"take-cover",urgent:true}]:[];
    return {self:{position:{x:selfPosition.x,z:selfPosition.z},health:bot.health,maxHealth:bot.maxHealth,ammo:bot.ammo,suppression:bot.suppression},
      allies:bots.filter(ally=>{const p=ally.root?.position??ally.position??{x:0,z:0};return ally.alive&&ally.team===bot.team&&ally.id!==bot.id&&Math.hypot(selfPosition.x-p.x,selfPosition.z-p.z)<=perceptionRadius;}).map(ally=>{const p=ally.root?.position??ally.position??{x:0,z:0};return{id:botAgentId(ally),position:{x:p.x,z:p.z},role:ally.role??null};}),
      visibleThreatIds,affordances:{goals,safePositions,weapon:{canEngage:true,range:weaponRange,approachAction:"approach",magazine:bot.magazine,canReload:Number.isFinite(bot.ammo)&&Number.isFinite(bot.magazine)&&bot.ammo<bot.magazine},
        learningContext:{role:String(bot.role??"general"),task:"autonomous-combat"}}};
  }
  selectTacticalAction(bot,{chosen,chosenDistance,combatPlan,coverPlan=null,bots=[],now}) {
    if(!chosen||!Number.isFinite(chosenDistance)||!Number.isFinite(now))return null;
    const observerId=botAgentId(bot),visibleThreatIds=this.runtime.getAgent(observerId).memory.recent(now,{kind:"visual-contact",minConfidence:.5}).map(e=>e.subjectId);
    const cognitiveContext=this.cognitiveContext(bot,bots,now,visibleThreatIds,{coverPlan,combatPlan,chosen});
    const intent=this.runtime.decide(observerId,{now,candidates:[],cognitiveContext});
    if(intent?.intentId){
      if(this.pendingOutcomes.has(observerId))this.runtime.discardIntent(observerId,intent.intentId);
      else{
        const position=bot.root?.position??bot.position??{x:0,z:0},intentTarget=intent.target&&Number.isFinite(intent.target.x)&&Number.isFinite(intent.target.z)?{x:intent.target.x,z:intent.target.z}:null;
        this.pendingOutcomes.set(observerId,{intentId:intent.intentId,action:intent.action,startedAt:now,startHealth:bot.health,startAmmo:bot.ammo,
          startPosition:{x:position.x,z:position.z},startDistance:Number.isFinite(chosenDistance)?chosenDistance:null,
          startGoalDistance:intentTarget?Math.hypot(position.x-intentTarget.x,position.z-intentTarget.z):null,intentTarget,
          targetRef:chosen.bot??null,targetPositionRef:chosen.position??null,targetHealth:chosen.bot?.health??null});
      }
    }
    return intent;
  }
  selectVisibleTarget(bot,visibleTargets,bots,now) {
    if(!Array.isArray(visibleTargets)||!visibleTargets.length)return null;
    const observerId=botAgentId(bot);
    this.observeVisibleContacts(bot,visibleTargets,bots,now);
    const candidates=[];
    const cognitiveContext=this.cognitiveContext(bot,bots,now,visibleTargets.map(targetId));
    const intent=this.runtime.decide(observerId,{now,candidates:[],cognitiveContext});
    this.runtime.discardIntent(observerId,intent.intentId);
    const selected=visibleTargets.find(target=>targetId(target)===intent.goalId)??null;
    let teamAssignment=null;
    if(selected) {
      bot.lastThreatPosition={x:selected.position.x,y:0,z:selected.position.z};bot.lastThreatAt=now*1000;bot.lastThreatId=targetId(selected);
      if(!this.teamCoordinators.has(bot.team))this.teamCoordinators.set(bot.team,new TeamTacticalCoordinator({seed:String(this.seed)+":"+bot.team,spacing:4,refreshSeconds:2.5}));
      const coordinator=this.teamCoordinators.get(bot.team);
      const responseRadius=Math.max(12,Math.min(28,Number(bot.communicationRange??bot.sightRadius??24)));
      const localResponders=bots.filter(ally=>ally.alive&&ally.team===bot.team&&(
        ally.id===bot.id||(()=>{const p=ally.root?.position??ally.position??{x:0,z:0};return Math.hypot(p.x-selected.position.x,p.z-selected.position.z)<=responseRadius;})()
      )).map(botAgentId);
      coordinator.assignContact(bots.filter(ally=>ally.alive&&ally.team===bot.team).map(ally=>({id:botAgentId(ally),team:ally.team,role:ally.role,alive:ally.alive})),
        {id:targetId(selected),team:bot.team,position:{x:selected.position.x,z:selected.position.z}},now,false,localResponders);
      teamAssignment=coordinator.get(observerId);
      bot.worldTacticalTask=teamAssignment?.task??null;bot.worldTacticalTarget=teamAssignment?.target??null;
    }
    this.runtime.recordOutcome(observerId,intent.intentId,{
      success:!!selected,failureReason:selected?undefined:"selected-contact-not-present",
      actualResult:{controller:"legacy-combat",targetId:selected?targetId(selected):null,visibleCount:visibleTargets.length}
    },now);
    return {target:selected,intent,visibleCount:visibleTargets.length,teamAssignment};
  }
}
