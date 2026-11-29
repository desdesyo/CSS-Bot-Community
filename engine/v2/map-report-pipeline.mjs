// Deterministic bot-independent map coverage and resilient GitHub report uploads.
const PLAYABLE_REPORT_BOUNDS=Object.freeze({minX:-51,maxX:51,minZ:-40,maxZ:40});
const SNAPSHOT_COLUMNS=5,SNAPSHOT_ROWS=6;
export const MAP_SNAPSHOT_DIRECTIONS=Object.freeze([
  Object.freeze({x:0,z:1}),Object.freeze({x:1,z:0}),Object.freeze({x:0,z:-1}),Object.freeze({x:-1,z:0})
]);
const DIAGONAL=Math.SQRT1_2;
export const MAP_SNAPSHOT_DIRECTIONS_8=Object.freeze([
  Object.freeze({x:0,z:1}),Object.freeze({x:DIAGONAL,z:DIAGONAL}),Object.freeze({x:1,z:0}),Object.freeze({x:DIAGONAL,z:-DIAGONAL}),
  Object.freeze({x:0,z:-1}),Object.freeze({x:-DIAGONAL,z:-DIAGONAL}),Object.freeze({x:-1,z:0}),Object.freeze({x:-DIAGONAL,z:DIAGONAL})
]);
export function resolveMapSnapshotBounds(bounds){
  const values=[bounds?.minX,bounds?.maxX,bounds?.minZ,bounds?.maxZ];
  if(values.every(Number.isFinite)&&bounds.maxX-bounds.minX>=10&&bounds.maxZ-bounds.minZ>=10){
    const minX=Math.max(PLAYABLE_REPORT_BOUNDS.minX,bounds.minX),maxX=Math.min(PLAYABLE_REPORT_BOUNDS.maxX,bounds.maxX);
    const minZ=Math.max(PLAYABLE_REPORT_BOUNDS.minZ,bounds.minZ),maxZ=Math.min(PLAYABLE_REPORT_BOUNDS.maxZ,bounds.maxZ);
    if(maxX-minX>=10&&maxZ-minZ>=10)return {minX,maxX,minZ,maxZ,source:'validated-playable-bounds'};
  }
  return {...PLAYABLE_REPORT_BOUNDS,source:'safe-playable-bounds-fallback'};
}
export function getMapSnapshotZoneBounds(point,bounds){
  bounds=resolveMapSnapshotBounds(bounds);
  if(!Number.isInteger(point?.index)||point.index<1||point.index>SNAPSHOT_COLUMNS*SNAPSHOT_ROWS)return {...bounds};
  const column=(point.index-1)%SNAPSHOT_COLUMNS,row=Math.floor((point.index-1)/SNAPSHOT_COLUMNS);
  const cellWidth=(bounds.maxX-bounds.minX)/SNAPSHOT_COLUMNS,cellDepth=(bounds.maxZ-bounds.minZ)/SNAPSHOT_ROWS;
  return {
    minX:bounds.minX+column*cellWidth,maxX:bounds.minX+(column+1)*cellWidth,
    minZ:bounds.minZ+row*cellDepth,maxZ:bounds.minZ+(row+1)*cellDepth
  };
}
export function buildMapSnapshotGrid(bounds, samples = []) {
  bounds=resolveMapSnapshotBounds(bounds);
  const points=[];
  for(let row=0;row<SNAPSHOT_ROWS;row++)for(let column=0;column<SNAPSHOT_COLUMNS;column++){
    const x=bounds.minX+(column+.5)*(bounds.maxX-bounds.minX)/SNAPSHOT_COLUMNS;
    const z=bounds.minZ+(row+.5)*(bounds.maxZ-bounds.minZ)/SNAPSHOT_ROWS;
    let nearby=null,nearest=18;
    for(const sample of samples){if(!Number.isFinite(sample?.x)||!Number.isFinite(sample?.z))continue;const distance=Math.hypot(sample.x-x,sample.z-z);if(distance<nearest){nearest=distance;nearby=sample;}}
    const point={x,z,index:points.length+1,source:'map-grid',team:nearby?.team||'map',botId:nearby?.botId??null,t:nearby?.t??null};
    point.zoneBounds=getMapSnapshotZoneBounds(point,bounds);
    points.push(point);
  }
  return points;
}
export function validateMapSnapshotPoints(points,bounds){
  bounds=resolveMapSnapshotBounds(bounds);
  if(!Array.isArray(points)||points.length!==SNAPSHOT_COLUMNS*SNAPSHOT_ROWS)throw new Error('Сетка снимков должна содержать ровно 30 точек');
  const seen=new Set();
  for(let i=0;i<points.length;i++){const p=points[i];if(!Number.isFinite(p?.x)||!Number.isFinite(p?.z))throw new Error('Некорректные координаты зоны '+(i+1));if(p.x<bounds.minX||p.x>bounds.maxX||p.z<bounds.minZ||p.z>bounds.maxZ)throw new Error('Зона '+(i+1)+' находится за границами карты');const key=p.x.toFixed(4)+':'+p.z.toFixed(4);if(seen.has(key))throw new Error('Повтор координат зоны '+(i+1));seen.add(key);if(p.index!==i+1||p.source!=='map-grid')throw new Error('Нарушен порядок или источник зоны '+(i+1));}
  return true;
}

