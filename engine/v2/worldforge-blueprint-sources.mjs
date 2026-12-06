import { validateWorldForgeBlueprint, resolveBlueprintParameter } from './worldforge-blueprint.mjs';

// Shared public resolver used by the cartographer and Blueprint source reconciliation.
export { resolveBlueprintParameter };

const clone = value => JSON.parse(JSON.stringify(value));
const plain = value => !!value && typeof value === 'object' && !Array.isArray(value);
const finite = Number.isFinite;
const safePath = path => {
  const parts = String(path || '').split('.');
  if (!parts.length || parts.some(part => !/^[A-Za-z][A-Za-z0-9_-]*$/.test(part) || ['__proto__','prototype','constructor'].includes(part))) {
    throw new TypeError('Blueprint parameter must be a safe dotted property path.');
  }
  return parts;
};
const readPath = (object, path) => safePath(path).reduce((value, key) => value?.[key], object);
function writePath(object, path, value) {
  const parts = safePath(path);
  let target = object;
  for (const key of parts.slice(0, -1)) {
    if (!plain(target[key])) target[key] = {};
    target = target[key];
  }
  target[parts.at(-1)] = clone(value);
}
function sourceFor(document, sourceId) {
  const source = document.sources.find(item => item.id === sourceId);
  if (!source) throw new TypeError('Unknown Blueprint source: ' + sourceId);
  return source;
}
function entityFor(document, entityId) {
  const entity = document.entities.find(item => item.id === entityId);
  if (!entity) throw new TypeError('Unknown Blueprint entity: ' + entityId);
  return entity;
}
function candidateList(entity, parameter) {
  entity.parameterCandidates ||= {};
  entity.parameterCandidates[parameter] ||= [];
  return entity.parameterCandidates[parameter];
}
function appendHistory(entity, entry) {
  entity.parameterHistory ||= [];
  entity.parameterHistory.push(entry);
}

/** Adds an explicitly classified user source; it never guesses source type or geometry. */
export function registerBlueprintSource(document, source) {
  validateWorldForgeBlueprint(document);
  if (!source || !['drawing', 'drawing_annotation', 'user_clarification'].includes(source.type)) {
    throw new TypeError('A user source must be explicitly classified as drawing, drawing_annotation or user_clarification.');
  }
  if (typeof source.id !== 'string' || !source.id.trim() || typeof source.name !== 'string' || !source.name.trim()) {
    throw new TypeError('Source id and name are required.');
  }
  if (document.sources.some(item => item.id === source.id)) throw new TypeError('Blueprint source already registered: ' + source.id);
  if (source.type === 'drawing' && !source.referenceId) throw new TypeError('A drawing source must reference a selected user image.');
  if (source.type !== 'drawing' && !String(source.description || '').trim()) throw new TypeError('A source description is required.');
  if (source.relatedSourceId) {
    const parent = sourceFor(document, source.relatedSourceId);
    if (source.type !== 'drawing_annotation' || parent.type !== 'drawing') throw new TypeError('Only a drawing annotation may refer to a registered drawing source.');
  }
  const next = clone(document);
  next.sources.push({
    id: source.id,
    type: source.type,
    name: source.name,
    description: String(source.description || ''),
    sourceRef: {
      referenceId: source.referenceId || null,
      fileName: source.fileName || null,
      registeredAt: source.registeredAt || null,
      relatedSourceId: source.relatedSourceId || null,
      pageIndex: Number.isInteger(source.pageIndex) && source.pageIndex >= 0 ? source.pageIndex : null,
      repositoryUrl: source.repositoryUrl || null,
      contentSha: source.contentSha || null
    },
    explicitOverride: source.type === 'user_clarification' && source.explicitOverride === true
  });
  return validateWorldForgeBlueprint(next);
}

