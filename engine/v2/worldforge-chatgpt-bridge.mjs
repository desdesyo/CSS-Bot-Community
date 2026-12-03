// ChatGPT-first semantic planning bridge for WorldForge.
// ChatGPT prepares the authored JSON specification in the conversation; WorldForge
// imports and validates it locally. No SOLO.Chat endpoint or API credential is required.
import { WORLDFORGE_PLANNER_SCHEMA, validateSemanticPlan } from './worldforge-semantic-planner.mjs';

export function createChatGPTPlanningPrompt(userRequest) {
  if (typeof userRequest !== 'string' || userRequest.trim().length < 8) {
    throw new TypeError('Describe the object in at least 8 characters.');
  }
  return [
    'Act as the senior industrial designer and technical 3D asset planner for WorldForge.',
    'Return exactly one valid JSON object. Do not use Markdown fences or explanatory text.',
    'The JSON must follow this schema contract:',
    JSON.stringify({
      schema: WORLDFORGE_PLANNER_SCHEMA,
      name: 'string',
      category: 'vehicle | weapon | furniture | building | natural | electronic | manufactured | other',
      use: 'string',
      style: 'string',
      dimensions: { x: 'positive number', y: 'positive number', z: 'positive number', source: 'measured | sourced | inferred', confidence: '0..1' },
      uncertainties: ['string'],
      referenceProvenance: [{ description: 'string', source: 'string or inferred' }],
      components: [{
        id: 'stable unique id',
        role: 'physical part name',
        parent: 'optional component id',
        transform: { position: '[x,y,z]', rotation: '[x,y,z] radians', scale: '[x,y,z] positive' },
        material: 'semantic material key',
        geometry: 'one supported recipe described below'
      }]
    }, null, 2),
    'Geometry recipes (include the complete data, not a type-only stub):',
    '- section-loft: {type:"section-loft",sections:[{center:[x,y,z],scale:[sx,sy,sz],rotationY:radians,contour:[[x,z],...]}]}; at least 2 sections, same contour point count, at least 3 points each.',
    '- lathe: {type:"lathe",profile:[[radius,height],...],radialSegments:32}; at least 2 finite non-negative radius/height points.',
    '- sweep: {type:"sweep",path:[[x,y,z],...],radius:0.05,radialSegments:10}; at least 2 path points.',
    '- extruded-profile: {type:"extruded-profile",contour:[[x,y],...],depth:0.1}; simple convex counter-clockwise contour with at least 3 points.',
    'Requirements:',
    '- Decompose the real physical object into meaningful separate parts, including visually defining secondary details and interfaces.',
    '- Never use a cube, box, cylinder, single primitive, placeholder, or one-mesh approximation.',
    '- Use stable component ids and a valid acyclic parent graph. Put child transforms in parent-local coordinates.',
    '- Choose scale and dimensions coherently. If exact measurements are unknown, mark them inferred and state confidence; never invent citations or URLs.',
    '- Give different material keys for metal, polymer, rubber, glass, wood, fabric, paint and other actual finishes as appropriate.',
    '- Avoid microscopic clutter; keep total geometry within 180000 vertices and 240000 triangles.',
    '- The object must be buildable with the four supported recipes. Do not invent unsupported geometry types.',
    'User request:',
    userRequest.trim()
  ].join('\n\n');
}

export function createChatGPTRepairPrompt(userRequest, plan, findings) {
  validateSemanticPlan(plan);
  if (!Array.isArray(findings) || !findings.length) throw new TypeError('At least one QA finding is required.');
  return [
    'Repair this WorldForge object specification as a senior 3D technical artist.',
    'Return only the complete corrected JSON object. Preserve every unaffected component id and definition.',
    'Fix only the listed defects unless a dependent component must change. Do not replace complex parts with primitives.',
    'Keep schema worldforge.semantic-plan.v1 and use only section-loft, lathe, sweep or extruded-profile recipes.',
    'Original user request:',
    userRequest,
    'QA findings:',
    JSON.stringify(findings, null, 2),
    'Current specification:',
    JSON.stringify(plan, null, 2)
  ].join('\n\n');
}

export function parseChatGPTSemanticPlan(input) {
  if (typeof input !== 'string' || !input.trim()) throw new TypeError('Paste the JSON specification first.');
  let source = input.trim();
  const fenced = source.match(/^`{3}(?:json)?\s*([\s\S]*?)\s*`{3}$/i);
  if (fenced) source = fenced[1];
  let plan;
  try { plan = JSON.parse(source); }
  catch (error) { throw new SyntaxError('Invalid JSON specification: ' + error.message); }
  validateSemanticPlan(plan);
  return plan;
}

export function createChatGPTValidationRepairPrompt(userRequest, rawInput, errorMessage) {
  if (typeof userRequest !== 'string' || userRequest.trim().length < 8) throw new TypeError('Original object request is required.');
  if (typeof rawInput !== 'string' || !rawInput.trim()) throw new TypeError('Original JSON input is required.');
  return [
    'Repair this WorldForge semantic object specification.',
    'Return only one complete valid JSON object matching schema worldforge.semantic-plan.v1. Do not use Markdown fences.',
    'Preserve the intended object and every valid unaffected component. Fix the JSON syntax and all schema/geometry errors listed below.',
    'Use only section-loft, lathe, sweep or extruded-profile geometry recipes, with complete recipe data.',
    'Do not replace detailed geometry with primitives or placeholders. Keep stable ids and an acyclic parent hierarchy.',
    'Original user request:',
    userRequest.trim(),
    'Validation/build error:',
    String(errorMessage || 'Unknown validation error'),
    'Original invalid input:',
    rawInput.slice(0, 1000000)
  ].join('\\n\\n');
}

export const WORLDFORGE_CHATGPT_INBOX_URL = new URL('./worldforge-inbox.json', import.meta.url).href;
export const WORLDFORGE_CHATGPT_INBOX_FALLBACK_URL = 'https://raw.githubusercontent.com/desdesyo/CSS-Bot-Community/feature/worldforge-modeler-main-20261202/engine/v2/worldforge-inbox.json';

export async function loadChatGPTInbox(fetchImpl = fetch, { signal } = {}) {
  let response, lastError;
  for (const baseUrl of [WORLDFORGE_CHATGPT_INBOX_URL, WORLDFORGE_CHATGPT_INBOX_FALLBACK_URL]) {
    try {
      response = await fetchImpl(baseUrl + '?cache=' + Date.now(), {
        method: 'GET', cache: 'no-store', credentials: 'omit', signal,
        headers: { Accept: 'application/json' }
      });
      if (response.ok) break;
      lastError = new Error('HTTP ' + response.status);
    } catch (error) { lastError = error; }
  }
  if (!response?.ok) throw new Error('GitHub inbox request failed: ' + (lastError?.message || 'unknown network error'));
  const manifest = await response.json();
  if (!manifest || manifest.schema !== 'worldforge.chatgpt-inbox.v1') throw new TypeError('Unsupported GitHub inbox manifest.');
  if (!manifest.plan) return { empty: true, manifest };
  validateSemanticPlan(manifest.plan);
  if (typeof manifest.request !== 'string' || manifest.request.trim().length < 8) throw new TypeError('Inbox request description is missing.');
  return { empty: false, manifest };
}
