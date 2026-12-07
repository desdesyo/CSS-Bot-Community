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
