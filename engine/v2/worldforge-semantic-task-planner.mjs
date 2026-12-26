// Deterministic natural-language task planner for WorldForge.
// It proposes typed commands; it never edits a scene or guesses missing geometry.
import {
  getWorldForgeCommandTemplate,
  validateWorldForgeCommand
} from "./worldforge-command-database.mjs";
import {understandWorldForgeRequest} from "./worldforge-request-understanding.mjs";
import {understandWorldForgeModelingIntent} from "./worldforge-cognitive-modeler.mjs?v=1-cognitive-intent";

const RULES = [
  { id:"inspect", op:"MODEL.INSPECT", words:["осмотр","осмотри","покажи модель","что за модель","inspect model","inspect scene"] },
  { id:"audit", op:"AUDIT.TOPOLOGY", words:["проверь тополог","аудит тополог","проверка сетки","topology audit","audit topology"] },
  { id:"restore", op:"GEOMETRY.TOPOLOGY.RESTORE", words:["откати геометри","восстанови геометри","верни исходную сетку","restore geometry","undo topology"] },
  { id:"bevel", op:"GEOMETRY.BEVEL", words:["скругли","фаску","сделай фаску","bevel","chamfer"] },
  { id:"extrude", op:"GEOMETRY.TOPOLOGY.EXTRUDE", words:["экструд","выдави","вытяни гран","extrude"] },
  { id:"inset", op:"GEOMETRY.TOPOLOGY.INSET", words:["вставь внутрь","сделай inset","инсет","inset"] },
  { id:"select", op:"PART.SELECT", words:["выбери","выдели","select"] }
];

const normalize = value => String(value ?? "").toLocaleLowerCase("ru").replace(/ё/g,"е").replace(/[\s,;.!?]+/g," ").trim();
const includesAny = (text, words) => words.some(word => text.includes(normalize(word)));
const numberWithUnit = text => {
  const match = /(?:на|глубиной|шириной|расстоянием|distance|width)\s*([+-]?\d+(?:[.,]\d+)?)\s*(мм|millimeters?|millimetres?|см|сантиметр(?:а|ов)?|cm|м|метр(?:а|ов)?|m)?/i.exec(text);
  if (!match) return null;
  let value = Number(match[1].replace(",","."));
  const unit = (match[2]||"").toLowerCase();
  if (["мм","millimeter","millimeters","millimetre","millimetres"].includes(unit)) value /= 1000;
  else if (["см","cm","сантиметр","сантиметра","сантиметров"].includes(unit)) value /= 100;
  return Number.isFinite(value) ? value : null;
};
const result = (status, fields={}) => ({status,ok:status==="ready",...fields});

function resolveTarget(text, context) {
  if (typeof context.activeTarget === "string" && context.activeTarget.trim()) return context.activeTarget.trim();
  const targets = Array.isArray(context.knownTargets) ? context.knownTargets.filter(v=>typeof v==="string"&&v.trim()) : [];
  const found = targets.filter(name => text.includes(normalize(name)));
  return found.length===1 ? found[0] : null;
}
function ready(op, command, explanation, extra={}) {
  const validation = validateWorldForgeCommand(command);
  return result("ready",{intent:op,command,validation,mutates:validation.capability.mutates===true,
    requiresConfirmation:validation.capability.mutates===true,explanation,...extra});
}
function missing(question, intent, extra={}) {
  return result("needs-clarification",{intent,questions:[question],...extra});
}

/** Plan one natural-language request. Context may provide activeTarget, knownTargets,
 * selectedFaces, selectedFace, or selectedPart. No scene mutation occurs here. */
function splitTaskSequence(description) {
  return String(description).replace(/\r/g, "")
    .split(/(?:;|\n|\s+(?:затем|потом|после\s+этого|then|after\s+that)\s+)/i)
    .map(part => part.trim().replace(/^(?:и|and)\s+/i, ""))
    .filter(Boolean);
}

function planSequence(parts, context) {
  if (parts.length > 8) return result("unsupported", {
    intent:"sequence", explanation:"Одна последовательность ограничена 8 шагами. Ничего не изменено."
  });
  const plans = parts.map(description => ({description, plan:planWorldForgeTask(description, context)}));
  const blocked = plans.findIndex(item => item.plan.status !== "ready");
  if (blocked !== -1) {
    const item = plans[blocked];
    return result(item.plan.status === "understood" ? "unsupported" : item.plan.status, {
      intent:"sequence", stepIndex:blocked + 1, stepDescription:item.description,
      questions:item.plan.questions, candidateOperation:item.plan.candidateOperation,
      explanation:item.plan.explanation || `Последовательность остановлена на шаге ${blocked + 1}. Ничего не выполнено.`
    });
  }
  const commands = plans.map(item => structuredClone(item.plan.command));
  let validation;
  try {
    validation = validateWorldForgeCommand({op:"BATCH.RUN", commands});
  } catch (error) {
    return result("unsupported", {intent:"sequence", explanation:`Последовательность отклонена проверкой команд: ${error.message}. Ничего не выполнено.`});
  }
  const mutates = plans.some(item => item.plan.mutates);
  return result("ready", {
    intent:"BATCH.RUN", command:{op:"BATCH.RUN",commands}, validation,
    mutates, requiresConfirmation:mutates,
    steps:plans.map((item,index)=>({index:index+1,description:item.description,operation:item.plan.command.op,mutates:item.plan.mutates})),
    explanation:`Подготовлена последовательность из ${plans.length} шагов. Все команды проверены до выполнения; при ошибке пакет должен остановиться.`
  });
}

