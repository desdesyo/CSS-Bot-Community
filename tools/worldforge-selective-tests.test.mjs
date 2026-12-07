import test from 'node:test';
import assert from 'node:assert/strict';
import { selectWorldForgeTests } from './worldforge-selective-tests.mjs';

test('Blueprint changes select only Blueprint and dependent editor checks', () => {
  const plan = selectWorldForgeTests(['engine/v2/worldforge-blueprint.mjs']);
  assert.deepEqual(plan.tests, [
    'engine/v2/worldforge-blueprint-adapters.test.mjs',
    'engine/v2/worldforge-blueprint-drawing.test.mjs',
    'engine/v2/worldforge-blueprint-sources.test.mjs',
    'engine/v2/worldforge-blueprint.test.mjs',
    'engine/v2/worldforge-editor-ui.test.mjs',
    'engine/v2/worldforge-poison-river-stage1-audit.test.mjs',
    'engine/v2/worldforge-poison-river-traces.test.mjs'
  ].sort());
  assert.equal(plan.fullSuite, false);
  assert.deepEqual(plan.syntax, ['engine/v2/worldforge-blueprint.mjs']);
});

test('A workflow change selects the full WorldForge regression suite', () => {
  const plan = selectWorldForgeTests(['.github/workflows/worldforge-pipeline.yml']);
  assert.equal(plan.fullSuite, true);
  assert.ok(plan.tests.includes('engine/v2/worldforge-blueprint.test.mjs'));
  assert.ok(plan.tests.includes('engine/v2/worldforge-gaming-monitor.test.mjs'));
});

test('A standalone test change runs that test without unrelated suites', () => {
  const plan = selectWorldForgeTests(['engine/v2/worldforge-scene-assembler.test.mjs']);
  assert.deepEqual(plan.tests, ['engine/v2/worldforge-scene-assembler.test.mjs']);
  assert.equal(plan.fullSuite, false);
});

test('Blueprint source reconciliation changes select provenance and editor regression checks', () => {
  const plan = selectWorldForgeTests(['engine/v2/worldforge-blueprint-sources.mjs']);
  assert.equal(plan.fullSuite, false);
  assert.ok(plan.tests.includes('engine/v2/worldforge-blueprint-sources.test.mjs'));
  assert.ok(plan.tests.includes('engine/v2/worldforge-blueprint-drawing.test.mjs'));
  assert.ok(plan.tests.includes('engine/v2/worldforge-editor-ui.test.mjs'));
});

test('Reference-store changes select safe import and editor checks', () => {
  const plan = selectWorldForgeTests(['engine/v2/worldforge-reference-store.mjs']);
  assert.equal(plan.fullSuite, false);
  assert.ok(plan.tests.includes('engine/v2/worldforge-reference-store.test.mjs'));
  assert.ok(plan.tests.includes('engine/v2/worldforge-editor-ui.test.mjs'));
});


test('natural asset and runtime bridge changes select their regression suites',()=>{
 const runtime=selectWorldForgeTests(['engine/v2/worldforge-runtime-game-bridge.mjs']);
 assert.ok(runtime.tests.includes('engine/v2/worldforge-runtime-game-bridge.test.mjs'));
 assert.ok(runtime.tests.includes('engine/v2/worldforge-runtime-adapter.test.mjs'));
 const natural=selectWorldForgeTests(['engine/v2/worldforge-natural-assets.mjs']);
 assert.ok(natural.tests.includes('engine/v2/worldforge-natural-assets.test.mjs'));
 const reference=selectWorldForgeTests(['engine/v2/worldforge-reference.html']);
 assert.ok(reference.tests.includes('engine/v2/worldforge-reference-ui.test.mjs'));
});


test('control project changes select the integrated landscape regression suite',()=>{
 const control=selectWorldForgeTests(['engine/v2/worldforge-control-project.mjs']);
 assert.ok(control.tests.includes('engine/v2/worldforge-control-project.test.mjs'));
});

test('MFG workflow source changes select the MFG and weapon specialist regression group', () => {
  const plan = selectWorldForgeTests(['engine/v2/worldforge-mfg-workflow.mjs']);
  assert.equal(plan.fullSuite, false);
  assert.ok(plan.tests.includes('engine/v2/worldforge-mfg-workflow.test.mjs'));
  assert.ok(plan.tests.includes('engine/v2/worldforge-p90.test.mjs'));
  assert.ok(plan.tests.includes('engine/v2/worldforge-production-agent.test.mjs'));
});

test('An unmapped WorldForge source module falls back to the full suite instead of a green zero-test run', () => {
  const plan = selectWorldForgeTests(['engine/v2/worldforge-future-authoring-module.mjs']);
  assert.equal(plan.fullSuite, true);
  assert.ok(plan.tests.includes('engine/v2/worldforge-mfg-workflow.test.mjs'));
  assert.ok(plan.tests.length > 0);
});

test('MFG geometry tools source changes select their dedicated geometry regression tests', () => {
  const plan = selectWorldForgeTests(['engine/v2/worldforge-mfg-geometry-tools.mjs']);
  assert.equal(plan.fullSuite, false);
  assert.ok(plan.tests.includes('engine/v2/worldforge-mfg-geometry-tools.test.mjs'));
  assert.ok(plan.tests.includes('engine/v2/worldforge-mfg-workflow.test.mjs'));
});
