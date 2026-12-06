/** Canonical, provenance-aware WorldForge Blueprint document.
 * Authoring coordinates are X=width, Y=length, Z=elevation by default.
 * Babylon conversion is explicit and reversible; no editor may silently swap axes.
 */
export const WORLDFORGE_BLUEPRINT_FORMAT = 'solo-worldforge-blueprint';
export const WORLDFORGE_BLUEPRINT_VERSION = 1;
export const BLUEPRINT_SOURCE_PRIORITY = Object.freeze({
  drawing: 500,
  drawing_annotation: 400,
  user_clarification: 300,
  text_brief: 200,
  generator_proposal: 100
});
const finite = Number.isFinite;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const plain = value => !!value && typeof value === 'object' && !Array.isArray(value);
const clone = value => JSON.parse(JSON.stringify(value));

export function createWorldForgeBlueprint({
  id, name = 'Untitled Blueprint', units = 'm',
  coordinateSystem = {}, bounds = null, sources = [], entities = [],
  conflicts = [], status = 'draft', metadata = {}
} = {}) {
  if (typeof id !== 'string' || !id.trim()) throw new TypeError('Blueprint id is required.');
  const document = {
    format: WORLDFORGE_BLUEPRINT_FORMAT,
    version: WORLDFORGE_BLUEPRINT_VERSION,
    id: id.trim(), name: String(name), units,
    coordinateSystem: {
      name: coordinateSystem.name || 'author-xyz-to-babylon-xzy',
      authorAxes: coordinateSystem.authorAxes || ['x', 'y', 'z'],
      worldAxes: coordinateSystem.worldAxes || ['x', 'z', 'y'],
      signs: coordinateSystem.signs || [1, 1, 1],
      origin: coordinateSystem.origin || { x: 0, y: 0, z: 0 }
    },
    bounds: bounds ? clone(bounds) : null,
    sources: clone(sources), entities: clone(entities),
    conflicts: clone(conflicts), status,
    metadata: clone(metadata)
  };
  return validateWorldForgeBlueprint(document);
}

