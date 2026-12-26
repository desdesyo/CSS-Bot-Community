import test from 'node:test';
import assert from 'node:assert/strict';
import { planWorldForgeProduction } from './worldforge-production-agent.mjs';

test('creation requests for supported authored specialists route through the guarded production pipeline', () => {
  for (const [prompt, id] of [['Создай TEC-9', 'tec9'], ['Сделай новую модель АК-74', 'ak74'], ['Смоделируй коттедж с нуля', 'cottage']]) {
    const result = planWorldForgeProduction({ prompt });
    assert.equal(result.status, 'ready', prompt);
    assert.equal(result.route, 'create-authored-specialist', prompt);
    assert.equal(result.method, 'authored-generator-with-mfg-gates', prompt);
    assert.equal(result.specialist.id, id, prompt);
    assert.ok(result.plan.some(step => step.tool === 'audit_mfg_pipeline'), prompt);
    assert.ok(result.plan.some(step => step.tool === 'audit_mfg_final'), prompt);
    assert.ok(result.plan.some(step => step.tool === 'accept_artifact'), prompt);
    if (id !== 'cottage') {
      for (const tool of ['select_mfg_method','verify_mfg_references','verify_mfg_blockout','verify_mfg_high_poly','create_mfg_low_poly','inspect_mfg_topology','validate_mfg_uv','bake_mfg_textures','inspect_mfg_pbr']) {
        assert.ok(result.plan.some(step => step.tool === tool), prompt + ' missing ' + tool);
      }
    }
  }
});

test('P90 creation uses the MFG hard-surface route and cannot skip its evidence gate', () => {
  const result = planWorldForgeProduction({ prompt: 'Сделай P90' });
  assert.equal(result.status, 'ready');
  assert.equal(result.route, 'create-authored-specialist');
  assert.equal(result.method, 'mfg-hard-surface-game-prop');
  assert.equal(result.specialist.id, 'p90');
  assert.deepEqual(result.plan.map(step => step.tool), [
    'inspect_workspace', 'select_authored_specialist', 'audit_current_model',
    'select_mfg_method', 'verify_mfg_references', 'verify_mfg_blockout', 'verify_mfg_high_poly',
    'create_mfg_low_poly', 'inspect_mfg_topology', 'validate_mfg_uv', 'bake_mfg_textures', 'inspect_mfg_pbr',
    'audit_mfg_pipeline', 'publish_current_model', 'audit_mfg_final', 'accept_artifact'
  ]);
  const withReferences = planWorldForgeProduction({ prompt: 'Сделай P90', referenceCount: 3 });
  assert.equal(withReferences.route, 'create-authored-specialist');
  assert.equal(withReferences.method, 'mfg-hard-surface-game-prop');
});

test('opening an existing preset requires explicit open/show intent', () => {
  const result = planWorldForgeProduction({ prompt: 'Покажи готовую модель TEC-9' });
  assert.equal(result.status, 'ready');
  assert.equal(result.route, 'open-existing-specialist');
  assert.equal(result.method, 'existing-authored-preset');
  assert.equal(result.specialist.id, 'tec9');
  assert.deepEqual(result.plan.map(step => step.tool), ['inspect_workspace','select_authored_specialist','audit_current_model','select_mfg_method','verify_mfg_references','verify_mfg_blockout','verify_mfg_high_poly','create_mfg_low_poly','inspect_mfg_topology','validate_mfg_uv','bake_mfg_textures','inspect_mfg_pbr','audit_mfg_pipeline','publish_current_model','audit_mfg_final','accept_artifact']);
});

test('unknown objects remain blocked instead of falling back to primitive assembly', () => {
  const result = planWorldForgeProduction({ prompt: 'Создай неизвестный фантастический механизм' });
  assert.equal(result.status, 'blocked');
  assert.deepEqual(result.plan, []);
});

test('active-model review includes preflight and final MFG gates before technical acceptance', () => {
  const result = planWorldForgeProduction({ prompt: 'Проверь текущую модель', activeModelId: 'p90' });
  assert.equal(result.route, 'active-model-review');
  assert.deepEqual(result.plan.map(step => step.tool), ['inspect_workspace','audit_current_model','select_mfg_method','verify_mfg_references','verify_mfg_blockout','verify_mfg_high_poly','create_mfg_low_poly','inspect_mfg_topology','validate_mfg_uv','bake_mfg_textures','inspect_mfg_pbr','audit_mfg_pipeline','publish_current_model','audit_mfg_final','accept_artifact']);
});

test('explicit Mirror requests route to a reversible geometry operation', () => {
  const result = planWorldForgeProduction({ prompt: 'Зеркаль P90 по оси Y' });
  assert.equal(result.route, 'mfg-geometry-operation');
  assert.deepEqual(result.plan.map(step=>step.tool), ['inspect_workspace','select_authored_specialist','select_mfg_method','create_mfg_geometry_variant','audit_current_model']);
  assert.deepEqual(result.plan[3].arguments, {operation:'mirror',axis:'y',offset:0});
});

test('explicit Loop Subdivision requests route to the real operation on the active model', () => {
  const result = planWorldForgeProduction({ prompt: 'Примени Loop Subdivision', activeModelId: 'p90' });
  assert.equal(result.route, 'mfg-geometry-operation');
  assert.equal(result.plan[2].tool, 'create_mfg_geometry_variant');
  assert.deepEqual(result.plan[2].arguments, {operation:'subdivision',maxTriangles:120000});
});

test('explicit Array requests preserve axis, count and spacing', () => {
  const result = planWorldForgeProduction({ prompt: 'Сделай Array P90 count 5 axis z spacing 0.25' });
  assert.equal(result.route, 'mfg-geometry-operation');
  assert.deepEqual(result.plan[3].arguments, {operation:'array',axis:'z',count:5,spacing:0.25});
});

test('geometry operations stop for a missing target instead of inventing a mesh', () => {
  const result = planWorldForgeProduction({ prompt: 'Сделай Mirror' });
  assert.equal(result.status, 'needs_input');
  assert.equal(result.route, 'mfg-geometry-target-required');
  assert.deepEqual(result.plan, []);
});

test('explicit clear-geometry-variants requests use the cleanup tool', () => {
  const result = planWorldForgeProduction({ prompt: 'Очисти геометрические варианты', activeModelId: 'p90' });
  assert.equal(result.route, 'mfg-geometry-operation');
  assert.equal(result.plan[2].tool, 'clear_mfg_geometry_variants');
});


test('shotgun request is understood as a non-functional visual prop but never routed to an unrelated preset', () => {
  const result = planWorldForgeProduction({ prompt: "реалистичный дробовик как из кино или игры day's gone" });
  assert.equal(result.status, 'blocked');
  assert.equal(result.route, 'cognitive-authoring-required');
  assert.equal(result.cognition.subject.id, 'shotgun');
  assert.equal(result.cognition.domain, 'hard-surface-prop');
  assert.equal(result.cognition.visualReferences[0].id, 'days-gone');
  assert.equal(result.cognition.safety.representation, 'non-functional-visual-prop');
  assert.deepEqual(result.plan, []);
});

test('existing cottage specialist remains reachable through its semantic building class', () => {
  const result = planWorldForgeProduction({ prompt: 'Смоделируй коттедж с нуля' });
  assert.equal(result.status, 'ready');
  assert.equal(result.route, 'create-authored-specialist');
  assert.equal(result.specialist.id, 'cottage');
  assert.equal(result.cognition.execution.specialistAvailable, true);
});
