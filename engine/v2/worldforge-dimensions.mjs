// WorldForge engineering dimensions, provenance, calibration and reference comparison.
// All lengths are stored in millimetres. Estimates are never silently promoted to verified facts.
export const DIMENSION_SCHEMA_VERSION = 1;
const finite = Number.isFinite;
const UNITS = Object.freeze({ mm:1, cm:10, m:1000, in:25.4, ft:304.8 });
const EVIDENCE = new Set(['manufacturer','technical-drawing','official-manual','standard','measured','secondary-source','image-estimate','inferred']);
const PROJECTIONS = new Set(['front','rear','left','right','top','bottom','oblique']);
const SOURCES = new Set(['manufacturer','official-manual','technical-drawing','standard','measurement','secondary','image']);

export function toMillimetres(value, unit='mm') {
  if (!finite(value) || value <= 0) throw new RangeError('Размер должен быть положительным конечным числом.');
  if (!(unit in UNITS)) throw new TypeError('Неизвестная единица измерения: '+unit);
  return value * UNITS[unit];
}
export function fromMillimetres(value, unit='mm') {
  if (!finite(value) || value < 0) throw new RangeError('Размер в миллиметрах задан неверно.');
  if (!(unit in UNITS)) throw new TypeError('Неизвестная единица измерения: '+unit);
  return value / UNITS[unit];
}
const cleanText=(v,max=500)=>String(v??'').trim().slice(0,max);
export function createDimensionRecord(input={}) {
  const name=cleanText(input.name,120),key=cleanText(input.key,80).toLowerCase();
  if(!name||!key)throw new TypeError('У каждого параметра должны быть name и key.');
  const unit=input.unit||'mm',valueMm=toMillimetres(Number(input.value),unit);
  const evidence=input.evidence||'inferred';
  if(!EVIDENCE.has(evidence))throw new TypeError('Неизвестный тип доказательства.');
  const source=input.source||{};
  const url=cleanText(source.url,2000);
  if(url&&!/^https?:\/\//i.test(url))throw new TypeError('Источник должен быть HTTP(S)-ссылкой.');
  const sourceType=source.type||'secondary';
  if(!SOURCES.has(sourceType))throw new TypeError('Неизвестный тип источника.');
  const confidence=Number(input.confidence??(evidence==='manufacturer'||evidence==='technical-drawing'||evidence==='official-manual'?0.98:evidence==='measured'?0.9:0.45));
  if(!finite(confidence)||confidence<0||confidence>1)throw new RangeError('Уверенность должна быть от 0 до 1.');
  return {
    id:cleanText(input.id,100)||'dim-'+Math.random().toString(36).slice(2,11),
    key,name,valueMm,displayUnit:unit,evidence,confidence,
    variant:cleanText(input.variant,160)||'unspecified',
    source:{type:sourceType,title:cleanText(source.title,240),publisher:cleanText(source.publisher,160),url,author:cleanText(source.author,160),publishedAt:cleanText(source.publishedAt,40),accessedAt:cleanText(source.accessedAt,40),page:cleanText(source.page,80),notes:cleanText(source.notes,500)},
    status:['manufacturer','technical-drawing','official-manual','standard','measured'].includes(evidence)&&confidence>=0.9&&!!url?'verified':'unverified',
    createdAt:cleanText(input.createdAt,40)||new Date().toISOString()
  };
}
export function createDimensionDatabase({objectId,name,variant,dimensions=[]}={}) {
  if(!cleanText(objectId,120)||!cleanText(name,160))throw new TypeError('Нужны идентификатор и название объекта.');
  return {schemaVersion:DIMENSION_SCHEMA_VERSION,objectId:cleanText(objectId,120),name:cleanText(name,160),variant:cleanText(variant,160)||'unspecified',units:'mm',dimensions:dimensions.map(d=>createDimensionRecord({...d,value:d.value??d.valueMm,unit:d.unit??'mm',variant:d.variant||variant||'unspecified'})),updatedAt:new Date().toISOString()};
}
export function addDimension(database,input) {
  validateDimensionDatabase(database);
  const record=createDimensionRecord({...input,variant:input.variant||database.variant});
  return {...database,dimensions:[...database.dimensions.filter(d=>d.id!==record.id),record],updatedAt:new Date().toISOString()};
}
export function validateDimensionDatabase(db) {
  if(!db||db.schemaVersion!==DIMENSION_SCHEMA_VERSION||!Array.isArray(db.dimensions)||!db.objectId)throw new TypeError('Формат базы размеров WorldForge не поддерживается.');
  const ids=new Set();
  for(const d of db.dimensions){if(!d.id||ids.has(d.id)||!finite(d.valueMm)||d.valueMm<=0||!EVIDENCE.has(d.evidence))throw new TypeError('База содержит повреждённую или повторяющуюся запись размера.');ids.add(d.id)}
  return {valid:true,records:db.dimensions.length};
}
export function summarizeDimensionConflicts(records,{relativeTolerance=.03,absoluteToleranceMm=.5}={}) {
  if(!Array.isArray(records)||!finite(relativeTolerance)||relativeTolerance<0||!finite(absoluteToleranceMm)||absoluteToleranceMm<0)throw new TypeError('Неверные параметры анализа расхождений.');
  const groups=new Map();for(const d of records){if(!finite(d.valueMm)||d.valueMm<=0)continue;const key=d.key+'|'+(d.variant||'unspecified');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(d)}
  return [...groups].map(([key,items])=>{const values=items.map(d=>d.valueMm),min=Math.min(...values),max=Math.max(...values),mean=values.reduce((a,b)=>a+b,0)/values.length,relative=(max-min)/(mean||1);return {key,variant:key.split('|').slice(1).join('|'),count:items.length,minMm:min,maxMm:max,meanMm:mean,spreadMm:max-min,relativeSpread:relative,conflict:items.length>1&&(max-min)>Math.max(absoluteToleranceMm,mean*relativeTolerance),records:items.slice().sort((a,b)=>b.confidence-a.confidence)}}).sort((a,b)=>a.key.localeCompare(b.key));
}
export function chooseDimension(records,key,{variant='unspecified',allowEstimates=false}={}) {
  const candidates=records.filter(d=>d.key===key&&(d.variant===variant||variant==='*')&&(allowEstimates||!['image-estimate','inferred'].includes(d.evidence)));
  if(!candidates.length)return null;
  return candidates.sort((a,b)=>Number(b.status==='verified')-Number(a.status==='verified')||b.confidence-a.confidence)[0];
}
// Scale is world units per source pixel. The known physical span must correspond to the exact pixel endpoints.
export function calibrateProjection({pixelSpan,physicalValue,unit='mm',worldUnitsPerMetre=1}={}) {
  if(!finite(pixelSpan)||pixelSpan<=0||!finite(worldUnitsPerMetre)||worldUnitsPerMetre<=0)throw new RangeError('Пиксельный интервал и масштаб сцены должны быть положительными.');
  const mm=toMillimetres(Number(physicalValue),unit);
  return {pixelSpan,physicalMm:mm,mmPerPixel:mm/pixelSpan,worldUnitsPerPixel:(mm/1000)*worldUnitsPerMetre/pixelSpan,worldUnitsPerMetre,calibration:'single-known-span',uncertainty:'perspective and endpoint selection are not corrected'};
}
export function dimensionsToWorld(dimensions,{worldUnitsPerMetre=1}={}) {
  if(!Array.isArray(dimensions)||!finite(worldUnitsPerMetre)||worldUnitsPerMetre<=0)throw new TypeError('Неверные параметры пересчёта в сцену.');
  return Object.fromEntries(dimensions.map(d=>[d.key,d.valueMm/1000*worldUnitsPerMetre]));
}
// Least-squares 2D similarity transform: rotation + uniform scale + translation; reflection is deliberately not implicit.
export function fitProjectionAlignment(sourcePoints,targetPoints) {
  if(!Array.isArray(sourcePoints)||sourcePoints.length!==targetPoints?.length||sourcePoints.length<2)throw new TypeError('Для совмещения нужны минимум две парные контрольные точки.');
  for(const p of [...sourcePoints,...targetPoints])if(!p||!finite(p.x)||!finite(p.y))throw new TypeError('Контрольные точки должны иметь конечные координаты.');
  const mean=pts=>pts.reduce((s,p)=>({x:s.x+p.x/pts.length,y:s.y+p.y/pts.length}),{x:0,y:0});
  const a=mean(sourcePoints),b=mean(targetPoints);let dot=0,cross=0,norm=0;
  for(let i=0;i<sourcePoints.length;i++){const x=sourcePoints[i].x-a.x,y=sourcePoints[i].y-a.y,u=targetPoints[i].x-b.x,v=targetPoints[i].y-b.y;dot+=x*u+y*v;cross+=x*v-y*u;norm+=x*x+y*y}
  if(norm<1e-10)throw new RangeError('Исходные контрольные точки совпадают.');
  const angle=Math.atan2(cross,dot),scale=Math.hypot(dot,cross)/norm,c=Math.cos(angle),s=Math.sin(angle);
  const tx=b.x-scale*(c*a.x-s*a.y),ty=b.y-scale*(s*a.x+c*a.y);
  const transform=p=>({x:scale*(c*p.x-s*p.y)+tx,y:scale*(s*p.x+c*p.y)+ty});
  const errors=sourcePoints.map((p,i)=>{const q=transform(p);return Math.hypot(q.x-targetPoints[i].x,q.y-targetPoints[i].y)});
  const rms=Math.sqrt(errors.reduce((v,e)=>v+e*e,0)/errors.length);
  return {scale,rotationRadians:angle,translation:{x:tx,y:ty},rmsError:rms,maxError:Math.max(...errors),pointCount:errors.length,transform};
}
export function compareSilhouetteMasks(reference,candidate,{threshold=128}={}) {
  const valid=m=>m&&Number.isInteger(m.width)&&Number.isInteger(m.height)&&m.data?.length===m.width*m.height;
  if(!valid(reference)||!valid(candidate)||reference.width!==candidate.width||reference.height!==candidate.height)throw new TypeError('Маски сравнения должны иметь одинаковые размеры.');
  let intersection=0,union=0,refCount=0,candidateCount=0;
  for(let i=0;i<reference.data.length;i++){const a=reference.data[i]>=threshold,b=candidate.data[i]>=threshold;if(a)refCount++;if(b)candidateCount++;if(a&&b)intersection++;if(a||b)union++}
  return {iou:union?intersection/union:1,dice:refCount+candidateCount?2*intersection/(refCount+candidateCount):1,intersection,union,referencePixels:refCount,candidatePixels:candidateCount,areaRelativeError:refCount?Math.abs(candidateCount-refCount)/refCount:(candidateCount?Infinity:0)};
}
export function buildEngineeringSearchQueries({objectName,variant='',manufacturer='',partNumber=''}={}) {
  const object=cleanText(objectName,160),v=cleanText(variant,160),m=cleanText(manufacturer,120),p=cleanText(partNumber,100);
  if(!object)throw new TypeError('Укажи название объекта для поиска.');
  const exact=[m,object,v,p].filter(Boolean).join(' ');
  const queries=[
    {label:'Официальная техническая документация',query:exact+' official technical data dimensions manufacturer'},
    {label:'Чертежи и размерные схемы',query:exact+' dimensioned technical drawing dimensions'},
    {label:'Руководства и каталоги',query:exact+' official manual specification dimensional drawing filetype:pdf'},
    {label:'Стандарты и нормативные размеры',query:exact+' dimensional standard specification'}
  ];
  return queries.map(q=>({...q,searchUrl:'https://www.google.com/search?q='+encodeURIComponent(q.query)}));
}
export function createProjectionComparison({projection,referenceUrl='',referenceWidth,referenceHeight,landmarks=[],calibration=null,sourceId=''}={}) {
  if(!PROJECTIONS.has(projection))throw new TypeError('Неизвестная проекция.');
  if(!Number.isInteger(referenceWidth)||!Number.isInteger(referenceHeight)||referenceWidth<1||referenceHeight<1)throw new RangeError('Размеры изображения-референса заданы неверно.');
  if(!Array.isArray(landmarks))throw new TypeError('Контрольные точки должны быть массивом.');
  return {projection,referenceUrl:cleanText(referenceUrl,2000),referenceWidth,referenceHeight,landmarks:landmarks.map((p,i)=>({id:cleanText(p.id,80)||'landmark-'+i,label:cleanText(p.label,120),x:Number(p.x),y:Number(p.y)})),calibration,sourceId:cleanText(sourceId,160)};
}
export function dimensionDatabaseToJSON(database) {
  validateDimensionDatabase(database);return JSON.stringify(database,null,2);
}
export function dimensionDatabaseFromJSON(textValue) {
  let parsed;try{parsed=JSON.parse(textValue)}catch{throw new TypeError('Файл базы размеров содержит некорректный JSON.')}
  validateDimensionDatabase(parsed);return parsed;
}
