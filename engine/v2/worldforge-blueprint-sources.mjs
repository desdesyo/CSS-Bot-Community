import { validateWorldForgeBlueprint } from './worldforge-blueprint.mjs';

const clone = value => JSON.parse(JSON.stringify(value));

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
  const next = clone(document);
  next.sources.push({
    id: source.id,
    type: source.type,
    name: source.name,
    description: String(source.description || ''),
    sourceRef: {
      referenceId: source.referenceId || null,
      fileName: source.fileName || null,
      registeredAt: source.registeredAt || null
    },
    explicitOverride: source.type === 'user_clarification' && source.explicitOverride === true
  });
  return validateWorldForgeBlueprint(next);
}

/** Links provenance only when the user explicitly supplies both entity and parameter. */
export function linkBlueprintSource(document, { sourceId, entityId, parameter } = {}) {
  validateWorldForgeBlueprint(document);
  if (!document.sources.some(source => source.id === sourceId)) throw new TypeError('Unknown Blueprint source: ' + sourceId);
  if (!entityId || !parameter) throw new TypeError('Both entityId and parameter are required for an explicit provenance link.');
  const next = clone(document);
  const entity = next.entities.find(item => item.id === entityId);
  if (!entity) throw new TypeError('Unknown Blueprint entity: ' + entityId);
  entity.parameterSources ||= {};
  entity.parameterSources[parameter] ||= [];
  if (!entity.parameterSources[parameter].includes(sourceId)) entity.parameterSources[parameter].push(sourceId);
  return validateWorldForgeBlueprint(next);
}
