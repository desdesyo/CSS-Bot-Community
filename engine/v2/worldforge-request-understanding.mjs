// Deterministic interpretation of natural-language asset requests.
// This layer describes the intended visual result; it never creates geometry.
const normalize = value => String(value ?? "").toLocaleLowerCase("ru-RU").replace(/ё/g,"е").replace(/\\s+/g," ").trim();
const has = (text, patterns) => patterns.some(pattern => pattern.test(text));

const OBJECTS = [
  { id:"shotgun", label:"Дробовик", patterns:[/\\bдробовик\\w*\\b/i,/\\bshotgun\\b/i] },
  { id:"rifle", label:"Винтовка", patterns:[/\\bвинтовк\\w*\\b/i,/\\brifle\\b/i] },
  { id:"pistol", label:"Пистолет", patterns:[/\\bпистолет\\w*\\b/i,/\\bpistol\\b/i] },
  { id:"knife", label:"Нож", patterns:[/\\bнож\\w*\\b/i,/\\bknife\\b/i] },
  { id:"vehicle", label:"Транспорт", patterns:[/\\bмашин\\w*\\b/i,/\\bавтомобил\\w*\\b/i,/\\bvehicle\\b/i,/\\bcar\\b/i] },
  { id:"building", label:"Здание", patterns:[/\\bдом\\w*\\b/i,/\\bздани\\w*\\b/i,/\\bbuilding\\b/i,/\\bhouse\\b/i] }
];

const STYLE_REFERENCES = [
  { id:"days-gone", label:"Days Gone", patterns:[/\\bdays\\s*gone\\b/i,/дэйс\\s*гон\\w*/i] }
];

export function understandWorldForgeRequest(request) {
  const raw = String(request ?? "").trim();
  if (!raw) return null;
  const text = normalize(raw);
  const objectMatches = OBJECTS.filter(item => has(text,item.patterns));
  if (objectMatches.length !== 1) return null;
  const object = objectMatches[0];
  const references = STYLE_REFERENCES.filter(item => has(text,item.patterns));
  const exactCopy = has(text,[/точн(?:ая|ую)\\s+копи/i,/полная\\s+копи/i,/exact\\s+replica/i,/identical\\s+copy/i]);
  const realistic = has(text,[/реалистич/i,/фотореалистич/i,/как\\s+настоящ/i,/realistic/i,/photoreal/i]);
  const gameAsset = has(text,[/игр\\w*/i,/кино/i,/фильм/i,/game/i,/movie/i,/cinematic/i]) || references.length>0;
  const createIntent = has(text,[/созда\\w*/i,/сдела\\w*/i,/смоделир\\w*/i,/постро\\w*/i,/изготов\\w*/i,/нарису\\w*/i,/create/i,/make/i,/model/i,/build/i]);
  // A noun plus a visual qualifier/reference is a creation request even without an imperative.
  if (!createIntent && !realistic && !gameAsset && references.length===0) return null;

  const style = realistic ? "Реалистичный, близкий к киношному игровому ассету" : "Игровой художественный ассет";
  const reference = references[0] ?? null;
  const needsSpecificReference = exactCopy && !reference;
  const inferred = [];
  if (object.id === "shotgun" && reference?.id === "days-gone") {
    inferred.push("Потёртый, утилитарный предмет мира выживания; степень износа и конкретные материалы должны подтверждаться визуальными референсами.");
    inferred.push("Days Gone используется как ориентир визуального языка, а не как доказательство конкретной модели дробовика.");
  }
  if (realistic) inferred.push("Фотореалистичность относится к визуальному исполнению, материалам и детализации, а не к функциональности реального оружия.");
  const parts = object.id === "shotgun" ? [
    "Основной корпус и внешний силуэт",
    "Внешняя часть ствола и дульная зона",
    "Приклад и передняя рукоять/цевьё — только в соответствии с референсом",
    "Видимые внешние органы управления и прицельные элементы — без выдумывания скрытого устройства",
    "Отдельные визуальные материалы и следы эксплуатации"
  ] : [
    "Основной силуэт и крупные формы",
    "Вторичные внешние элементы, подтверждённые референсами",
    "PBR-материалы и визуальные детали"
  ];
  const questions = [];
  if (needsSpecificReference) questions.push("Для точной копии нужен конкретный вариант объекта или подтверждённые фотографии с нескольких ракурсов.");
  const brief = {
    schema:"solo.worldforge.asset-brief/v1",
    request:raw,
    intent:"create-3d-asset",
    subject:{id:object.id,label:object.label,category:object.id==="shotgun"||object.id==="rifle"||object.id==="pistol"?"fictional-weapon-prop":object.id},
    target:{kind:gameAsset?"game-ready-asset":"3d-asset",style,realism:realistic?"high":"unspecified"},
    visualReference:reference?{id:reference.id,title:reference.label,role:"style-and-world-reference",exactModelIdentified:false}:null,
    referenceMode:exactCopy?"exact-replica":"inspired-original",
    interpretation:{
      explicit:[object.label,...(realistic?["реалистичное исполнение"]:[]),...(gameAsset?["ориентир на кино/игру"]:[])],
      inferred
    },
    modelingScope:{
      representation:"non-functional visual 3D prop",
      components:parts,
      exclusions:["Не проектировать работоспособный механизм или реальные эксплуатационные характеристики.","Не придумывать точные размеры, устройство и детали, которых нет в референсах.","Не подменять итоговую модель набором примитивов."]
    },
    productionPlan:[
      {stage:"reference-research",goal:"Найти и зафиксировать проверяемые изображения объекта и визуального ориентира; определить, что подтверждено, а что неизвестно."},
      {stage:"visual-brief",goal:"Согласовать силуэт, пропорции, крупные узлы, материалы и степень износа по референсам."},
      {stage:"blockout",goal:"Построить цельный силуэт и проверить пропорции в нескольких ракурсах."},
      {stage:"high-poly",goal:"Создать авторскую чистую геометрию и подтверждённые вторичные детали."},
      {stage:"game-ready",goal:"Подготовить оптимизированную сетку, UV и PBR-материалы без потери читаемого силуэта."},
      {stage:"quality-review",goal:"Проверить геометрию, материалы, силуэт и сходство по сохранённым ракурсам; экспортировать GLB только после прохождения проверок."}
    ],
    acceptanceCriteria:[
      "Объект сразу узнаётся по силуэту в нескольких ракурсах.",
      "Пропорции и заметные детали подтверждены источниками, а не догадками.",
      "Материалы физически правдоподобны и соответствуют выбранному визуальному ориентиру.",
      "Геометрия проходит независимую проверку и не содержит подмены примитивным blockout.",
      "Есть проверяемый GLB-экспорт и сохранённые изображения QA."
    ],
    confidence:reference?"medium":"low",
    readiness:needsSpecificReference?"needs-reference":"reference-research-required",
    questions
  };
  return brief;
}