/** Links provenance only when the user explicitly supplies both entity and parameter. */
export function linkBlueprintSource(document, { sourceId, entityId, parameter } = {}) {
  validateWorldForgeBlueprint(document);
  sourceFor(document, sourceId);
  if (!entityId || !parameter) throw new TypeError('Both entityId and parameter are required for an explicit provenance link.');
  const next = clone(document);
  const entity = entityFor(next, entityId);
  safePath(parameter);
  entity.parameterSources ||= {};
  entity.parameterSources[parameter] ||= [];
  if (!entity.parameterSources[parameter].includes(sourceId)) entity.parameterSources[parameter].push(sourceId);
  return validateWorldForgeBlueprint(next);
}

/** Records a literal value extracted by a human from a specific source. It does not apply it. */
export function addBlueprintParameterCandidate(document, {
  sourceId, entityId, parameter, value, candidateId, confidence = 1,
  sourceRegion = null, note = '', recordedAt = null
} = {}) {
  validateWorldForgeBlueprint(document);
  const source = sourceFor(document, sourceId);
  const entity = entityFor(document, entityId);
  safePath(parameter);
  if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) throw new RangeError('Candidate confidence must be between 0 and 1.');
  if (value === undefined) throw new TypeError('An explicit candidate value is required.');
  let serialized;
  try { serialized = JSON.stringify(value); } catch { throw new TypeError('Candidate value must be JSON-serializable.'); }
  if (serialized === undefined) throw new TypeError('Candidate value must be JSON-serializable.');
  const next = clone(document);
  const target = entityFor(next, entityId);
  const list = candidateList(target, parameter);
  const id = candidateId || sourceId + ':' + parameter + ':' + (list.length + 1);
  if (list.some(item => item.id === id)) throw new TypeError('Blueprint parameter candidate already exists: ' + id);
  list.push({
    id, sourceId, sourceType: source.type, value: JSON.parse(serialized),
    confidence, sourceRegion: sourceRegion ? String(sourceRegion) : null,
    note: String(note || ''), recordedAt: recordedAt || null,
    explicitOverride: source.type === 'user_clarification' && source.explicitOverride === true
  });
  return validateWorldForgeBlueprint(next);
}

/** Reconciles source candidates using the Blueprint source hierarchy; conflicts block build. */
export function reconcileBlueprintParameter(document, { entityId, parameter } = {}) {
  validateWorldForgeBlueprint(document);
  const entity = entityFor(document, entityId);
  safePath(parameter);
  const candidates = entity.parameterCandidates?.[parameter] || [];
  if (!candidates.length) throw new TypeError('No recorded source candidates for ' + entityId + '.' + parameter + '.');
  const resolution = resolveBlueprintParameter(candidates.map(candidate => ({
    sourceType: candidate.sourceType,
    sourceId: candidate.sourceId,
    value: candidate.value,
    explicitOverride: candidate.explicitOverride
  })));
  const next = clone(document);
  const target = entityFor(next, entityId);
  const conflictId = 'parameter-conflict:' + entityId + ':' + parameter;
  const existingConflict = next.conflicts.find(item => item.id === conflictId);
  if (resolution.status === 'conflict') {
    const conflict = {
      id: conflictId, status: 'open', kind: 'parameter-source-conflict',
      entityId, parameter, candidateIds: candidates.filter(candidate => resolution.candidates.some(winner => winner.sourceId === candidate.sourceId && JSON.stringify(winner.value) === JSON.stringify(candidate.value))).map(candidate => candidate.id),
      reason: resolution.reason, updatedAt: null
    };
    if (existingConflict) Object.assign(existingConflict, conflict);
    else next.conflicts.push(conflict);
    return { blueprint: validateWorldForgeBlueprint(next), status: 'conflict', conflict };
  }
  const before = readPath(target, parameter);
  writePath(target, parameter, resolution.value);
  target.parameterSources ||= {};
  target.parameterSources[parameter] = [...new Set(resolution.sourceIds)];
  appendHistory(target, {
    id: 'history:' + entityId + ':' + parameter + ':' + ((target.parameterHistory || []).length + 1),
    parameter, previousValue: before === undefined ? null : clone(before),
    nextValue: clone(resolution.value), sourceIds: [...new Set(resolution.sourceIds)],
    reason: 'source-priority-reconciliation', recordedAt: null
  });
  if (existingConflict) { existingConflict.status = 'resolved'; existingConflict.resolution = 'source-priority'; }
  return { blueprint: validateWorldForgeBlueprint(next), status: 'resolved', value: clone(resolution.value), sourceIds: [...new Set(resolution.sourceIds)] };
}