export function validateWorldForgeBlueprint(document) {
  if (!plain(document) || document.format !== WORLDFORGE_BLUEPRINT_FORMAT ||
      document.version !== WORLDFORGE_BLUEPRINT_VERSION) {
    throw new TypeError('Unsupported WorldForge Blueprint format or version.');
  }
  if (typeof document.id !== 'string' || !document.id.trim()) throw new TypeError('Blueprint id is required.');
  if (typeof document.name !== 'string' || !document.name.trim()) throw new TypeError('Blueprint name is required.');
  if (typeof document.units !== 'string' || !document.units.trim()) throw new TypeError('Blueprint units are required.');
  if (!['draft', 'review', 'approved', 'blocked'].includes(document.status)) throw new TypeError('Invalid Blueprint status.');
  const cs = document.coordinateSystem;
  if (!plain(cs) || !Array.isArray(cs.authorAxes) || !Array.isArray(cs.worldAxes) ||
      cs.authorAxes.length !== 3 || cs.worldAxes.length !== 3 ||
      [...cs.authorAxes].sort().join(',') !== 'x,y,z' ||
      [...cs.worldAxes].sort().join(',') !== 'x,y,z' ||
      !Array.isArray(cs.signs) || cs.signs.length !== 3 ||
      !cs.signs.every(v => v === 1 || v === -1) ||
      !plain(cs.origin) || !['x', 'y', 'z'].every(k => finite(cs.origin[k]))) {
    throw new TypeError('Blueprint coordinate system must define a signed XYZ axis permutation and finite origin.');
  }
  if (document.bounds !== null) {
    if (!plain(document.bounds) || !['min', 'max'].every(k => plain(document.bounds[k])) ||
        !['x', 'y', 'z'].every(k => finite(document.bounds.min[k]) && finite(document.bounds.max[k]) && document.bounds.max[k] >= document.bounds.min[k])) {
      throw new TypeError('Blueprint bounds must contain finite ordered XYZ min/max values.');
    }
  }
  if (!Array.isArray(document.sources) || !Array.isArray(document.entities) || !Array.isArray(document.conflicts)) {
    throw new TypeError('Blueprint sources, entities and conflicts must be arrays.');
  }
  const sourceIds = new Set();
  for (const source of document.sources) {
    if (!plain(source) || typeof source.id !== 'string' || !source.id.trim() || sourceIds.has(source.id)) throw new TypeError('Every Blueprint source needs a unique id.');
    if (!own(BLUEPRINT_SOURCE_PRIORITY, source.type)) throw new TypeError('Unsupported Blueprint source type: ' + source.type);
    if (typeof source.name !== 'string' || !source.name.trim()) throw new TypeError('Blueprint source name is required.');
    if (source.sourceRef?.relatedSourceId && source.type !== 'drawing_annotation') throw new TypeError('Only drawing annotations may refer to a parent drawing.');
    sourceIds.add(source.id);
  }
  for (const source of document.sources) {
    const relatedId = source.sourceRef?.relatedSourceId;
    if (relatedId && (!sourceIds.has(relatedId) || source.type !== 'drawing_annotation' ||
        document.sources.find(item => item.id === relatedId)?.type !== 'drawing')) {
      throw new TypeError('Drawing annotation references an unknown or non-drawing parent source.');
    }
  }
  const entityIds = new Set();
  for (const entity of document.entities) {
    if (!plain(entity) || typeof entity.id !== 'string' || !entity.id.trim() || entityIds.has(entity.id)) throw new TypeError('Every Blueprint entity needs a unique id.');
    if (typeof entity.kind !== 'string' || !entity.kind.trim()) throw new TypeError('Blueprint entity kind is required.');
    entityIds.add(entity.id);
    if (entity.position && !['x', 'y', 'z'].every(k => finite(entity.position[k]))) throw new TypeError('Entity position must contain finite XYZ coordinates.');
    if (entity.parameterSources !== undefined) {
      if (!plain(entity.parameterSources)) throw new TypeError('Entity parameterSources must be an object.');
      for (const [parameter, refs] of Object.entries(entity.parameterSources)) {
        if (!Array.isArray(refs) || !refs.length || refs.some(id => !sourceIds.has(id))) throw new TypeError('Unknown or empty source reference for parameter ' + parameter + '.');
      }
    }
    if (entity.parameterCandidates !== undefined) {
      if (!plain(entity.parameterCandidates)) throw new TypeError('Entity parameterCandidates must be an object.');
      for (const [parameter, candidates] of Object.entries(entity.parameterCandidates)) {
        if (!Array.isArray(candidates) || !candidates.length) throw new TypeError('Parameter candidates must be a non-empty array for ' + parameter + '.');
        const candidateIds = new Set();
        for (const candidate of candidates) {
          const source = document.sources.find(item => item.id === candidate?.sourceId);
          if (!plain(candidate) || typeof candidate.id !== 'string' || !candidate.id.trim() || candidateIds.has(candidate.id) ||
              !source || candidate.sourceType !== source.type || !own(candidate, 'value') ||
              !finite(candidate.confidence) || candidate.confidence < 0 || candidate.confidence > 1) {
            throw new TypeError('Invalid or unprovenanced parameter candidate for ' + parameter + '.');
          }
          candidateIds.add(candidate.id);
        }
      }
    }
    if (entity.parameterHistory !== undefined) {
      if (!Array.isArray(entity.parameterHistory)) throw new TypeError('Entity parameterHistory must be an array.');
      for (const entry of entity.parameterHistory) {
        if (!plain(entry) || typeof entry.id !== 'string' || !entry.id.trim() || typeof entry.parameter !== 'string' ||
            !Array.isArray(entry.sourceIds) || !entry.sourceIds.length || entry.sourceIds.some(id => !sourceIds.has(id))) {
          throw new TypeError('Invalid Blueprint parameter history entry.');
        }
      }
    }
  }
  const conflictIds = new Set();
  for (const conflict of document.conflicts) {
    if (!plain(conflict) || typeof conflict.id !== 'string' || !conflict.id.trim() || conflictIds.has(conflict.id)) throw new TypeError('Every Blueprint conflict needs a unique id.');
    if (!['open', 'resolved', 'dismissed'].includes(conflict.status)) throw new TypeError('Invalid Blueprint conflict status.');
    conflictIds.add(conflict.id);
  }
  return document;
}

