import { validateWorldForgeBlueprint } from './worldforge-blueprint.mjs';
import { POISON_RIVER_STAGE1_BLUEPRINT } from './poison-river-stage1-blueprint.mjs';
import { registerBlueprintGridBoundaryCandidate } from './worldforge-blueprint-drawing.mjs';

const SOURCE_ID = 'drawing-2026-12-06-primary';
const trace = (candidateId, kind, name, gridPoints, closed, confidence, note) => ({
  sourceId: SOURCE_ID, candidateId, kind, name, gridPoints, closed, confidence,
  note: '06.12.2026 photo trace; approximate grid-cell reading only. ' + note
});

/**
 * First-pass transcription of visible ink from IMG_20261206_133022.jpg.
 * Coordinates remain in the provisional 35×70 notebook grid. They are not
 * author-world metres and must not be promoted until the axis annotation and
 * the visible grid frame are independently reconciled.
 */
export const POISON_RIVER_STAGE1_DRAWING_TRACES = Object.freeze([
  trace('zone-B-footprint-06-12', 'objective-footprint-candidate', 'B — visible rectangle',
    [{column:2.5,row:2.5},{column:7.5,row:2.5},{column:7.5,row:8},{column:2.5,row:8}], true, .62,
    'Rectangle corners are approximate ink intersections; do not infer interior building geometry.'),
  trace('spawn-CT-footprint-06-12', 'spawn-footprint-candidate', 'CT — visible rectangle',
    [{column:27,row:0.5},{column:32.5,row:0.5},{column:32.5,row:6},{column:27,row:6}], true, .58,
    'Upper edge is close to the photo crop; retain as provisional.'),
  trace('spawn-T-footprint-06-12', 'spawn-footprint-candidate', 'T — visible partial rectangle',
    [{column:0,row:65.5},{column:4.5,row:65.5},{column:4.5,row:70},{column:0,row:70}], true, .52,
    'Left and lower edges meet the visible paper/map boundary; not a confirmed spawn boundary.'),
  trace('zone-A-footprint-06-12', 'objective-footprint-candidate', 'A — visible rectangle',
    [{column:14.5,row:58.5},{column:19.5,row:58.5},{column:19.5,row:65.5},{column:14.5,row:65.5}], true, .62,
    'Rectangle corners are approximate; interior layout is not traced.'),
  trace('west-bridge-footprint-06-12', 'crossing-footprint-candidate', 'West bridge — deck and approach envelope',
    [{column:0,row:33.5},{column:6.5,row:33.5},{column:6.5,row:36.5},{column:0,row:36.5}], true, .48,
    'Coarse footprint only; gorge hatch and bridge rails are separate visible strokes.'),
  trace('mid-platform-footprint-06-12', 'crossing-footprint-candidate', 'MID — central platform',
    [{column:8.5,row:32.5},{column:13.5,row:32.5},{column:13.5,row:37.5},{column:8.5,row:37.5}], true, .55,
    'Platform rectangle includes the small hand-drawn stepping marks; individual cube footprints are not separated yet.'),
  trace('east-collector-footprint-06-12', 'crossing-footprint-candidate', 'East — arched dry collector',
    [{column:18,row:32.5},{column:23,row:32.5},{column:23,row:37},{column:18,row:37}], true, .50,
    'Outer mountain/collector envelope only; arch opening and wall thickness are not inferred.'),
  trace('west-gorge-visible-outline-06-12', 'terrain-region-candidate', 'West gorge — hatched region outline',
    [{column:0,row:35.5},{column:6.5,row:35.5},{column:7.5,row:38},{column:5.5,row:41},{column:3,row:44.5},{column:0,row:47}], true, .43,
    'Follows the outer limit of visible hatching, not a surveyed terrain contour.'),
  trace('east-mountain-visible-outline-06-12', 'terrain-region-candidate', 'East mountain — hatched slope outline',
    [{column:14,row:35.5},{column:17,row:33.5},{column:20,row:31},{column:22,row:27.5},{column:24,row:24.5},{column:24,row:35.5}], true, .46,
    'Follows the visible hatched slope and outer edge; height profile is unknown.'),
  trace('streams-labelled-area-06-12', 'labelled-region-candidate', 'Ручьи — labelled upper-left area',
    [{column:3,row:18},{column:8,row:17},{column:12,row:20},{column:12,row:26},{column:8,row:31},{column:3,row:32},{column:1,row:27}], true, .38,
    'Area envelope is approximate; individual channels are stored separately as unclassified ink traces.'),
  trace('residential-mass-labelled-area-06-12', 'labelled-region-candidate', 'Жилой массив — labelled central-lower area',
    [{column:9,row:38},{column:17,row:38},{column:21,row:40},{column:21,row:49},{column:18,row:53},{column:11,row:53},{column:8,row:48}], true, .42,
    'Labelled-area envelope only; no buildings, roads or parcel boundaries are inferred.'),
  trace('upper-corridor-west-to-east-06-12', 'unclassified-hand-drawn-corridor-axis', 'Upper paired-stroke corridor',
    [{column:7.5,row:7.5},{column:10,row:8.5},{column:12,row:11},{column:13,row:14.5},{column:16,row:17.5},{column:19,row:18},{column:21,row:16},{column:22,row:12},{column:23,row:8},{column:25,row:5},{column:27,row:4}], false, .40,
    'Single provisional axis through a visibly paired ink corridor; do not use as a road/stream classification or width.'),
  trace('upper-left-meander-to-gorge-06-12', 'unclassified-hand-drawn-corridor-axis', 'Upper-left meander toward west crossing',
    [{column:5,row:8},{column:4,row:11.5},{column:5.5,row:14.5},{column:9,row:17},{column:10,row:20},{column:9,row:23},{column:5,row:24.5},{column:3,row:27},{column:3.5,row:30},{column:2.5,row:33.5}], false, .38,
    'Approximate visual axis between paired strokes; exact ink edges remain available for later refinement.'),
  trace('central-meander-to-collector-06-12', 'unclassified-hand-drawn-corridor-axis', 'Central meander toward east crossing',
    [{column:16,row:18},{column:14.5,row:21},{column:14.5,row:24.5},{column:17,row:27.5},{column:20,row:29.5},{column:20.5,row:32},{column:20.5,row:35}], false, .36,
    'Approximate visual axis; semantic classification and width are intentionally unset.'),
  trace('lower-west-meander-to-T-06-12', 'unclassified-hand-drawn-corridor-axis', 'Lower-left meander toward T',
    [{column:2,row:34},{column:3,row:38.5},{column:6,row:42},{column:8,row:46},{column:8,row:50},{column:6,row:54},{column:4,row:58},{column:3,row:62},{column:2,row:67}], false, .36,
    'Approximate visual axis through the lower-left paired strokes; not a confirmed playable route.'),
  trace('lower-east-meander-to-A-06-12', 'unclassified-hand-drawn-corridor-axis', 'Lower-right meander toward A',
    [{column:20.5,row:35},{column:21,row:39},{column:20,row:43},{column:17,row:46.5},{column:15,row:50.5},{column:15,row:54.5},{column:16,row:58},{column:17,row:61},{column:17,row:63}], false, .37,
    'Approximate visual axis through the lower-right paired strokes; not a confirmed playable route.')
]);

