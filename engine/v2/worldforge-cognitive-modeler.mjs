// WorldForge cognitive modeling engine.
// Converts an open-ended description into an internal design model and a method/skill graph.
// This is an authoring decision layer: it does not pretend that a missing generator has executed.
export const WORLDFORGE_COGNITION_SCHEMA = "solo.worldforge.cognitive-intent/v1";
export const WORLDFORGE_COGNITION_VERSION = "1.0.0";

const normalize = value => String(value ?? "").toLocaleLowerCase("ru-RU").replace(/ё/g,"е").replace(/\s+/g," ").trim();
const matches = (text, patterns) => patterns.some(pattern => pattern.test(text));
const unique = values => [...new Set(values)];

const SUBJECTS = [
  { id:"shotgun", label:"Дробовик", domain:"hard-surface-prop", patterns:[/дробовик[а-яё]*/i,/shotgun/i] },
  { id:"p90", label:"P90", domain:"hard-surface-prop", patterns:[/\bp[ -]?90\b/i,/пи[ -]?90/i] },
  { id:"tec9", label:"TEC-9", domain:"hard-surface-prop", patterns:[/\btec[ -]?9\b/i,/тек[ -]?9/i] },
  { id:"ak74", label:"АК-74", domain:"hard-surface-prop", patterns:[/\bak[ -]?74\b/i,/ак[ -]?74/i] },
  { id:"mp5a3-r4", label:"MP5A3", domain:"hard-surface-prop", patterns:[/\bmp5(?:a3)?\b/i,/мп5/i] },
  { id:"rifle", label:"Винтовка", domain:"hard-surface-prop", patterns:[/винтовк[а-яё]*/i,/rifle/i] },
  { id:"pistol", label:"Пистолет", domain:"hard-surface-prop", patterns:[/пистолет[а-яё]*/i,/pistol/i] },
  { id:"knife", label:"Нож", domain:"hard-surface-prop", patterns:[/нож[а-яё]*/i,/knife/i] },
  { id:"tool", label:"Инструмент", domain:"hard-surface-prop", patterns:[/инструмент[а-яё]*/i,/молот[а-яё]*/i,/отвертк[а-яё]*/i,/tool/i,/hammer/i,/screwdriver/i] },
  { id:"vehicle", label:"Транспорт", domain:"vehicle", patterns:[/автомобил[а-яё]*/i,/машин[а-яё]*/i,/внедорожник[а-яё]*/i,/мотоцикл[а-яё]*/i,/vehicle/i,/car/i,/truck/i,/motorcycle/i] },
  { id:"building", label:"Здание", domain:"architecture", patterns:[/дом[а-яё]*/i,/здани[а-яё]*/i,/коттедж[а-яё]*/i,/башн[а-яё]*/i,/building/i,/house/i,/cottage/i,/tower/i] },
  { id:"furniture", label:"Мебель", domain:"furniture", patterns:[/стол[а-яё]*/i,/стул[а-яё]*/i,/кресл[а-яё]*/i,/диван[а-яё]*/i,/шкаф[а-яё]*/i,/furniture/i,/chair/i,/table/i,/sofa/i] },
  { id:"character", label:"Персонаж", domain:"character", patterns:[/персонаж[а-яё]*/i,/человек[а-яё]*/i,/монстр[а-яё]*/i,/существ[а-яё]*/i,/character/i,/creature/i,/monster/i] },
  { id:"plant", label:"Растение", domain:"organic-asset", patterns:[/дерев[оья][а-яё]*/i,/растени[еяй][а-яё]*/i,/цвет[оок][а-яё]*/i,/куст[а-яё]*/i,/tree/i,/plant/i,/flower/i] },
  { id:"rock", label:"Камень", domain:"organic-asset", patterns:[/камн[ья][а-яё]*/i,/скал[а-яё]*/i,/валун[а-яё]*/i,/rock/i,/stone/i,/boulder/i] },
  { id:"terrain", label:"Ландшафт", domain:"environment", patterns:[/ландшафт[а-яё]*/i,/рельеф[а-яё]*/i,/террайн[а-яё]*/i,/terrain/i,/landscape/i] },
  { id:"environment", label:"Окружение", domain:"environment", patterns:[/окружени[ея][а-яё]*/i,/сцен[а-яё]*/i,/локаци[яи][а-яё]*/i,/environment/i,/level/i,/scene/i] },
  { id:"container", label:"Ёмкость", domain:"hard-surface-prop", patterns:[/бутылк[а-яё]*/i,/бан[ка][а-яё]*/i,/флакон[а-яё]*/i,/контейнер[а-яё]*/i,/bottle/i,/jar/i,/container/i] },
  { id:"electronics", label:"Электроника", domain:"hard-surface-prop", patterns:[/монитор[а-яё]*/i,/телефон[а-яё]*/i,/компьютер[а-яё]*/i,/устройств[а-яё]*/i,/monitor/i,/phone/i,/computer/i,/device/i] }
];

