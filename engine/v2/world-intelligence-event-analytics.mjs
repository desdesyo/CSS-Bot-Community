/**
 * Passive event collector and novelty/saturation analyst for Tactical Sandbox.
 * It observes emitted events only: it never injects triggers, schedules actions,
 * changes simulation state, or requires catalogued events to occur.
 */
export const EVENT_ANALYTICS_STORAGE_KEY = "solo.wg.event-analytics.v1";
export const EVENT_NOVELTY_ROUND_LIMIT = 50;

const GROUPS = [
  ["round-flow","Раунд и матч",[
    ["round-start","Начало раунда",["round-started","round-reset"]],
    ["round-end","Завершение раунда",["round-ended","round-learning-settled"]],
    ["round-phase","Смена фазы",["round-phase-changed","round-intermission-started","round-intermission-tick"]],
    ["victory","Победа и поражение",["bomb-defused","bomb-exploded","round-ended"]],
    ["match-control","Управление симуляцией",["simulation-started","simulation-paused","simulation-reset","simulation-tick","speed-changed"]]
  ]],
  ["movement","Перемещение и навигация",[
    ["movement-intent","Намерение переместиться",["agent-decision"]],
    ["movement-success","Успешное перемещение",["agent-moved"]],
    ["movement-failure","Срыв перемещения",["movement-failed","navigation-stalled"]],
    ["route-recovery","Перестроение маршрута",["navigation-replanned"]],
    ["route-choice","Выбор обхода или фланга",["flank-approach-selected"]],
    ["position-hold","Удержание позиции и наблюдение",["overwatch-established","stealth-cover-selected"]],
    ["terrain-interaction","Взаимодействие с местностью",["obstacle-blocked","obstacle-cleared","obstacle-opened","obstacle-closed"]]
  ]],
  ["perception","Обнаружение и восприятие",[
    ["visual-contact","Визуальный контакт",["enemy-objective-spotted","bomb-device-spotted"]],
    ["contact-loss","Потеря или опровержение контакта",["contact-disproved"]],
    ["sound-contact","Звуковой контакт",["noise-heard"]],
    ["uncertain-contact","Неопределённый контакт",["noise-heard","team-sound-report-received"]],
    ["occlusion","Прерывание видимости и укрытие",["contact-disproved"]]
  ]],
  ["communication","Связь и командное взаимодействие",[
    ["radio-send","Передача сообщения",["team-report-sent","team-sound-report-sent","team-objective-report-sent","team-bomb-report-sent"]],
    ["radio-receive","Получение сообщения",["team-report-received","team-sound-report-received"]],
    ["help-request","Запрос помощи",["team-help-requested"]],
    ["support-commit","Принятие задачи помощи",["team-support-committed"]],
    ["support-result","Результат поддержки",["team-support-effective","ally-support-failed"]],
    ["team-coordination","Координация группы",["defensive-contact-coordinated","team-strategy-learned","commander-elected","assignments-refreshed","contact-team-assigned","post-plant-roles","role-reassigned"]]
  ]],
  ["combat","Стрельба и боевые столкновения",[
    ["weapon-fire","Открытие огня",["weapon-fired"]],
    ["weapon-hit","Попадание",["weapon-hit"]],
    ["weapon-miss","Промах",["weapon-fired"]],
    ["damage","Получение урона",["weapon-hit","bomb-blast-hit","incendiary-damage"]],
    ["elimination","Устранение агента",["agent-eliminated"]],
    ["suppression","Подавление",["weapon-hit","incendiary-damage"]],
    ["reload","Перезарядка",["weapon-reload-started","weapon-reloaded"]],
    ["combat-retreat","Отход из боя",["agent-decision"]],
    ["crossfire","Перекрёстный огонь",[]],
    ["ambush","Засада или внезапный контакт",[]]
  ]],
  ["survival","Выживание и состояние бойца",[
    ["take-cover","Поиск укрытия",["stealth-cover-selected"]],
    ["retreat","Отступление",["agent-decision"]],
    ["recovery","Восстановление позиции после угрозы",["navigation-replanned"]],
    ["flash-effect","Ослепление",["ordnance-detonated"]],
    ["stress-suppression","Стресс и подавление",["weapon-hit","incendiary-damage"]],
    ["agent-lifecycle","Появление и отключение агента",["agent-added","agent-disabled","agent-eliminated"]]
  ]],
  ["objectives","Цели и контроль территории",[
    ["objective-contest","Оспаривание цели",["objective-contested","objective-uncontested"]],
    ["objective-capture","Захват цели",["objective-captured"]],
    ["objective-defense","Оборона цели",["enemy-objective-spotted","defensive-contact-coordinated"]],
    ["objective-retake","Повторный захват",["objective-captured","agent-decision"]],
    ["objective-search","Поиск цели",["agent-decision","noise-heard"]]
  ]],
  ["bomb","Бомба и сценарий подрыва",[
    ["carrier-assignment","Назначение носителя",["round-started"]],
    ["carrier-handoff","Добровольная передача бомбы",["bomb-carrier-transferred"]],
    ["carrier-succession","Смена носителя после гибели",["bomb-carrier-transferred"]],
    ["plant-start","Начало установки",["plant-started"]],
    ["plant-cancel","Прерывание установки",["plant-cancelled"]],
    ["plant-complete","Успешная установка",["bomb-planted"]],
    ["bomb-discovery","Обнаружение установленной бомбы",["bomb-device-spotted","team-bomb-report-sent"]],
    ["defuse-start","Начало разминирования",["defuse-started"]],
    ["defuse-cancel","Прерывание разминирования",["defuse-cancelled"]],
    ["defuse-complete","Успешное разминирование",["bomb-defused"]],
    ["bomb-blast","Взрыв и поражение радиусом",["bomb-blast","bomb-blast-hit","bomb-exploded"]],
    ["postplant","Поведение после установки",["post-plant-awaiting-confirmation"]]
  ]],
  ["ordnance","Гранаты и зоны воздействия",[
    ["grenade-throw","Бросок гранаты",["ordnance-thrown"]],
    ["grenade-flight","Полёт гранаты",[]],
    ["grenade-detonation","Детонация",["ordnance-detonated"]],
    ["he-damage","Осколочное поражение",["ordnance-detonated"]],
    ["smoke-screen","Дымовая завеса",["ordnance-detonated"]],
    ["flash-blind","Светошумовое воздействие",["ordnance-detonated"]],
    ["incendiary-zone","Зажигательная зона",["ordnance-detonated","incendiary-damage"]],
    ["friendly-fire-risk","Риск для союзников",["agent-decision","ordnance-thrown"]]
  ]],
  ["learning","Обучение и память",[
    ["decision","Выбор действия",["agent-decision"]],
    ["decision-reason","Причина выбора",["agent-decision"]],
    ["action-outcome","Результат действия",["agent-decision","movement-failed"]],
    ["reward-credit","Зачёт вклада",["round-learning-settled"]],
    ["policy-update","Обновление политики",["agent-learning-updated"]],
    ["strategy-memory","Стратегическая память",["team-strategy-learned"]],
    ["repeated-error","Повторная ошибка",["navigation-stalled","movement-failed"]]
  ]],
  ["environment","Окружение и геометрия",[
    ["obstacle-change","Изменение препятствия",["obstacle-blocked","obstacle-cleared","obstacle-opened","obstacle-closed","obstacle-removed"]],
    ["map-edit","Редактирование полигона",["agent-added","agent-moved","obstacle-removed","objective-removed"]],
    ["sound-environment","Звуковое событие среды",["noise-heard","bomb-site-sound"]],
    ["water-terrain","Вода и замедление",[]],
    ["elevation","Высота и преимущество обзора",[]],
    ["door-gate","Двери и ворота",["obstacle-opened","obstacle-closed"]]
  ]],
  ["social","Социальное поведение",[
    ["leadership","Лидерство и смена командира",["commander-elected"]],
    ["follow-trust","Доверие и принятие плана союзника",["agent-decision"]],
    ["coordination-split","Разделение группы",[]],
    ["regroup","Сбор и перегруппировка",[]],
    ["ally-rescue","Помощь и спасение союзника",["team-help-requested","team-support-effective","ally-support-failed"]]
  ]],
  ["diagnostics","Качество данных и диагностика",[
    ["unknown-event","Неизвестный тип события",[]],
    ["duplicate","Дубликат события",[]],
    ["contradiction","Противоречивые сведения",["contact-disproved"]],
    ["missing-outcome","Действие без подтверждённого результата",[]],
    ["stale-evidence","Устаревшее наблюдение",[]],
    ["knowledge-boundary","Соблюдение границ знаний",["team-report-received","team-sound-report-received"]]
  ]]
];

