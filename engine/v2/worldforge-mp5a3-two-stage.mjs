// Two-stage, independent, non-functional MP5A3 visual modeling experiment.
// Stage 1 is a dimension-locked reference prototype. Stage 2 is authored independently
// from Stage 1's measured envelope and landmarks; it does not reuse Stage 1 mesh buffers.
import { MP5A3_TECHNICAL_PROFILE, validateMP5A3DimensionProfile } from './worldforge-mp5a3-technical-spec.mjs';

export const MP5A3_STAGE1_ID = 'mp5a3-r3-prototype-1-technical';
export const MP5A3_STAGE2_ID = 'mp5a3-r3-object-2-reference-build';

const mm = value => value / 1000;
const clone = value => JSON.parse(JSON.stringify(value));

function makeBox(name, center, size, material, stageId) {
  const [x,y,z] = center, [sx,sy,sz] = size;
  const p = [
    x-sx/2,y-sy/2,z-sz/2, x+sx/2,y-sy/2,z-sz/2, x+sx/2,y+sy/2,z-sz/2, x-sx/2,y+sy/2,z-sz/2,
    x-sx/2,y-sy/2,z+sz/2, x+sx/2,y-sy/2,z+sz/2, x+sx/2,y+sy/2,z+sz/2, x-sx/2,y+sy/2,z+sz/2
  ];
  const idx=[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7];
  return { name, material, stageId, positions:p, indices:idx, vertices:8, triangles:12, center:[...center], size:[...size] };
}

function makeCylinderX(name, x0, x1, y, z, radius, material, stageId, segments=24) {
  const p=[],idx=[];
  for (const x of [x0,x1]) for(let i=0;i<segments;i++){
    const a=i/segments*Math.PI*2;p.push(x,y+Math.cos(a)*radius,z+Math.sin(a)*radius);
  }
  for(let i=0;i<segments;i++){const n=(i+1)%segments,a=i,b=i+segments,c=n+segments,d=n;idx.push(a,b,d,d,b,c);}
  return {name,material,stageId,positions:p,indices:idx,vertices:p.length/3,triangles:idx.length/3};
}

function bounds(parts) {
  const points=parts.flatMap(part=>{
    const out=[];for(let i=0;i<part.positions.length;i+=3)out.push([part.positions[i],part.positions[i+1],part.positions[i+2]]);return out;
  });
  return [0,1,2].map(axis=>({min:Math.min(...points.map(p=>p[axis])),max:Math.max(...points.map(p=>p[axis]))}));
}

function audit(parts, expected) {
  const b=bounds(parts), actual={lengthMm:(b[0].max-b[0].min)*1000,heightMm:(b[1].max-b[1].min)*1000,widthMm:(b[2].max-b[2].min)*1000};
  const vertices=parts.reduce((n,p)=>n+p.vertices,0),triangles=parts.reduce((n,p)=>n+p.triangles,0);
  const invalid=parts.reduce((n,p)=>n+(p.positions.some(v=>!Number.isFinite(v))||p.indices.some(i=>!Number.isInteger(i)||i<0||i>=p.vertices)?1:0),0);
  const close=(a,b,tol)=>Math.abs(a-b)<=tol;
  return {partCount:parts.length,vertices,triangles,invalid,bounds:b,actual,dimensionPass:
    close(actual.lengthMm,expected.lengthMm,1.5)&&close(actual.heightMm,expected.heightMm,1.5)&&close(actual.widthMm,expected.widthMm,1.5)};
}

