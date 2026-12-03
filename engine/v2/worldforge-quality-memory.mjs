// Opt-in local quality memory: stores rejected examples and corrective lessons, never credentials.
export const QUALITY_MEMORY_SCHEMA='worldforge.quality-memory.v1';
const clean=(v,n=600)=>String(v??'').trim().slice(0,n);
export function createQualityMemoryEntry({request,category='unknown',failure,lesson,referenceId='',componentIds=[]}={}) {
  if(!clean(request,2000)||!clean(failure,1000)||!clean(lesson,1000))throw new TypeError('A quality-memory entry needs request, failure and lesson.');
  return {schema:QUALITY_MEMORY_SCHEMA,id:'failure-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),createdAt:new Date().toISOString(),request:clean(request,2000),category:clean(category,80),failure:clean(failure,1000),lesson:clean(lesson,1000),referenceId:clean(referenceId,300),componentIds:Array.isArray(componentIds)?componentIds.map(v=>clean(v,100)).filter(Boolean).slice(0,64):[]};
}
export function recordQualityMemory(entry,{storage,key='worldforge-quality-memory-v1',limit=200}={}) {
  if(!storage||typeof storage.getItem!=='function'||typeof storage.setItem!=='function')throw new TypeError('Explicit writable storage adapter is required.');
  if(entry?.schema!==QUALITY_MEMORY_SCHEMA)throw new TypeError('Unsupported quality-memory entry.');
  let records=[];try{records=JSON.parse(storage.getItem(key)||'[]')}catch{records=[]}
  if(!Array.isArray(records))records=[];
  const signature=[entry.category,entry.failure,entry.lesson].join('|').toLowerCase();
  const duplicate=records.find(r=>[r.category,r.failure,r.lesson].join('|').toLowerCase()===signature);
  if(duplicate)return {stored:false,duplicate:true,records:records.length};
  records=[entry,...records].slice(0,Math.max(1,Math.min(1000,limit)));
  storage.setItem(key,JSON.stringify(records));
  return {stored:true,duplicate:false,records:records.length};
}
export function readQualityMemory({storage,key='worldforge-quality-memory-v1',category=null,limit=20}={}) {
  if(!storage||typeof storage.getItem!=='function')throw new TypeError('Explicit readable storage adapter is required.');
  let records;try{records=JSON.parse(storage.getItem(key)||'[]')}catch{records=[]}
  if(!Array.isArray(records))return [];
  return records.filter(r=>r?.schema===QUALITY_MEMORY_SCHEMA&&(!category||r.category===category)).slice(0,Math.max(0,limit));
}
export function exportQualityMemory(records) {
  if(!Array.isArray(records)||records.some(r=>r?.schema!==QUALITY_MEMORY_SCHEMA))throw new TypeError('Invalid quality-memory records.');
  return JSON.stringify({schema:QUALITY_MEMORY_SCHEMA,records},null,2);
}
export function importQualityMemory(json,{storage,key='worldforge-quality-memory-v1',limit=200}={}) {
  let payload;try{payload=JSON.parse(json)}catch{throw new TypeError('Quality-memory JSON is malformed.')}
  if(payload?.schema!==QUALITY_MEMORY_SCHEMA||!Array.isArray(payload.records))throw new TypeError('Unsupported quality-memory export.');
  let count=0;for(const entry of payload.records){if(entry?.schema!==QUALITY_MEMORY_SCHEMA)continue;const result=recordQualityMemory(entry,{storage,key,limit});if(result.stored)count++}
  return {imported:count,total:readQualityMemory({storage,key,limit:1000}).length};
}
