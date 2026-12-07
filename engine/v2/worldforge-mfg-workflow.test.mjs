import test from "node:test";
import assert from "node:assert/strict";
import { selectModelingMethod, inspectMfgUV, inspectMfgPBR, captureMfgSnapshot } from "./worldforge-mfg-workflow.mjs";

test("hard-surface method selection uses polygonal production with editable blockout and source-derived low poly", () => {
  const method = selectModelingMethod({ objectClass: "hard-surface" });
  assert.equal(method.base, "polygonal-mesh");
  assert.equal(method.blockout, "editable-primitives");
  assert.equal(method.lowPoly, "source-derived-quadratic-decimation");
  assert.ok(method.primaryForms.includes("bevel-support-edges"));
});

test("reference-driven modeling does not mislabel visual hull as photogrammetry", () => {
  const method = selectModelingMethod({ referenceCount: 2 });
  assert.equal(method.key, "reference-driven");
  assert.match(method.note, /not photogrammetry/i);
});

test("UV audit checks real UV0 buffers and rejects missing, non-finite and degenerate UVs", () => {
  const B = { VertexBuffer: { UVKind: "uv" } };
  const mesh = (name, uv) => ({ name, isVisible: true, isDisposed: () => false, getTotalVertices: () => 3, getVerticesData: () => uv, getIndices: () => [0,1,2], getTotalIndices: () => 3 });
  const good = inspectMfgUV(B, [mesh("good", [0,0,1,0,0,1])]);
  assert.equal(good.passed, true);
  assert.equal(good.validMeshes, 1);
  assert.equal(inspectMfgUV(B, [mesh("missing", null)]).passed, false);
  assert.ok(inspectMfgUV(B, [mesh("nan", [0,0,1,0,NaN,1])]).invalidMeshes);
  assert.ok(inspectMfgUV(B, [mesh("flat", [0,0,1,0,2,0])]).invalidMeshes);
});

test("PBR audit inspects actual material instances rather than declared metadata", () => {
  class PBRMaterial {}
  const B = { PBRMaterial };
  const good = { name: "good", isVisible: true, isDisposed: () => false, getTotalVertices: () => 3, material: new PBRMaterial() };
  const bad = { name: "bad", isVisible: true, isDisposed: () => false, getTotalVertices: () => 3, material: { metallic: 0, roughness: 1 } };
  assert.equal(inspectMfgPBR(B, [good]).passed, true);
  assert.equal(inspectMfgPBR(B, [bad]).passed, false);
});

test("MFG snapshots preserve real mesh arrays and fingerprint geometry changes", () => {
  const mesh = { name: "shell", getVerticesData: kind => kind === "position" ? [0,0,0,1,0,0,0,1,0] : kind === "normal" ? [0,0,1,0,0,1,0,0,1] : [0,0,1,0,0,1], getIndices: () => [0,1,2], getTotalVertices: () => 3 };
  const root = { name: "p90", metadata: { worldForge: { modelId: "p90" } }, getChildMeshes: () => [mesh] };
  const blockout = captureMfgSnapshot(root, "blockout");
  mesh.getVerticesData = kind => kind === "position" ? [0,0,0,2,0,0,0,1,0] : kind === "normal" ? [0,0,1,0,0,1,0,0,1] : [0,0,1,0,0,1];
  const high = captureMfgSnapshot(root, "high-poly-master");
  assert.equal(blockout.meshCount, 1);
  assert.equal(blockout.triangleCount, 1);
  assert.notEqual(blockout.geometryHash, high.geometryHash);
});
