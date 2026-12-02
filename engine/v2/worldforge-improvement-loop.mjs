// Reference-driven candidate evaluation. Never mutates geometry or replaces a baseline.
export const MP5A3_REFERENCE_PROFILE = Object.freeze({
  id: 'mp5a3-reference-envelope-2026-12',
  subject: 'Heckler & Koch MP5A3',
  variant: 'A3 retractable-stock configuration',
  sourcePolicy: 'Use only same-variant references for proportion checks; mixed variants are detail-only.',
  // Broad envelopes are deliberately used until calibrated measurements are extracted from
  // dimensioned orthographic references. Values are normalized ratios, not fabricated mm.
  expected: Object.freeze({
    lengthHeight: Object.freeze([2.85, 3.55]),
    lengthWidth: Object.freeze([10.5, 16.5]),
    widthHeight: Object.freeze([0.18, 0.34])
  }),
  requiredComponents: Object.freeze([
    'receiver','barrel','handguard','magazine','grip','stockButt',
    'frontSightBase','rearSightBase','triggerGuardNear','stockRailNear'
  ]),
  visualReview: Object.freeze([
    'side silhouette matches MP5A3 rather than generic submachine-gun shape',
    'receiver, handguard, barrel, magazine, grip and retractable stock proportions match references',
    'front and rear sight shapes and placement match the selected variant',
    'left/right sides have coherent details without floating or intersecting accents',
    'top, bottom, front, rear and oblique views show a continuous solid object',
    'materials and orange markings are intentional and do not obscure reference identity'
  ])
});

const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,v));
const round=v=>Math.round(v*100)/100;
const ratio=(a,b)=>b===0?Infinity:a/b;
const inRangeScore=(value,[min,max])=>{
  if(!Number.isFinite(value))return 0;
  if(value>=min&&value<=max)return 100;
  const distance=value<min?min-value:value-max;
  return clamp(100-distance/Math.max(max-min,1e-9)*100);
};
const scoreWeights=Object.freeze({
  proportions:15, componentCompleteness:10, topology:15,
  geometryBudget:5, widthIntent:5, materialDefinition:5,
  referenceCoverage:5, silhouetteSimilarity:10, detailSimilarity:10, visualReview:20
});

export function fingerprintCandidate(geometry){
  // Stable, dependency-free FNV-1a signature for immutable candidate identity.
  let hash=2166136261;
  const feed=n=>{const s=String(n);for(let i=0;i<s.length;i++){hash^=s.charCodeAt(i);hash=Math.imul(hash,16777619);}};
  feed(geometry?.candidateId||'');
  for(const mesh of [...(geometry?.parts||[]),...(geometry?.tubes||[])]) {
    feed(mesh.name); for(const n of mesh.positions||[])feed(Number(n).toFixed(5));
    for(const n of mesh.indices||[])feed(n);
  }
  for(const d of geometry?.details||[]){feed(d.name);feed(d.material);for(const n of [...(d.position||[]),...(d.scale||[])])feed(Number(n).toFixed(5));}
  return (hash>>>0).toString(16).padStart(8,'0');
}

