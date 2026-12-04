// SOLO WorldForge Asset Optimizer — provider-free browser pipeline primitives.
export const ASSET_OPTIMIZER_VERSION = 1;
export const DEFAULT_OPTIMIZATION = Object.freeze({
  quality: 0.72,
  distance: 80,
  boundsTolerance: 0.025,
  minimumTriangles: 12
});

const finite = Number.isFinite;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function classifyOptimizerMesh(mesh) {
  const reasons = [];
  if (!mesh || typeof mesh.getTotalVertices !== 'function' || mesh.getTotalVertices() <= 0) reasons.push('no-renderable-geometry');
  if (mesh?.skeleton) reasons.push('skinned-mesh');
  if (mesh?.morphTargetManager) reasons.push('morph-targets');
  if (mesh?.hasThinInstances) reasons.push('thin-instances');
  if (mesh?.isAnInstance) reasons.push('instance');
  if (mesh?.physicsBody || mesh?.physicsImpostor) reasons.push('physics-bound');
  if (mesh?.animations?.length) reasons.push('animated-mesh');
  const material = mesh?.material;
  if (material?.normalTexture || material?.bumpTexture || material?.emissiveTexture || material?.opacityTexture) reasons.push('advanced-material-maps');
  if (material && (material.alpha < 0.999 || (material.transparencyMode != null && material.transparencyMode !== 0))) reasons.push('transparent-material');
  if (material?.getClassName?.() === 'MultiMaterial' && (material.subMaterials || []).some(m => m && (m.alpha < 0.999 || (m.transparencyMode != null && m.transparencyMode !== 0)))) reasons.push('transparent-sub-material');
  return { eligible: reasons.length === 0, reasons };
}

export function collectOptimizerMetrics(meshes = []) {
  const rows = [];
  const materials = new Set();
  let vertices = 0, triangles = 0, eligibleMeshes = 0, preservedMeshes = 0;
  for (const mesh of meshes) {
    if (!mesh || mesh.getTotalVertices?.() <= 0) continue;
    const vertexCount = mesh.getTotalVertices() || 0;
    const triangleCount = Math.floor((mesh.getIndices?.()?.length || 0) / 3);
    const classification = classifyOptimizerMesh(mesh);
    vertices += vertexCount;
    triangles += triangleCount;
    if (classification.eligible) eligibleMeshes++; else preservedMeshes++;
    if (mesh.material) {
      materials.add(mesh.material);
      for (const sub of mesh.material.subMaterials || []) if (sub) materials.add(sub);
    }
    rows.push({
      name: String(mesh.name || 'mesh'),
      vertices: vertexCount,
      triangles: triangleCount,
      material: mesh.material?.name || null,
      eligible: classification.eligible,
      reasons: classification.reasons
    });
  }
  return {
    meshCount: rows.length, vertices, triangles, materialCount: materials.size,
    eligibleMeshes, preservedMeshes, estimatedIndexBytes: rows.reduce((sum, row) => sum + row.triangles * 3 * 4, 0),
    rows
  };
}

export function normalizeOptimizationSettings(settings = {}) {
  const quality = Number(settings.quality ?? DEFAULT_OPTIMIZATION.quality);
  const distance = Number(settings.distance ?? DEFAULT_OPTIMIZATION.distance);
  const boundsTolerance = Number(settings.boundsTolerance ?? DEFAULT_OPTIMIZATION.boundsTolerance);
  const minimumTriangles = Number(settings.minimumTriangles ?? DEFAULT_OPTIMIZATION.minimumTriangles);
  if (!finite(quality) || quality < 0.15 || quality > 0.98) throw new RangeError('quality must be between 0.15 and 0.98.');
  if (!finite(distance) || distance < 1) throw new RangeError('distance must be at least 1.');
  if (!finite(boundsTolerance) || boundsTolerance < 0 || boundsTolerance > 0.1) throw new RangeError('boundsTolerance must be between 0 and 0.1.');
  if (!Number.isInteger(minimumTriangles) || minimumTriangles < 1 || minimumTriangles > 100000) throw new RangeError('minimumTriangles must be an integer between 1 and 100000.');
  return { quality: clamp(quality, 0.15, 0.98), distance, boundsTolerance, minimumTriangles };
}

function boundsOf(mesh) {
  mesh.computeWorldMatrix?.(true);
  const box = mesh.getBoundingInfo?.()?.boundingBox;
  if (!box) return null;
  const min = box.minimumWorld || box.minimum;
  const max = box.maximumWorld || box.maximum;
  if (!min || !max) return null;
  return { min: [min.x, min.y, min.z], max: [max.x, max.y, max.z] };
}

