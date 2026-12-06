import { validateWorldForgeBlueprint } from './worldforge-blueprint.mjs';

export const POISON_RIVER_STAGE1_TRACE_REQUIREMENTS = Object.freeze([
  { role: 'zone-B-footprint', label: 'B footprint', closed: true },
  { role: 'spawn-CT-footprint', label: 'CT spawn footprint', closed: true },
  { role: 'spawn-T-footprint', label: 'T spawn footprint', closed: true },
  { role: 'zone-A-footprint', label: 'A footprint', closed: true },
  { role: 'main-river-north-bank', label: 'Northern bank of the toxic river', closed: false },
  { role: 'main-river-south-bank', label: 'Southern bank of the toxic river', closed: false },
  { role: 'mountain-ridge-boundary', label: 'Mountain ridge boundary', closed: false },
  { role: 'gorge-boundary', label: 'Gorge boundary', closed: false },
  { role: 'crossing-west-bridge-footprint', label: 'West bridge footprint', closed: true },
  { role: 'crossing-mid-platform-footprint', label: 'MID platform footprint', closed: true },
  { role: 'crossing-east-collector-footprint', label: 'Dry collector footprint', closed: true },
  { role: 'crossing-approach-corridors', label: 'Crossing approach corridors', closed: false },
  { role: 'classified-corridor-polylines', label: 'Remaining classified corridor polylines', closed: false }
]);

// These are deliberately candidate-only links: a grid outline is not an approved world-space boundary.
const DRAWING_CANDIDATE_ROLE_MAP = Object.freeze({
  'zone-B-footprint-06-12': 'zone-B-footprint',
  'spawn-CT-footprint-06-12': 'spawn-CT-footprint',
  'spawn-T-footprint-06-12': 'spawn-T-footprint',
  'zone-A-footprint-06-12': 'zone-A-footprint',
  'west-bridge-footprint-06-12': 'crossing-west-bridge-footprint',
  'mid-platform-footprint-06-12': 'crossing-mid-platform-footprint',
  'east-collector-footprint-06-12': 'crossing-east-collector-footprint',
  'west-gorge-visible-outline-06-12': 'gorge-boundary',
  'east-mountain-visible-outline-06-12': 'mountain-ridge-boundary'
});

const finitePoint = point => point && ['x', 'y', 'z'].every(axis => Number.isFinite(point[axis]));

function traceForRole(document, requirement) {
  return document.entities.find(entity => {
    const trace = entity.properties?.boundaryTrace;
    return entity.properties?.stage1TraceRole === requirement.role &&
      trace && trace.closed === requirement.closed &&
      Array.isArray(trace.vertices) && trace.vertices.length >= (requirement.closed ? 3 : 2) &&
      trace.vertices.every(finitePoint) &&
      typeof trace.sourceId === 'string' &&
      document.sources.some(source => source.id === trace.sourceId && source.type === 'drawing') &&
      entity.parameterSources?.boundary?.includes(trace.sourceId);
  }) || null;
}

function provisionalCandidateCoverage(document, primary) {
  const candidates = primary?.sourceRef?.gridBoundaryCandidates || [];
  const roles = new Map(Object.entries(DRAWING_CANDIDATE_ROLE_MAP));
  return candidates.map(candidate => ({
    candidateId: candidate.candidateId,
    role: roles.get(candidate.candidateId) || null,
    kind: candidate.kind,
    name: candidate.name,
    closed: candidate.closed,
    confidence: candidate.confidence,
    gridPoints: candidate.gridPoints || null,
    gridSpec: candidate.gridSpec,
    status: candidate.status || 'provisional',
    note: candidate.note || null
  }));
}

/**
 * Read-only acceptance audit for the Poison River first-stage drawing.
 * It never creates geometry, promotes provisional traces or approves a Blueprint.
 */
export function auditPoisonRiverStage1Blueprint(document) {
  validateWorldForgeBlueprint(document);
  const primary = document.sources.find(source => source.id === 'drawing-2026-12-06-primary');
  const candidate = primary?.sourceRef?.gridCalibrationCandidate;
  const calibration = primary?.sourceRef?.calibration;
  const gridVerified = !!candidate &&
    candidate.columns === 35 && candidate.rows === 70 &&
    candidate.worldWidth === 1000 && candidate.worldLength === 2000 &&
    !!calibration?.confirmed && calibration.kind === 'grid-2d-v1' &&
    calibration.grid?.columns === 35 && calibration.grid?.rows === 70 &&
    calibration.grid?.worldWidth === 1000 && calibration.grid?.worldLength === 2000;

  const completed = POISON_RIVER_STAGE1_TRACE_REQUIREMENTS
    .filter(requirement => traceForRole(document, requirement))
    .map(requirement => requirement.role);
  const missing = POISON_RIVER_STAGE1_TRACE_REQUIREMENTS
    .filter(requirement => !completed.includes(requirement.role));
  const provisionalCandidates = provisionalCandidateCoverage(document, primary);
  const candidateRoles = new Set(provisionalCandidates.map(item => item.role).filter(Boolean));
  const unmappedCandidates = provisionalCandidates.filter(item => !item.role);
  const openConflicts = document.conflicts.filter(conflict => conflict.status === 'open');
  const provisionalCenters = document.entities.filter(entity =>
    entity.properties?.coordinateStatus === 'provisional-grid-derived-center'
  ).length;
  const promotedTraces = document.entities.filter(entity =>
    entity.properties?.boundaryTrace?.method === 'manual-grid-boundary-trace'
  ).length;

  const blockers = [];
  if (!gridVerified) blockers.push('primary-grid-not-independently-confirmed');
  if (missing.length) blockers.push('required-traces-incomplete');
  if (openConflicts.length) blockers.push('source-conflicts-unresolved');
  if (document.status !== 'approved') blockers.push('blueprint-not-approved');

  return {
    stage: 1,
    status: blockers.length ? 'blocked' : 'ready-for-human-approval',
    canApprove: blockers.length === 0,
    canAssembleRuntime: blockers.length === 0,
    blockers,
    grid: {
      verified: gridVerified,
      expected: { columns: 35, rows: 70, worldWidth: 1000, worldLength: 2000 },
      candidate: candidate || null,
      confirmedCalibration: calibration?.confirmed === true
    },
    traces: {
      required: POISON_RIVER_STAGE1_TRACE_REQUIREMENTS.length,
      completed: completed.length,
      missing: missing.map(item => ({
        role: item.role,
        label: item.label,
        closed: item.closed,
        hasProvisionalCandidate: candidateRoles.has(item.role)
      })),
      provisionalCandidates,
      provisionalCandidateCount: provisionalCandidates.length,
      provisionalCandidateRoles: [...candidateRoles],
      unmappedCandidateCount: unmappedCandidates.length,
      unmappedCandidates,
      candidateKindCounts: provisionalCandidates.reduce((counts, item) => {
        counts[item.kind] = (counts[item.kind] || 0) + 1;
        return counts;
      }, {}),
      promoted: promotedTraces,
      provisionalLandmarkCenters: provisionalCenters
    },
    conflicts: {
      open: openConflicts.length,
      ids: openConflicts.map(conflict => conflict.id)
    },
    policy: {
      geometryInvented: false,
      provisionalCentersPromoted: false,
      provisionalCandidatesPromoted: false,
      blueprintStatusChanged: false
    }
  };
}
