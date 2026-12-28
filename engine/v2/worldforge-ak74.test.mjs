import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AK74_MODEL_ID, AK74_ENVELOPE_MM, AK74_COMPONENTS, auditAK74Manifest } from "./worldforge-ak74.mjs";

const source = readFileSync(new URL("./worldforge-ak74.mjs", import.meta.url), "utf8");

test("AK-74 is a versioned visual-only exterior asset with game-scale envelope", () => {
  const report = auditAK74Manifest();
  assert.equal(AK74_MODEL_ID, "solo-ak74-exterior-r2");
  assert.equal(report.visualOnly, true);
  assert.deepEqual(AK74_ENVELOPE_MM, { length: 940, height: 342, width: 82 });
  assert.ok(AK74_COMPONENTS.includes("fixed wooden stock"));
  assert.ok(AK74_COMPONENTS.includes("curved magazine shell"));
});

test("AK-74 uses solid rounded forms instead of the rejected flat profile construction", () => {
  assert.match(source, /const roundedBox\s*=\s*\(/);
  assert.match(source, /const sweptOval\s*=\s*\(/);
  assert.match(source, /roundedBox\("receiver lower shell"/);
  assert.match(source, /sweptOval\("fixed wooden stock"/);
  assert.match(source, /sweptOval\("curved magazine shell"/);
  assert.doesNotMatch(source, /profile\("receiver lower shell"/);
});

test("AK-74 swept exterior meshes are closed and carry explicit visual-only metadata", () => {
  assert.match(source, /Close both ends so the swept stock\/grip\/magazine are watertight shells/);
  assert.match(source, /root\.metadata\s*=\s*\{/);
  assert.match(source, /visualOnly:\s*true/);
  assert.match(source, /not a functional or manufacturing model/);
});

test("AK-74 enforces opaque depth-writing material and mesh state on every component", () => {
  for (const expression of [
    /m\.transparencyMode = B\.PBRMaterial\.PBRMATERIAL_OPAQUE/,
    /m\.backFaceCulling = true/,
    /m\.forceDepthWrite = true/,
    /m\.disableDepthWrite = false/,
    /m\.useAlphaFromAlbedoTexture = false/,
    /m\.useAlphaFromDiffuseTexture = false/,
    /m\.opacityTexture = null/,
    /mesh\.visibility = 1/,
    /mesh\.hasVertexAlpha = false/,
    /renderContract: "opaque-depth-writing-backface-culled"/
  ]) assert.match(source, expression);
});

test("AK-74 viewer repairs its real shells and blocks unintended transparent materials", () => {
  const viewer = readFileSync(new URL("./worldforge-reference.html", import.meta.url), "utf8");
  assert.match(viewer, /const geometryRepair=repairWorldForgeGeometry\(B,ak74Model\.meshes\)/);
  assert.match(viewer, /repairWorldForgeMaterials\(ak74Model\.meshes\)/);
  assert.match(viewer, /inspectMaterialQuality\(ak74Model\.meshes/);
  assert.match(viewer, /ak74Model\.metadata\.renderAudit/);
  assert.match(viewer, /AK-74 opaque render gate failed/);
  assert.match(viewer, /worldforge-ak74\.mjs\?v=20261228-opaque-depth-r4/);
});
