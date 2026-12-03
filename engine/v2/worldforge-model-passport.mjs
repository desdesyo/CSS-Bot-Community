// WorldForge: a versioned, evidence-aware engineering passport for every authored asset.
export const MODEL_PASSPORT_SCHEMA = 'worldforge.model-passport.v1';
const finite = Number.isFinite;
const text = (v, max=500) => String(v ?? '').trim().slice(0,max);
const DIMENSION_KEYS = ['x','y','z'];

export function createModelPassport({ request, plan, referenceSet=[] } = {}) {
  if (typeof request !== 'string' || request.trim().length < 8) throw new TypeError('Model passport needs the original request.');
  if (!plan || typeof plan.name !== 'string' || !plan.name.trim()) throw new TypeError('Model passport needs a named semantic plan.');
  if (!plan.dimensions || !DIMENSION_KEYS.every(k => finite(Number(plan.dimensions[k])) && Number(plan.dimensions[k]) > 0)) throw new TypeError('Model passport needs three positive dimensions.');
  if (!Array.isArray(plan.components) || plan.components.length < 2) throw new TypeError('Model passport requires at least two explicit components.');
  const source = plan.dimensions.source && typeof plan.dimensions.source === 'object' ? plan.dimensions.source : {};
  const dimensions = Object.fromEntries(DIMENSION_KEYS.map(k => [k, {
    value: Number(plan.dimensions[k]),
    unit: text(plan.dimensions.unit || 'world-unit',32),
    evidence: text(plan.dimensions.evidence || 'inferred',40),
    confidence: Math.max(0,Math.min(1,Number(plan.dimensions.confidence ?? .35))),
    source: text(source.url || source.title || plan.dimensions.source || '',500)
  }]));
  const components = plan.components.map(c => ({
    id: text(c.id,100), role: text(c.role,120), parent: c.parent == null ? null : text(c.parent,100),
    geometry: text(c.geometry?.type,60), material: text(c.material || 'unassigned',100),
    evidence: text(c.evidence || 'planner-inferred',60)
  }));
  const uncertainties = Array.isArray(plan.uncertainties) ? plan.uncertainties.map(v=>text(v,300)).filter(Boolean) : [];
  const provenance = Array.isArray(plan.referenceProvenance) ? plan.referenceProvenance.map(v=>({
    title:text(v.title,200),url:text(v.url,2000),view:text(v.view,40),source:text(v.source,100),license:text(v.license,100)
  })) : [];
  const passport = {
    schema: MODEL_PASSPORT_SCHEMA, createdAt: new Date().toISOString(),
    request: request.trim(), name: text(plan.name,160), category: text(plan.category || 'manufactured',80),
    variant: text(plan.variant || 'unspecified',120), intendedUse: text(plan.use || 'game-asset',100),
    dimensions, components, referenceSet: Array.isArray(referenceSet) ? referenceSet.map(r=>({view:text(r.view,40),source:text(r.source || r.url || '',500)})) : [],
    provenance, uncertainties, constraints: {
      maxVertices:180000, maxTriangles:240000,
      requiredViews:['front','rear','left','right','top','bottom','oblique'],
      noPrimitivePlaceholder:true, requireIndependentQA:true
    },
    acceptance: { status: uncertainties.length ? 'needs-evidence' : 'ready-for-inspection', releaseApproved:false }
  };
  validateModelPassport(passport);
  return passport;
}

export function validateModelPassport(passport) {
  if (!passport || passport.schema !== MODEL_PASSPORT_SCHEMA) throw new TypeError('Unsupported model passport schema.');
  if (!passport.name || !passport.request || !Array.isArray(passport.components) || passport.components.length < 2) throw new TypeError('Incomplete model passport.');
  const ids = new Set();
  for (const c of passport.components) {
    if (!c.id || ids.has(c.id) || !c.role || !c.geometry) throw new TypeError('Passport contains a missing or duplicate component definition.');
    ids.add(c.id);
  }
  for (const c of passport.components) if (c.parent && !ids.has(c.parent)) throw new TypeError('Passport contains an unresolved component parent.');
  for (const key of DIMENSION_KEYS) {
    const d = passport.dimensions?.[key];
    if (!d || !finite(d.value) || d.value <= 0 || !d.unit || !finite(d.confidence) || d.confidence < 0 || d.confidence > 1) throw new TypeError('Passport dimension '+key+' is invalid.');
  }
  if (!Array.isArray(passport.uncertainties) || !Array.isArray(passport.provenance)) throw new TypeError('Passport evidence collections must be arrays.');
  return { valid:true, componentCount:passport.components.length, uncertaintyCount:passport.uncertainties.length };
}

export function updatePassportAcceptance(passport, qualityReport) {
  validateModelPassport(passport);
  if (!qualityReport || !finite(qualityReport.score)) throw new TypeError('A valid independent quality report is required.');
  const blockers = Array.isArray(qualityReport.releaseBlockers) ? qualityReport.releaseBlockers : [];
  return {...passport, acceptance:{
    status:qualityReport.releaseEligible ? 'release-approved' : blockers.length ? 'blocked' : 'preview-only',
    score:qualityReport.score, releaseApproved:qualityReport.releaseEligible === true,
    blockers:[...blockers], evaluatedAt:new Date().toISOString()
  }};
}
