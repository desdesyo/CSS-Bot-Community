import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorldForgeBlueprint } from './worldforge-blueprint.mjs';
import { calibrateBlueprintDrawing, drawingPixelToAuthorPosition, traceBlueprintDrawingPoint } from './worldforge-blueprint-drawing.mjs';

const base=()=>createWorldForgeBlueprint({id:'drawing-test',sources:[{id:'plan',type:'drawing',name:'Plan',sourceRef:{referenceId:'image-1'}}],entities:[]});
const controls=[
 {pixel:{x:0,y:0},world:{x:0,y:100}},
 {pixel:{x:100,y:0},world:{x:100,y:100}},
 {pixel:{x:0,y:100},world:{x:0,y:0}}
];
test('three-point affine calibration maps image pixels to author XY including inverted image Y',()=>{
 const doc=calibrateBlueprintDrawing(base(),{sourceId:'plan',controlPoints:controls});
 assert.deepEqual(drawingPixelToAuthorPosition(doc,{sourceId:'plan',pixel:{x:25,y:75},z:4}),{x:25,y:25,z:4});
});
test('calibration rejects unknown source, wrong source type and collinear points',()=>{
 assert.throws(()=>calibrateBlueprintDrawing(base(),{sourceId:'missing',controlPoints:controls}),/registered drawing/);
 const noDrawing=createWorldForgeBlueprint({id:'x',sources:[{id:'note',type:'drawing_annotation',name:'Note'}]});
 assert.throws(()=>calibrateBlueprintDrawing(noDrawing,{sourceId:'note',controlPoints:controls}),/registered drawing/);
 assert.throws(()=>calibrateBlueprintDrawing(base(),{sourceId:'plan',controlPoints:[{pixel:{x:0,y:0},world:{x:0,y:0}},{pixel:{x:1,y:1},world:{x:1,y:1}},{pixel:{x:2,y:2},world:{x:2,y:2}}]}),/not be collinear/);
});
test('manual trace stores source provenance and exact pixel coordinates on a locked entity',()=>{
 const calibrated=calibrateBlueprintDrawing(base(),{sourceId:'plan',controlPoints:controls});
 const traced=traceBlueprintDrawingPoint(calibrated,{sourceId:'plan',pixel:{x:40,y:60},z:8,entityId:'bridge-end',kind:'bridge-control-point'});
 assert.deepEqual(traced.entities[0].position,{x:40,y:40,z:8});
 assert.deepEqual(traced.entities[0].parameterSources.position,['plan']);
 assert.deepEqual(traced.entities[0].properties.digitizedFrom.pixel,{x:40,y:60});
});
test('manual trace rejects duplicate ids and uncalibrated drawings',()=>{
 assert.throws(()=>traceBlueprintDrawingPoint(base(),{sourceId:'plan',pixel:{x:1,y:2},entityId:'p'}),/no confirmed calibration/);
 const doc=calibrateBlueprintDrawing(base(),{sourceId:'plan',controlPoints:controls});
 const one=traceBlueprintDrawingPoint(doc,{sourceId:'plan',pixel:{x:1,y:2},entityId:'p'});
 assert.throws(()=>traceBlueprintDrawingPoint(one,{sourceId:'plan',pixel:{x:2,y:3},entityId:'p'}),/already exists/);
});

test('four-point projective calibration removes photographed page perspective',()=>{
 const h=[2,.1,10,.2,3,20,.001,.002];
 const map=(u,v)=>({x:(h[0]*u+h[1]*v+h[2])/(h[6]*u+h[7]*v+1),y:(h[3]*u+h[4]*v+h[5])/(h[6]*u+h[7]*v+1)});
 const pixels=[{x:0,y:0},{x:100,y:0},{x:100,y:100},{x:0,y:100}];
 const controls=pixels.map(pixel=>({pixel,world:map(pixel.x,pixel.y)}));
 const calibrated=calibrateBlueprintDrawing(base(),{sourceId:'plan',controlPoints:controls});
 assert.equal(calibrated.sources[0].sourceRef.calibration.kind,'projective-2d-v1');
 const actual=drawingPixelToAuthorPosition(calibrated,{sourceId:'plan',pixel:{x:37,y:64},z:5});
 const expected=map(37,64);
 assert.ok(Math.abs(actual.x-expected.x)<1e-8);
 assert.ok(Math.abs(actual.y-expected.y)<1e-8);
 assert.equal(actual.z,5);
});

test('projective calibration rejects degenerate four-point control sets',()=>{
 const points=[{x:0,y:0},{x:1,y:0},{x:2,y:0},{x:3,y:0}].map(pixel=>({pixel,world:{x:pixel.x,y:pixel.y}}));
 assert.throws(()=>calibrateBlueprintDrawing(base(),{sourceId:'plan',controlPoints:points}),/degenerate|collinear/);
});
