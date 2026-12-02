// Orthographic visual-hull reconstruction from aligned binary silhouettes.
// This is a conservative voxel hull, not photogrammetry: concavities and hidden detail
// that no silhouette constrains cannot be recovered. Masks must be aligned/canonical.
const finite = Number.isFinite;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const VIEW_PLANE = Object.freeze({
  front: 'xy', back: 'xy', left: 'zy', right: 'zy', top: 'xz', bottom: 'xz'
});

export function buildVisualHullGeometry(views, {
  resolution = 32,
  dimensions = { x: 2, y: 2, z: 2 },
  maxVoxels = 262144,
  threshold = 128
} = {}) {
  if (!Array.isArray(views) || views.length < 2) {
    throw new TypeError('Нужно минимум два силуэтных ракурса.');
  }
  const normalized = views.map((view, index) => {
    const plane = VIEW_PLANE[view?.direction];
    if (!plane) throw new TypeError('Неизвестное направление ракурса: ' + view?.direction);
    if (!(view.mask instanceof Uint8Array || view.mask instanceof Uint8ClampedArray) ||
        !Number.isInteger(view.width) || !Number.isInteger(view.height) ||
        view.width < 1 || view.height < 1 || view.mask.length !== view.width * view.height) {
      throw new TypeError('Некорректная маска ракурса №' + (index + 1) + '.');
    }
    return { ...view, plane };
  });
  if (new Set(normalized.map(v => v.plane)).size < 2) {
    throw new TypeError('Нужны силуэты минимум в двух непараллельных плоскостях (спереди/сбоку/сверху).');
  }
  for (const axis of ['x', 'y', 'z']) {
    if (!finite(dimensions?.[axis]) || dimensions[axis] <= 0) {
      throw new RangeError('Размеры X/Y/Z должны быть положительными.');
    }
  }
  const requested = typeof resolution === 'number'
    ? { x: resolution, y: resolution, z: resolution }
    : resolution;
  const nx = Math.max(2, Math.floor(requested?.x || 32));
  const ny = Math.max(2, Math.floor(requested?.y || 32));
  const nz = Math.max(2, Math.floor(requested?.z || 32));
  const cap = Math.max(8, Math.floor(maxVoxels));
  const factor = Math.min(1, Math.cbrt(cap / (nx * ny * nz)));
  const sx = Math.max(2, Math.floor(nx * factor));
  const sy = Math.max(2, Math.floor(ny * factor));
  const sz = Math.max(2, Math.floor(nz * factor));
  if (sx * sy * sz > cap) throw new RangeError('Лимит объёма превышен выбранным разрешением.');
  const solid = new Uint8Array(sx * sy * sz);
  const at = (x, y, z) => (y * sz + z) * sx + x;
  const sample = (view, u, v) => {
    const px = clamp(Math.floor(u * view.width), 0, view.width - 1);
    const py = clamp(Math.floor((1 - v) * view.height), 0, view.height - 1);
    return view.mask[py * view.width + px] >= threshold;
  };
  let occupied = 0;
  for (let y = 0; y < sy; y++) for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++) {
    const uX = (x + .5) / sx, vY = (y + .5) / sy, vZ = (z + .5) / sz;
    let inside = true;
    for (const view of normalized) {
      let u, v;
      if (view.plane === 'xy') { u = uX; v = vY; }
      else if (view.plane === 'zy') { u = vZ; v = vY; }
      else { u = uX; v = vZ; }
      if (!sample(view, u, v)) { inside = false; break; }
    }
    if (inside) { solid[at(x, y, z)] = 1; occupied++; }
  }
  if (!occupied) throw new TypeError('Силуэты не имеют общего объёма. Проверьте выравнивание и ориентацию ракурсов.');
  const positions = [], indices = [];
  const hx = dimensions.x / 2, hy = dimensions.y / 2, hz = dimensions.z / 2;
  const point = (x, y, z) => [
    -hx + x / sx * dimensions.x,
    -hy + y / sy * dimensions.y,
    -hz + z / sz * dimensions.z
  ];
  const faces = [
    { d: [0,-1,0], c: [[0,0,0],[1,0,0],[1,0,1],[0,0,1]] },
    { d: [0,1,0], c: [[0,1,0],[0,1,1],[1,1,1],[1,1,0]] },
    { d: [-1,0,0], c: [[0,0,0],[0,0,1],[0,1,1],[0,1,0]] },
    { d: [1,0,0], c: [[1,0,0],[1,1,0],[1,1,1],[1,0,1]] },
    { d: [0,0,-1], c: [[0,0,0],[0,1,0],[1,1,0],[1,0,0]] },
    { d: [0,0,1], c: [[0,0,1],[1,0,1],[1,1,1],[0,1,1]] }
  ];
  const isSolid = (x,y,z) => x>=0 && y>=0 && z>=0 && x<sx && y<sy && z<sz && solid[at(x,y,z)] === 1;
  for (let y=0;y<sy;y++) for (let z=0;z<sz;z++) for (let x=0;x<sx;x++) {
    if (!isSolid(x,y,z)) continue;
    for (const face of faces) {
      if (isSolid(x+face.d[0],y+face.d[1],z+face.d[2])) continue;
      const base = positions.length / 3;
      for (const c of face.c) positions.push(...point(x+c[0],y+c[1],z+c[2]));
      indices.push(base,base+1,base+2,base,base+2,base+3);
    }
  }
  return {
    positions, indices, voxelCount: occupied,
    vertexCount: positions.length / 3, triangleCount: indices.length / 3,
    resolution: { x: sx, y: sy, z: sz },
    dimensions: { ...dimensions },
    viewDirections: normalized.map(v => v.direction),
    reconstruction: 'orthographic-visual-hull',
    limitations: ['silhouettes-must-be-aligned', 'concavities-not-visible-in-silhouettes-are-not-reconstructed', 'not-photogrammetry']
  };
}

export function createVisualHullMesh(BABYLON, scene, options) {
  const geometry = buildVisualHullGeometry(options.views, options);
  const mesh = new BABYLON.Mesh(options.name || 'WorldForge visual hull', scene);
  const data = new BABYLON.VertexData();
  data.positions = geometry.positions;
  data.indices = geometry.indices;
  data.normals = [];
  BABYLON.VertexData.ComputeNormals(data.positions, data.indices, data.normals);
  data.applyToMesh(mesh, true);
  mesh.metadata = { worldForge: {
    kind: 'orthographic-visual-hull',
    voxelCount: geometry.voxelCount,
    resolution: geometry.resolution,
    viewDirections: geometry.viewDirections,
    limitations: geometry.limitations
  }};
  return { mesh, geometry };
}
