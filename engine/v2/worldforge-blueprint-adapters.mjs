/** Compatibility adapters between legacy WorldForge plans and canonical Blueprint v1.
 * Legacy formats remain intact. Generated plans are proposals, never masquerade as user drawings.
 */
import {
  createWorldForgeBlueprint,
  validateWorldForgeBlueprint,
  getBlueprintBuildReadiness,
  roundTripBlueprintPosition,
  worldToAuthorPosition
} from './worldforge-blueprint.mjs';

const finite = Number.isFinite;
const makeId = (prefix, index) => prefix + '-' + String(index).padStart(3, '0');
const authoredPoint = (point, elevation = 0) => ({
  x: Number(point.x),
  y: Number(point.z),
  z: Number(elevation)
});

export function cartographyPlanToBlueprint(plan, {
  id = 'worldforge-cartography-draft',
  name = plan?.brief?.name || 'WorldForge cartography draft',
  sourceRecords = [],
  status = 'draft'
} = {}) {
  if (!plan?.brief?.dimensions || !plan?.terrain || !plan?.navigation) {
    throw new TypeError('A complete legacy cartography plan is required.');
  }
  const { width, depth } = plan.brief.dimensions;
  if (![width, depth].every(v => finite(v) && v > 0)) throw new RangeError('Cartography dimensions must be positive finite values.');
  const sources = [
    { id: 'generated-cartography-plan', type: 'generator_proposal', name: 'Autonomous Cartographer plan' },
    ...sourceRecords
  ];
  const entities = [];
  const add = (kind, sourceId, position, extra = {}) => {
    if (!position || !finite(position.x) || !finite(position.z)) return;
    entities.push({
      id: makeId(kind, entities.length),
      kind,
      position: authoredPoint(position, extra.elevation ?? 0),
      locked: false,
      parameterSources: { position: [sourceId] },
      properties: Object.fromEntries(Object.entries(extra).filter(([key]) => key !== 'elevation'))
    });
  };
  add('spawn-attacker', 'generated-cartography-plan', plan.spawns?.attacker, { team: 'T' });
  add('spawn-defender', 'generated-cartography-plan', plan.spawns?.defender, { team: 'CT' });
  for (const objective of plan.objectives || []) add('objective', 'generated-cartography-plan', objective, { objectiveId: objective.id, role: objective.role });
  for (const plot of plan.buildingPlots || []) add('building-plot', 'generated-cartography-plan', plot.center, { plotId: plot.id, width: plot.width, depth: plot.depth, yaw: plot.yaw, requiresAuthoredAsset: !!plot.requiresAuthoredAsset });
  for (const slot of plan.assetSlots || []) add('asset-slot', 'generated-cartography-plan', slot, { slotId: slot.id, category: slot.category, requiresAuthoredAsset: !!slot.requiresAuthoredAsset });
  if (plan.water?.start && plan.water?.end) {
    add('waterway-start', 'generated-cartography-plan', plan.water.start, { width: plan.water.width, preset: plan.water.preset, elevation: plan.water.y });
    add('waterway-end', 'generated-cartography-plan', plan.water.end, { width: plan.water.width, preset: plan.water.preset, elevation: plan.water.y });
  }
  if (plan.bridge?.start && plan.bridge?.end) {
    add('bridge-start', 'generated-cartography-plan', plan.bridge.start, { width: plan.bridge.layout?.width, elevation: plan.bridge.layout?.deckY });
    add('bridge-end', 'generated-cartography-plan', plan.bridge.end, { width: plan.bridge.layout?.width, elevation: plan.bridge.layout?.deckY });
  }
  if (plan.collector?.entry && plan.collector?.exit) {
    add('collector-entry', 'generated-cartography-plan', plan.collector.entry, { clearWidth: plan.collector.clearWidth, elevation: plan.collector.floorY });
    add('collector-exit', 'generated-cartography-plan', plan.collector.exit, { clearWidth: plan.collector.clearWidth, elevation: plan.collector.floorY });
  }
  for (const road of plan.roads || []) for (let i = 0; i < (road.points || []).length; i++) {
    add('road-point', 'generated-cartography-plan', road.points[i], { roadId: road.id, pointIndex: i, width: road.width, surface: road.surface });
  }
  const document = createWorldForgeBlueprint({
    id, name, units: 'm', status,
    bounds: { min: { x: -width / 2, y: -depth / 2, z: plan.terrain.minHeight ?? 0 }, max: { x: width / 2, y: depth / 2, z: plan.terrain.maxHeight ?? 0 } },
    sources, entities,
    metadata: {
      adapter: 'legacy-cartography-plan-v1',
      legacySchemaVersion: plan.schemaVersion,
      sourceBrief: plan.brief.source,
      dimensions: { width, length: depth },
      generatedProposal: true,
      terrain: {
        segmentsX: plan.terrain.segmentsX,
        segmentsZ: plan.terrain.segmentsZ,
        sampleCount: plan.terrain.heights?.length || 0,
        features: plan.terrain.features || []
      },
      navigation: {
        minX: plan.navigation.minX, maxX: plan.navigation.maxX,
        minZ: plan.navigation.minZ, maxZ: plan.navigation.maxZ,
        width: plan.navigation.width, height: plan.navigation.height,
        cellSize: plan.navigation.cellSize
      },
      qa: plan.qa || null
    }
  });
  return { blueprint: document, readiness: getBlueprintBuildReadiness(document) };
}

