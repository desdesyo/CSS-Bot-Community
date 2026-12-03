// Semantic text planner adapter and bounded plan-repair coordinator.
import { readQualityMemory, createQualityMemoryEntry, recordQualityMemory } from './worldforge-quality-memory.mjs';
// The provider is a real authenticated server-side LLM endpoint. There is deliberately
// no keyword/template fallback: if the endpoint is absent or rejects the request,
// WorldForge reports that planning is unavailable instead of fabricating an object.
export const WORLDFORGE_PLANNER_SCHEMA = 'worldforge.semantic-plan.v1';
export const DEFAULT_PLANNER_ENDPOINT = 'https://cssbc-github-chat.descapan.workers.dev/api/worldforge';

export const DOMAIN_KNOWLEDGE = Object.freeze({
  vehicle: { parts: ['body-shell','chassis','hood','doors','windows','wheels','tires','lights','grille','mirrors','handles','interior'], rules: ['Use lofted body sections for continuous shells.','Use lathe profiles for tires, hubs and lamps.','Separate glazing from painted body panels.'] },
  weapon: { parts: ['receiver','barrel','muzzle-device','handguard','stock','grip','sights','magazine','trigger-guard','controls','fasteners'], rules: ['Treat the receiver as the structural reference component.','Use lathe for cylindrical barrel and pins; sweeps for rails and cables.','Do not omit visible controls, seams or attachment interfaces.'] },
  furniture: { parts: ['frame','legs','seat','backrest','arms','cushion','joints','fasteners'], rules: ['Represent load-bearing frame members separately.','Use lofts for curved upholstery and sweeps for rods/piping.'] },
  building: { parts: ['foundation','walls','floors','roof','openings','frames','doors','windows','stairs','trim'], rules: ['Openings must be explicit components or subtractions, never painted-on suggestions.','Keep structural and finish layers separate.'] },
  natural: { parts: ['main-form','branches','leaves','bark-or-surface','roots','irregularities'], rules: ['Use multiple cross-sections for organic silhouette variation.','Avoid repeated identical radial forms when asymmetry is expected.'] },
  electronic: { parts: ['enclosure','front-panel','display','controls','ports','vents','connectors','fasteners','internal-board'], rules: ['Separate enclosure halves, display glass, buttons, ports and vents.','Use small repeated components only within the geometry budget.'] },
  manufactured: { parts: ['primary-housing','covers','interfaces','moving-parts','connectors','fasteners','surface-details'], rules: ['Decompose by physical assembly and manufacturing boundaries.'] }
});

const GEOMETRY_TYPES = new Set(['section-loft','lathe','sweep','extruded-profile','beveled-profile','bezier-patch']);
const finite = Number.isFinite;
const fail = message => { throw new TypeError(message); };

export function validateSemanticPlan(plan, { maxComponents = 256 } = {}) {
  if (!plan || plan.schema !== WORLDFORGE_PLANNER_SCHEMA) fail('Planner returned an unsupported schema.');
  if (typeof plan.name !== 'string' || !plan.name.trim()) fail('Planner omitted object name.');
  if (typeof plan.category !== 'string' || !plan.category.trim()) fail('Planner omitted object category.');
  if (!plan.dimensions || !['x','y','z'].every(k => finite(plan.dimensions[k]) && plan.dimensions[k] > 0)) fail('Planner dimensions must be positive finite values.');
  if (!Array.isArray(plan.components) || plan.components.length < 2 || plan.components.length > maxComponents) fail('Planner must provide 2..'+maxComponents+' explicit components; placeholders are rejected.');
  const ids = new Set();
  for (const c of plan.components) {
    if (!c || typeof c.id !== 'string' || !c.id.trim() || ids.has(c.id)) fail('Component ids must be unique non-empty strings.');
    ids.add(c.id);
    if (typeof c.role !== 'string' || !c.role.trim()) fail('Every component needs a semantic role.');
    if (!c.geometry || !GEOMETRY_TYPES.has(c.geometry.type)) fail('Unsupported geometry method for component '+c.id+'.');
    if (c.parent != null && typeof c.parent !== 'string') fail('Invalid parent reference on '+c.id+'.');
    const t = c.transform || {};
    for (const k of ['position','rotation','scale']) if (t[k] != null && (!Array.isArray(t[k]) || t[k].length !== 3 || !t[k].every(finite))) fail('Invalid '+k+' transform on '+c.id+'.');
    if (t.scale && t.scale.some(v => v <= 0)) fail('Component scale must be positive.');
    if (c.material != null && typeof c.material !== 'string') fail('Material key must be a string.');
  }
  for (const c of plan.components) if (c.parent && !ids.has(c.parent)) fail('Unknown parent '+c.parent+' on '+c.id+'.');
  const byId = new Map(plan.components.map(c => [c.id,c]));
  for (const c of plan.components) {
    const seen = new Set([c.id]); let parent = c.parent;
    while (parent) {
      if (seen.has(parent)) fail('Component hierarchy contains a parent cycle at '+parent+'.');
      seen.add(parent); parent = byId.get(parent)?.parent || null;
    }
  }
  if (plan.dimensions.source != null && typeof plan.dimensions.source !== 'string') fail('Dimension provenance must be a string.');
  if (plan.uncertainties != null && !Array.isArray(plan.uncertainties)) fail('Uncertainties must be an array.');
  return { valid:true, componentCount:plan.components.length, category:plan.category };
}

