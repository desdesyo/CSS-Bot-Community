// Multi-view reference inspection. This module compares supplied masks/landmarks;
// it does not pretend to discover camera pose or landmarks automatically.
import { compareSilhouetteMasks, fitProjectionAlignment } from './worldforge-dimensions.mjs';
export const REQUIRED_REFERENCE_VIEWS = Object.freeze(['front','rear','left','right','top','bottom','oblique']);
const ORTHO_GROUPS = Object.freeze({front:['front','rear'],side:['left','right'],vertical:['top','bottom']});
const finite = Number.isFinite;
const clamp = (v,a=0,b=1)=>Math.max(a,Math.min(b,v));

function normalizePoints(points,width,height) {
  if (!Array.isArray(points)) return [];
  return points.map(p=>({x:Number(p.x)/width,y:Number(p.y)/height})).filter(p=>finite(p.x)&&finite(p.y));
}
export function inspectReferenceViews(referenceViews, { minimumViews=3, minimumIoU=.72, minimumLandmarkAccuracy=.8 } = {}) {
  if (!Array.isArray(referenceViews)) throw new TypeError('Reference views must be an array.');
  const seen = new Set(), views=[];
  for (const ref of referenceViews) {
    if (!ref || !REQUIRED_REFERENCE_VIEWS.includes(ref.view)) throw new TypeError('Unknown or missing reference projection.');
    if (seen.has(ref.view)) throw new TypeError('Duplicate reference projection: '+ref.view);
    seen.add(ref.view);
    const result={view:ref.view,score:0,metrics:{},warnings:[]};
    if (ref.referenceMask && ref.candidateMask) {
      const silhouette=compareSilhouetteMasks(ref.referenceMask,ref.candidateMask);
      result.metrics.silhouette=silhouette;
      result.score+=.7*silhouette.iou;
      if (silhouette.iou<minimumIoU) result.warnings.push('silhouette-below-threshold');
    }
    if (Array.isArray(ref.referenceLandmarks) && Array.isArray(ref.candidateLandmarks)) {
      if (!Number.isInteger(ref.width)||!Number.isInteger(ref.height)||ref.width<1||ref.height<1) throw new TypeError('Landmark comparison requires reference width and height.');
      const a=normalizePoints(ref.referenceLandmarks,ref.width,ref.height);
      const b=normalizePoints(ref.candidateLandmarks,ref.width,ref.height);
      if (a.length!==b.length || a.length<2) throw new TypeError('Each view needs at least two paired landmarks.');
      const fit=fitProjectionAlignment(b,a);
      const normalizedError=fit.rmsError/Math.SQRT2;
      const accuracy=clamp(1-normalizedError/.08);
      result.metrics.landmarks={count:a.length,rmsNormalizedError:normalizedError,accuracy,scale:fit.scale,rotationRadians:fit.rotationRadians};
      result.score+=.3*accuracy;
      if (accuracy<minimumLandmarkAccuracy) result.warnings.push('landmark-fit-below-threshold');
    }
    if (!result.metrics.silhouette && !result.metrics.landmarks) {
      result.warnings.push('no-comparable-image-data');
      result.score=0;
    } else if (!result.metrics.silhouette) result.score=result.metrics.landmarks.accuracy;
    else if (!result.metrics.landmarks) result.score=result.metrics.silhouette.iou;
    result.score=clamp(result.score);
    views.push(result);
  }
  const count=views.length;
  const coverage={
    count, minimumViews, sufficient:count>=minimumViews,
    groups:Object.fromEntries(Object.entries(ORTHO_GROUPS).map(([k,values])=>[k,values.some(v=>seen.has(v))])),
    missing:REQUIRED_REFERENCE_VIEWS.filter(v=>!seen.has(v))
  };
  const average=count?views.reduce((s,v)=>s+v.score,0)/count:0;
  const releaseCoverage=coverage.sufficient&&Object.values(coverage.groups).every(Boolean);
  return {
    schema:'worldforge.reference-inspection.v1',coverage,views,averageScore:average,
    releaseEligible:releaseCoverage&&views.every(v=>v.warnings.length===0),
    blockers:[...(releaseCoverage?[]:['insufficient-orthographic-coverage']),...views.flatMap(v=>v.warnings.map(w=>v.view+':'+w))]
  };
}