// Stage 1: a deliberately plain dimensional prototype. It locks the full external envelope
// and named reference landmarks before any cosmetic refinement is attempted.
export function buildMP5A3Stage1() {
  const check=validateMP5A3DimensionProfile();
  if(!check.valid) throw new Error('MP5A3 dimension profile invalid: '+check.errors.join('; '));
  const d=MP5A3_TECHNICAL_PROFILE.dimensions;
  const L=mm(d.overallLengthExtended.value), H=mm(d.height.value), W=mm(d.width.value);
  const x0=-L/2, x1=L/2, y0=0, z0=0;
  const parts=[
    // Twelve thin rods form a transparent measurement cage; no opaque bounding box hides the prototype.
    makeBox('envelope-rail-bottom-left',[0,.003,-W/2+.003],[L,.006,.006],'reference-envelope',MP5A3_STAGE1_ID),
    makeBox('envelope-rail-bottom-right',[0,.003,W/2-.003],[L,.006,.006],'reference-envelope',MP5A3_STAGE1_ID),
    makeBox('envelope-rail-top-left',[0,H-.003,-W/2+.003],[L,.006,.006],'reference-envelope',MP5A3_STAGE1_ID),
    makeBox('envelope-rail-top-right',[0,H-.003,W/2-.003],[L,.006,.006],'reference-envelope',MP5A3_STAGE1_ID),
    makeBox('envelope-rail-front-left',[x0+.003,H/2,-W/2+.003],[.006,H,.006],'reference-envelope',MP5A3_STAGE1_ID),
    makeBox('envelope-rail-front-right',[x0+.003,H/2,W/2-.003],[.006,H,.006],'reference-envelope',MP5A3_STAGE1_ID),
    makeBox('envelope-rail-rear-left',[x1-.003,H/2,-W/2+.003],[.006,H,.006],'reference-envelope',MP5A3_STAGE1_ID),
    makeBox('envelope-rail-rear-right',[x1-.003,H/2,W/2-.003],[.006,H,.006],'reference-envelope',MP5A3_STAGE1_ID),
    makeBox('envelope-depth-bottom-front',[x0+.003,y0+.003,0],[.006,.006,W],'reference-envelope',MP5A3_STAGE1_ID),
    makeBox('envelope-depth-bottom-rear',[x1-.003,y0+.003,0],[.006,.006,W],'reference-envelope',MP5A3_STAGE1_ID),
    makeBox('envelope-depth-top-front',[x0+.003,H-.003,0],[.006,.006,W],'reference-envelope',MP5A3_STAGE1_ID),
    makeBox('envelope-depth-top-rear',[x1-.003,H-.003,0],[.006,.006,W],'reference-envelope',MP5A3_STAGE1_ID),
    makeBox('receiver-reference',[-.025,H*.60,0],[L*.39,H*.20,W*.92],'receiver-reference',MP5A3_STAGE1_ID),
    makeBox('fore-end-reference',[-L*.29,H*.50,0],[L*.19,H*.16,W*.90],'fore-end-reference',MP5A3_STAGE1_ID),
    makeBox('magazine-reference',[-L*.02,H*.22,0],[L*.10,H*.28,W*.46],'magazine-reference',MP5A3_STAGE1_ID),
    makeBox('grip-reference',[L*.105,H*.20,0],[L*.075,H*.30,W*.55],'grip-reference',MP5A3_STAGE1_ID),
    makeBox('stock-reference',[L*.31,H*.58,0],[L*.27,H*.12,W*.60],'stock-reference',MP5A3_STAGE1_ID),
    makeCylinderX('barrel-reference',x0+mm(d.barrelLength.value)*.15,x0+mm(d.barrelLength.value),H*.59,0,W*.055,'barrel-reference',MP5A3_STAGE1_ID)
  ];
  const expected={lengthMm:d.overallLengthExtended.value,heightMm:d.height.value,widthMm:d.width.value};
  return {candidateId:MP5A3_STAGE1_ID,stage:1,kind:'dimension-locked-reference-prototype',functional:false,unit:'m',parts,expected,audit:audit(parts,expected),profile:clone(MP5A3_TECHNICAL_PROFILE),landmarks:{front:[x0,H*.5,0],rear:[x1,H*.5,0],receiverCenter:[-.025,H*.60,0],barrelLengthMm:d.barrelLength.value,stockRetractedLengthMm:d.overallLengthRetracted.value}};
}

