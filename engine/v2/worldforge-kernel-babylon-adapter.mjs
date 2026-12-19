import {
  createKernelMesh, assertKernelMesh, auditKernelMesh, kernelMeshToGeometry,
  extrudeKernelFaces, insetKernelFace, subdivideKernelCatmullClark, loopCutKernelMesh
} from "./worldforge-geometry-kernel.mjs";

const finite = Number.isFinite;
const clone = value => JSON.parse(JSON.stringify(value));

export function kernelMeshFromBabylonMesh(mesh) {
  if (!mesh || mesh.isDisposed?.() || !mesh.isVerticesDataPresent?.("position")) {
    throw new TypeError("An active Babylon mesh with positions is required.");
  }
  const raw = mesh.getVerticesData("position");
  const indices = mesh.getIndices?.();
  if (!raw?.length || raw.length % 3) throw new Error("Mesh position buffer is invalid.");
  const vertexCount = raw.length / 3;
  const positions = Array.from({length: vertexCount}, (_, i) => {
    const p = [Number(raw[i * 3]), Number(raw[i * 3 + 1]), Number(raw[i * 3 + 2])];
    if (p.some(v => !finite(v))) throw new Error("Mesh contains non-finite positions.");
    return p;
  });
  const sourceIndices = indices?.length ? Array.from(indices) : Array.from({length: vertexCount}, (_, i) => i);
  if (sourceIndices.length % 3) throw new Error("Mesh index buffer is not triangulated.");
  const faces = [];
  for (let i = 0; i < sourceIndices.length; i += 3) {
    const face = sourceIndices.slice(i, i + 3).map(Number);
    if (face.some(v => !Number.isInteger(v) || v < 0 || v >= vertexCount)) {
      throw new Error("Mesh contains an invalid vertex index.");
    }
    faces.push(face);
  }
  return createKernelMesh({
    id: String(mesh.metadata?.worldForgeKernel?.id || mesh.name || "mesh"),
    name: mesh.name || "Mesh",
    positions,
    faces,
    metadata: {source: "babylon-mesh", sourceUniqueId: mesh.uniqueId}
  });
}

export function getBabylonKernelMesh(mesh) {
  const stored = mesh?.metadata?.worldForgeKernel?.mesh;
  if (stored?.schema === "solo.worldforge.geometry-kernel/v1") {
    assertKernelMesh(stored);
    return clone(stored);
  }
  return kernelMeshFromBabylonMesh(mesh);
}

/** Build render buffers before mutating the source; then commit one complete geometry revision. */
export function commitKernelMeshToBabylon(B, mesh, kernelMesh, {operation = "kernel-edit"} = {}) {
  assertKernelMesh(kernelMesh);
  if (!mesh || mesh.isDisposed?.()) throw new TypeError("Cannot commit geometry to a disposed mesh.");
  const geometry = kernelMeshToGeometry(kernelMesh);
  const uvs = [];
  const xs = kernelMesh.positions.map(p => p[0]), zs = kernelMesh.positions.map(p => p[2]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
  const width = maxX - minX || 1, depth = maxZ - minZ || 1;
  for (const p of kernelMesh.positions) uvs.push((p[0] - minX) / width, (p[2] - minZ) / depth);
  const data = new B.VertexData();
  data.positions = geometry.positions;
  data.indices = geometry.indices;
  data.normals = geometry.normals;
  data.uvs = uvs;
  const prior = mesh.metadata?.worldForgeKernel;
  const snapshot = prior?.mesh ? clone(prior.mesh) : kernelMeshFromBabylonMesh(mesh);
  // VertexData is fully prepared before applyToMesh, so invalid input cannot partially replace the source.
  data.applyToMesh(mesh, true);
  mesh.metadata = {
    ...(mesh.metadata || {}),
    worldForgeKernel: {
      schema: "solo.worldforge.geometry-kernel/v1",
      mesh: clone(kernelMesh),
      previous: prior?.previous || snapshot,
      operation,
      committedAt: Date.now()
    }
  };
  mesh.refreshBoundingInfo?.(true);
  mesh.computeWorldMatrix?.(true);
  return {
    ok: true,
    operation,
    mesh: mesh.name,
    revision: kernelMesh.revision,
    topology: auditKernelMesh(kernelMesh),
    triangles: geometry.triangleCount,
    editableKernel: true
  };
}

export function applyKernelOperation(B, mesh, command) {
  const source = getBabylonKernelMesh(mesh);
  let result;
  switch (command.op) {
    case "GEOMETRY.KERNEL.EXTRUDE":
      result = extrudeKernelFaces(source, command.faces, command.distance);
      break;
    case "GEOMETRY.KERNEL.INSET":
      result = insetKernelFace(source, command.face, command.amount);
      break;
    case "GEOMETRY.KERNEL.SUBDIVIDE":
      result = subdivideKernelCatmullClark(source, {levels: command.levels, maxFaces: command.maxFaces ?? 200000});
      break;
    case "GEOMETRY.KERNEL.LOOP_CUT":
      result = loopCutKernelMesh(source, command.edge, command.t ?? 0.5);
      break;
    default:
      throw new RangeError("Unsupported autonomous kernel operation: " + command.op);
  }
  return commitKernelMeshToBabylon(B, mesh, result, {operation: command.op});
}

export function restoreKernelSnapshot(B, mesh) {
  const stored = mesh?.metadata?.worldForgeKernel;
  if (!stored?.previous) throw new Error("No retained pre-kernel geometry snapshot exists for this mesh.");
  const restored = createKernelMesh({
    id: stored.previous.id, name: stored.previous.name,
    positions: stored.previous.positions, faces: stored.previous.faces,
    materials: stored.previous.materials || [], metadata: stored.previous.metadata || {}
  });
  restored.revision = Math.max(1, Number(stored.mesh?.revision || 1) + 1);
  return commitKernelMeshToBabylon(B, mesh, restored, {operation: "GEOMETRY.KERNEL.RESTORE"});
}
