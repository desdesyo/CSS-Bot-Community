import test from "node:test";
import assert from "node:assert/strict";
import {
  kernelMeshFromBabylonMesh, getBabylonKernelMesh, commitKernelMeshToBabylon, applyKernelOperation, restoreKernelSnapshot
} from "./worldforge-kernel-babylon-adapter.mjs";
import {createBoxMesh, auditKernelMesh} from "./worldforge-geometry-kernel.mjs";

function mockMesh() {
  return {
    name: "AdapterBox", uniqueId: 7, metadata: {}, isDisposed: () => false,
    isVerticesDataPresent: kind => kind === "position",
    getVerticesData: () => createBoxMesh().positions.flat(),
    getIndices: () => [0,3,2,0,2,1,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7],
    refreshBoundingInfo() {}, computeWorldMatrix() {}
  };
}
const B = {VertexData: class { applyToMesh(mesh) { mesh.renderData = this; }}};

test("adapter imports Babylon indexed triangles into an editable kernel mesh", () => {
  const mesh = kernelMeshFromBabylonMesh(mockMesh());
  assert.equal(mesh.positions.length, 8);
  assert.equal(mesh.faces.length, 12);
  assert.equal(auditKernelMesh(mesh).closed, true);
});

test("kernel commit stores source snapshot and editable topology on the active mesh", () => {
  const mesh = mockMesh(), kernel = createBoxMesh({id: "adapter-box"});
  const result = commitKernelMeshToBabylon(B, mesh, kernel, {operation: "test"});
  assert.equal(result.ok, true);
  assert.equal(result.editableKernel, true);
  assert.equal(mesh.metadata.worldForgeKernel.mesh.schema, "solo.worldforge.geometry-kernel/v1");
  assert.equal(mesh.metadata.worldForgeKernel.previous.faces.length, 12);
  assert.equal(mesh.renderData.indices.length, 36);
  assert.equal(getBabylonKernelMesh(mesh).faces.length, 6);
});

test("kernel operations update the active Babylon mesh, not a detached preview", () => {
  const mesh = mockMesh();
  const result = applyKernelOperation(B, mesh, {op: "GEOMETRY.KERNEL.EXTRUDE", faces: [1], distance: 0.25});
  assert.equal(result.ok, true);
  assert.equal(result.topology.closed, true);
  assert.equal(mesh.metadata.worldForgeKernel.mesh.faces.length, 15);
  assert.equal(mesh.renderData.indices.length, 45);
});

test("unsupported operation is rejected without mutating the mesh", () => {
  const mesh = mockMesh();
  assert.throws(() => applyKernelOperation(B, mesh, {op: "GEOMETRY.KERNEL.BEVEL"}), /Unsupported/);
  assert.equal(mesh.metadata.worldForgeKernel, undefined);
});

test("retained original mesh snapshot can be restored after a kernel edit", () => {
  const mesh = mockMesh();
  applyKernelOperation(B, mesh, {op: "GEOMETRY.KERNEL.EXTRUDE", faces: [1], distance: 0.25});
  const restored = restoreKernelSnapshot(B, mesh);
  assert.equal(restored.ok, true);
  assert.equal(restored.operation, "GEOMETRY.KERNEL.RESTORE");
  assert.equal(mesh.metadata.worldForgeKernel.mesh.faces.length, 12);
  assert.equal(mesh.metadata.worldForgeKernel.previous.faces.length, 12);
});
