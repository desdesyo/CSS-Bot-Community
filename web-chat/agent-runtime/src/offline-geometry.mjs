/**
 * Deterministic, dependency-free mesh kernel for offline 3D asset construction.
 * It creates real indexed triangle geometry and exports binary glTF (GLB).
 * No AI provider, API key, network request, or downloaded model is required.
 */

const finite = (value, label) => {
  if (!Number.isFinite(value)) throw new Error(label + " must be finite");
  return value;
};
const vector = (value, label) => {
  if (!Array.isArray(value) || value.length !== 3) throw new Error(label + " must be a 3-number vector");
  return value.map((n, i) => finite(Number(n), label + "[" + i + "]"));
};
const clampInt = (value, min, max, label) => {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(label + " must be an integer from " + min + " to " + max);
  return n;
};
const DEFAULT_MATERIAL = Object.freeze({
  name: "Default",
  baseColorFactor: [0.72, 0.72, 0.72, 1],
  metallicFactor: 0,
  roughnessFactor: 0.72
});

export function createMesh(name, positions, indices, material = {}) {
  if (typeof name !== "string" || !name.trim() || name.length > 120) throw new Error("Mesh name is required (max 120 chars)");
  if (!Array.isArray(positions) || positions.length < 9 || positions.length % 3 !== 0) throw new Error("Positions must contain at least three XYZ vertices");
  if (!Array.isArray(indices) || indices.length < 3 || indices.length % 3 !== 0) throw new Error("Indices must contain complete triangles");
  const p = positions.map((v, i) => finite(Number(v), "positions[" + i + "]"));
  const ix = indices.map((v, i) => {
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0 || n >= p.length / 3) throw new Error("Index out of range at " + i);
    return n;
  });
  return { name: name.trim(), positions: p, indices: ix, material: { ...DEFAULT_MATERIAL, ...material } };
}

export function makeEllipsoid({ name = "Ellipsoid", center = [0, 0, 0], radii = [1, 1, 1], segments = 24, rings = 16, material = {} } = {}) {
  const c = vector(center, "center");
  const r = vector(radii, "radii");
  if (r.some(x => x <= 0)) throw new Error("Ellipsoid radii must be positive");
  segments = clampInt(segments, 8, 128, "segments");
  rings = clampInt(rings, 4, 96, "rings");
  const positions = [], indices = [];
  for (let y = 0; y <= rings; y++) {
    const v = y / rings, phi = Math.PI * v;
    for (let x = 0; x <= segments; x++) {
      const u = x / segments, theta = u * Math.PI * 2;
      positions.push(
        c[0] + r[0] * Math.sin(phi) * Math.cos(theta),
        c[1] + r[1] * Math.cos(phi),
        c[2] + r[2] * Math.sin(phi) * Math.sin(theta)
      );
    }
  }
  for (let y = 0; y < rings; y++) for (let x = 0; x < segments; x++) {
    const a = y * (segments + 1) + x, b = a + segments + 1;
    if (y > 0) indices.push(a, b, a + 1);
    if (y < rings - 1) indices.push(a + 1, b, b + 1);
  }
  return createMesh(name, positions, indices, material);
}

export function makeLathe({ name = "LathedObject", profile, segments = 48, material = {} } = {}) {
  if (!Array.isArray(profile) || profile.length < 2 || profile.length > 512) throw new Error("Lathe profile must contain 2–512 [radius, height] points");
  segments = clampInt(segments, 8, 192, "segments");
  const points = profile.map((point, i) => {
    if (!Array.isArray(point) || point.length !== 2) throw new Error("Profile point " + i + " must be [radius, height]");
    const radius = finite(Number(point[0]), "profile radius"), height = finite(Number(point[1]), "profile height");
    if (radius < 0) throw new Error("Profile radius cannot be negative");
    return [radius, height];
  });
  const positions = [], indices = [];
  for (const [radius, height] of points) for (let s = 0; s <= segments; s++) {
    const a = s / segments * Math.PI * 2;
    positions.push(Math.cos(a) * radius, height, Math.sin(a) * radius);
  }
  for (let p = 0; p < points.length - 1; p++) for (let s = 0; s < segments; s++) {
    const a = p * (segments + 1) + s, b = a + segments + 1;
    indices.push(a, a + 1, b, a + 1, b + 1, b);
  }
  return createMesh(name, positions, indices, material);
}

