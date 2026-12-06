import { createWorldForgeBlueprint } from './worldforge-blueprint.mjs';

/**
 * Canonical Stage-1 coordinate register assembled from the 06.12 grid sheet,
 * earlier drawing references and direct user clarifications.
 *
 * IMPORTANT: grid-derived landmark centers remain candidates. This module
 * deliberately does not invent zone polygons, river banks, corridor widths
 * or terrain profiles. Production assembly must stay blocked until those
 * traces are supplied and reconciled.
 */
export const POISON_RIVER_STAGE1_BLUEPRINT = createWorldForgeBlueprint({
  id: 'poison-river-stage1-coordinate-register',
  name: 'Poison River — Stage 1 canonical coordinate register',
  units: 'm',
  coordinateSystem: {
    name: 'author-xyz-to-babylon-xzy',
    authorAxes: ['x', 'y', 'z'],
    worldAxes: ['x', 'z', 'y'],
    signs: [1, 1, 1],
    origin: { x: 0, y: 0, z: 0 }
  },
  bounds: {
    min: { x: 0, y: 0, z: -300 },
    max: { x: 1000, y: 2000, z: 300 }
  },
  status: 'blocked',
  sources: [
    {
      id: 'drawing-2026-12-06-primary',
      type: 'drawing',
      name: 'Основной клетчатый план от 06.12.2026',
      description: 'Лист IMG_20261206_133022.jpg; 35×70 grid and landmark centers are provisional visual readings.',
      sourceRef: {
        fileName: 'logs/IMG_20261206_133022.jpg',
        contentSha: 'a1b20d0a38ca33f2fdf9ebcdf12d5bf652f68dc9',
        repositoryUrl: 'https://github.com/desdesyo/CSS-Bot-Community/blob/main/logs/IMG_20261206_133022.jpg',
        gridCalibrationCandidate: { columns: 35, rows: 70, worldWidth: 1000, worldLength: 2000, confidence: 0.85, confirmed: false },
        role: 'primary-top-down-grid-plan'
      }
    },
    {
      id: 'drawing-2026-12-05-reference',
      type: 'drawing',
      name: 'Перспективный основной план от 05.12.2026',
      description: 'Вспомогательный топологический источник; не используется как масштабная сетка этого регистра.',
      sourceRef: {
        fileName: 'logs/IMG_20261205_193101.jpg',
        contentSha: 'a1d4bc0ee31b6fa138d29a5728da02924992caa6',
        repositoryUrl: 'https://github.com/desdesyo/CSS-Bot-Community/blob/main/logs/IMG_20261205_193101.jpg',
        role: 'topology-reference'
      }
    },
    {
      id: 'drawing-2026-12-04-crossings',
      type: 'drawing',
      name: 'Схема переправ и рельефа от 04.12.2026',
      description: 'Семантическая проверка переправ и рельефа; не масштабный XY-план.',
      sourceRef: {
        fileName: 'logs/IMG_20261204_215920.jpg',
        contentSha: 'fc8994ddaf73b0ccda08a312bec8a9e3c14c0d46',
        repositoryUrl: 'https://github.com/desdesyo/CSS-Bot-Community/blob/main/logs/IMG_20261204_215920.jpg',
        role: 'crossing-and-terrain-reference'
      }
    },
    {
      id: 'user-clarifications-2026-12-06',
      type: 'user_clarification',
      name: 'Прямые числовые уточнения пользователя от 06.12.2026',
      description: 'Подтверждённые размеры, высоты, ось главного русла и высоты трёх разных проходов.',
      explicitOverride: true,
      sourceRef: { role: 'direct-user-clarifications', authority: 'explicit-user-override' }
    }
  ],
  entities: [
    { id: 'map-corner-sw', kind: 'map-frame-corner', locked: true, position: { x: 0, y: 0, z: 0 }, parameterSources: { position: ['user-clarifications-2026-12-06'] }, properties: { name: 'Юго-западный угол рамки' } },
    { id: 'map-corner-se', kind: 'map-frame-corner', locked: true, position: { x: 1000, y: 0, z: 0 }, parameterSources: { position: ['user-clarifications-2026-12-06'] }, properties: { name: 'Юго-восточный угол рамки' } },
    { id: 'map-corner-nw', kind: 'map-frame-corner', locked: true, position: { x: 0, y: 2000, z: 0 }, parameterSources: { position: ['user-clarifications-2026-12-06'] }, properties: { name: 'Северо-западный угол рамки' } },
    { id: 'map-corner-ne', kind: 'map-frame-corner', locked: true, position: { x: 1000, y: 2000, z: 0 }, parameterSources: { position: ['user-clarifications-2026-12-06'] }, properties: { name: 'Северо-восточный угол рамки' } },
    { id: 'midline-west-end', kind: 'midline-control-point', locked: true, position: { x: 0, y: 1000, z: 0 }, parameterSources: { position: ['user-clarifications-2026-12-06'] }, properties: { name: 'MID — западный конец' } },
    { id: 'midline-east-end', kind: 'midline-control-point', locked: true, position: { x: 1000, y: 1000, z: 0 }, parameterSources: { position: ['user-clarifications-2026-12-06'] }, properties: { name: 'MID — восточный конец' } },
    ...[
      { id: 'zone-B', name: 'B', cell: [6.5, 4], xy: [186, 1886], z: -10, confidence: 0.75 },
      { id: 'spawn-CT', name: 'CT', cell: [33, 3], xy: [943, 1914], z: 10, confidence: 0.70 },
      { id: 'spawn-T', name: 'T', cell: [1.5, 69], xy: [43, 29], z: -10, confidence: 0.75 },
      { id: 'zone-A', name: 'A', cell: [16.5, 63], xy: [471, 200], z: 10, confidence: 0.75 },
      { id: 'crossing-west-bridge', name: 'Западный мост', cell: [3, 35], xy: [86, 1000], z: 0, confidence: 0.70 },
      { id: 'crossing-mid-platform', name: 'Центральная площадка / проход MID', cell: [11, 35], xy: [314, 1000], z: 0, confidence: 0.55 },
      { id: 'crossing-east-collector', name: 'Восточный арочный коллектор', cell: [20, 35], xy: [571, 1000], z: 0, confidence: 0.70 },
      { id: 'stream-area-reference', name: 'Область ручьёв — ориентир центра', cell: [8, 24], xy: [229, 1314], z: null, confidence: 0.55 },
      { id: 'residential-area-reference', name: 'Жилой массив — ориентир центра', cell: [15, 44], xy: [429, 743], z: null, confidence: 0.60 }
    ].map(item => ({
      id: item.id,
      kind: item.id.startsWith('crossing-') ? 'crossing-center-candidate' : item.id.startsWith('spawn-') ? 'spawn-center-candidate' : item.id.startsWith('zone-') ? 'objective-center-candidate' : 'landmark-center-candidate',
      locked: false,
      parameterCandidates: {
        gridPosition: [{
          id: item.id + ':grid-center',
          sourceId: 'drawing-2026-12-06-primary',
          sourceType: 'drawing',
          value: { column: item.cell[0], row: item.cell[1] },
          confidence: item.confidence,
          note: 'Approximate center read from the 35×70 notebook grid; not a footprint boundary.'
        }],
        candidateAuthorPosition: [{
          id: item.id + ':author-center',
          sourceId: 'drawing-2026-12-06-primary',
          sourceType: 'drawing',
          value: { x: item.xy[0], y: item.xy[1], z: item.z },
          confidence: item.confidence,
          note: 'Grid-derived approximate center; not approved for runtime placement.'
        }]
      },
      properties: {
        name: item.name,
        candidateGridPosition: { column: item.cell[0], row: item.cell[1] },
        candidateAuthorPosition: { x: item.xy[0], y: item.xy[1], z: item.z },
        coordinateStatus: 'provisional-grid-derived-center',
        footprintStatus: 'not-digitized'
      }
    }))
  ],
  conflicts: [
    {
      id: 'crossing-placement-vs-legacy-runtime',
      status: 'open',
      kind: 'drawing-runtime-coordinate-disagreement',
      description: 'The 06.12 drawing candidates place bridge/platform/collector centers at author X≈86/314/571 m. The legacy runtime blueprint uses centered Babylon X=-330/0/+330 m, equivalent to author X≈170/500/830 m. These are not the same placements and must not be silently reconciled.'
    }
  ],
  metadata: {
    stage: 1,
    stageName: 'Blueprint / source-of-truth',
    grid: { columns: 35, rows: 70, worldWidth: 1000, worldLength: 2000, confidence: 0.85, status: 'provisional' },
    directClarifications: {
      xRange: [0, 1000], yRange: [0, 2000], zRange: [-300, 300],
      midline: { axis: 'X', y: 1000, z: 0 },
      zoneElevations: { T: -10, CT: 10, A: 10, B: -10 },
      mainRiver: { axis: 'X', centerY: 1000, crossingDirection: 'Y', width: null },
      crossings: [
        { id: 'bridge', y: 1000, z: 0, distinct: true },
        { id: 'mid-platform', y: 1000, z: 0, distinct: true },
        { id: 'dry-collector', y: 1000, z: 0, distinct: true }
      ],
      terrainLimits: { mountainMaxZ: 300, gorgeMinZ: -300 }
    },
    unresolvedRequiredTraces: [
      'B footprint boundary', 'CT spawn footprint boundary', 'T spawn footprint boundary', 'A footprint boundary',
      'main toxic river banks', 'mountain ridge boundary and profile', 'gorge boundary and profile',
      'three crossing footprints and approaches', 'all unclassified corridor polylines'
    ],
    runtimeAssemblyAllowed: false,
    acceptance: {
      gridIndependentlyConfirmed: false,
      allLandmarkCentersDigitizedAsCandidates: true,
      zoneAndTerrainBoundariesDigitized: false,
      crossingCoordinatesReconciled: false,
      sourceConflictsResolved: false,
      blueprintApproved: false
    }
  }
});

export default POISON_RIVER_STAGE1_BLUEPRINT;