export function evaluateMP5A3Candidate({geometry,audit,reference=MP5A3_REFERENCE_PROFILE,visualReview=null,referenceEvidence=[],silhouetteComparisons=[],detailComparisons=[]}={}){
  if(!geometry||!audit)throw new TypeError('geometry and its audit are required');
  const bounds=audit.bounds;
  const length=bounds.max[0]-bounds.min[0],height=bounds.max[1]-bounds.min[1],width=bounds.max[2]-bounds.min[2];
  const proportions={
    lengthHeight:round(ratio(length,height)),
    lengthWidth:round(ratio(length,width)),
    widthHeight:round(ratio(width,height))
  };
  const proportionScore=(
    inRangeScore(proportions.lengthHeight,reference.expected.lengthHeight)+
    inRangeScore(proportions.lengthWidth,reference.expected.lengthWidth)+
    inRangeScore(proportions.widthHeight,reference.expected.widthHeight)
  )/3;
  const names=new Set([...(geometry.parts||[]),...(geometry.tubes||[])].map(p=>p.name));
  const missing=reference.requiredComponents.filter(name=>!names.has(name));
  const componentScore=(reference.requiredComponents.length-missing.length)/reference.requiredComponents.length*100;
  const topologyPass=audit.invalid===0&&audit.degenerateFaces===0&&audit.boundaryEdges===0&&audit.nonManifoldEdges===0;
  const topologyScore=topologyPass?100:clamp(100-(audit.invalid*15+audit.degenerateFaces*2+audit.boundaryEdges+audit.nonManifoldEdges*2));
  const geometryBudgetScore=clamp(Math.min(audit.partCount/30,audit.vertices/1400,audit.triangles/2400)*100);
  const widthIntentScore=Math.abs((audit.widthScale??1)-.92)<.005?100:clamp(100-Math.abs((audit.widthScale??1)-.92)*300);
  const materials=new Set([...(geometry.parts||[]),...(geometry.tubes||[]),...(geometry.details||[])].map(p=>p.material));
  const requiredMaterials=['metal','steel','polymer','dark','orange'];
  const missingMaterials=requiredMaterials.filter(m=>!materials.has(m));
  const materialScore=(requiredMaterials.length-missingMaterials.length)/requiredMaterials.length*100;
  const verifiedReferenceCount=referenceEvidence.filter(e=>e?.url&&e?.variantMatch===true&&e?.view&&e?.comparisonValid===true).length;\n  const coverageScore=clamp(verifiedReferenceCount/7*100);
  const validSilhouettes=silhouetteComparisons.filter(x=>Number.isFinite(x?.score));
  const silhouetteScore=validSilhouettes.length?validSilhouettes.reduce((n,x)=>n+x.score,0)/validSilhouettes.length:0;
  const validDetails=detailComparisons.filter(x=>Number.isFinite(x?.score));
  const detailScore=validDetails.length?validDetails.reduce((n,x)=>n+x.score,0)/validDetails.length:0;
  const review=visualReview||{};
  const reviewItems=reference.visualReview.map((criterion,i)=>({criterion,passed:review[i]===true}));
  const reviewPassed=reviewItems.filter(x=>x.passed).length;
  const visualScore=reviewItems.length?reviewPassed/reviewItems.length*100:0;
  const categories={
    proportions:round(proportionScore),componentCompleteness:round(componentScore),
    topology:round(topologyScore),geometryBudget:round(geometryBudgetScore),
    widthIntent:round(widthIntentScore),materialDefinition:round(materialScore),
    referenceCoverage:round(coverageScore),silhouetteSimilarity:round(silhouetteScore),detailSimilarity:round(detailScore),visualReview:round(visualScore)
  };
  const total=round(Object.entries(scoreWeights).reduce((sum,[key,weight])=>sum+categories[key]*weight/100,0));
  const hardFailures=[];
  if(!topologyPass)hardFailures.push('topology audit must have zero invalid, degenerate, boundary and non-manifold elements');
  if(missing.length)hardFailures.push('missing required components: '+missing.join(', '));
  if(missingMaterials.length)hardFailures.push('missing material classes: '+missingMaterials.join(', '));
  if(!reviewItems.every(x=>x.passed))hardFailures.push('visual reference review is incomplete');
  if(verifiedReferenceCount<7)hardFailures.push('all seven requested views must have distinct, verified same-variant photo comparisons');
  if(!validSilhouettes.length)hardFailures.push('no valid reference silhouette comparison was produced');
  if(!validDetails.length)hardFailures.push('no valid internal-detail edge comparison was produced');
  const recommendations=[];
  if(proportionScore<90)recommendations.push({priority:'high',area:'proportions',action:'Measure the MP5A3 length/height/width ratios from dimensioned or orthographic same-variant references; adjust only the next candidate.'});
  if(missing.length)recommendations.push({priority:'high',area:'components',action:'Add or correct: '+missing.join(', ')+'.'});
  if(!topologyPass)recommendations.push({priority:'critical',area:'topology',action:'Repair open boundaries, degenerate faces and non-manifold edges before any visual polish.'});
  if(geometryBudgetScore<90)recommendations.push({priority:'medium',area:'geometry',action:'Increase useful silhouette/detail resolution only where reference evidence supports it; avoid polygon inflation.'});
  if(verifiedReferenceCount<7)recommendations.push({priority:'high',area:'references',action:'Find distinct, openly licensed MP5A3 photographs explicitly showing each missing view (front, rear, left, right, top, bottom, oblique); never reuse one image or substitute a different MP5 variant.'});
  if(!validSilhouettes.length||silhouetteScore<80)recommendations.push({priority:'high',area:'silhouette',action:'Improve the next candidate against the measured reference silhouette; inspect mask overlap, boundary F1, aspect ratio and the original photo before changing geometry.'});
  if(!validDetails.length||detailScore<60)recommendations.push({priority:'high',area:'details',action:'Compare normalized edge maps and refine visible component boundaries, apertures, controls and sight details in the next candidate.'});
  if(!reviewItems.every(x=>x.passed))recommendations.push({priority:'high',area:'visual-review',action:'Review the seven rendered views against the checklist; mark each criterion only after inspecting both candidate and reference.'});
  if(widthIntentScore<100)recommendations.push({priority:'medium',area:'width',action:'Keep the requested narrower profile at 0.92 scale unless reference measurements justify a documented change.'});
  const signature=fingerprintCandidate(geometry);
  return {
    schema:'worldforge.reference-improvement.v1',candidateId:geometry.candidateId,
    fingerprint:signature,referenceId:reference.id,score:total,categories,weights:scoreWeights,
    measurements:{length:round(length),height:round(height),width:round(width),...proportions},
    components:{missing,required:reference.requiredComponents.length,found:reference.requiredComponents.length-missing.length},
    materials:{missing:missingMaterials},
    referenceEvidence:{verifiedSameVariantViews:verifiedReferenceCount,score:round(coverageScore)},
    silhouetteComparisons:validSilhouettes,detailComparisons:validDetails,
    visualReview:{passed:reviewPassed,total:reviewItems.length,items:reviewItems},
    hardFailures,recommendations,
    disposition:hardFailures.length?'needs-improvement':'eligible-for-human-acceptance',
    baselinePolicy:'immutable; this report evaluates a candidate and never edits or replaces the baseline'
  };
}

