import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const html = readFileSync(new URL("./world-intelligence-sandbox.html", import.meta.url), "utf8");
const moduleScript = html.match(/<script type="module">([\s\S]*?)<\/script>/)?.[1];

test("public sandbox page exposes the required simulation controls and panels", () => {
  assert.ok(moduleScript, "module script must exist");
  for (const id of ["start", "pause", "step", "reset", "scenario", "speed", "map", "agentList", "inspector", "events", "noise", "spawn", "block", "unblock", "gateOpen", "gateClose", "editorTool", "deleteSelected", "exportScenario", "importScenario", "scenarioJson", "editorStatus", "roundMode", "roundStatus"]) {
    assert.match(html, new RegExp('id="' + id + '"'), "missing #" + id);
  }
  assert.match(moduleScript, /import\s*\{\s*TacticalSandbox\s*\}\s*from\s*["']\.\/world-intelligence-sandbox-core\.mjs["']/);
});

test("browser module script parses as an ES module", () => {
  assert.ok(moduleScript, "module script must exist");
  const checked = spawnSync(process.execPath, ["--check", "--input-type=module"], { input: moduleScript, encoding: "utf8" });
  assert.equal(checked.status, 0, checked.stderr || checked.stdout);
});

test("sandbox UI includes deterministic scenario presets and perception rendering", () => {
  assert.match(moduleScript, /skirmish/);
  assert.match(moduleScript, /crossfire/);
  assert.match(moduleScript, /warehouse/);
  assert.match(moduleScript, /perception\.knownEvidence/);
  assert.match(moduleScript, /sightRadius/);
  assert.match(moduleScript, /visual-contact/);
  assert.match(moduleScript, /sound-contact/);
  assert.match(moduleScript, /evidence\.position/);
  assert.match(moduleScript, /reasonCodes/);
  assert.match(moduleScript, /a\.role/);
  assert.match(moduleScript, /a\.health\/a\.maxHealth/);
  assert.match(moduleScript, /a\.weapon/);
  assert.match(moduleScript, /a\.suppression/);
  assert.match(moduleScript, /ПОПАДАНИЕ/);
  assert.match(moduleScript, /objectiveStatus/);
  assert.match(moduleScript, /ВЫБРАНА/);
  assert.match(moduleScript, /АЛЬТЕРНАТИВА/);
  assert.match(moduleScript, /РАУНД/);
  assert.match(moduleScript, /role==="entry"\?"smg":role==="anchor"\?"sniper":"rifle"/);
  assert.match(moduleScript, /sim\.advance/);
  assert.match(moduleScript, /sim\.setAgentPosition/);
  assert.match(moduleScript, /sim\.removeObstacle/);
  assert.match(moduleScript, /sim\.removeObjective/);
  assert.match(moduleScript, /roundMode:\$\("roundMode"\)\.value/);
  assert.match(moduleScript, /roundOptions:sim\.roundOptions/);
  assert.match(moduleScript, /roundStatus/);
  assert.match(moduleScript, /round\?\.device\?\.position/);
  assert.match(moduleScript, /BOMB/);
  assert.match(moduleScript, /JSON\.stringify\(data,null,2\)/);
  assert.match(moduleScript, /JSON\.parse\(\$\("scenarioJson"\)\.value\)/);
});
