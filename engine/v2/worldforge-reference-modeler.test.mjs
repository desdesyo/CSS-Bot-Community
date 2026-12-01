import test from 'node:test';
import assert from 'node:assert/strict';
import {resampleCatmullRom,buildSweepGeometry,buildExtrudedPolygonGeometry} from './worldforge-reference-modeler.mjs';

test('Catmull-Rom creates smooth samples and preserves endpoints',()=>{
 const p=[{x:0,y:0},{x:1,y:1},{x:2,y:0}];const s=resampleCatmullRom(p,4);
 assert.equal(s.length,9);assert.deepEqual([s[0].x,s[0].y],[0,0]);assert.deepEqual([s.at(-1).x,s.at(-1).y],[2,0]);
});
test('sweep geometry stays inside a predictable polygon budget',()=>{
 const g=buildSweepGeometry({points:[{x:0,y:0},{x:1,y:1},{x:2,y:0}],radius:.1,radialSegments:8,curveSegments:8,maxTriangles:500});
 assert.ok(g.vertexCount>0);assert.ok(g.triangleCount<=500);assert.equal(g.indices.length,g.triangleCount*3);
});
test('closed reference outline becomes a watertight extruded prism',()=>{
 const g=buildExtrudedPolygonGeometry({points:[{x:0,y:0},{x:2,y:0},{x:2,y:1},{x:0,y:1}],depth:.2});
 assert.equal(g.vertexCount,8);assert.equal(g.triangleCount,12);
});
test('invalid or self-intersecting outlines are rejected',()=>{
 assert.throws(()=>buildExtrudedPolygonGeometry({points:[{x:0,y:0},{x:1,y:1}]}),/three/);
 assert.throws(()=>buildExtrudedPolygonGeometry({points:[{x:0,y:0},{x:1,y:1},{x:0,y:1},{x:1,y:0}]}),/simple|area/i);
});
