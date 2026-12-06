import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const TESTS = {
  blueprint: ['engine/v2/worldforge-blueprint.test.mjs','engine/v2/worldforge-blueprint-adapters.test.mjs','engine/v2/worldforge-blueprint-sources.test.mjs','engine/v2/worldforge-blueprint-drawing.test.mjs'],
  contracts: ['engine/v2/worldforge-artifact-contracts.test.mjs'],
  authorAdapters: ['engine/v2/worldforge-author-adapters.test.mjs'],
  assembly: ['engine/v2/worldforge-scene-assembler.test.mjs'],
  runtime: ['engine/v2/worldforge-runtime-adapter.test.mjs'],
  qa: ['engine/v2/worldforge-remaster-qa.test.mjs'],
  cartography: ['engine/v2/worldforge-cartography.test.mjs','engine/v2/worldforge-pipeline.test.mjs'],
  editor: ['engine/v2/worldforge-editor-ui.test.mjs'],
  reference: ['engine/v2/worldforge-reference-modeler.test.mjs','engine/v2/worldforge-reference-ui.test.mjs','engine/v2/worldforge-reference-critic.test.mjs','engine/v2/worldforge-reference-search.test.mjs'],
  assets: ['engine/v2/worldforge-project-assets.test.mjs','engine/v2/worldforge-runtime-assets.test.mjs'],
  materials: ['engine/v2/worldforge-material-authoring.test.mjs'],
  unified: ['engine/v2/worldforge-unified-editing.test.mjs'],
  performance: ['engine/v2/worldforge-performance-director.test.mjs'],
  quality: ['engine/v2/worldforge-quality-gate.test.mjs','engine/v2/worldforge-learning-system.test.mjs'],
  offline: ['engine/v2/worldforge-offline-agent.test.mjs','engine/v2/worldforge-cat-figurine.test.mjs'],
  models: ['engine/v2/worldforge-visual-hull.test.mjs','engine/v2/worldforge-pen-model.test.mjs','engine/v2/worldforge-diamond-fork.test.mjs','engine/v2/worldforge-tarrhun-bottle.test.mjs','engine/v2/worldforge-mp5a3-r4.test.mjs','engine/v2/worldforge-ak74.test.mjs','engine/v2/worldforge-car-wheel.test.mjs']
};

const RULES = [
  [/worldforge-blueprint(?:-drawing|-sources|-adapters)?(?:\\.test)?\\.mjs$/, ['blueprint','editor']],
  [/worldforge-artifact-contracts/, ['contracts','authorAdapters','assembly']],
  [/worldforge-author-adapters/, ['authorAdapters','assembly']],
  [/worldforge-scene-assembler/, ['assembly','runtime']],
  [/worldforge-runtime-adapter/, ['runtime']],
  [/worldforge-remaster-qa/, ['qa']],
  [/worldforge-cartography|worldforge-autonomous-cartographer/, ['cartography','editor','assets']],
  [/worldforge-reference-(?:modeler|critic|search)|worldforge-.*model/, ['reference','models','editor']],
  [/worldforge-(?:project-assets|runtime-assets|bridge)/, ['assets','runtime','editor']],
  [/worldforge-(?:material-authoring|uv-baker)/, ['materials','editor']],
  [/worldforge-unified-editing/, ['unified','editor']],
  [/worldforge-performance-director/, ['performance','editor']],
  [/worldforge-(?:quality-gate|learning-system)/, ['quality','editor']],
  [/worldforge-offline-agent|worldforge-cat-figurine/, ['offline']],
  [/worldforge-(?:pen-model|diamond-fork|tarrhun-bottle|mp5a3-r4|ak74|car-wheel|visual-hull)/, ['models']],
  [/worldforge\\.html$/, ['editor','cartography','reference','assets','materials','unified','performance','quality']],
  [/worldforge-pipeline\\.mjs$/, ['cartography','editor']],
  [/worldforge.*\\.test\\.mjs$/, []]
];

export function selectWorldForgeTests(paths) {
  const selected = new Set();
  const syntax = new Set();
  let fullSuite = false;
  for (const raw of paths) {
    const path = String(raw).replaceAll('\\\\','/');
    if (path.startsWith('.github/workflows/')) { fullSuite = true; continue; }
    if (/^engine\\/v2\\/worldforge.*\\.mjs$/.test(path) && !path.endsWith('.test.mjs')) syntax.add(path);
    if (/^tools\\/worldforge-/.test(path)) { fullSuite = true; continue; }
    if (path === 'engine/v2/worldforge-editor-ui.test.mjs') { selected.add(path); continue; }
    if (path.endsWith('.test.mjs')) { selected.add(path); continue; }
    for (const [pattern, groups] of RULES) if (pattern.test(path)) {
      if (groups.length === 0 && path.endsWith('.test.mjs')) continue;
      for (const group of groups) for (const test of TESTS[group] || []) selected.add(test);
    }
  }
  if (fullSuite) for (const tests of Object.values(TESTS)) for (const test of tests) selected.add(test);
  return { tests: [...selected].filter(existsSync).sort(), syntax: [...syntax].filter(existsSync).sort(), fullSuite };
}

function changedPaths() {
  const event = process.env.GITHUB_EVENT_NAME;
  const head = process.env.GITHUB_SHA || 'HEAD';
  let base;
  if (event === 'pull_request') {
    const branch = process.env.GITHUB_BASE_REF;
    if (!branch) throw new Error('GITHUB_BASE_REF is required for pull_request.');
    base = `origin/${branch}`;
  } else {
    const before = process.env.GITHUB_EVENT_BEFORE;
    base = before && !/^0+$/.test(before) ? before : `${head}^ `;
    if (base.endsWith('^ ')) base = base.trim();
  }
  try {
    return execFileSync('git', ['diff','--name-only',`${base}...${head}`], { encoding: 'utf8' }).split(/\\r?\\n/).filter(Boolean);
  } catch (error) {
    if (event === 'push' && base.endsWith('^')) {
      return execFileSync('git', ['diff','--name-only',`${head}^..${head}`], { encoding: 'utf8' }).split(/\\r?\\n/).filter(Boolean);
    }
    throw error;
  }
}

async function run() {
  const paths = changedPaths();
  const plan = selectWorldForgeTests(paths);
  console.log('Changed paths:', paths.length ? paths.join(', ') : '(none)');
  console.log('Selected syntax checks:', plan.syntax.length);
  console.log('Selected regression tests:', plan.tests.length);
  console.log('Full suite:', plan.fullSuite ? 'yes (workflow/tooling change)' : 'no');
  if (!paths.length) { console.log('No changed paths; nothing to validate.'); return; }
  if (plan.syntax.length) execFileSync('node', ['--check', ...plan.syntax], { stdio: 'inherit' });
  if (plan.tests.length) execFileSync('node', ['--test', ...plan.tests], { stdio: 'inherit' });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await run();