/** Resolves an equal-priority conflict only after a human selects one recorded candidate. */
export function resolveBlueprintConflict(document, {
  conflictId, selectedCandidateId, decisionNote, resolvedAt = null
} = {}) {
  validateWorldForgeBlueprint(document);
  const conflict = document.conflicts.find(item => item.id === conflictId && item.status === 'open');
  if (!conflict || conflict.kind !== 'parameter-source-conflict') throw new TypeError('An open parameter-source conflict is required.');
  if (!String(decisionNote || '').trim()) throw new TypeError('A decision note is required to resolve a source conflict.');
  const entity = entityFor(document, conflict.entityId);
  const candidate = (entity.parameterCandidates?.[conflict.parameter] || []).find(item => item.id === selectedCandidateId);
  if (!candidate || !conflict.candidateIds.includes(candidate.id)) throw new TypeError('Selected candidate is not part of this conflict.');
  const next = clone(document);
  const target = entityFor(next, conflict.entityId);
  const before = readPath(target, conflict.parameter);
  writePath(target, conflict.parameter, candidate.value);
  target.parameterSources ||= {};
  target.parameterSources[conflict.parameter] = [candidate.sourceId];
  appendHistory(target, {
    id: 'history:' + conflict.entityId + ':' + conflict.parameter + ':' + ((target.parameterHistory || []).length + 1),
    parameter: conflict.parameter, previousValue: before === undefined ? null : clone(before),
    nextValue: clone(candidate.value), sourceIds: [candidate.sourceId],
    reason: 'human-resolved-source-conflict', decisionNote: String(decisionNote).trim(),
    selectedCandidateId: candidate.id, recordedAt: resolvedAt
  });
  const resolved = next.conflicts.find(item => item.id === conflictId);
  resolved.status = 'resolved';
  resolved.resolution = { selectedCandidateId: candidate.id, sourceId: candidate.sourceId, decisionNote: String(decisionNote).trim(), resolvedAt };
  return validateWorldForgeBlueprint(next);
}

/** Compact audit view for the editor; candidate values and unresolved conflicts remain visible. */
export function getBlueprintSourceAudit(document) {
  validateWorldForgeBlueprint(document);
  const mappings = [];
  for (const entity of document.entities) {
    for (const [parameter, sourceIds] of Object.entries(entity.parameterSources || {})) mappings.push({ entityId: entity.id, parameter, sourceIds: [...sourceIds] });
    for (const [parameter, candidates] of Object.entries(entity.parameterCandidates || {})) mappings.push({
      entityId: entity.id, parameter, candidateCount: candidates.length,
      candidateIds: candidates.map(item => item.id), candidateValues: candidates.map(item => ({ id: item.id, sourceId: item.sourceId, sourceType: item.sourceType, value: clone(item.value), confidence: item.confidence, sourceRegion: item.sourceRegion }))
    });
  }
  return {
    sources: document.sources.map(source => ({ id: source.id, type: source.type, name: source.name, explicitOverride: source.explicitOverride === true, relatedSourceId: source.sourceRef?.relatedSourceId || null })),
    mappings,
    openConflicts: document.conflicts.filter(item => item.status === 'open').map(clone),
    resolvedConflicts: document.conflicts.filter(item => item.status === 'resolved').map(clone),
    history: document.entities.flatMap(entity => (entity.parameterHistory || []).map(entry => ({ entityId: entity.id, ...clone(entry) })))
  };
}