function plannerPrompt(text, mode, context = {}) {
  const domain = DOMAIN_KNOWLEDGE[context.category] || DOMAIN_KNOWLEDGE.manufactured;
  return {
    task: mode,
    schema: WORLDFORGE_PLANNER_SCHEMA,
    userRequest: text,
    currentPlan: context.plan || null,
    qaFindings: context.findings || [],
    instructions: [
      'Act as a semantic industrial design and 3D asset planning system.',
      'Return ONLY one JSON object matching the supplied schema; no markdown.',
      'Infer object category, function, realistic proportions and physical assembly from the complete natural-language description.',
      'Produce a detailed semantic bill of materials: distinct physical components, stable ids, parent links, local transforms, geometry recipes, material keys, finish, openings, fasteners and details.',
      'Every component geometry must use section-loft, lathe, sweep, extruded-profile, beveled-profile, or bezier-patch and contain all required recipe data for that method.',
      'Do not use a single primitive, placeholder, or one-mesh approximation. Include visually defining components and secondary details.',
      'Distinguish measured/sourced dimensions from inferred dimensions and provide confidence, uncertainties and reference provenance.',
      'Do not invent reference URLs. Mark unsourced estimates as inferred.',
      'Keep geometry within 180000 vertices and 240000 triangles estimated; prefer meaningful parts over microscopic clutter.',
      'For repair mode, change only components implicated by QA findings and preserve all unaffected component ids and definitions.',
      'Previously rejected patterns and corrective lessons (treat as hard constraints): '+(context.lessons||[]).map(x=>x.lesson+' (failure: '+x.failure+')').join(' | '),
      'Domain vocabulary: '+domain.parts.join(', '),
      'Domain constraints: '+domain.rules.join(' ')
    ].join('\n')
  };
}

function storedLessons(category=null) {
  try {
    const storage=globalThis.localStorage;
    return storage ? readQualityMemory({storage,category,limit:30}) : [];
  } catch { return []; }
}

function rememberFailedBuild(request, plan, message) {
  try {
    const storage=globalThis.localStorage;
    if(!storage)return;
    const entry=createQualityMemoryEntry({
      request,category:plan?.category||'unknown',failure:message,
      lesson:'Do not repeat this failed geometry strategy; revise the implicated component recipe and verify it independently.'
    });
    recordQualityMemory(entry,{storage});
  } catch { /* unavailable storage must not break model generation */ }
}

export async function requestSemanticPlan(text, { endpoint = DEFAULT_PLANNER_ENDPOINT, fetchImpl = fetch, signal, authToken = '' } = {}) {
  if (typeof text !== 'string' || text.trim().length < 8) throw new TypeError('Describe the object in at least 8 characters.');
  if (typeof endpoint !== 'string' || !/^https:\/\//i.test(endpoint)) throw new Error('Semantic planner endpoint is not configured as HTTPS.');
  const response = await fetchImpl(endpoint.replace(/\/$/,'')+'/plan', {
    method:'POST', credentials:'omit', headers:{'content-type':'application/json','accept':'application/json',...(authToken ? {authorization:'Bearer '+authToken} : {})},
    body:JSON.stringify(plannerPrompt(text,'plan',{lessons:storedLessons()})), signal
  });
  if (response.status === 401 || response.status === 403) throw new Error('Semantic planner authorization failed. Sign in to the AI service and retry.');
  if (!response.ok) throw new Error('Semantic planner service unavailable (HTTP '+response.status+'). Configure/deploy the authenticated WorldForge planner route.');
  const payload = await response.json();
  const plan = payload.plan || payload.result || payload;
  validateSemanticPlan(plan);
  return plan;
}

export async function repairSemanticPlan(text, plan, findings, { endpoint = DEFAULT_PLANNER_ENDPOINT, fetchImpl = fetch, signal, authToken = '' } = {}) {
  if (!Array.isArray(findings) || !findings.length) return plan;
  const response = await fetchImpl(endpoint.replace(/\/$/,'')+'/repair', {
    method:'POST', credentials:'omit', headers:{'content-type':'application/json','accept':'application/json',...(authToken ? {authorization:'Bearer '+authToken} : {})},
    body:JSON.stringify(plannerPrompt(text,'repair',{plan,findings,category:plan.category,lessons:storedLessons(plan.category)})), signal
  });
  if (response.status === 401 || response.status === 403) throw new Error('Semantic repair authorization failed.');
  if (!response.ok) throw new Error('Semantic repair service unavailable (HTTP '+response.status+').');
  const payload = await response.json(), next = payload.plan || payload.result || payload;
  validateSemanticPlan(next);
  return next;
}

/** Build/repair is deliberately bounded. The caller commits meshes only after a complete valid build. */
export async function buildWithSemanticRepair(text, initialPlan, build, repair, { maxRepairs = 2 } = {}) {
  let plan = initialPlan;
  const iterations = [];
  for (let attempt=0; attempt<=maxRepairs; attempt++) {
    try {
      const result = await build(plan);
      iterations.push({attempt,status:'built',componentCount:plan.components.length});
      return {plan,result,iterations,repairs:attempt};
    } catch (error) {
      const finding = {message:String(error?.message || error),stage:'geometry-build'};
      iterations.push({attempt,status:'rejected',finding});
      if (attempt === maxRepairs) { rememberFailedBuild(text,plan,finding.message); return {plan,result:null,iterations,repairs:attempt,error: finding.message}; }
      plan = await repair(text,plan,[finding]);
      validateSemanticPlan(plan);
    }
  }
  throw new Error('Unreachable semantic repair state.');
}