export function getBlueprintBuildReadiness(document) {
  validateWorldForgeBlueprint(document);
  const openConflicts = document.conflicts.filter(item => item.status === 'open');
  const missingProvenance = document.entities.filter(entity =>
    entity.locked === true && (!entity.parameterSources || !Object.keys(entity.parameterSources).length)
  ).map(entity => entity.id);
  const ready = document.status === 'approved' && openConflicts.length === 0 && missingProvenance.length === 0;
  return { ready, reason: ready ? null : document.status !== 'approved' ? 'blueprint-not-approved' : openConflicts.length ? 'unresolved-blueprint-conflicts' : 'locked-entity-missing-provenance', openConflictIds: openConflicts.map(item => item.id), missingProvenanceEntityIds: missingProvenance };
}

export function resolveBlueprintParameter(candidates) {
  if (!Array.isArray(candidates) || !candidates.length) throw new TypeError('At least one parameter candidate is required.');
  const normalized = candidates.map(candidate => {
    if (!plain(candidate) || !own(BLUEPRINT_SOURCE_PRIORITY, candidate.sourceType) || !own(candidate, 'value')) throw new TypeError('Each candidate requires a supported sourceType and value.');
    return { ...candidate, priority: candidate.sourceType === 'user_clarification' && candidate.explicitOverride === true ? 600 : BLUEPRINT_SOURCE_PRIORITY[candidate.sourceType] };
  }).sort((a, b) => b.priority - a.priority);
  const highest = normalized[0].priority;
  const winners = normalized.filter(item => item.priority === highest);
  const distinct = new Set(winners.map(item => JSON.stringify(item.value)));
  if (distinct.size > 1) return { status: 'conflict', value: null, candidates: winners, reason: 'conflicting-equal-priority-sources' };
  return { status: 'resolved', value: winners[0].value, sourceIds: winners.map(item => item.sourceId).filter(Boolean), priority: highest };
}

export function authorToWorldPosition(document, position) {
  validateWorldForgeBlueprint(document);
  if (!plain(position) || !['x', 'y', 'z'].every(k => finite(position[k]))) throw new TypeError('Author position must contain finite XYZ coordinates.');
  const result = {};
  for (let i = 0; i < 3; i++) result[document.coordinateSystem.worldAxes[i]] =
    position[document.coordinateSystem.authorAxes[i]] * document.coordinateSystem.signs[i] + document.coordinateSystem.origin[document.coordinateSystem.worldAxes[i]];
  return result;
}

export function worldToAuthorPosition(document, position) {
  validateWorldForgeBlueprint(document);
  if (!plain(position) || !['x', 'y', 'z'].every(k => finite(position[k]))) throw new TypeError('World position must contain finite XYZ coordinates.');
  const result = {};
  for (let i = 0; i < 3; i++) result[document.coordinateSystem.authorAxes[i]] =
    (position[document.coordinateSystem.worldAxes[i]] - document.coordinateSystem.origin[document.coordinateSystem.worldAxes[i]]) / document.coordinateSystem.signs[i];
  return result;
}

export function roundTripBlueprintPosition(document, position) {
  const world = authorToWorldPosition(document, position);
  const restored = worldToAuthorPosition(document, world);
  const error = Math.max(...['x', 'y', 'z'].map(k => Math.abs(restored[k] - position[k])));
  return { world, restored, error, passed: error <= 1e-9 };
}