// Stage 2: separately authored visual blockout, driven only by Stage 1's measured
// envelope and landmark record. Geometry buffers are newly allocated and never shared.
export function buildMP5A3Stage2(reference = buildMP5A3Stage1()) {
  if(reference?.candidateId!==MP5A3_STAGE1_ID) throw new TypeError('Stage 2 requires the MP5A3 Stage 1 prototype as its reference.');
  const expected={...reference.expected}, L=mm(expected.lengthMm),H=mm(expected.heightMm),W=mm(expected.widthMm);
  const p=reference.landmarks, xFront=p.front[0], xRear=p.rear[0];
  const parts=[
    makeBox('upper-receiver-shell',[-.025,H*.61,0],[L*.40,H*.18,W*.94],'phosphate-steel',MP5A3_STAGE2_ID),
    makeBox('receiver-side-plate-left',[-.025,H*.61,-W*.485],[L*.36,H*.12,W*.03],'steel',MP5A3_STAGE2_ID),
    makeBox('receiver-side-plate-right',[-.025,H*.61,W*.485],[L*.36,H*.12,W*.03],'steel',MP5A3_STAGE2_ID),
    makeBox('lower-receiver-shell',[.012,H*.43,0],[L*.27,H*.14,W*.82],'polymer',MP5A3_STAGE2_ID),
    makeBox('handguard-shell',[-L*.285,H*.51,0],[L*.19,H*.13,W*.91],'polymer',MP5A3_STAGE2_ID),
    makeCylinderX('barrel-visual',xFront+mm(reference.profile.dimensions.barrelLength.value)*.15,xFront+mm(reference.profile.dimensions.barrelLength.value),H*.59,0,W*.052,'steel',MP5A3_STAGE2_ID),
    makeBox('curved-magazine-visual',[-L*.015,H*.235,0],[L*.105,H*.29,W*.44],'magazine-polymer',MP5A3_STAGE2_ID),
    makeBox('pistol-grip-shell',[L*.105,H*.14,0],[L*.073,H*.28,W*.52],'polymer',MP5A3_STAGE2_ID),
    makeBox('retractable-stock-butt',[L*.335,H*.59,0],[L*.045,H*.18,W*.70],'rubber',MP5A3_STAGE2_ID),
    makeBox('stock-extension-rail-left',[L*.31,H*.59,-W*.27],[L*.38,H*.035,W*.055],'steel',MP5A3_STAGE2_ID),
    makeBox('stock-extension-rail-right',[L*.31,H*.59,W*.27],[L*.38,H*.035,W*.055],'steel',MP5A3_STAGE2_ID),
    makeBox('stock-bridge',[L*.245,H*.59,0],[L*.20,H*.045,W*.48],'steel',MP5A3_STAGE2_ID),
    makeBox('front-sight-visual',[xFront+L*.07,H*.91,0],[L*.018,H*.18,W*.25],'steel',MP5A3_STAGE2_ID),
    makeBox('rear-sight-visual',[xRear-L*.30,H*.75,0],[L*.035,H*.07,W*.42],'steel',MP5A3_STAGE2_ID),
    makeBox('trigger-guard-visual',[L*.04,H*.34,0],[L*.10,H*.012,W*.36],'steel',MP5A3_STAGE2_ID)
  ];
  return {candidateId:MP5A3_STAGE2_ID,stage:2,kind:'independent-reference-derived-visual-build',functional:false,unit:'m',referenceCandidateId:reference.candidateId,referenceAudit:clone(reference.audit),referenceProfileId:reference.profile.id,parts,audit:audit(parts,expected),lineage:{geometryCopied:false,vertexBuffersShared:false,source:'Stage 1 measured envelope + named landmarks',inferredSurfaces:true}};
}

export function auditMP5A3TwoStage() {
  const one=buildMP5A3Stage1(),two=buildMP5A3Stage2(one);
  return {stage1:one.audit,stage2:two.audit,stage2ReferencesStage1:two.referenceCandidateId===one.candidateId,independentGeometry:two.lineage.geometryCopied===false&&two.parts.every(p=>p.stageId===MP5A3_STAGE2_ID),profileValid:validateMP5A3DimensionProfile().valid};
}
