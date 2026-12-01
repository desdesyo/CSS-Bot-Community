// WorldForge rose authoring: custom high-density mesh surfaces, no primitive meshes.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function buildPetalSurface({ length = 1, width = .42, segmentsU = 36, segmentsV = 24, curl = .04, cup = .07, rise = .04, serration = 0, ruffle = .025, tone = 0 } = {}) {
  if (![length, width, segmentsU, segmentsV, curl, cup, rise, serration, ruffle, tone].every(Number.isFinite) || length <= 0 || width <= 0 || segmentsU < 2 || segmentsV < 2) {
    throw new RangeError('Invalid petal surface parameters.');
  }
  const positions = [], uvs = [], indices = [], colors = [];
  for (let i = 0; i <= segmentsU; i++) {
    const u = i / segmentsU;
    // A broad, rounded blade: it opens quickly from the base and stays full toward its soft tip.
    const profile = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, .76))), .48) * (.58 + .42 * u);
    const halfWidth = width * profile;
    for (let j = 0; j <= segmentsV; j++) {
      const v = j / segmentsV * 2 - 1;
      const edge = Math.pow(Math.abs(v), 2.35);
      const wave = Math.sin(u * 17.5 + tone * 4.7) * ruffle * edge;
      const tooth = serration ? Math.sin(u * 86 + tone) * serration * edge : 0;
      const x = length * (u + .018 * tone * Math.sin(Math.PI * u));
      const y = rise * u + cup * (1 - v * v) * Math.sin(Math.PI * u) + curl * edge * Math.pow(u, 1.35) + wave + tooth;
      const z = halfWidth * v * (1 + .045 * tone * Math.sin(Math.PI * u));
      positions.push(x, y, z);
      uvs.push(u, (v + 1) * .5);
      const edgeTint = Math.pow(Math.abs(v), 5) * .075 + Math.pow(u, 5) * .045;
      const variation = tone * .012;
      const base = [0.39 + .12 * u + variation, 0.035 + .035 * u + variation * .22, 0.075 + .055 * u + variation * .45];
      const softEdge = edgeTint * .34;
      colors.push(clamp(base[0] + softEdge, 0, 1), clamp(base[1] + softEdge * .55, 0, 1), clamp(base[2] + softEdge * .7, 0, 1), 1);
      if (i < segmentsU && j < segmentsV) {
        const a = i * (segmentsV + 1) + j, b = a + segmentsV + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  return { positions, uvs, indices, colors, vertexCount: positions.length / 3, triangleCount: indices.length / 3 };
}

export function buildLeafSurface({ length = 1, width = .3, segmentsU = 32, segmentsV = 16, serration = .018 } = {}) {
  const positions = [], uvs = [], indices = [], colors = [];
  for (let i = 0; i <= segmentsU; i++) {
    const u = i / segmentsU, profile = Math.pow(Math.max(0, Math.sin(Math.PI * u)), .82) * (.48 + .52 * u);
    for (let j = 0; j <= segmentsV; j++) {
      const v = j / segmentsV * 2 - 1, edge = Math.pow(Math.abs(v), 2);
      const tooth = serration * Math.sin(u * 92) * edge;
      positions.push(length * u, .11 * Math.sin(Math.PI * u) * (1 - v * v) + .045 * edge + tooth, width * profile * v);
      uvs.push(u, (v + 1) * .5);
      const shade = .72 + .2 * Math.sin(u * Math.PI) - .08 * Math.abs(v);
      colors.push(.045 * shade, .145 * shade, .038 * shade, 1);
      if (i < segmentsU && j < segmentsV) {
        const a = i * (segmentsV + 1) + j, b = a + segmentsV + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  return { positions, uvs, indices, colors, vertexCount: positions.length / 3, triangleCount: indices.length / 3 };
}

export function buildStemTube({ segments = 40, sides = 10, radius = .034, length = 1.4 } = {}) {
  const positions = [], uvs = [], indices = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments, cx = .055 * Math.sin(t * 2.2), cz = .035 * Math.sin(t * 3.1);
    const r = radius * (1 - .34 * t) * (1 + .05 * Math.sin(t * 17));
    for (let j = 0; j <= sides; j++) {
      const a = j / sides * Math.PI * 2;
      positions.push(cx + Math.cos(a) * r, length * t, cz + Math.sin(a) * r);
      uvs.push(j / sides, t);
      if (i < segments && j < sides) {
        const p = i * (sides + 1) + j, q = p + sides + 1;
        indices.push(p, q, p + 1, p + 1, q, q + 1);
      }
    }
  }
  return { positions, uvs, indices, vertexCount: positions.length / 3, triangleCount: indices.length / 3 };
}

function meshFromData(B, scene, name, data, material, transform = null) {
  const mesh = new B.Mesh(name, scene), vd = new B.VertexData();
  vd.positions = data.positions; vd.indices = data.indices; vd.uvs = data.uvs;
  if (data.colors) vd.colors = data.colors;
  vd.normals = [];
  B.VertexData.ComputeNormals(vd.positions, vd.indices, vd.normals);
  vd.applyToMesh(mesh, true);
  mesh.material = material; mesh.isPickable = true;
  if (transform) {
    mesh.position.copyFrom(transform.position);
    mesh.rotation.copyFrom(transform.rotation);
    mesh.scaling.copyFrom(transform.scaling || B.Vector3.One());
  }
  return mesh;
}

function surfaceMaterial(B, scene, name, roughness = .48) {
  const m = new B.PBRMaterial(name, scene);
  m.albedoColor = new B.Color3(1, 1, 1);
  m.metallic = 0; m.roughness = roughness; m.useVertexColors = true;
  m.backFaceCulling = false; m.twoSidedLighting = true;
  return m;
}

function orientedPetalTransform(B, angle, radius, y, tilt, scale = 1) {
  return {
    position: new B.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius),
    rotation: new B.Vector3(tilt, -angle, 0),
    scaling: new B.Vector3(scale, scale, scale)
  };
}

function makeThorn(B, scene, material, start, direction, length, name) {
  const axis = direction.normalize(), helper = Math.abs(axis.y) < .9 ? new B.Vector3(0, 1, 0) : new B.Vector3(1, 0, 0);
  const tangent = B.Vector3.Cross(axis, helper).normalize(), bitangent = B.Vector3.Cross(axis, tangent).normalize();
  const positions = [], indices = [], sides = 7, rings = 4;
  for (let r = 0; r <= rings; r++) {
    const t = r / rings, radius = .018 * (1 - t) * (1 - t) + .0004;
    for (let s = 0; s <= sides; s++) {
      const a = s / sides * Math.PI * 2;
      const p = start.add(axis.scale(length * t)).add(tangent.scale(Math.cos(a) * radius)).add(bitangent.scale(Math.sin(a) * radius));
      positions.push(p.x, p.y, p.z);
      if (r < rings && s < sides) {
        const i = r * (sides + 1) + s, n = i + sides + 1;
        indices.push(i, n, i + 1, i + 1, n, n + 1);
      }
    }
  }
  const data = { positions, indices, uvs: new Array((sides + 1) * (rings + 1) * 2).fill(0) };
  return meshFromData(B, scene, name, data, material);
}

export function createRoseAsset(B, scene, { name = 'WorldForge Rose', detail = 'high' } = {}) {
  const quality = detail === 'ultra' ? { u: 56, v: 32 } : { u: 40, v: 24 };
  const petals = surfaceMaterial(B, scene, name + ' · petal satin', .42);
  const leaves = surfaceMaterial(B, scene, name + ' · leaf wax', .68);
  const sepals = surfaceMaterial(B, scene, name + ' · sepals', .72);
  const stemMat = new B.PBRMaterial(name + ' · stem', scene);
  stemMat.albedoColor = new B.Color3(.035, .085, .022); stemMat.roughness = .9;
  const meshes = [];
  const stem = meshFromData(B, scene, name + ' · curved stem', buildStemTube({ segments: 52, sides: 12, radius: .038, length: 1.16 }), stemMat);
  meshes.push(stem);
  // Five tapered sepals under the bloom, each a custom curved surface.
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * 2 / 5 + .2;
    const data = buildLeafSurface({ length: .43, width: .095, segmentsU: 24, segmentsV: 10, serration: 0 });
    const transform = orientedPetalTransform(B, angle, .035, 1.005, -.58, .9);
    const mesh = meshFromData(B, scene, name + ' · sepal ' + (i + 1), data, sepals, transform);
    meshes.push(mesh);
  }
  // Three leaves with individual stems and sculpted, subtly serrated blades.
  for (let i = 0; i < 3; i++) {
    const angle = [-2.55, .35, 2.65][i], y = .27 + i * .22;
    const data = buildLeafSurface({ length: .78 + (i % 2) * .12, width: .22, segmentsU: 40, segmentsV: 18, serration: .012 });
    const transform = orientedPetalTransform(B, angle, .035, y, -.16 + i * .08, 1);
    meshes.push(meshFromData(B, scene, name + ' · leaf blade ' + (i + 1), data, leaves, transform));
  }
  // Broad garden-rose bloom: outer petals flare and fall away, inner whorls tighten gradually.
  // Each ring is staggered and slightly irregular so the silhouette reads as a rounded flower, not a cup.
  const layers = [
    { count: 10, length: .82, width: .54, radius: .105, y: 1.005, tilt: -.22, curl: -.105, cup: .035, rise: -.018, ruffle: .042, phase: .08 },
    { count: 9, length: .72, width: .49, radius: .075, y: 1.025, tilt: -.10, curl: -.035, cup: .052, rise: .006, ruffle: .036, phase: .39 },
    { count: 8, length: .59, width: .42, radius: .052, y: 1.045, tilt: .035, curl: .025, cup: .075, rise: .025, ruffle: .03, phase: .12 },
    { count: 7, length: .45, width: .34, radius: .032, y: 1.065, tilt: .15, curl: .075, cup: .085, rise: .045, ruffle: .024, phase: .51 },
    { count: 6, length: .32, width: .255, radius: .015, y: 1.085, tilt: .24, curl: .11, cup: .09, rise: .065, ruffle: .018, phase: .22 }
  ];
  let petalIndex = 0;
  for (let layer = 0; layer < layers.length; layer++) {
    const cfg = layers[layer];
    for (let i = 0; i < cfg.count; i++) {
      const angle = cfg.phase + i * Math.PI * 2 / cfg.count + layer * .23;
      const tone = Math.sin(i * 7.31 + layer * 2.17) * .7 + Math.cos(i * 3.7 - layer) * .3;
      const data = buildPetalSurface({ length: cfg.length, width: cfg.width, segmentsU: quality.u, segmentsV: quality.v, curl: cfg.curl, cup: cfg.cup, rise: cfg.rise, serration: .003, ruffle: cfg.ruffle, tone });
      const scale = 1 + Math.sin(i * 9.1 + layer * 1.7) * .055;
      const transform = orientedPetalTransform(B, angle, cfg.radius, cfg.y + Math.sin(i * 4.2 + layer) * .009, cfg.tilt + Math.sin(i * 5.8) * .035, scale);
      meshes.push(meshFromData(B, scene, name + ' · petal ' + (++petalIndex), data, petals, transform));
    }
  }
  // Four short folded petals form a compact, asymmetrical spiral at the heart.
  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI * 2 / 4 + .28;
    const data = buildPetalSurface({ length: .235, width: .19, segmentsU: quality.u, segmentsV: quality.v, curl: .14, cup: .105, rise: .075, ruffle: .014, tone: .35 + i * .08 });
    meshes.push(meshFromData(B, scene, name + ' · heart fold ' + (i + 1), data, petals, orientedPetalTransform(B, angle, .009, 1.105 + i * .006, .32 + i * .035, .78)));
  }
  const thornMat = new B.PBRMaterial(name + ' · thorn', scene);
  thornMat.albedoColor = new B.Color3(.13, .19, .09); thornMat.roughness = .9;
  for (let i = 0; i < 5; i++) {
    const y = .16 + i * .17, start = new B.Vector3(.055 * Math.sin((y / 1.16) * 2.2), y, .035 * Math.sin((y / 1.16) * 3.1));
    const angle = i * 2.4;
    const direction = new B.Vector3(Math.cos(angle) * .8, .24, Math.sin(angle) * .8);
    meshes.push(makeThorn(B, scene, thornMat, start, direction, .12, name + ' · thorn ' + (i + 1)));
  }
  for (const mesh of meshes) {
    mesh.metadata = { ...(mesh.metadata || {}), worldForgeGenerated: { generator: 'worldforge-rose', version: 1, detail, authoredGeometry: true } };
    mesh.receiveShadows = true;
  }
  return {
    name, meshes, materials: [petals, leaves, sepals, stemMat, thornMat],
    stats: {
      meshes: meshes.length,
      vertices: meshes.reduce((sum, m) => sum + m.getTotalVertices(), 0),
      triangles: meshes.reduce((sum, m) => sum + (m.getTotalIndices() / 3), 0),
      petals: petalIndex + 4, leaves: 3, sepals: 5, thorns: 5
    }
  };
}