export function makeTube({ name = "Tube", points, radius = 0.1, radialSegments = 12, material = {} } = {}) {
  if (!Array.isArray(points) || points.length < 2 || points.length > 512) throw new Error("Tube requires 2–512 path points");
  radius = finite(Number(radius), "radius");
  if (radius <= 0) throw new Error("Tube radius must be positive");
  radialSegments = clampInt(radialSegments, 6, 64, "radialSegments");
  const path = points.map((p, i) => vector(p, "points[" + i + "]"));
  const positions = [], indices = [];
  for (let i = 0; i < path.length; i++) {
    const prev = path[Math.max(0, i - 1)], next = path[Math.min(path.length - 1, i + 1)];
    let tx = next[0] - prev[0], ty = next[1] - prev[1], tz = next[2] - prev[2];
    let tl = Math.hypot(tx, ty, tz);
    if (tl < 1e-8) throw new Error("Tube path contains coincident neighboring points");
    tx /= tl; ty /= tl; tz /= tl;
    let ax = Math.abs(ty) < 0.9 ? 0 : 1, ay = Math.abs(ty) < 0.9 ? 1 : 0, az = 0;
    let nx = ty * az - tz * ay, ny = tz * ax - tx * az, nz = tx * ay - ty * ax;
    let nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
    const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
    for (let s = 0; s <= radialSegments; s++) {
      const a = s / radialSegments * Math.PI * 2, ca = Math.cos(a) * radius, sa = Math.sin(a) * radius;
      positions.push(path[i][0] + nx * ca + bx * sa, path[i][1] + ny * ca + by * sa, path[i][2] + nz * ca + bz * sa);
    }
  }
  for (let i = 0; i < path.length - 1; i++) for (let s = 0; s < radialSegments; s++) {
    const a = i * (radialSegments + 1) + s, b = a + radialSegments + 1;
    indices.push(a, b, a + 1, a + 1, b, b + 1);
  }
  return createMesh(name, positions, indices, material);
}

export function computeNormals(mesh) {
  const { positions, indices } = mesh;
  const normals = new Float64Array(positions.length);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
    const abx = positions[b] - positions[a], aby = positions[b + 1] - positions[a + 1], abz = positions[b + 2] - positions[a + 2];
    const acx = positions[c] - positions[a], acy = positions[c + 1] - positions[a + 1], acz = positions[c + 2] - positions[a + 2];
    const nx = aby * acz - abz * acy, ny = abz * acx - abx * acz, nz = abx * acy - aby * acx;
    for (const v of [a, b, c]) { normals[v] += nx; normals[v + 1] += ny; normals[v + 2] += nz; }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const length = Math.hypot(normals[i], normals[i + 1], normals[i + 2]);
    if (length > 1e-12) { normals[i] /= length; normals[i + 1] /= length; normals[i + 2] /= length; }
    else { normals[i] = 0; normals[i + 1] = 1; normals[i + 2] = 0; }
  }
  return Array.from(normals);
}