const REFERENCES = [
  { id:"days-gone", label:"Days Gone", patterns:[/\bday['’]?s\s*gone\b/i,/дэйс\s*гон[а-яё]*/i], style:"survival-post-apocalyptic" },
  { id:"cyberpunk", label:"Cyberpunk", patterns:[/cyberpunk/i,/киберпанк[а-яё]*/i], style:"sci-fi-industrial" },
  { id:"blender", label:"Blender", patterns:[/\bblender\b/i], style:"reference-software-only" }
];

const STYLE_RULES = [
  { id:"photorealistic", patterns:[/фотореалистич[а-яё]*/i,/реалистич[а-яё]*/i,/как\s+настоящ[а-яё]*/i,/photoreal(?:istic)?/i,/realistic/i] },
  { id:"stylized", patterns:[/стилизован[а-яё]*/i,/мультяшн[а-яё]*/i,/cartoon/i,/stylized/i] },
  { id:"low-poly", patterns:[/low[ -]?poly/i,/лоу[ -]?поли/i,/низкополигональн[а-яё]*/i] },
  { id:"high-detail", patterns:[/детализирован[а-яё]*/i,/мелк(?:ие|их)\s+детал[а-яё]*/i,/high[ -]?detail/i,/detailed/i] },
  { id:"game-ready", patterns:[/игр[а-яё]*/i,/игров[а-яё]*/i,/game[ -]?ready/i,/для\s+игры/i] },
  { id:"cinematic", patterns:[/киношн[а-яё]*/i,/кинематографич[а-яё]*/i,/cinematic/i,/movie/i] }
];

const FEATURE_RULES = [
  { id:"worn", patterns:[/потерт[а-яё]*/i,/изношен[а-яё]*/i,/царапин[а-яё]*/i,/ржавчин[а-яё]*/i,/стар(?:ый|ая|ое|ые|инный|инная)/i,/worn/i,/weathered/i,/rusty/i,/scratched/i] },
  { id:"damaged", patterns:[/слом[а-яё]*/i,/поврежден[а-яё]*/i,/разбит[а-яё]*/i,/damaged/i,/broken/i] },
  { id:"dirty", patterns:[/гряз[а-яё]*/i,/пыль[а-яё]*/i,/muddy/i,/dirty/i,/dusty/i] },
  { id:"organic", patterns:[/органич[а-яё]*/i,/естествен[а-яё]*/i,/organic/i,/natural/i] },
  { id:"modular", patterns:[/модульн[а-яё]*/i,/сборн[а-яё]*/i,/modular/i] },
  { id:"hollow", patterns:[/пол(?:ый|ая|ое|ые)|полост[а-яё]*/i,/внутренн[а-яё]*\s+полост/i,/hollow/i] },
  { id:"transparent", patterns:[/прозрачн[а-яё]*/i,/стеклян[а-яё]*/i,/transparent/i,/glass/i] },
  { id:"repeated", patterns:[/повторяющ[а-яё]*/i,/много\s+(?:одинаков|повтор)/i,/repeated/i,/array/i] },
  { id:"curved", patterns:[/изогнут[а-яё]*/i,/криволинейн[а-яё]*/i,/плавн[а-яё]*\s+форм/i,/curved/i,/organic shape/i] }
];

const MATERIAL_RULES = [
  { id:"metal", patterns:[/металл[а-яё]*/i,/сталь[а-яё]*/i,/желез[а-яё]*/i,/metal/i,/steel/i] },
  { id:"wood", patterns:[/дерев[а-яё]*/i,/древесин[а-яё]*/i,/wood/i] },
  { id:"plastic", patterns:[/пластик[а-яё]*/i,/резин[а-яё]*/i,/plastic/i,/rubber/i] },
  { id:"glass", patterns:[/стекл[а-яё]*/i,/glass/i] },
  { id:"stone", patterns:[/камн[а-яё]*/i,/бетон[а-яё]*/i,/stone/i,/concrete/i] },
  { id:"fabric", patterns:[/ткан[а-яё]*/i,/кож[а-яё]*/i,/fabric/i,/leather/i] }
];

const DOMAIN_METHODS = {
  "hard-surface-prop":["reference-analysis","hard-surface-blockout","boolean-and-extrusion","bevel-and-support-loops","weighted-normals","retopology","uv-atlas","pbr-material-authoring"],
  vehicle:["reference-analysis","proportion-blockout","hard-surface-panels","curve-sweep","boolean-and-extrusion","bevel-and-support-loops","retopology","uv-atlas","pbr-material-authoring"],
  architecture:["reference-analysis","modular-blockout","architectural-shells","boolean-and-extrusion","bevel-and-support-loops","uv-atlas","tileable-materials","pbr-material-authoring"],
  furniture:["reference-analysis","proportion-blockout","hard-surface-blockout","curve-sweep","bevel-and-support-loops","uv-atlas","pbr-material-authoring"],
  character:["reference-analysis","anatomical-blockout","sculpting","voxel-remesh","retopology","uv-atlas","pbr-material-authoring"],
  "organic-asset":["reference-analysis","silhouette-blockout","sculpting","voxel-remesh","sdf-remesh","retopology","uv-atlas","pbr-material-authoring"],
  environment:["reference-analysis","terrain-authoring","modular-blockout","natural-scatter","sdf-remesh","uv-atlas","tileable-materials","pbr-material-authoring"],
  generic:["reference-analysis","silhouette-blockout","method-selection","retopology","uv-atlas","pbr-material-authoring"]
};

const SKILLS = [
  ["reference-analysis","Анализ референсов","reference","Проверить ракурсы, масштаб, силуэт и происхождение каждого наблюдения."],
  ["hard-surface-blockout","Hard-surface blockout","geometry","Собрать крупные твёрдые формы и проверить пропорции до детализации."],
  ["proportion-blockout","Пропорциональный blockout","geometry","Сверить общие габариты, оси, базовые объёмы и силуэт."],
  ["modular-blockout","Модульная сборка","geometry","Разложить архитектуру или окружение на повторно используемые модули."],
  ["architectural-shells","Архитектурные оболочки","geometry","Создать стены, перекрытия, проёмы и толщину оболочек."],
  ["boolean-and-extrusion","Boolean и Extrude","geometry","Создавать подтверждённые вырезы и выступающие формы с проверкой сетки."],
  ["bevel-and-support-loops","Bevel и support loops","topology","Контролировать фаски и форму бликов на жёстких рёбрах."],
  ["curve-sweep","Curve / Sweep","geometry","Создавать непрерывную геометрию по направляющей кривой."],
  ["weighted-normals","Нормали поверхности","topology","Сохранять чистое затенение на hard-surface поверхностях."],
  ["anatomical-blockout","Анатомический blockout","geometry","Сначала выстроить большие пропорции и объёмы персонажа."],
  ["sculpting","Скульптинг","geometry","Формировать сложные органические поверхности из объёма."],
  ["terrain-authoring","Авторинг рельефа","geometry","Создавать поверхность местности из высот и форм рельефа."],
  ["natural-scatter","Natural scatter","scene","Распределять природные объекты с контролем плотности и пересечений."],
  ["voxel-remesh","Voxel Remesh","topology","Перестроить связный объём в равномерную сетку с контролем разрешения."],
  ["sdf-remesh","SDF Remesh","topology","Объединять сложные объёмы и органические поверхности через signed distance field."],
  ["retopology","Retopology","topology","Получить чистую целевую сетку с контролируемой плотностью и силуэтом."],
  ["uv-atlas","UV Atlas","uv","Разложить поверхности в UV-пространство с проверкой диапазона и пересечений."],
  ["tileable-materials","Tileable материалы","materials","Назначить повторяемые материалы окружению без видимых швов."],
  ["pbr-material-authoring","PBR материалы","materials","Настроить Base Color, Roughness, Metallic, Normal и AO по типу поверхности."],
  ["quality-review","Геометрический и визуальный QA","quality","Проверить силуэт, сетку, UV, материалы, масштаб и целевые ракурсы."],
  ["game-export","Игровой экспорт","export","Проверить бюджет геометрии, материалы, иерархию и экспортный round-trip."]
].map(([id,label,domain,method])=>({id,label,domain,method}));

function classifyDomain(subject,text){
  if(subject)return subject.domain;
  if(matches(text,[/дерев[оья][а-яё]*/i,/растени[ея][а-яё]*/i,/камн[а-яё]*/i,/скульптур[а-яё]*/i]))return "organic-asset";
  if(matches(text,[/здани[ея][а-яё]*/i,/архитектур[а-яё]*/i,/комнат[а-яё]*/i,/интерьер[а-яё]*/i]))return "architecture";
  if(matches(text,[/персонаж[а-яё]*/i,/человек[а-яё]*/i,/монстр[а-яё]*/i]))return "character";
  if(matches(text,[/машин[а-яё]*/i,/автомобил[а-яё]*/i,/транспорт[а-яё]*/i]))return "vehicle";
  if(matches(text,[/ландшафт[а-яё]*/i,/окружени[ея][а-яё]*/i,/сцен[а-яё]*/i,/уровен[а-яё]*/i]))return "environment";
  if(matches(text,[/стол[а-яё]*/i,/стул[а-яё]*/i,/мебел[а-яё]*/i]))return "furniture";
  return "generic";
}

function chooseMethods(domain,features,materials){
  const methods=[...(DOMAIN_METHODS[domain]||DOMAIN_METHODS.generic)];
  if(features.includes("curved")&&!methods.includes("curve-sweep"))methods.splice(2,0,"curve-sweep");
  if(features.includes("hollow")&&!methods.includes("boolean-and-extrusion"))methods.splice(2,0,"boolean-and-extrusion");
  if(features.includes("organic")&&!methods.includes("sculpting"))methods.splice(2,0,"sculpting");
  if(features.includes("repeated")&&!methods.includes("natural-scatter"))methods.splice(2,0,"natural-scatter");
  if(materials.includes("glass")&&!methods.includes("pbr-material-authoring"))methods.push("pbr-material-authoring");
  return unique(methods);
}

export function understandWorldForgeModelingIntent(request,{availableSkills=null,knownSpecialists=[]}={}){
  const raw=String(request??"").trim();
  if(!raw)return null;
  const text=normalize(raw);
  const subjectMatches=SUBJECTS.filter(item=>!(item.id==="rock"&&/из\\s+камн[а-яё]*/i.test(text))&&matches(text,item.patterns));
  const subject=subjectMatches.length===1?subjectMatches[0]:null;
  const references=REFERENCES.filter(item=>matches(text,item.patterns));
  const styles=STYLE_RULES.filter(item=>matches(text,item.patterns)).map(item=>item.id);
  const features=FEATURE_RULES.filter(item=>matches(text,item.patterns)).map(item=>item.id);
  const materials=MATERIAL_RULES.filter(item=>matches(text,item.patterns)).map(item=>item.id);
  const domain=classifyDomain(subject,text);
  const operation=matches(text,[/фаск[а-яё]*/i,/bevel/i,/экструд[а-яё]*/i,/extrude/i,/инсет/i,/\binset\b/i,/зеркал[а-яё]*/i,/\bmirror\b/i,/субдив/i,/subdivision/i,/ремеш/i,/remesh/i]);
  const modify=operation||matches(text,[/измени[а-яё]*/i,/исправ[а-яё]*/i,/добав[а-яё]*/i,/убери[а-яё]*/i,/замени[а-яё]*/i,/modify/i,/edit/i,/change/i,/remove/i,/add/i]);
  const inspect=matches(text,[/проверь[а-яё]*/i,/осмотр[а-яё]*/i,/аудит[а-яё]*/i,/inspect/i,/audit/i,/review/i]);
  const create=!modify&&!inspect&&(matches(text,[/созда[а-яё]*/i,/сдела[а-яё]*/i,/смоделир[а-яё]*/i,/постро[а-яё]*/i,/изготов[а-яё]*/i,/нарису[а-яё]*/i,/create/i,/make/i,/model/i,/build/i])||styles.length>0||references.length>0);
  const exact=matches(text,[/точн(?:ая|ую)\s+копи/i,/полная\s+копи/i,/exact\s+replica/i,/identical\s+copy/i]);
  const methods=chooseMethods(domain,features,materials);
  const methodGraph=methods.map((id,index)=>({id,order:index+1,skill:SKILLS.find(skill=>skill.id===id)||null}));
  const specialistAvailable=subject?knownSpecialists.some(item=>typeof item==="string"?item===subject.id:item?.id===subject.id||item?.subjectIds?.includes(subject.id)):false;
  const skillsAvailable=availableSkills?new Set(availableSkills):null;
  const missingSkills=skillsAvailable?methods.filter(id=>!skillsAvailable.has(id)):methods.filter(id=>!SKILLS.some(skill=>skill.id===id));
  const gameAsset=styles.includes("game-ready")||matches(text,[/игр[а-яё]*/i,/game[ -]?ready/i,/для\s+игры/i])||references.length>0;
  const productionStages=[
    "reference-analysis","design-breakdown","scale-and-silhouette-blockout","primary-forms",
    "secondary-forms","surface-detail","retopology","uv-unwrapping","pbr-materials",
    "lighting-preview","quality-review",...(gameAsset?["game-budget-optimization","export-roundtrip"]:["export-roundtrip"])
  ];
  const inferred=[];
  if(domain==="hard-surface-prop")inferred.push("Сначала крупные твёрдые формы, затем вырезы/выступы, фаски и контроль бликов.");
  if(domain==="organic-asset"||domain==="character")inferred.push("Сначала силуэт и крупные объёмы; органические детали формируются скульптингом, затем выполняется ретопология.");
  if(domain==="architecture"||domain==="environment")inferred.push("Сначала планировочная структура и крупные объёмы; повторяемые элементы следует делать модульными.");
  if(features.includes("worn"))inferred.push("Износ наносится после определения базовых материалов и должен подчиняться логике эксплуатации.");
  if(features.includes("hollow"))inferred.push("Полости требуют реальной внутренней геометрии; нельзя имитировать отверстие одной текстурой, если оно видно насквозь.");
  if(references.length)inferred.push("Визуальная ссылка задаёт художественный язык; она не доказывает конкретную модель или скрытую конструкцию.");
  const explicit=[];
  if(subject)explicit.push({kind:"subject",value:subject.id});
  for(const style of styles)explicit.push({kind:"style",value:style});
  for(const feature of features)explicit.push({kind:"feature",value:feature});
  for(const material of materials)explicit.push({kind:"material",value:material});
  for(const reference of references)explicit.push({kind:"visual-reference",value:reference.id});
  const requiredEvidence=["reference-provenance","silhouette-review","geometry-audit","material-audit"];
  if(gameAsset)requiredEvidence.push("uv-audit","triangle-budget","export-roundtrip");
  const blockers=[];
  if(subjectMatches.length>1)blockers.push("ambiguous-subject");
  if(exact&&!references.length)blockers.push("exact-copy-needs-reference");
  if(create&&!subject)blockers.push("unresolved-subject");
  if(create&&subject&&!specialistAvailable)blockers.push("no-dedicated-authoring-specialist");
  if(missingSkills.length)blockers.push("missing-modeling-skills");
  return {
    schema:WORLDFORGE_COGNITION_SCHEMA,version:WORLDFORGE_COGNITION_VERSION,request:raw,
    intent:create?"create":modify?"modify":inspect?"inspect":"modeling-task",
    subject:subject?{id:subject.id,label:subject.label,domain}:null,
    subjectCandidates:subjectMatches.map(item=>({id:item.id,label:item.label,domain:item.domain})),
    domain,style:unique(styles),features:unique(features),materials:unique(materials),
    visualReferences:references.map(item=>({id:item.id,label:item.label,role:"style-reference",style:item.style})),
    fidelity:exact?"exact-replica":styles.includes("photorealistic")?"photorealistic":"reference-guided-original",
    target:gameAsset?"game-ready-asset":"3d-asset",
    interpretation:{explicit,inferred},
    methodGraph,
    productionStages:productionStages.map((stage,index)=>({id:stage,order:index+1})),
    requiredEvidence:unique(requiredEvidence),
    execution:{specialistAvailable,availableSkills:skillsAvailable?[...skillsAvailable]:null,missingSkills,blockers,ready:blockers.length===0},
    safety:{representation:domain==="hard-surface-prop"&&subjectMatches.some(item=>["shotgun","rifle","pistol"].includes(item.id))?"non-functional-visual-prop":"visual-3d-asset",noHiddenMechanismInference:true},
    confidence:subject&&subjectMatches.length===1?"medium":"low"
  };
}

export function getWorldForgeModelingSkills(){
  return SKILLS.map(skill=>({...skill}));
}