/** Select a camera only inside its own 5x6 grid cell; never silently use a blocked origin. */
export function selectMapSnapshotCameraPosition(point,candidates,bounds,maxOffsetMeters=11.5){
  if(!Number.isFinite(point?.x)||!Number.isFinite(point?.z))throw new Error('Некорректная исходная точка камеры');
  bounds=resolveMapSnapshotBounds(bounds);
  const zone=getMapSnapshotZoneBounds(point,bounds),margin=.7;
  const safe=(candidates||[]).filter(candidate=>{
    if(!Number.isFinite(candidate?.x)||!Number.isFinite(candidate?.z)||candidate.positionClear===false)return false;
    if(candidate.x<=Math.max(bounds.minX+1,zone.minX+margin)||candidate.x>=Math.min(bounds.maxX-1,zone.maxX-margin)||candidate.z<=Math.max(bounds.minZ+1,zone.minZ+margin)||candidate.z>=Math.min(bounds.maxZ-1,zone.maxZ-margin))return false;
    return Math.hypot(candidate.x-point.x,candidate.z-point.z)<=maxOffsetMeters+1e-6;
  }).map(candidate=>({...candidate,offsetMeters:Math.hypot(candidate.x-point.x,candidate.z-point.z)})).sort((a,b)=>a.offsetMeters-b.offsetMeters);
  if(safe.length)return {...safe[0],positionClear:true,zoneBounds:zone};
  return {x:point.x,z:point.z,offsetMeters:0,positionClear:false,zoneBounds:zone,reason:'no-clear-position-inside-assigned-zone'};
}

/** Select a street-facing cardinal direction with real forward and lateral clearance. */
export function chooseMapSnapshotDirection(clearances,preferredIndex=0,minForwardMeters=14,minSideMeters=1.2){
  if(!Array.isArray(clearances)||(clearances.length!==4&&clearances.length!==8))return null;
  const directions=clearances.length===8?MAP_SNAPSHOT_DIRECTIONS_8:MAP_SNAPSHOT_DIRECTIONS,quarterTurn=clearances.length===8?2:1;
  let best=null;
  for(let index=0;index<directions.length;index++){
    const forward=Number(clearances[index]);
    const side=Math.min(Number(clearances[(index+quarterTurn)%directions.length]),Number(clearances[(index+directions.length-quarterTurn)%directions.length]));
    if(!Number.isFinite(forward)||!Number.isFinite(side)||forward<minForwardMeters||side<minSideMeters)continue;
    const score=forward+Math.min(side,24)*.75+(index===preferredIndex?1.15:0);
    if(!best||score>best.score)best={index,direction:directions[index],forwardClearanceMeters:forward,sideClearanceMeters:side,score};
  }
  return best;
}
export function measureRayAabbDistance(origin,direction,bounds,maxDistance=90){
  if(!origin||!direction||!bounds||!Number.isFinite(maxDistance)||maxDistance<=0)return null;
  let near=0,far=maxDistance;
  for(const axis of ['x','y','z']){
    const key=axis.toUpperCase(),o=Number(origin[axis]),d=Number(direction[axis]),min=Number(bounds['min'+key]),max=Number(bounds['max'+key]);
    if(![o,d,min,max].every(Number.isFinite)||min>max)return null;
    if(Math.abs(d)<1e-9){if(o<min||o>max)return null;continue;}
    let a=(min-o)/d,b=(max-o)/d;if(a>b){const swap=a;a=b;b=swap;}
    near=Math.max(near,a);far=Math.min(far,b);if(far<near)return null;
  }
  if(far<0||near>maxDistance)return null;
  return Math.max(0,near);
}

const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export async function uploadReportFile({fetchImpl=globalThis.fetch,apiUrl,headers,path,content,message,branch,retries=3,timeoutMs=20000,sleep=wait}){
  if(typeof fetchImpl!=='function')throw new Error('Fetch недоступен для отправки отчёта');
  const url=apiUrl.replace(/\/$/,'')+'/'+path.split('/').map(encodeURIComponent).join('/');
  const request=async(method,body)=>{const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),timeoutMs);try{return await fetchImpl(url,{method,headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(body),signal:controller.signal});}finally{clearTimeout(timer);}};
  let lastError;
  for(let attempt=0;attempt<retries;attempt++){
    try{
      let response=await request('PUT',{message,content,branch});let result=await response.json().catch(()=>({}));
      if(response.ok)return result;
      if(response.status===401||response.status===403)throw new Error('GitHub отклонил токен или права ('+response.status+'). Проверь Contents: Read and write.');
      if(response.status===409||response.status===422){
        const lookup=await fetchImpl(url+'?ref='+encodeURIComponent(branch),{method:'GET',headers});
        if(lookup.ok){const existing=await lookup.json();if(existing?.sha){response=await request('PUT',{message,content,branch,sha:existing.sha});result=await response.json().catch(()=>({}));if(response.ok)return result;}}
      }
      const transient=response.status===408||response.status===429||response.status>=500;
      if(!transient)throw new Error(result.message||('GitHub API HTTP '+response.status));
      lastError=new Error(result.message||('GitHub временно недоступен: HTTP '+response.status));
    }catch(error){if(/отклонил токен|Contents: Read and write/.test(String(error?.message)))throw error;lastError=error;}
    if(attempt+1<retries)await sleep(350*(2**attempt));
  }
  throw new Error('Не удалось загрузить '+path+' после '+retries+' попыток: '+String(lastError?.message||lastError));
}