export function chooseImprovedCandidate(reports,{baselineFingerprint=null}={}){
  const eligible=(reports||[]).filter(r=>r&&r.disposition==='eligible-for-human-acceptance'&&r.fingerprint!==baselineFingerprint);
  if(!eligible.length)return {selected:null,reason:'No candidate passed every hard gate and visual review.'};
  const selected=[...eligible].sort((a,b)=>b.score-a.score||a.fingerprint.localeCompare(b.fingerprint))[0];
  return {selected,reason:'Highest-scoring eligible candidate; promotion still requires explicit human acceptance.'};
}

export function compareCandidateReports(candidate,baseline){
  if(!candidate||!baseline)throw new TypeError('candidate and baseline reports are required');
  const keys=Object.keys(scoreWeights);
  const categoryDelta=Object.fromEntries(keys.map(key=>[key,round((candidate.categories?.[key]??0)-(baseline.categories?.[key]??0))]));
  const scoreDelta=round((candidate.score??0)-(baseline.score??0));
  const sameGeometry=candidate.fingerprint===baseline.fingerprint;
  const improved=!sameGeometry&&scoreDelta>0&&candidate.hardFailures?.length===0;
  return {
    baselineFingerprint:baseline.fingerprint,candidateFingerprint:candidate.fingerprint,
    baselineScore:baseline.score,candidateScore:candidate.score,scoreDelta,categoryDelta,
    improved,keepBaseline:!improved,
    decision:improved?'candidate-outperforms-baseline-but-requires-human-acceptance':'retain-baseline-and-continue-iteration',
    rule:'A candidate cannot replace the baseline unless its weighted score is higher and every hard gate passes.'
  };
}
