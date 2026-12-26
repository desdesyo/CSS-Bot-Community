import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const FULL_TESTS = [
'worldforge-semantic-task-planner.test.mjs','worldforge-request-understanding.test.mjs','worldforge-cognitive-modeler.test.mjs','worldforge-topology-operations.test.mjs','worldforge-topology-babylon-adapter.test.mjs','worldforge-topology-command.test.mjs','worldforge-command-database.test.mjs','worldforge-voxel-remesh.test.mjs','worldforge-sdf-remesh.test.mjs','worldforge-quad-remesh.test.mjs','worldforge-boolean-csg.test.mjs','worldforge-blueprint.test.mjs','worldforge-blueprint-drawing.test.mjs','worldforge-poison-river-traces.test.mjs','worldforge-poison-river-stage1-audit.test.mjs','worldforge-artifact-contracts.test.mjs','worldforge-scene-assembler.test.mjs','worldforge-runtime-adapter.test.mjs','worldforge-runtime-game-bridge.test.mjs','worldforge-natural-assets.test.mjs','worldforge-control-project.test.mjs','worldforge-blueprint-sources.test.mjs','worldforge-reference-store.test.mjs','worldforge-blueprint-adapters.test.mjs','worldforge-author-adapters.test.mjs','worldforge-remaster-qa.test.mjs','worldforge-uv-baker.test.mjs','worldforge-weapon-presets.test.mjs','worldforge-editor-ui.test.mjs','worldforge-pipeline.test.mjs','worldforge-cartography.test.mjs','worldforge-unified-editing.test.mjs','worldforge-material-authoring.test.mjs','worldforge-performance-director.test.mjs','worldforge-quality-gate.test.mjs','worldforge-learning-system.test.mjs','worldforge-reference-modeler.test.mjs','worldforge-offline-agent.test.mjs','worldforge-cat-figurine.test.mjs','worldforge-p90.test.mjs','worldforge-mfg-workflow.test.mjs','worldforge-mfg-geometry-tools.test.mjs','worldforge-mfg-live-modifiers.test.mjs','worldforge-production-agent.test.mjs','worldforge-tec9.test.mjs','worldforge-reference-search.test.mjs','worldforge-reference-ui.test.mjs','worldforge-visual-hull.test.mjs','worldforge-pen-model.test.mjs','worldforge-diamond-fork.test.mjs','worldforge-tarrhun-bottle.test.mjs','worldforge-mp5a3-r4.test.mjs','worldforge-ak74.test.mjs','worldforge-reference-critic.test.mjs','worldforge-car-wheel.test.mjs','worldforge-project-assets.test.mjs','worldforge-project-store.test.mjs','worldforge-workspace-ui.test.mjs','worldforge-gaming-monitor.test.mjs'
].map(name => 'engine/v2/' + name).concat(['tools/worldforge-selective-tests.test.mjs']);

const GROUPS = {
  blueprint: ['worldforge-blueprint.test.mjs','worldforge-poison-river-traces.test.mjs','worldforge-poison-river-stage1-audit.test.mjs','worldforge-blueprint-adapters.test.mjs','worldforge-blueprint-sources.test.mjs','worldforge-blueprint-drawing.test.mjs'],
  contracts: ['worldforge-artifact-contracts.test.mjs'],
  authorAdapters: ['worldforge-author-adapters.test.mjs'],
  assembly: ['worldforge-scene-assembler.test.mjs'],
  runtime: ['worldforge-runtime-adapter.test.mjs','worldforge-runtime-game-bridge.test.mjs'],
  natural: ['worldforge-natural-assets.test.mjs'],
  control: ['worldforge-control-project.test.mjs'],
  qa: ['worldforge-remaster-qa.test.mjs'],
  cartography: ['worldforge-cartography.test.mjs','worldforge-pipeline.test.mjs'],
  editor: ['worldforge-editor-ui.test.mjs'],
  reference: ['worldforge-reference-modeler.test.mjs','worldforge-reference-ui.test.mjs','worldforge-reference-critic.test.mjs','worldforge-reference-search.test.mjs','worldforge-reference-store.test.mjs'],
  assets: ['worldforge-project-assets.test.mjs','worldforge-project-store.test.mjs','worldforge-workspace-ui.test.mjs'],
  materials: ['worldforge-material-authoring.test.mjs','worldforge-uv-baker.test.mjs'],
  unified: ['worldforge-unified-editing.test.mjs'],
  performance: ['worldforge-performance-director.test.mjs'],
  quality: ['worldforge-quality-gate.test.mjs','worldforge-learning-system.test.mjs'],
  offline: ['worldforge-offline-agent.test.mjs','worldforge-cat-figurine.test.mjs'],
  semantic: ['worldforge-semantic-task-planner.test.mjs','worldforge-request-understanding.test.mjs','worldforge-cognitive-modeler.test.mjs'],
  topology: ['worldforge-topology-operations.test.mjs','worldforge-topology-babylon-adapter.test.mjs','worldforge-topology-command.test.mjs'],
  models: ['worldforge-command-database.test.mjs','worldforge-voxel-remesh.test.mjs','worldforge-quad-remesh.test.mjs','worldforge-boolean-csg.test.mjs','worldforge-p90.test.mjs','worldforge-mfg-workflow.test.mjs','worldforge-mfg-geometry-tools.test.mjs','worldforge-mfg-live-modifiers.test.mjs','worldforge-production-agent.test.mjs','worldforge-tec9.test.mjs','worldforge-visual-hull.test.mjs','worldforge-pen-model.test.mjs','worldforge-diamond-fork.test.mjs','worldforge-tarrhun-bottle.test.mjs','worldforge-mp5a3-r4.test.mjs','worldforge-ak74.test.mjs','worldforge-car-wheel.test.mjs','worldforge-gaming-monitor.test.mjs']
};
const RULES = [
  [/worldforge-blueprint(?:-drawing|-sources|-adapters)?(?:\.test)?\.mjs$/, ['blueprint','editor']],
  [/worldforge-poison-river-stage1-audit/, ['blueprint']],
  [/worldforge-artifact-contracts/, ['contracts','authorAdapters','assembly']],
  [/worldforge-author-adapters/, ['authorAdapters','assembly']],
  [/worldforge-scene-assembler/, ['assembly','runtime']],
  [/worldforge-runtime-(?:adapter|game-bridge)/, ['runtime']],
  [/worldforge-natural-assets/, ['natural','reference','editor','cartography']],
  [/worldforge-control-project/, ['control','natural','cartography','runtime']],
  [/worldforge-remaster-qa/, ['qa']],
  [/worldforge-cartography|worldforge-autonomous-cartographer/, ['cartography','editor','assets']],
  [/worldforge-reference(?:\.html|-(?:modeler|critic|search|store))|worldforge-.*model/, ['reference','models','editor']],
  [/worldforge-(?:project-assets|project-store|runtime-assets|bridge)/, ['assets','runtime','editor']],
  [/worldforge-workspace-ui/, ['assets','editor']],
  [/worldforge-(?:material-authoring|uv-baker)/, ['materials','editor']],
  [/worldforge-unified-editing/, ['unified','editor']],
  [/worldforge-performance-director/, ['performance','editor']],
  [/worldforge-(?:quality-gate|learning-system)/, ['quality','editor']],
  [/worldforge-offline-agent|worldforge-cat-figurine/, ['offline']],
  [/worldforge-(?:semantic-task-planner|request-understanding|cognitive-modeler)/, ['semantic','models']],
  [/worldforge-topology-(?:operations|babylon-adapter)/, ['topology','models','editor']],
  [/worldforge-(?:command-database|voxel-remesh|sdf-remesh|quad-remesh|boolean-csg|mfg-geometry-tools|mfg-live-modifiers|mfg-workflow|p90|production-agent|tec9|pen-model|diamond-fork|tarrhun-bottle|mp5a3-r4|ak74|car-wheel|visual-hull|gaming-monitor)/, ['models']],
  [/worldforge\.html$/, ['editor','cartography','reference','assets','materials','unified','performance','quality']],
  [/worldforge-pipeline\.mjs$/, ['cartography','editor']]
];

