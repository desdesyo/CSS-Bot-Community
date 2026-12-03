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
