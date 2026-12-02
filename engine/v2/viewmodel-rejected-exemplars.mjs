/**
 * Permanent negative-example registry for SOLO weapon/viewmodel authoring.
 * These are historical failed MP5 candidates and forbidden construction
 * signatures. MP5A3 R4 is deliberately NOT listed: it is the accepted in-game
 * baseline and must remain protected.
 */
export const REJECTED_VIEWMODEL_EXEMPLARS = Object.freeze([
  {
    id:'mp5-legacy-worldforge-baseline',
    label:'Earlier legacy MP5 WorldForge model (pre-R4)',
    aliases:['legacy-worldforge-mp5-preview','mp5a3-worldforge-legacy','old-accepted-mp5-geometry','mp5a3-legacy-game-model'],
    signatures:['legacy-mp5-game-prop'],
    rejection:'The earlier in-game/WorldForge MP5 geometry was explicitly described as poor. Only its cropped PNG may be retained as a texture reference; never reuse its mesh or generator.'
  },
  {
    id:'mp5-legacy-photo-relief',
    label:'Legacy single-photo relief / shallow shell MP5',
    aliases:['mp5-photo-relief','single-photo-relief','photo-shell','solidified-photo','mp5a3-photo-shell'],
    signatures:['single-photo-relief','photo-shell','solidified-photo','2.5d-photo-extrusion','mirrored-photo-back'],
    rejection:'A single photograph extruded into a shallow or mirrored shell is not a full volumetric hard-surface model.'
  },
  {
    id:'mp5-r1-early-worldforge',
    label:'MP5A3 R1 early WorldForge reconstruction',
    aliases:['mp5a3-r1','mp5-r1','worldforge-mp5-r1','early-worldforge-mp5'],
    signatures:['mp5-r1-rough-parametric','legacy-mp5-photo-generator'],
    rejection:'R1 is a historical failed/obsolete candidate; do not copy its geometry or generator output.'
  },
  {
    id:'mp5-r2-parametric',
    label:'MP5A3 R2 parametric rebuild',
    aliases:['mp5a3-r2','mp5-r2','worldforge-mp5-rebuild-r2','r2-parametric-rebuild'],
    signatures:['mp5-r2-parametric','r2-parametric-rebuild'],
    rejection:'R2 parametric geometry was rejected as a source; do not reproduce its silhouette or reuse its mesh.'
  },
  {
    id:'mp5-r2-orange-stripe-refinement',
    label:'MP5A3 R2 narrow-body / orange-stripe refinement',
    aliases:['mp5a3-r2-orange','r2-orange-stripes','mp5-r2-refinement'],
    signatures:['receiver-width-scale-0.92','four-orange-receiver-stripes','r2-orange-stripe-layout'],
    rejection:'The 8% narrowed body and decorative orange receiver stripe treatment were not accepted as a professional MP5 result.'
  },
  {
    id:'mp5-r3-stage-one',
    label:'MP5A3 R3 dimension-locked Stage 1 envelope prototype',
    aliases:['mp5a3-r3-stage1','mp5a3-r3-stage-1','mp5-r3-prototype-1','r3-dimension-locked-envelope'],
    signatures:['dimension-locked-envelope-only','mp5-r3-stage-one'],
    rejection:'An external-envelope prototype is not a complete weapon model.'
  },
  {
    id:'mp5-r3-stage-two',
    label:'MP5A3 R3 Stage 2 independent reference build',
    aliases:['mp5a3-r3-stage2','mp5a3-r3-stage-2','mp5-r3-prototype-2','r3-independent-reference-build'],
    signatures:['r3-stage-two-landmark-rebuild','mp5-r3-stage-two'],
    rejection:'The R3 independent rebuild was explicitly rejected in visual acceptance and must not be continued or published.'
  },
  {
    id:'mp5-c1-clean-room',
    label:'MP5A3 C1 clean-room candidate',
    aliases:['mp5a3-c1','mp5-c1','worldforge-mp5-c1'],
    signatures:['mp5-c1-clean-room'],
    rejection:'C1 was removed as a failed candidate; it is not an approved source or quality target.'
  },
  {
    id:'mp5-c2-photo-solid',
    label:'MP5A3 C2 photo-solid mirrored-face candidate',
    aliases:['mp5a3-c2','mp5-c2','photo-solid-c2'],
    signatures:['photo-silhouette-front','mirrored-opposite-face','variable-depth-photo-shell','mp5-c2-photo-solid'],
    rejection:'C2 is a photo-faithful volumetric shell, not a fully authored factory-style 3D model.'
  }
]);

const normalize=value=>String(value??'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const flatten=value=>{
  if(value==null)return [];
  if(Array.isArray(value))return value.flatMap(flatten);
  if(typeof value==='object')return Object.entries(value).flatMap(([k,v])=>[k,...flatten(v)]);
  return [String(value)];
};

/** Returns hard rejection records for a candidate manifest/authoring descriptor. */
export function findRejectedViewmodelLineage(candidate={}) {
  const identity=normalize(flatten([
    candidate.assetId,candidate.modelId,candidate.name,candidate.title,
    candidate.source?.uri,candidate.authoring?.generatorId,
    candidate.authoring?.lineage,candidate.authoring?.method,
    candidate.authoring?.geometryStrategy,candidate.geometryStrategy,
    candidate.referenceId,candidate.parentAssetId
  ]).join(' '));
  const signatures=new Set(flatten([
    candidate.authoring?.signatures,candidate.authoring?.geometryStrategy,
    candidate.geometry?.construction,candidate.geometry?.backFace,
    candidate.geometry?.sourceProjection
  ]).map(normalize));
  const mp5Context=/mp5|hk-?mp5/.test(identity) || candidate.weaponFamily==='MP5' || candidate.weaponFamily==='mp5';
  const matches=[];
  for(const entry of REJECTED_VIEWMODEL_EXEMPLARS) {
    const aliases=entry.aliases.map(normalize);
    const signatureMatch=entry.signatures.some(s=>signatures.has(normalize(s)));
    const aliasMatch=aliases.some(a=>a && identity.includes(a));
    const labelMatch=mp5Context && /mp5/.test(identity) && entry.id==='mp5-legacy-photo-relief' &&
      ['single-photo-relief','photo-shell','solidified-photo','2.5d-photo-extrusion','mirrored-photo-back'].some(s=>signatures.has(s));
    if(aliasMatch||signatureMatch||labelMatch) matches.push({id:entry.id,label:entry.label,rejection:entry.rejection});
  }
  return matches;
}

export function assertViewmodelCandidateAllowed(candidate={}) {
  const rejected=findRejectedViewmodelLineage(candidate);
  if(rejected.length) {
    const detail=rejected.map(x=>x.id+': '+x.rejection).join(' | ');
    const error=new Error('VIEWMODEL REJECTED: historical negative exemplar matched. '+detail);
    error.code='VIEWMODEL_NEGATIVE_EXEMPLAR';
    error.matches=rejected;
    throw error;
  }
  return true;
}
