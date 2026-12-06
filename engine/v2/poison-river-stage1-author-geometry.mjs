import { POISON_RIVER_STAGE1_DRAWING_TRACES } from './worldforge-poison-river-traces.mjs';

export const POISON_RIVER_GRID = Object.freeze({
  columns: 35, rows: 70, width: 1000, length: 2000,
  sourceId: 'drawing-2026-12-06-primary',
  sourceFile: 'logs/IMG_20261206_133022.jpg',
  calibrationStatus: 'provisional'
});

export function gridPointToAuthorXY(point) {
  if (!point || !Number.isFinite(point.column) || !Number.isFinite(point.row)) {
    throw new TypeError('A finite grid column and row are required');
  }
  if (point.column < 0 || point.column > POISON_RIVER_GRID.columns ||
      point.row < 0 || point.row > POISON_RIVER_GRID.rows) {
    throw new RangeError('Grid point is outside the source drawing');
  }
  return Object.freeze({
    x: point.column * POISON_RIVER_GRID.width / POISON_RIVER_GRID.columns,
    y: (POISON_RIVER_GRID.rows - point.row) * POISON_RIVER_GRID.length / POISON_RIVER_GRID.rows
  });
}

function convertTrace(trace) {
  return Object.freeze({
    id: trace.candidateId,
    name: trace.name,
    kind: trace.kind,
    closed: trace.closed,
    confidence: trace.confidence,
    sourceId: trace.sourceId,
    sourceGrid: Object.freeze(trace.gridPoints.map(p => Object.freeze({ column: p.column, row: p.row }))),
    authorXY: Object.freeze(trace.gridPoints.map(gridPointToAuthorXY)),
    status: 'provisional-digitized-from-primary-drawing',
    note: trace.note
  });
}

const frame = Object.freeze([
  { x: 0, y: 0 }, { x: 1000, y: 0 },
  { x: 1000, y: 2000 }, { x: 0, y: 2000 }
]);

/**
 * First usable author-space transcription of the 06.12 sheet.
 * It deliberately preserves uncertainty and does not promote candidates
 * into production meshes. The user-confirmed axes resolve orientation:
 * X is 0..1000 m across the sheet; Y is 0..2000 m from bottom to top.
 */
export const POISON_RIVER_STAGE1_AUTHOR_GEOMETRY = Object.freeze({
  id: 'poison-river-stage1-author-geometry-06-12',
  source: POISON_RIVER_GRID,
  mapFrame: Object.freeze({ closed: true, points: frame, status: 'user-dimensioned-frame' }),
  midline: Object.freeze({
    axis: 'X', y: 1000, z: 0,
    points: Object.freeze([{ x: 0, y: 1000 }, { x: 1000, y: 1000 }]),
    status: 'direct-user-clarification'
  }),
  mainToxicRiver: Object.freeze({
    axis: 'X', centerY: 1000, crossingDirection: 'Y',
    width: null, banks: null,
    status: 'axis-fixed-width-awaits-source-trace'
  }),
  zoneElevations: Object.freeze({ T: -10, B: -10, A: 10, CT: 10 }),
  traces: Object.freeze(POISON_RIVER_STAGE1_DRAWING_TRACES.map(convertTrace)),
  caveats: Object.freeze([
    'All drawing-derived outlines and paths remain provisional pending pixel-level calibration.',
    'The source sheet grid is mapped using the user-confirmed X-width and Y-length axes.',
    'No river width, bank offset, corridor semantic, or terrain height profile is invented.',
    'The three MID crossings remain separate candidates and are not collapsed into one crossing.'
  ])
});

export function getPoisonRiverAuthorTrace(id) {
  return POISON_RIVER_STAGE1_AUTHOR_GEOMETRY.traces.find(item => item.id === id) ?? null;
}
