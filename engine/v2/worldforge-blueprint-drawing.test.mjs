import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorldForgeBlueprint } from './worldforge-blueprint.mjs';
import { calibrateBlueprintDrawing, drawingPixelToAuthorPosition, drawingPixelToGridPosition, traceBlueprintDrawingPoint, calibrateBlueprintDrawingGrid, drawingGridToAuthorPosition, traceBlueprintDrawingGridPoint, traceBlueprintDrawingGridBoundary, registerBlueprintGridBoundaryCandidate, promoteBlueprintGridBoundaryCandidate, verifyBlueprintDrawingGridCandidate } from './worldforge-blueprint-drawing.mjs';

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
test('projectively calibrated drawing pixels map to exact grid coordinates and reject points outside map',()=>{
 const pixels=[{x:10,y:20},{x:110,y:20},{x:110,y:220},{x:10,y:220}];
 const world=[{x:0,y:2000},{x:1000,y:2000},{x:1000,y:0},{x:0,y:0}];
 const doc=calibrateBlueprintDrawing(base(),{sourceId:'plan',controlPoints:pixels.map((pixel,index)=>({pixel,world:world[index]}))});
 const midpoint=drawingPixelToGridPosition(doc,{sourceId:'plan',pixel:{x:60,y:120},columns:35,rows:70,worldWidth:1000,worldLength:2000});
 assert.ok(Math.abs(midpoint.column-17.5)<1e-9);
 assert.ok(Math.abs(midpoint.row-35)<1e-9);
 assert.deepEqual(drawingPixelToGridPosition(doc,{sourceId:'plan',pixel:{x:10,y:20},columns:35,rows:70,worldWidth:1000,worldLength:2000}),{column:0,row:0});
 assert.throws(()=>drawingPixelToGridPosition(doc,{sourceId:'plan',pixel:{x:111,y:120},columns:35,rows:70,worldWidth:1000,worldLength:2000}),/outside the calibrated map frame/);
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


test('grid calibration maps a 35 by 70 notebook plan to 1000 by 2000 author metres',()=>{
 const calibrated=calibrateBlueprintDrawingGrid(base(),{sourceId:'plan',columns:35,rows:70,worldWidth:1000,worldLength:2000,confirmed:true});
 assert.deepEqual(drawingGridToAuthorPosition(calibrated,{sourceId:'plan',gridPoint:{column:0,row:70}}),{x:0,y:0,z:0});
 assert.deepEqual(drawingGridToAuthorPosition(calibrated,{sourceId:'plan',gridPoint:{column:35,row:0}}),{x:1000,y:2000,z:0});
 assert.deepEqual(drawingGridToAuthorPosition(calibrated,{sourceId:'plan',gridPoint:{column:17.5,row:35},z:12}),{x:500,y:1000,z:12});
});
test('provisional grid calibration cannot be used to derive map coordinates',()=>{
 const provisional=calibrateBlueprintDrawingGrid(base(),{sourceId:'plan',columns:35,rows:70,worldWidth:1000,worldLength:2000});
 assert.equal(provisional.sources[0].sourceRef.calibration.confirmed,false);
 assert.equal(provisional.sources[0].sourceRef.calibration.status,'provisional');
 assert.throws(()=>drawingGridToAuthorPosition(provisional,{sourceId:'plan',gridPoint:{column:14,row:35}}),/no confirmed grid calibration/);
});
test('grid candidate is verified against all printed 500 m ticks and MID',()=>{
 const candidate={columns:35,rows:70,worldWidth:1000,worldLength:2000,midRow:35};
 const checkpoints=[{row:17.5,worldY:1500},{row:35,worldY:1000},{row:52.5,worldY:500},{row:70,worldY:0}];
 const result=verifyBlueprintDrawingGridCandidate(candidate,{...candidate,checkpoints});
 assert.equal(result.valid,true);
 assert.equal(result.kind,'grid-2d-v1');
 assert.equal(result.midRow,35);
 assert.equal(result.checkpoints.length,4);
 assert.throws(()=>verifyBlueprintDrawingGridCandidate(candidate,{...candidate,checkpoints:[...checkpoints.slice(0,3),{row:69,worldY:0}]}),/checkpoint mismatch/);
 assert.throws(()=>verifyBlueprintDrawingGridCandidate(candidate,{...candidate,midRow:34.5,checkpoints}),/half-length row/);
});

test('grid tracing preserves cell coordinates and drawing provenance',()=>{
 const calibrated=calibrateBlueprintDrawingGrid(base(),{sourceId:'plan',columns:35,rows:70,worldWidth:1000,worldLength:2000,confirmed:true});
 const traced=traceBlueprintDrawingGridPoint(calibrated,{sourceId:'plan',gridPoint:{column:14,row:35},z:0,entityId:'collector-mid',kind:'collector-control-point',name:'Collector at MID'});
 assert.deepEqual(traced.entities[0].position,{x:400,y:1000,z:0});
 assert.deepEqual(traced.entities[0].parameterSources.position,['plan']);
 assert.deepEqual(traced.entities[0].properties.digitizedFrom,{sourceId:'plan',gridPoint:{column:14,row:35},method:'manual-grid-trace'});
});
test('grid calibration rejects invalid dimensions, missing sources and out-of-bounds cells',()=>{
 assert.throws(()=>calibrateBlueprintDrawingGrid(base(),{sourceId:'missing',columns:35,rows:70,worldWidth:1000,worldLength:2000}),/registered drawing/);
 assert.throws(()=>calibrateBlueprintDrawingGrid(base(),{sourceId:'plan',columns:0,rows:70,worldWidth:1000,worldLength:2000}),/positive integer/);
 const calibrated=calibrateBlueprintDrawingGrid(base(),{sourceId:'plan',columns:35,rows:70,worldWidth:1000,worldLength:2000,confirmed:true});
 assert.throws(()=>drawingGridToAuthorPosition(calibrated,{sourceId:'plan',gridPoint:{column:36,row:2}}),/outside/);
 assert.throws(()=>drawingGridToAuthorPosition(base(),{sourceId:'plan',gridPoint:{column:1,row:2}}),/no confirmed grid calibration/);
});


test('grid boundary tracing stores exact vertices, closure and source provenance without inferring widths',()=>{
 const calibrated=calibrateBlueprintDrawingGrid(base(),{sourceId:'plan',columns:35,rows:70,worldWidth:1000,worldLength:2000,confirmed:true});
 const traced=traceBlueprintDrawingGridBoundary(calibrated,{
  sourceId:'plan',entityId:'west-bank-boundary',kind:'terrain-boundary',
  gridPoints:[{column:2,row:20},{column:8,row:20},{column:8,row:30},{column:2,row:30},{column:2,row:20}],
  z:-12
 });
 const entity=traced.entities[0];
 assert.equal(entity.locked,true);
 assert.deepEqual(entity.parameterSources.boundary,['plan']);
 assert.equal(entity.properties.boundaryTrace.closed,true);
 assert.deepEqual(entity.properties.boundaryTrace.gridPoints,[
  {column:2,row:20},{column:8,row:20},{column:8,row:30},{column:2,row:30}
 ]);
 const expectedVertices=[
  {x:2000/35,y:2000/70*50,z:-12},
  {x:8000/35,y:2000/70*50,z:-12},
  {x:8000/35,y:2000/70*40,z:-12},
  {x:2000/35,y:2000/70*40,z:-12}
 ];
 assert.equal(entity.properties.boundaryTrace.vertices.length,expectedVertices.length);
 for(let i=0;i<expectedVertices.length;i++){
  for(const axis of ['x','y'])assert.ok(Math.abs(entity.properties.boundaryTrace.vertices[i][axis]-expectedVertices[i][axis])<1e-9);
  assert.equal(entity.properties.boundaryTrace.vertices[i].z,-12);
 }
 assert.match(entity.properties.boundaryTrace.note,/no unmarked edge geometry or width is inferred/);
});

test('grid boundary tracing validates open corridors, duplicate vertices and zero-area polygons',()=>{
 const calibrated=calibrateBlueprintDrawingGrid(base(),{sourceId:'plan',columns:35,rows:70,worldWidth:1000,worldLength:2000,confirmed:true});
 const open=traceBlueprintDrawingGridBoundary(calibrated,{
  sourceId:'plan',entityId:'river-axis',closed:false,
  gridPoints:[{column:0,row:35},{column:35,row:35}]
 });
 assert.equal(open.entities[0].properties.boundaryTrace.closed,false);
 assert.throws(()=>traceBlueprintDrawingGridBoundary(calibrated,{
  sourceId:'plan',entityId:'bad-duplicate',gridPoints:[{column:1,row:1},{column:1,row:1},{column:2,row:2}]
 }),/consecutive duplicate/);
 assert.throws(()=>traceBlueprintDrawingGridBoundary(calibrated,{
  sourceId:'plan',entityId:'bad-area',gridPoints:[{column:1,row:1},{column:2,row:2},{column:3,row:3}]
 }),/non-zero area/);
 assert.throws(()=>traceBlueprintDrawingGridBoundary(calibrated,{
  sourceId:'plan',entityId:'short-open',closed:false,gridPoints:[{column:1,row:1}]
 }),/at least two/);
});


test('grid boundary tracing rejects self-intersections and repeated non-adjacent vertices',()=>{
 const calibrated=calibrateBlueprintDrawingGrid(base(),{sourceId:'plan',columns:35,rows:70,worldWidth:1000,worldLength:2000,confirmed:true});
 assert.throws(()=>traceBlueprintDrawingGridBoundary(calibrated,{
  sourceId:'plan',entityId:'bow-tie',gridPoints:[{column:1,row:1},{column:8,row:8},{column:1,row:8},{column:8,row:1},{column:9,row:2}]
 }),/self-intersects/);
 assert.throws(()=>traceBlueprintDrawingGridBoundary(calibrated,{
  sourceId:'plan',entityId:'repeated',gridPoints:[{column:1,row:1},{column:8,row:1},{column:8,row:8},{column:1,row:1},{column:2,row:2}]
 }),/repeated non-consecutive/);
});


test('grid calibration defaults to provisional and requires an explicit confirmation flag',()=>{
 const provisional=calibrateBlueprintDrawingGrid(base(),{sourceId:'plan',columns:35,rows:70,worldWidth:1000,worldLength:2000});
 assert.equal(provisional.sources[0].sourceRef.calibration.confirmed,false);
 assert.equal(provisional.sources[0].sourceRef.calibration.status,'provisional');
 assert.throws(()=>drawingGridToAuthorPosition(provisional,{sourceId:'plan',gridPoint:{column:10,row:10}}),/no confirmed grid calibration/);
 const confirmed=calibrateBlueprintDrawingGrid(base(),{sourceId:'plan',columns:35,rows:70,worldWidth:1000,worldLength:2000,confirmed:true});
 assert.equal(confirmed.sources[0].sourceRef.calibration.confirmed,true);
});


test('grid boundary candidates can be recorded before calibration and promoted only after explicit confirmation',()=>{
 let doc=calibrateBlueprintDrawingGrid(base(),{sourceId:'plan',columns:35,rows:70,worldWidth:1000,worldLength:2000});
 doc=registerBlueprintGridBoundaryCandidate(doc,{sourceId:'plan',candidateId:'west-bank',kind:'terrain-boundary',gridPoints:[{column:2,row:20},{column:8,row:20},{column:8,row:30},{column:2,row:30}],confidence:.72});
 assert.equal(doc.sources[0].sourceRef.gridBoundaryCandidates[0].status,'provisional');
 assert.equal(doc.entities.length,0,'provisional traces do not create runtime entities');
 assert.throws(()=>promoteBlueprintGridBoundaryCandidate(doc,{sourceId:'plan',candidateId:'west-bank'}),/confirmed calibration/);
 const confirmed=calibrateBlueprintDrawingGrid(doc,{sourceId:'plan',columns:35,rows:70,worldWidth:1000,worldLength:2000,confirmed:true});
 const promoted=promoteBlueprintGridBoundaryCandidate(confirmed,{sourceId:'plan',candidateId:'west-bank'});
 assert.equal(promoted.entities[0].properties.boundaryTrace.closed,true);
 assert.equal(promoted.sources[0].sourceRef.gridBoundaryCandidates[0].status,'promoted');
});
test('grid boundary candidate registration rejects out-of-grid and self-intersecting traces',()=>{
 const doc=calibrateBlueprintDrawingGrid(base(),{sourceId:'plan',columns:35,rows:70,worldWidth:1000,worldLength:2000});
 assert.throws(()=>registerBlueprintGridBoundaryCandidate(doc,{sourceId:'plan',candidateId:'outside',gridPoints:[{column:1,row:1},{column:40,row:1},{column:1,row:4}]}),/outside the registered grid/);
 assert.throws(()=>registerBlueprintGridBoundaryCandidate(doc,{sourceId:'plan',candidateId:'crossing',gridPoints:[{column:1,row:1},{column:8,row:8},{column:1,row:8},{column:8,row:1},{column:9,row:2}]}),/self-intersects/);
});


test('boundary candidate promotion rejects a different confirmed grid and preserves candidate provenance',()=>{
 let doc=calibrateBlueprintDrawingGrid(base(),{sourceId:'plan',columns:35,rows:70,worldWidth:1000,worldLength:2000});
 doc=registerBlueprintGridBoundaryCandidate(doc,{sourceId:'plan',candidateId:'north-bank',kind:'terrain-boundary',gridPoints:[{column:2,row:4},{column:8,row:4},{column:8,row:10},{column:2,row:10}],confidence:.83,note:'Traced against the 35x70 notebook grid.'});
 const mismatched=calibrateBlueprintDrawingGrid(doc,{sourceId:'plan',columns:40,rows:80,worldWidth:1000,worldLength:2000,confirmed:true});
 assert.throws(()=>promoteBlueprintGridBoundaryCandidate(mismatched,{sourceId:'plan',candidateId:'north-bank'}),/dimensions do not match/);
 const confirmed=calibrateBlueprintDrawingGrid(doc,{sourceId:'plan',columns:35,rows:70,worldWidth:1000,worldLength:2000,confirmed:true});
 const promoted=promoteBlueprintGridBoundaryCandidate(confirmed,{sourceId:'plan',candidateId:'north-bank'});
 const trace=promoted.entities[0].properties.boundaryTrace;
 assert.deepEqual(trace.candidateProvenance,{candidateId:'north-bank',confidence:.83,note:'Traced against the 35x70 notebook grid.',gridSpec:{columns:35,rows:70},createdAt:doc.sources[0].sourceRef.gridBoundaryCandidates[0].createdAt});
 assert.equal(promoted.sources[0].sourceRef.gridBoundaryCandidates[0].status,'promoted');
 assert.ok(promoted.sources[0].sourceRef.gridBoundaryCandidates[0].promotedAt);
});

// Regression coverage: calibration changes must never silently remap saved grid traces.

test('recalibrating a drawing never silently remaps already-saved grid boundary vertices',()=>{
 const first=calibrateBlueprintDrawingGrid(base(),{sourceId:'plan',columns:35,rows:70,worldWidth:1000,worldLength:2000,confirmed:true});
 const traced=traceBlueprintDrawingGridBoundary(first,{
  sourceId:'plan',entityId:'saved-river-bank',kind:'terrain-boundary',
  gridPoints:[{column:4,row:30},{column:12,row:30},{column:12,row:34},{column:4,row:34}]
 });
 const saved=JSON.parse(JSON.stringify(traced.entities[0].properties.boundaryTrace.vertices));
 const recalibrated=calibrateBlueprintDrawingGrid(traced,{
  sourceId:'plan',columns:40,rows:80,worldWidth:1200,worldLength:2200,confirmed:true
 });
 const retained=recalibrated.entities.find(entity=>entity.id==='saved-river-bank');
 assert.deepEqual(retained.properties.boundaryTrace.vertices,saved,
  'saved author-space vertices must remain immutable when source calibration changes');
 assert.deepEqual(retained.properties.boundaryTrace.gridPoints,[
  {column:4,row:30},{column:12,row:30},{column:12,row:34},{column:4,row:34}
 ]);
 assert.equal(retained.properties.boundaryTrace.sourceId,'plan');
 assert.deepEqual(drawingGridToAuthorPosition(recalibrated,{sourceId:'plan',gridPoint:{column:4,row:30}}),
  {x:120,y:1375,z:0});
 assert.notDeepEqual(retained.properties.boundaryTrace.vertices[0],
  drawingGridToAuthorPosition(recalibrated,{sourceId:'plan',gridPoint:{column:4,row:30}}),
  'new calibration may change future conversions but must not rewrite historical traces');
});
