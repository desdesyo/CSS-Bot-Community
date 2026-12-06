import test from 'node:test';
import assert from 'node:assert/strict';
import {
  POISON_RIVER_STAGE1_AUTHOR_GEOMETRY as geometry,
  gridPointToAuthorXY,
  getPoisonRiverAuthorTrace
} from './poison-river-stage1-author-geometry.mjs';

test('the primary drawing grid converts to the confirmed 1000 x 2000 author frame', () => {
  assert.deepEqual(gridPointToAuthorXY({ column: 0, row: 70 }), { x: 0, y: 0 });
  assert.deepEqual(gridPointToAuthorXY({ column: 35, row: 0 }), { x: 1000, y: 2000 });
  assert.deepEqual(gridPointToAuthorXY({ column: 17.5, row: 35 }), { x: 500, y: 1000 });
  assert.equal(geometry.mapFrame.points.length, 4);
});

test('all sixteen source-drawing traces now have author-space coordinates and retained provenance', () => {
  assert.equal(geometry.traces.length, 16);
  for (const trace of geometry.traces) {
    assert.equal(trace.sourceId, geometry.source.sourceId);
    assert.equal(trace.authorXY.length, trace.sourceGrid.length);
    assert.ok(trace.authorXY.every(p => p.x >= 0 && p.x <= 1000 && p.y >= 0 && p.y <= 2000));
    assert.equal(trace.status, 'provisional-digitized-from-primary-drawing');
  }
  assert.ok(getPoisonRiverAuthorTrace('zone-B-footprint-06-12'));
  assert.ok(getPoisonRiverAuthorTrace('east-collector-footprint-06-12'));
});

test('direct user river axis and elevations are applied without inventing unknown width', () => {
  assert.deepEqual(geometry.midline, {
    axis: 'X', y: 1000, z: 0,
    points: [{ x: 0, y: 1000 }, { x: 1000, y: 1000 }],
    status: 'direct-user-clarification'
  });
  assert.equal(geometry.mainToxicRiver.centerY, 1000);
  assert.equal(geometry.mainToxicRiver.width, null);
  assert.deepEqual(geometry.zoneElevations, { T: -10, B: -10, A: 10, CT: 10 });
});

test('grid conversion rejects points outside the photographed map frame', () => {
  assert.throws(() => gridPointToAuthorXY({ column: 36, row: 2 }), RangeError);
  assert.throws(() => gridPointToAuthorXY({ column: 2, row: Number.NaN }), TypeError);
});