export function selectWorldForgeTests(paths, { forceFull = false } = {}) {
  const selected = new Set();
  const syntax = new Set();
  let fullSuite = forceFull;
  for (const raw of paths) {
    const path = String(raw).replaceAll('\\','/');
    if (path.startsWith('.github/workflows/')) { fullSuite = true; continue; }
    if (/^engine\/v2\/worldforge.*\.mjs$/.test(path) && !path.endsWith('.test.mjs')) syntax.add(path);
    if (/^tools\/worldforge-/.test(path)) { fullSuite = true; continue; }
    if (path === 'engine/v2/worldforge-reference-ui.test.mjs') fullSuite = true;
    if (path.endsWith('.test.mjs')) { selected.add(path); continue; }
    for (const [pattern, groups] of RULES) if (pattern.test(path)) {
      for (const group of groups) for (const name of GROUPS[group] || []) selected.add('engine/v2/' + name);
    }
  }
  // Never report a green zero-test run for a changed WorldForge source module.
  if (syntax.size > 0 && selected.size === 0) fullSuite = true;
  if (fullSuite) for (const path of FULL_TESTS) selected.add(path);
  return { tests: [...selected].filter(existsSync).sort(), syntax: [...syntax].filter(existsSync).sort(), fullSuite };
}

function changedPaths() {
  const event = process.env.GITHUB_EVENT_NAME;
  const head = process.env.GITHUB_SHA || 'HEAD';
  if (event === 'workflow_dispatch') return [];
  let base;
  if (event === 'pull_request') {
    const branch = process.env.GITHUB_BASE_REF;
    if (!branch) throw new Error('GITHUB_BASE_REF is required for pull_request.');
    base = 'origin/' + branch;
  } else {
    const before = process.env.GITHUB_EVENT_BEFORE;
    base = before && !/^0+$/.test(before) ? before : head + '^';
  }
  try {
    return execFileSync('git', ['diff','--name-only',base + '...' + head], { encoding: 'utf8' }).split(/\r?\n/).filter(Boolean);
  } catch (error) {
    if (event === 'push' && base.endsWith('^')) {
      return execFileSync('git', ['diff','--name-only',head + '^..' + head], { encoding: 'utf8' }).split(/\r?\n/).filter(Boolean);
    }
    throw error;
  }
}

async function run() {
  const event = process.env.GITHUB_EVENT_NAME;
  const paths = changedPaths();
  const plan = selectWorldForgeTests(paths, { forceFull: event === 'workflow_dispatch' });
  console.log('Changed paths:', paths.length ? paths.join(', ') : '(none)');
  console.log('Selected syntax checks:', plan.syntax.length);
  console.log('Selected regression tests:', plan.tests.length);
  console.log('Full suite:', plan.fullSuite ? 'yes (workflow/tooling/manual dispatch)' : 'no');
  if (!paths.length && !plan.fullSuite) { console.log('No changed paths; nothing to validate.'); return; }
  execFileSync('node', ['--check', process.argv[1]], { stdio: 'inherit' });
  if (plan.syntax.length) execFileSync('node', ['--check', ...plan.syntax], { stdio: 'inherit' });
  if (plan.tests.length) execFileSync('node', ['--test', ...plan.tests], { stdio: 'inherit' });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await run();
