/**
 * Deterministic geometry checks for SOLO's visual workbench.
 * This is a review gate, not an auto-fixer: it never changes scene objects.
 */
const finiteArray = value => Array.isArray(value) && value.length > 0 && value.every(Number.isFinite);
const nearZero = value => Math.abs(value) < 1e-5;

export function auditMapGeometry(objects, bounds = { minX:-100, maxX:100, minZ:-100, maxZ:100 }) {
  const issues = [];
  const counts = { checked: objects.length, invalidTransform:0, degenerateBounds:0, missingBounds:0, outOfBounds:0, zeroScale:0 };
  for (const object of objects) {
    const id = object.id ?? object.index ?? null;
    const name = object.name || 'unnamed mesh';
    const add = (code, severity, message, details = {}) => issues.push({ id, name, code, severity, message, ...details });
    const vectors = ['position','rotation','scaling'];
    for (const key of vectors) {
      if (!finiteArray(object[key]) || object[key].length !== 3) {
        counts.invalidTransform++;
        add('invalid-transform', 'error', key + ' contains missing or non-finite values', { field:key });
      }
    }
    if (finiteArray(object.scaling) && object.scaling.length === 3 && object.scaling.some(nearZero)) {
      counts.zeroScale++;
      add('zero-scale', 'error', 'One or more scale axes are effectively zero');
    }
    const box = object.bounds;
    if (!box || !finiteArray(box.min) || !finiteArray(box.max) || box.min.length !== 3 || box.max.length !== 3) {
      counts.missingBounds++;
      add('missing-bounds', 'warning', 'World-space bounds are unavailable');
      continue;
    }
    const size = box.max.map((v,i)=>v-box.min[i]);
    if (size.some(v=>v < -1e-4)) {
      counts.degenerateBounds++;
      add('inverted-bounds', 'error', 'World-space bounds have an inverted axis', { size });
    } else if (size.filter(nearZero).length >= 2) {
      counts.degenerateBounds++;
      add('degenerate-bounds', 'warning', 'Mesh has less than two measurable world-space dimensions', { size });
    }
    if (box.min[0] < bounds.minX || box.max[0] > bounds.maxX || box.min[2] < bounds.minZ || box.max[2] > bounds.maxZ) {
      counts.outOfBounds++;
      add('outside-level-bounds', 'warning', 'Mesh extends beyond the configured review bounds', { worldBounds:box });
    }
  }
  const errors = issues.filter(x=>x.severity==='error').length;
  const warnings = issues.length-errors;
  return {
    format:'solo-map-geometry-audit', version:1,
    status:errors?'blocked':warnings?'review':'clear',
    bounds, counts:{...counts, errors, warnings, issueCount:issues.length},
    issues
  };
}
