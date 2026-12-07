import test from 'node:test';
import assert from 'node:assert/strict';
import { planWorldForgeProduction } from './worldforge-production-agent.mjs';

test('creation requests never masquerade as fresh work by reopening a preset specialist', () => {
  for (const prompt of ['Создай TEC-9', 'Сделай новую модель АК-74', 'Смоделируй коттедж с нуля']) {
    const result = planWorldForgeProduction({ prompt });
    assert.equal(result.status, 'blocked', prompt);
    assert.equal(result.route, 'from-scratch-unavailable', prompt);
    assert.deepEqual(result.plan, [], prompt);
    assert.match(result.reason, /не реализовано|нет универсального генератора|не является универсальным генератором/i);
  }
});

test('opening an existing preset requires explicit open/show intent', () => {
  const result = planWorldForgeProduction({ prompt: 'Покажи готовую модель TEC-9' });
  assert.equal(result.status, 'ready');
  assert.equal(result.route, 'open-existing-specialist');
  assert.equal(result.method, 'existing-authored-preset');
  assert.equal(result.specialist.id, 'tec9');
});

test('unknown objects remain blocked instead of falling back to primitive assembly', () => {
  const result = planWorldForgeProduction({ prompt: 'Создай неизвестный фантастический механизм' });
  assert.equal(result.status, 'blocked');
  assert.deepEqual(result.plan, []);
});