export const EVENT_CATALOG = Object.freeze(GROUPS.flatMap(([category,label,items]) =>
  items.map(([id,name,aliases]) => Object.freeze({id,category,categoryLabel:label,name,aliases:Object.freeze(aliases)}))
));

const EVENT_CATEGORY = new Map();
for (const item of EVENT_CATALOG) for (const alias of item.aliases) {
  if (!EVENT_CATEGORY.has(alias)) EVENT_CATEGORY.set(alias,item.category);
}
const clean = value => String(value ?? "").toLowerCase().replace(/[^a-z0-9:_-]+/g,"-").slice(0,80);
const roundOf = event => Number(event?.data?.roundNumber ?? event?.data?.round?.roundNumber ?? 0) || 0;
const signatureOf = event => {
  const d=event?.data??{}, intent=d.intent??{}, context=intent.learningContext??{};
  const parts=[clean(event?.type),clean(intent.action??d.action),clean(intent.goalId??d.goalId).split(":")[0],
    clean(d.reason??d.failureReason??(intent.reasonCodes??[]).slice(0,2).join("+")),clean(d.ordnanceType??intent.ordnanceType??d.ordnance),clean(d.soundType),
    clean(d.weapon),clean(d.phase),clean(d.winner),clean(d.siteId??d.objectiveId),clean(d.team??d.attackingTeam),
    clean(context.role),clean(context.task),clean(d.success===true?"success":d.success===false?"failure":"")];
  return parts.filter(Boolean).join("|");
};