function applyComponentTransform(point, component, byId, seen=new Set()) {
  const id=component?.componentId||component?.id;
  if(id&&seen.has(id))throw new TypeError('Component transform hierarchy contains a cycle.');
  if(id)seen.add(id);
  const source=byId.get(id)||component, t=source.transform||{};
  let [x,y,z]=point,scale=t.scale||[1,1,1],rotation=t.rotation||[0,0,0],position=t.position||[0,0,0];
  x*=scale[0]??1;y*=scale[1]??1;z*=scale[2]??1;
  let c=Math.cos(rotation[0]||0),s=Math.sin(rotation[0]||0);[y,z]=[y*c-z*s,y*s+z*c];
  c=Math.cos(rotation[1]||0);s=Math.sin(rotation[1]||0);[x,z]=[x*c+z*s,-x*s+z*c];
  c=Math.cos(rotation[2]||0);s=Math.sin(rotation[2]||0);[x,y]=[x*c-y*s,x*s+y*c];
  const result=[x+(position[0]||0),y+(position[1]||0),z+(position[2]||0)];
  if(source.parent){const parent=byId.get(source.parent);if(!parent)throw new TypeError('Unknown parent transform: '+source.parent);return applyComponentTransform(result,parent,byId,seen);}
  return result;
}

export function rasterizeAssemblySilhouette(assembly, view, { size=256, targetFraction=.82 } = {}) {
  if(!assembly||!Array.isArray(assembly.components)||!assembly.components.length)throw new TypeError('A built assembly is required for silhouette projection.');
  if(!REQUIRED_REFERENCE_VIEWS.includes(view))throw new TypeError('Unknown silhouette projection: '+view);
  if(!Number.isInteger(size)||size<16||size>1024||!finite(targetFraction)||targetFraction<=0||targetFraction>1)throw new RangeError('Silhouette raster settings are invalid.');
  const sources=new Map((assembly.brief?.components||[]).map(c=>[c.id,c]));
  const triangles=[],points=[];
  for(const component of assembly.components){
    const positions=component.positions||[],indices=component.indices||[];
    if(positions.length%3||indices.length%3)throw new TypeError('Malformed component buffers cannot be projected.');
    const transformed=[];
    for(let i=0;i<positions.length;i+=3){
      const p=applyComponentTransform([positions[i],positions[i+1],positions[i+2]],component,sources);
      if(!p.every(finite))throw new TypeError('Non-finite transformed vertex in silhouette projection.');
      transformed.push(p);points.push(p);
    }
    for(let i=0;i<indices.length;i+=3){
      const a=transformed[indices[i]],b=transformed[indices[i+1]],c=transformed[indices[i+2]];
      if(!a||!b||!c)throw new TypeError('Invalid triangle index in silhouette projection.');
      triangles.push([a,b,c]);
    }
  }
  if(!points.length||!triangles.length)throw new TypeError('Assembly has no triangles to project.');
  const project=p=>view==='front'?[p[0],p[1]]:view==='rear'?[-p[0],p[1]]:view==='left'?[p[2],p[1]]:view==='right'?[-p[2],p[1]]:view==='top'?[p[0],p[2]]:[p[0],-p[2]];
  const projected=points.map(project);let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;for(const p of projected){minX=Math.min(minX,p[0]);maxX=Math.max(maxX,p[0]);minY=Math.min(minY,p[1]);maxY=Math.max(maxY,p[1]);}
  const spanX=Math.max(1e-8,maxX-minX),spanY=Math.max(1e-8,maxY-minY),scale=size*targetFraction/Math.max(spanX,spanY);
  const map=p=>({x:(size-(spanX*scale))/2+(p[0]-minX)*scale,y:(size-(spanY*scale))/2+(maxY-p[1])*scale});
  const data=new Uint8Array(size*size);
  for(const tri of triangles){
    const [a,b,c]=tri.map(p=>map(project(p)));
    const area=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
    if(Math.abs(area)<1e-8)continue;
    const minXpx=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))),maxXpx=Math.min(size-1,Math.ceil(Math.max(a.x,b.x,c.x)));
    const minYpx=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))),maxYpx=Math.min(size-1,Math.ceil(Math.max(a.y,b.y,c.y)));
    for(let y=minYpx;y<=maxYpx;y++)for(let x=minXpx;x<=maxXpx;x++){
      const px=x+.5,py=y+.5;
      const e1=(b.x-a.x)*(py-a.y)-(b.y-a.y)*(px-a.x);
      const e2=(c.x-b.x)*(py-b.y)-(c.y-b.y)*(px-b.x);
      const e3=(a.x-c.x)*(py-c.y)-(a.y-c.y)*(px-c.x);
      if((e1>=-1e-7&&e2>=-1e-7&&e3>=-1e-7)||(e1<=1e-7&&e2<=1e-7&&e3<=1e-7))data[y*size+x]=255;
    }
  }
  if(!data.some(v=>v>=128))throw new TypeError('Projected geometry produced an empty silhouette.');
  return {width:size,height:size,data,view};
}