/** Plan one natural-language request or an explicit ordered sequence. */
export function planWorldForgeTask(description, context={}) {
  if (typeof description!=="string" || !description.trim()) return missing("Опиши, что нужно сделать с моделью.","unknown");
  const parts = splitTaskSequence(description);
  if (parts.length > 1) return planSequence(parts, context);
  const cognition = understandWorldForgeModelingIntent(description, { knownSpecialists: [{id:"p90"},{id:"tec9"},{id:"ak74"},{id:"mp5a3-r4"},{id:"cottage",subjectIds:["building"]},{id:"navaja-negra-n85w",subjectIds:["knife"]},{id:"tarrhun-bottle",subjectIds:["container"]},{id:"gaming-monitor",subjectIds:["electronics"]}] });
  if (cognition?.intent === "create") return result("understood", {
    intent:"asset-creation", cognition, brief:understandWorldForgeRequest(description),
    explanation:"Asset request routed to the internal modeling cognition and production agent."
  });
  const text=normalize(description);
  const rule=RULES.find(item=>includesAny(text,item.words));
  if (!rule) return result("unsupported",{intent:"unknown",explanation:"Не удалось уверенно сопоставить описание с реализованной операцией. Ничего не изменено."});
  if (rule.id==="inspect") return ready(rule.op,{op:rule.op},"Осмотреть сцену и вернуть фактическое состояние.");
  if (rule.id==="audit") {
    const target=resolveTarget(text,context);
    return ready(rule.op,{op:rule.op,target:target||"all"},"Проверить топологию всей модели или явно названной детали.");
  }
  if (rule.id==="restore" || rule.id==="bevel" || rule.id==="extrude" || rule.id==="inset") {
    const target=resolveTarget(text,context);
    if (!target) return missing("Какой объект изменить? Выбери объект в сцене или передай его точное имя в контекст.","geometry",{candidateOperation:rule.op});
    if (rule.id==="restore") return ready(rule.op,{op:rule.op,target},"Восстановить сохранённую исходную сетку выбранного объекта.");
    const amount=numberWithUnit(text);
    if (amount===null) return missing(rule.id==="bevel"?"Какую ширину фаски задать? Например: 2 мм.":"Какую величину операции задать? Например: 2 см.","geometry",{target,candidateOperation:rule.op});
    if (rule.id==="bevel") return ready(rule.op,{op:rule.op,target,width:amount},"Создать геометрический bevel с явно указанной шириной.",{target});
    if (rule.id==="inset") {
      if (!Number.isInteger(context.selectedFace)) return missing("Какую грань inset-ить? Нужна одна выбранная грань.","geometry",{target,candidateOperation:rule.op});
      return ready(rule.op,{op:rule.op,target,face:context.selectedFace,distance:Math.abs(amount)},"Выполнить inset выбранной грани; неподдерживаемая форма будет отклонена без изменения исходника.",{target});
    }
    const faces=Array.isArray(context.selectedFaces)?context.selectedFaces.filter(Number.isInteger):[];
    if (!faces.length) return missing("Какие грани экструдировать? Нужна выбранная область полигонов.","geometry",{target,candidateOperation:rule.op});
    return ready(rule.op,{op:rule.op,target,faces,distance:amount},"Экструдировать выбранную область; топология проверяется до применения.",{target});
  }
  if (rule.id==="select") {
    const target=resolveTarget(text,context);
    if (!target) return missing("Какую деталь выбрать? Укажи её точное имя или выбери её в каталоге.","selection");
    return ready(rule.op,{op:rule.op,target},"Выбрать найденную деталь без изменения геометрии.",{target});
  }
  return result("unsupported",{intent:rule.id,explanation:"Для этой операции пока нет безопасного планировщика."});
}

export function executeWorldForgePlan(plan, executor) {
  if (!plan || plan.status!=="ready" || !plan.command) throw new Error("Only a ready WorldForge plan can be executed.");
  if (typeof executor!=="function") throw new TypeError("A command executor callback is required.");
  const validated=validateWorldForgeCommand(plan.command);
  return executor(structuredClone(plan.command),validated);
}