export function auditOptimizedMesh(original, optimized, settings = {}) {
  const config = normalizeOptimizationSettings(settings);
  const issues = [];
  const sourceTriangles = Math.floor((original?.getIndices?.()?.length || 0) / 3);
  const outputIndices = optimized?.getIndices?.() || [];
  const outputTriangles = Math.floor(outputIndices.length / 3);
  const positions = optimized?.getVerticesData?.('position') || [];
  if (!optimized || !positions.length || !outputIndices.length) issues.push('empty-output');
  if (positions.some(value => !finite(value))) issues.push('non-finite-position');
  if (outputIndices.some(index => !Number.isInteger(index) || index < 0 || index >= positions.length / 3)) issues.push('invalid-index');
  if (outputTriangles < config.minimumTriangles) issues.push('too-few-triangles');
  if (sourceTriangles > 0 && outputTriangles >= sourceTriangles) issues.push('no-triangle-reduction');
  if (original?.material && !optimized?.material) issues.push('material-lost');
  const sourceBounds = boundsOf(original), outputBounds = boundsOf(optimized);
  let boundsDrift = null;
  if (!sourceBounds || !outputBounds) issues.push('bounds-unavailable');
  else {
    const sourceCenter = sourceBounds.min.map((v, i) => (v + sourceBounds.max[i]) / 2);
    const outputCenter = outputBounds.min.map((v, i) => (v + outputBounds.max[i]) / 2);
    const sourceExtent = sourceBounds.max.map((v, i) => Math.max(1e-6, v - sourceBounds.min[i]));
    const centerError = Math.hypot(...sourceCenter.map((v, i) => v - outputCenter[i]));
    const extentError = Math.max(...sourceExtent.map((v, i) => Math.abs(v - (outputBounds.max[i] - outputBounds.min[i])) / sourceExtent[i]));
    boundsDrift = Math.max(centerError / Math.max(1e-6, Math.hypot(...sourceExtent)), extentError);
    if (boundsDrift > config.boundsTolerance) issues.push('silhouette-bounds-drift');
  }
  return {
    passed: issues.length === 0,
    issues,
    sourceTriangles,
    outputTriangles,
    triangleReduction: sourceTriangles ? 1 - outputTriangles / sourceTriangles : 0,
    boundsDrift
  };
}

export function buildOptimizerReport({ source, output, settings, audits = [], skipped = [] } = {}) {
  const before = source || { meshCount: 0, vertices: 0, triangles: 0, materialCount: 0 };
  const after = output || { meshCount: 0, vertices: 0, triangles: 0, materialCount: 0 };
  const passed = audits.length > 0 && audits.every(item => item.passed);
  return {
    schema: 'solo-worldforge-asset-optimizer-report',
    version: ASSET_OPTIMIZER_VERSION,
    createdAt: new Date().toISOString(),
    settings: normalizeOptimizationSettings(settings),
    passed,
    source: before,
    output: after,
    triangleReduction: before.triangles ? 1 - after.triangles / before.triangles : 0,
    vertexReduction: before.vertices ? 1 - after.vertices / before.vertices : 0,
    audits,
    skipped,
    limitations: [
      'Original source geometry is retained in the input record and is never overwritten.',
      'Materials and UVs are preserved per mesh during simplification. A separate reversible atlas bake is available only for supported opaque static UV0 meshes; protected material types remain separate.',
      'Skinned meshes, morph targets, instances and transparent materials are preserved unchanged.',
      'Bounds checks are a structural guard, not a substitute for multi-view visual acceptance.'
    ]
  };
}

const DB_NAME = 'solo-worldforge-asset-optimizer';
const STORE_NAME = 'jobs';
function openStore() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) return reject(new Error('IndexedDB is unavailable in this browser.'));
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open optimizer storage.'));
  });
}
async function storeRequest(mode, operation) {
  const db = await openStore();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, mode);
      const request = operation(tx.objectStore(STORE_NAME));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Optimizer storage request failed.'));
      tx.onabort = () => reject(tx.error || new Error('Optimizer storage transaction aborted.'));
    });
  } finally { db.close(); }
}
export async function saveOptimizerInput(blob, metadata = {}) {
  if (!(blob instanceof Blob) || blob.size < 20 || blob.size > 512 * 1024 * 1024) throw new TypeError('Input must be a GLB Blob between 20 bytes and 512 MB.');
  await storeRequest('readwrite', store => store.put({ blob, metadata: { ...metadata, receivedAt: new Date().toISOString() } }, 'latest-input'));
  return { size: blob.size, name: metadata.name || 'Imported asset' };
}
export async function loadOptimizerInput() {
  return await storeRequest('readonly', store => store.get('latest-input')) || null;
}
export async function clearOptimizerInput() {
  await storeRequest('readwrite', store => store.delete('latest-input'));
  return true;
}