export function validateMesh(mesh, { maxTriangles = 40000, rejectDegenerate = true } = {}) {
  const errors = [];
  try { clampInt(maxTriangles, 1, 10000000, "maxTriangles"); } catch (e) { errors.push(e.message); }
  if (!mesh || !Array.isArray(mesh.positions) || !Array.isArray(mesh.indices)) return { valid: false, errors: ["Mesh requires positions and indices"], vertices: 0, triangles: 0 };
  const vertices = mesh.positions.length / 3, triangles = mesh.indices.length / 3;
  if (!Number.isInteger(vertices) || vertices < 3) errors.push("Invalid vertex array");
  if (!Number.isInteger(triangles) || triangles < 1) errors.push("Invalid triangle array");
  if (triangles > maxTriangles) errors.push("Triangle budget exceeded: " + triangles + " > " + maxTriangles);
  if (mesh.positions.some(n => !Number.isFinite(n))) errors.push("Non-finite vertex coordinate");
  if (mesh.indices.some(n => !Number.isInteger(n) || n < 0 || n >= vertices)) errors.push("Index out of range");
  if (rejectDegenerate && errors.length === 0) {
    for (let i = 0; i < mesh.indices.length; i += 3) {
      const a = mesh.indices[i] * 3, b = mesh.indices[i + 1] * 3, c = mesh.indices[i + 2] * 3;
      const ab = [mesh.positions[b] - mesh.positions[a], mesh.positions[b + 1] - mesh.positions[a + 1], mesh.positions[b + 2] - mesh.positions[a + 2]];
      const ac = [mesh.positions[c] - mesh.positions[a], mesh.positions[c + 1] - mesh.positions[a + 1], mesh.positions[c + 2] - mesh.positions[a + 2]];
      const area2 = Math.hypot(ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]);
      if (area2 < 1e-10) { errors.push("Degenerate triangle at index offset " + i); break; }
    }
  }
  return { valid: errors.length === 0, errors, vertices, triangles, normals: errors.length === 0 ? computeNormals(mesh) : null };
}