export function auditBlueprintCoordinateRoundTrip(document, positions = []) {
  validateWorldForgeBlueprint(document);
  const checks = positions.map(position => ({ position, ...roundTripBlueprintPosition(document, position) }));
  return { passed: checks.every(item => item.passed), checks, maxError: Math.max(0, ...checks.map(item => item.error)) };
}

/** Converts the legacy scene-export document without changing its original format.
 * Scene positions are Babylon XYZ; Blueprint positions are author XYZ.
 * Unattributed placements remain generator proposals until explicitly sourced by the user.
 */
export function sceneDocumentToBlueprint(document, {
  id = 'worldforge-scene-document-draft',
  name = document?.name || 'WorldForge scene document draft',
  status = 'draft'
} = {}) {
  if (!document || document.format !== 'solo-worldforge-scene' || !Array.isArray(document.assets) || !Array.isArray(document.placements)) {
    throw new TypeError('A valid legacy WorldForge scene document is required.');
  }
  const sourceId = 'legacy-scene-document';
  const entities = document.placements.map((placement, index) => {
    if (!placement || ![placement.x, placement.y, placement.z].every(finite)) {
      throw new TypeError('Scene placement ' + index + ' must contain finite Babylon XYZ coordinates.');
    }
    return {
      id: makeId('scene-placement', index),
      kind: 'asset-placement',
      position: worldToAuthorPosition({
        coordinateSystem: {
          name: 'author-xyz-to-babylon-xzy',
          authorAxes: ['x', 'y', 'z'],
          worldAxes: ['x', 'z', 'y'],
          signs: [1, 1, 1],
          origin: { x: 0, y: 0, z: 0 }
        }
      }, { x: placement.x, y: placement.y, z: placement.z }),
      locked: false,
      parameterSources: { position: [sourceId] },
      properties: { assetId: placement.assetId || placement.id || null, legacyPlacementIndex: index }
    };
  });
  const blueprint = createWorldForgeBlueprint({
    id, name, status,
    sources: [{ id: sourceId, type: 'generator_proposal', name: 'Legacy WorldForge scene document', description: 'Unattributed scene export; no user drawing provenance inferred.' }],
    entities,
    metadata: {
      adapter: 'legacy-scene-document-v1',
      legacyFormat: document.format,
      legacyVersion: document.version,
      assetCount: document.assets.length,
      placementCount: document.placements.length,
      notes: document.notes || '',
      generatedProposal: true
    }
  });
  return { blueprint, readiness: getBlueprintBuildReadiness(blueprint) };
}