const ACTION_CONCEPTS = Object.freeze({
  retreat: event => ["retreat"].includes(event?.data?.intent?.action??event?.data?.action),
  "combat-retreat": event => (event?.data?.intent?.action??event?.data?.action)==="retreat",
  "take-cover": event => ["take-cover","cover"].includes(event?.data?.intent?.action??event?.data?.action),
  "objective-search": event => (event?.data?.intent?.action??event?.data?.action)==="investigate",
  "objective-retake": event => event?.type==="objective-captured"&&Boolean(event?.data?.previousOwner),
  "follow-trust": event => (event?.data?.intent?.reasonCodes??[]).includes("team-proposal-accepted"),
  "flash-effect": event => (event?.data?.ordnanceType??event?.data?.ordnance)==="flash",
  "flash-blind": event => (event?.data?.ordnanceType??event?.data?.ordnance)==="flash"&&(event?.data?.hits?.length??0)>0,
  "smoke-screen": event => (event?.data?.ordnanceType??event?.data?.ordnance)==="smoke",
  "he-damage": event => (event?.data?.ordnanceType??event?.data?.ordnance)==="he"&&(event?.data?.hits?.length??0)>0,
  "incendiary-zone": event => (event?.data?.ordnanceType??event?.data?.ordnance)==="incendiary",
  "friendly-fire-risk": event => /friendly|ally|teammate/i.test(String(event?.data?.failureReason??event?.data?.reason??""))&&(event?.data?.intent?.action??event?.data?.action)==="throw-grenade",
  "uncertain-contact": event => event?.type==="noise-heard"&&(Number(event?.data?.confidence??0)<.65||String(event?.data?.claim??"").startsWith("possible-")),
  "carrier-succession": event => event?.type==="bomb-carrier-transferred"&&String(event?.data?.reason??"").includes("eliminated"),
  "carrier-handoff": event => event?.type==="bomb-carrier-transferred"&&!String(event?.data?.reason??"").includes("eliminated")
});