export function createPoisonRiverStage1TracedBlueprint(base = POISON_RIVER_STAGE1_BLUEPRINT) {
  let document = base;
  for (const candidate of POISON_RIVER_STAGE1_DRAWING_TRACES) {
    document = registerBlueprintGridBoundaryCandidate(document, candidate);
  }
  const next = JSON.parse(JSON.stringify(document));
  next.metadata = {
    ...(next.metadata || {}),
    drawingReview: {
      sourceId: SOURCE_ID,
      sourceFile: 'logs/IMG_20261206_133022.jpg',
      traceSpace: 'provisional-grid-35x70',
      traceCount: POISON_RIVER_STAGE1_DRAWING_TRACES.length,
      worldCoordinatePromotion: 'blocked',
      axisAnnotationStatus: 'requires-reconciliation',
      axisAnnotationNote: 'The photographed sheet appears to label the long vertical scale X=0…2000 m, while the existing direct clarification register assigns X=0…1000 m to width and Y=0…2000 m to length. Keep all new traces in grid space until the axis letters are reconciled.',
      interpretationNote: 'Hand-drawn paired-stroke corridors are intentionally unclassified; no road/stream meaning, width, elevation profile or runtime placement is inferred.'
    }
  };
  return validateWorldForgeBlueprint(next);
}

export default createPoisonRiverStage1TracedBlueprint;