function align4(value) { return (value + 3) & ~3; }
export function exportGlb(meshes, { maxTriangles = 40000 } = {}) {
  if (!Array.isArray(meshes) || meshes.length < 1 || meshes.length > 64) throw new Error("GLB export requires 1–64 meshes");
  const chunks = [], bufferViews = [], accessors = [], gltfMeshes = [], materials = [], nodes = [];
  let byteOffset = 0, totalTriangles = 0;
  const pushBytes = (bytes, target) => {
    const aligned = align4(byteOffset);
    if (aligned > byteOffset) chunks.push(new Uint8Array(aligned - byteOffset));
    byteOffset = aligned;
    const start = byteOffset;
    chunks.push(bytes); byteOffset += bytes.byteLength;
    const view = { buffer: 0, byteOffset: start, byteLength: bytes.byteLength };
    if (target) view.target = target;
    bufferViews.push(view);
    return bufferViews.length - 1;
  };
  const addAccessor = (view, componentType, count, type, min, max) => {
    const a = { bufferView: view, componentType, count, type };
    if (min) a.min = min;
    if (max) a.max = max;
    accessors.push(a); return accessors.length - 1;
  };
  for (const mesh of meshes) {
    const check = validateMesh(mesh, { maxTriangles, rejectDegenerate: true });
    if (!check.valid) throw new Error("Mesh " + mesh.name + " failed validation: " + check.errors.join("; "));
    totalTriangles += check.triangles;
    if (totalTriangles > maxTriangles) throw new Error("Scene triangle budget exceeded: " + totalTriangles + " > " + maxTriangles);
    const positions = new Float32Array(mesh.positions);
    const normals = new Float32Array(check.normals);
    const use32 = positions.length / 3 > 65535;
    const indexArray = use32 ? new Uint32Array(mesh.indices) : new Uint16Array(mesh.indices);
    const pBytes = new Uint8Array(positions.buffer), nBytes = new Uint8Array(normals.buffer), iBytes = new Uint8Array(indexArray.buffer);
    const pView = pushBytes(pBytes, 34962), nView = pushBytes(nBytes, 34962), iView = pushBytes(iBytes, 34963);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < mesh.positions.length; i += 3) for (let axis = 0; axis < 3; axis++) {
      min[axis] = Math.min(min[axis], mesh.positions[i + axis]); max[axis] = Math.max(max[axis], mesh.positions[i + axis]);
    }
    const positionAccessor = addAccessor(pView, 5126, positions.length / 3, "VEC3", min, max);
    const normalAccessor = addAccessor(nView, 5126, normals.length / 3, "VEC3");
    const indexAccessor = addAccessor(iView, use32 ? 5125 : 5123, indexArray.length, "SCALAR");
    const mat = { ...DEFAULT_MATERIAL, ...(mesh.material || {}) };
    if (!Array.isArray(mat.baseColorFactor) || (mat.baseColorFactor.length !== 3 && mat.baseColorFactor.length !== 4)) throw new Error("Material color must be RGB or RGBA");
    const color = mat.baseColorFactor.map((n, i) => finite(Number(n), "material.baseColorFactor[" + i + "]"));
    if (color.some(n => n < 0 || n > 1)) throw new Error("Material color channels must be between 0 and 1");
    if (color.length === 3) color.push(1);
    const metallic = finite(Number(mat.metallicFactor), "metallicFactor");
    const roughness = finite(Number(mat.roughnessFactor), "roughnessFactor");
    if (metallic < 0 || metallic > 1 || roughness < 0 || roughness > 1) throw new Error("Material factors must be between 0 and 1");
    const materialIndex = materials.length;
    materials.push({ name: String(mat.name || mesh.name).slice(0, 120), pbrMetallicRoughness: { baseColorFactor: color, metallicFactor: metallic, roughnessFactor: roughness } });
    gltfMeshes.push({ name: mesh.name, primitives: [{ attributes: { POSITION: positionAccessor, NORMAL: normalAccessor }, indices: indexAccessor, material: materialIndex, mode: 4 }] });
    nodes.push({ name: mesh.name, mesh: gltfMeshes.length - 1 });
  }
  const binLength = align4(byteOffset);
  if (binLength > byteOffset) chunks.push(new Uint8Array(binLength - byteOffset));
  const binary = new Uint8Array(binLength);
  let cursor = 0;
  for (const chunk of chunks) { binary.set(chunk, cursor); cursor += chunk.byteLength; }
  const gltf = {
    asset: { version: "2.0", generator: "SOLO Offline Geometry Kernel" },
    scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes,
    meshes: gltfMeshes, materials,
    buffers: [{ byteLength: binary.byteLength }],
    bufferViews, accessors
  };
  const encoder = new TextEncoder();
  const jsonBytes = encoder.encode(JSON.stringify(gltf));
  const jsonLength = align4(jsonBytes.length), totalLength = 12 + 8 + jsonLength + 8 + binary.byteLength;
  const output = new Uint8Array(totalLength), view = new DataView(output.buffer);
  view.setUint32(0, 0x46546c67, true); view.setUint32(4, 2, true); view.setUint32(8, totalLength, true);
  view.setUint32(12, jsonLength, true); view.setUint32(16, 0x4e4f534a, true);
  output.fill(0x20, 20, 20 + jsonLength); output.set(jsonBytes, 20);
  const binHeader = 20 + jsonLength;
  view.setUint32(binHeader, binary.byteLength, true); view.setUint32(binHeader + 4, 0x004e4942, true);
  output.set(binary, binHeader + 8);
  return { bytes: output, triangleCount: totalTriangles, meshCount: meshes.length, byteLength: output.byteLength, format: "glb" };
}

export function buildOfflineScene(spec) {
  if (!spec || typeof spec !== "object" || !Array.isArray(spec.meshes) || spec.meshes.length < 1 || spec.meshes.length > 64)
    throw new Error("Scene spec requires 1–64 mesh definitions");
  const meshes = spec.meshes.map((item, index) => {
    if (!item || typeof item !== "object") throw new Error("Invalid mesh definition at " + index);
    switch (item.type) {
      case "ellipsoid": return makeEllipsoid(item);
      case "lathe": return makeLathe(item);
      case "tube": return makeTube(item);
      default: throw new Error("Unsupported offline geometry type at mesh " + index + ": " + String(item.type));
    }
  });
  const exported = exportGlb(meshes, { maxTriangles: spec.maxTriangles ?? 40000 });
  return { ...exported, meshes: meshes.map(mesh => ({ name: mesh.name, vertices: mesh.positions.length / 3, triangles: mesh.indices.length / 3 })) };
}