export class SandboxEventAnalytics {
  constructor({storage=globalThis.localStorage??null,key=EVENT_ANALYTICS_STORAGE_KEY,noveltyRoundLimit=EVENT_NOVELTY_ROUND_LIMIT}={}) {
    this.storage=storage;this.key=key;this.noveltyRoundLimit=noveltyRoundLimit;
    this.state=this.load();this.activeRound=null;
  }
  load(){
    try{const parsed=JSON.parse(this.storage?.getItem(this.key)??"null");
      if(parsed?.schema==="solo.wg.event-analytics/v1")return parsed;
    }catch{}
    return {schema:"solo.wg.event-analytics/v1",roundsObserved:0,noNoveltyRounds:0,
      noveltyRoundLimit:this.noveltyRoundLimit,saturated:false,lastRoundNumber:0,
      eventTypes:{},signatures:{},motifs:{},catalogObserved:{},categories:{},recentRounds:[],learningHistory:{rounds:0,actionContexts:0,actions:[]},
      firstNoveltyRound:null,lastNoveltyRound:null,totalEvents:0,duplicateEvents:0};
  }
  save(){try{this.storage?.setItem(this.key,JSON.stringify(this.state));return true;}catch{return false;}}
  ingest(event){
    if(!event||typeof event.type!=="string")return null;
    const type=clean(event.type),d=event.data??{};
    if(type==="round-started"){
      this.activeRound={number:roundOf(event)||this.state.lastRoundNumber+1,events:[],signatures:new Set(),types:new Set(),newSignatures:new Set(),newTypes:new Set(),sequence:[]};
    }
    const round=this.activeRound;
    if(!this.state.motifs)this.state.motifs={};
    if(round&&type!=="simulation-tick"&&type!=="round-intermission-tick"){
      const sig=signatureOf(event);if(!this.state.signatures[sig])round.newSignatures.add(sig);if(!this.state.eventTypes[type])round.newTypes.add(type);round.events.push(type);round.signatures.add(sig);round.types.add(type);if(!["round-started","round-reset","round-ended","round-intermission-started","simulation-started","simulation-paused"].includes(type)){const atom=sig.split("|").slice(0,3).join("|");if(round.sequence.at(-1)!==atom)round.sequence.push(atom);}
      this.state.totalEvents++;
      this.state.eventTypes[type]=(this.state.eventTypes[type]??0)+1;
      const category=EVENT_CATEGORY.get(type)??"unmapped";
      this.state.categories[category]=(this.state.categories[category]??0)+1;
      const catalogItems=EVENT_CATALOG.filter(item=>item.aliases.includes(type)&&(!ACTION_CONCEPTS[item.id]||ACTION_CONCEPTS[item.id](event)));
      if(catalogItems.length===0)this.state.catalogObserved["unknown-event"]=(this.state.catalogObserved["unknown-event"]??0)+1;
      for(const item of catalogItems)this.state.catalogObserved[item.id]=(this.state.catalogObserved[item.id]??0)+1;
      if(this.state.signatures[sig])this.state.signatures[sig].count++;
      else this.state.signatures[sig]={count:1,firstRound:round.number,lastRound:round.number};
      this.state.signatures[sig].lastRound=round.number;
    }
    if(type==="round-ended"&&round){
      // Event transitions and three-step motifs capture new situations even when
      // every individual event type/signature has appeared before.
      const motifs=new Set();
      for(let i=1;i<round.sequence.length;i++)motifs.add("2:"+round.sequence[i-1]+">"+round.sequence[i]);
      for(let i=2;i<round.sequence.length;i++)motifs.add("3:"+round.sequence[i-2]+">"+round.sequence[i-1]+">"+round.sequence[i]);
      const novel=[...round.newSignatures];
      const newTypes=[...round.newTypes];
      const newMotifs=[];
      for(const motif of motifs){if(!this.state.motifs[motif]){this.state.motifs[motif]={count:0,firstRound:round.number,lastRound:round.number};newMotifs.push(motif);}const record=this.state.motifs[motif];record.count++;record.lastRound=round.number;}
      const isNovel=novel.length>0||newTypes.length>0||newMotifs.length>0;
      this.state.roundsObserved++;
      this.state.lastRoundNumber=round.number||this.state.roundsObserved;
      if(isNovel){this.state.noNoveltyRounds=0;this.state.lastNoveltyRound=this.state.lastRoundNumber;}
      else this.state.noNoveltyRounds++;
      if(isNovel&&this.state.firstNoveltyRound===null)this.state.firstNoveltyRound=this.state.lastRoundNumber;
      this.state.saturated=this.state.noNoveltyRounds>=this.noveltyRoundLimit;
      this.state.recentRounds.push({roundNumber:this.state.lastRoundNumber,eventCount:round.events.length,
        uniqueTypes:round.types.size,uniqueSignatures:round.signatures.size,novelSignatures:novel.length,
        novelTypes:newTypes.length,novelMotifs:newMotifs.length,uniqueMotifs:motifs.size,novel:isNovel});
      if(this.state.recentRounds.length>100)this.state.recentRounds.shift();
      this.activeRound=null;this.save();
      return this.report();
    }
    return null;
  }
  ingestLearningExport(exported){
    const history=Array.isArray(exported?.roundHistory)?exported.roundHistory:[];
    const aggregate=new Map(),winners={},reasons={},sites={},outcomes={plantsCompleted:0,defusesCompleted:0};
    for(const round of history){const winner=clean(round?.winner??"unknown"),reason=clean(round?.reason??"unknown"),site=clean(round?.siteId??"unknown");winners[winner]=(winners[winner]??0)+1;reasons[reason]=(reasons[reason]??0)+1;sites[site]=(sites[site]??0)+1;if(round?.plantCompleted)outcomes.plantsCompleted++;if(round?.defuseCompleted)outcomes.defusesCompleted++;}
    for(const round of history)for(const entry of Array.isArray(round?.actions)?round.actions:[]){
      const action=clean(entry.action),role=clean(entry.context?.role??"unknown"),task=clean(entry.context?.task??"general");
      if(!action)continue;
      const key=[action,role,task].join("|");
      const item=aggregate.get(key)??{action,role,task,attempts:0,successes:0,failures:0,rounds:0,damage:0};
      item.attempts+=Number(entry.attempts)||0;item.successes+=Number(entry.successes)||0;
      item.failures+=Number(entry.failures)||0;item.rounds++;item.damage+=Number(entry.damage)||0;
      aggregate.set(key,item);
    }
    const strategy=exported?.strategyMemory??null;
    this.state.learningHistory={rounds:history.length,actionContexts:aggregate.size,
      actions:[...aggregate.values()].sort((a,b)=>b.attempts-a.attempts).slice(0,40),
      outcomes:{winners,reasons,sites,...outcomes},
      strategyMemory:strategy?{rounds:Number(strategy.rounds)||0,lastSiteId:strategy.lastSiteId??null,
        sites:Object.entries(strategy.sites??{}).map(([siteId,value])=>({siteId,success:Number(value.success)||0,failure:Number(value.failure)||0,samples:Number(value.samples)||0}))}:null};
    this.save();return this.report();
  }
  report(){
    const covered=EVENT_CATALOG.filter(item=>(this.state.catalogObserved[item.id]??0)>0).length;
    const categories=GROUPS.map(([id,label])=>({id,label,count:this.state.categories[id]??0,
      concepts:EVENT_CATALOG.filter(item=>item.category===id&&(this.state.catalogObserved[item.id]??0)>0).length,
      total:EVENT_CATALOG.filter(item=>item.category===id).length}));
    return {schema:this.state.schema,roundsObserved:this.state.roundsObserved,
      noNoveltyRounds:this.state.noNoveltyRounds,noveltyRoundLimit:this.state.noveltyRoundLimit,
      saturated:this.state.saturated,totalEvents:this.state.totalEvents,
      distinctEventTypes:Object.keys(this.state.eventTypes).length,
      distinctSignatures:Object.keys(this.state.signatures).length,distinctMotifs:Object.keys(this.state.motifs??{}).length,
      catalogConceptsObserved:covered,catalogConceptsTotal:EVENT_CATALOG.length,
      observedConcepts:EVENT_CATALOG.filter(item=>(this.state.catalogObserved[item.id]??0)>0).map(item=>({id:item.id,category:item.category,name:item.name,count:this.state.catalogObserved[item.id]})),
      unobservedConcepts:EVENT_CATALOG.filter(item=>(this.state.catalogObserved[item.id]??0)===0).map(item=>({id:item.id,category:item.category,name:item.name})),
      topEvents:Object.entries(this.state.eventTypes).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([type,count])=>({type,count})),
      recentRounds:this.state.recentRounds.slice(-10),learningHistory:this.state.learningHistory??{rounds:0,actionContexts:0,actions:[]},categories};
  }
  reset(){this.state={schema:"solo.wg.event-analytics/v1",roundsObserved:0,noNoveltyRounds:0,
    noveltyRoundLimit:this.noveltyRoundLimit,saturated:false,lastRoundNumber:0,eventTypes:{},
    signatures:{},motifs:{},catalogObserved:{},categories:{},recentRounds:[],learningHistory:{rounds:0,actionContexts:0,actions:[]},firstNoveltyRound:null,
    lastNoveltyRound:null,totalEvents:0,duplicateEvents:0};this.activeRound=null;this.save();return this.report();}
}
