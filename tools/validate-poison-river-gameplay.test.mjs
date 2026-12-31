import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePoisonRiverGameplayEvidence } from './validate-poison-river-gameplay.mjs';

function validReport() {
  const runId = 'poison-river-run-001';
  return {
    schemaVersion: 1, mapId: 'poison-river', runId, buildCommit: 'abcdef1234567',
    startedAt: '2026-12-01T10:00:00.000Z', endedAt: '2026-12-01T10:12:00.000Z',
    botRoster: Array.from({ length: 11 }, (_, i) => ({ id: `bot-${i + 1}`, spawned: true, navigation: { checked: true, reachable: true, routePoints: 12 + i } })),
    crossings: ['left-bridge', 'mid-container-jump', 'right-underwater-tunnel'].map(id => ({ id, passed: true, runId })),
    objectiveRoutes: ['A', 'B'].map(objective => ({ objective, passed: true, runId })),
    gameLog: 'artifacts/poison-river/game.log',
    screenshots: { firstPerson: 'artifacts/poison-river/first-person.png', overview: 'artifacts/poison-river/overview.png' },
    performance: { fps: 60, frameTimeP95Ms: 22.4 }
  };
}

test('accepts 11 bots and navigation only when all evidence belongs to one Poison River run', () => {
  const result = validatePoisonRiverGameplayEvidence(validReport());
  assert.equal(result.passed, true, result.errors.join('; '));
});
test('rejects another map even when bots and navigation pass', () => {
  const report = validReport(); report.mapId = 'wet-ground';
  const result = validatePoisonRiverGameplayEvidence(report);
  assert.equal(result.passed, false); assert.ok(result.errors.some(error => error.includes('mapId')));
});
test('rejects evidence split across different runs', () => {
  const report = validReport(); report.crossings[0].runId = 'another-run-999';
  const result = validatePoisonRiverGameplayEvidence(report);
  assert.equal(result.passed, false); assert.ok(result.errors.some(error => error.includes('same runId')));
});
test('rejects fewer than 11 bots and a bot without successful navigation', () => {
  const report = validReport(); report.botRoster.pop(); report.botRoster[0].navigation.reachable = false;
  const result = validatePoisonRiverGameplayEvidence(report);
  assert.equal(result.passed, false);
  assert.ok(result.errors.some(error => error.includes('exactly 11')));
  assert.ok(result.errors.some(error => error.includes('failed its navigation')));
});
test('rejects missing crossing, objective, logs, screenshots and performance measurements', () => {
  const report = validReport();
  report.crossings = report.crossings.filter(item => item.id !== 'right-underwater-tunnel');
  report.objectiveRoutes[1].passed = false; report.gameLog = ''; report.screenshots.firstPerson = ''; report.performance.fps = 0;
  const result = validatePoisonRiverGameplayEvidence(report);
  assert.equal(result.passed, false); assert.ok(result.errors.length >= 5);
});
