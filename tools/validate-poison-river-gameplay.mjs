#!/usr/bin/env node
import { readFile } from 'node:fs/promises';

const REQUIRED_CROSSINGS = ['left-bridge', 'mid-container-jump', 'right-underwater-tunnel'];
const REQUIRED_OBJECTIVES = ['A', 'B'];

export function validatePoisonRiverGameplayEvidence(report) {
  const errors = [];
  const require = (condition, message) => { if (!condition) errors.push(message); };
  require(report && typeof report === 'object' && !Array.isArray(report), 'report must be a JSON object');
  if (!report || typeof report !== 'object' || Array.isArray(report)) return { passed: false, errors };

  require(report.schemaVersion === 1, 'schemaVersion must be 1');
  require(report.mapId === 'poison-river', 'mapId must be poison-river');
  require(typeof report.runId === 'string' && report.runId.trim().length >= 8, 'runId is missing or too short');
  require(typeof report.buildCommit === 'string' && report.buildCommit.trim().length >= 7, 'buildCommit must identify the tested build');
  const start = Date.parse(report.startedAt), end = Date.parse(report.endedAt);
  require(Number.isFinite(start), 'startedAt must be a valid ISO date');
  require(Number.isFinite(end) && end > start, 'endedAt must be later than startedAt');

  const roster = Array.isArray(report.botRoster) ? report.botRoster : [];
  require(roster.length === 11, 'the same Poison River run must contain exactly 11 bot records');
  const ids = roster.map(bot => bot?.id).filter(id => typeof id === 'string' && id.trim());
  require(ids.length === 11 && new Set(ids).size === 11, 'all 11 bots must have unique, non-empty IDs');
  for (const bot of roster) {
    require(bot?.spawned === true, `bot ${bot?.id ?? '<unknown>'} was not confirmed spawned`);
    require(bot?.navigation?.checked === true, `bot ${bot?.id ?? '<unknown>'} has no navigation check from this run`);
    require(bot?.navigation?.reachable === true, `bot ${bot?.id ?? '<unknown>'} failed its navigation reachability check`);
    require(Number.isFinite(bot?.navigation?.routePoints) && bot.navigation.routePoints >= 2, `bot ${bot?.id ?? '<unknown>'} has no recorded navigation route`);
  }

  const crossings = new Map((Array.isArray(report.crossings) ? report.crossings : []).map(item => [item?.id, item]));
  for (const id of REQUIRED_CROSSINGS) {
    const item = crossings.get(id);
    require(item?.passed === true, `crossing ${id} was not passed in this run`);
    require(item?.runId === report.runId, `crossing ${id} does not belong to the same runId`);
  }
  const objectives = new Map((Array.isArray(report.objectiveRoutes) ? report.objectiveRoutes : []).map(item => [item?.objective, item]));
  for (const objective of REQUIRED_OBJECTIVES) {
    const item = objectives.get(objective);
    require(item?.passed === true, `route to objective ${objective} was not passed in this run`);
    require(item?.runId === report.runId, `objective ${objective} route does not belong to the same runId`);
  }

  require(typeof report.gameLog === 'string' && report.gameLog.trim().length > 0, 'gameLog must point to the raw log from this run');
  require(typeof report.screenshots?.firstPerson === 'string' && report.screenshots.firstPerson.trim().length > 0, 'firstPerson screenshot evidence is required');
  require(typeof report.screenshots?.overview === 'string' && report.screenshots.overview.trim().length > 0, 'overview screenshot evidence is required');
  require(Number.isFinite(report.performance?.fps) && report.performance.fps > 0, 'performance.fps must be a measured positive value');
  require(Number.isFinite(report.performance?.frameTimeP95Ms) && report.performance.frameTimeP95Ms > 0, 'performance.frameTimeP95Ms must be a measured positive value');

  return { passed: errors.length === 0, errors, summary: {
    mapId: report.mapId, runId: report.runId, botCount: roster.length,
    crossingCount: REQUIRED_CROSSINGS.length, objectiveRouteCount: REQUIRED_OBJECTIVES.length,
    buildCommit: report.buildCommit
  }};
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const path = process.argv[2];
  if (!path) { console.error('Usage: node tools/validate-poison-river-gameplay.mjs <gameplay-evidence.json>'); process.exitCode = 2; }
  else {
    try {
      const report = JSON.parse(await readFile(path, 'utf8'));
      const result = validatePoisonRiverGameplayEvidence(report);
      console.log(JSON.stringify(result, null, 2));
      if (!result.passed) process.exitCode = 1;
    } catch (error) { console.error(`Could not validate gameplay evidence: ${error.message}`); process.exitCode = 2; }
  }
}
