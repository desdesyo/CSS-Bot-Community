import test from 'node:test';
import assert from 'node:assert/strict';
import { auditMapGeometry } from './map-geometry-audit.mjs';

const mesh = (overrides={}) => ({
  id:1, name:'test mesh', position:[0,0,0], rotation:[0,0,0], scaling:[1,1,1],
  bounds:{min:[-1,0,-1],max:[1,2,1]}, ...overrides
});

test('clear geometry passes without mutating source meshes', () => {
  const source=mesh();
  const before=JSON.stringify(source);
  const result=auditMapGeometry([source]);
  assert.equal(result.status,'clear');
  assert.equal(result.counts.checked,1);
  assert.equal(JSON.stringify(source),before);
});

test('non-finite transforms and zero scale block promotion', () => {
  const result=auditMapGeometry([
    mesh({id:2,position:[0,NaN,0]}),
    mesh({id:3,scaling:[1,0,1]})
  ]);
  assert.equal(result.status,'blocked');
  assert.equal(result.counts.errors,2);
  assert.ok(result.issues.some(issue=>issue.code==='invalid-transform'));
  assert.ok(result.issues.some(issue=>issue.code==='zero-scale'));
});

test('flat ground is allowed but point-like geometry is flagged', () => {
  const result=auditMapGeometry([
    mesh({id:4,bounds:{min:[-2,0,-2],max:[2,0,2]}}),
    mesh({id:5,bounds:{min:[0,0,0],max:[0,0,0]}})
  ]);
  assert.equal(result.counts.degenerateBounds,1);
  assert.equal(result.status,'review');
});

test('objects outside review bounds are warnings, not automatic fixes', () => {
  const source=mesh({position:[130,0,0],bounds:{min:[129,0,-1],max:[131,2,1]}});
  const result=auditMapGeometry([source]);
  assert.equal(result.status,'review');
  assert.equal(result.counts.outOfBounds,1);
  assert.deepEqual(source.position,[130,0,0]);
});
