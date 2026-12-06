import { validateWorldForgeBlueprint } from './worldforge-blueprint.mjs';

const finite=Number.isFinite,clone=value=>JSON.parse(JSON.stringify(value));
const solve3=(a,b,c)=>{
 const det=a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0]);
 if(Math.abs(det)<1e-10)throw new Error('Calibration points must not be collinear.');
 return det;
};
const affine=(pixels,world,key)=>{
 const rows=pixels.map(p=>[p.x,p.y,1]),det=solve3(rows[0],rows[1],rows[2]);
 const inv=[
  [(rows[1][1]*rows[2][2]-rows[1][2]*rows[2][1])/det,(rows[0][2]*rows[2][1]-rows[0][1]*rows[2][2])/det,(rows[0][1]*rows[1][2]-rows[0][2]*rows[1][1])/det],
  [(rows[1][2]*rows[2][0]-rows[1][0]*rows[2][2])/det,(rows[0][0]*rows[2][2]-rows[0][2]*rows[2][0])/det,(rows[0][2]*rows[1][0]-rows[0][0]*rows[1][2])/det],
  [(rows[1][0]*rows[2][1]-rows[1][1]*rows[2][0])/det,(rows[0][1]*rows[2][0]-rows[0][0]*rows[2][1])/det,(rows[0][0]*rows[1][1]-rows[0][1]*rows[1][0])/det]
 ];
 const coeff=inv.map(row=>row.reduce((sum,v,i)=>sum+v*world[i][key],0));
 if(!coeff.every(finite))throw new Error('Calibration is numerically unstable.');
 return coeff;
};
function solveLinearSystem(matrix, vector) {
 const a=matrix.map((row,index)=>[...row,vector[index]]);
 const n=vector.length;
 for(let col=0;col<n;col++){
  let pivot=col;
  for(let row=col+1;row<n;row++)if(Math.abs(a[row][col])>Math.abs(a[pivot][col]))pivot=row;
  if(Math.abs(a[pivot][col])<1e-11)throw new Error('Projective calibration points are degenerate or nearly collinear.');
  [a[col],a[pivot]]=[a[pivot],a[col]];
  const scale=a[col][col];for(let k=col;k<=n;k++)a[col][k]/=scale;
  for(let row=0;row<n;row++)if(row!==col){const factor=a[row][col];for(let k=col;k<=n;k++)a[row][k]-=factor*a[col][k];}
 }
 const result=a.map(row=>row[n]);
 if(!result.every(finite))throw new Error('Projective calibration is numerically unstable.');
 return result;
}
function projective(pixels,world) {
 const matrix=[],values=[];
 for(let i=0;i<4;i++){
  const {x:u,y:v}=pixels[i],{x,y}=world[i];
  matrix.push([u,v,1,0,0,0,-x*u,-x*v]);values.push(x);
  matrix.push([0,0,0,u,v,1,-y*u,-y*v]);values.push(y);
 }
 return solveLinearSystem(matrix,values);
}

/** Three-point affine or four-point projective calibration maps photographed drawings to author XY. */
export function calibrateBlueprintDrawing(document,{sourceId,controlPoints}={}) {
 validateWorldForgeBlueprint(document);
 const source=document.sources.find(item=>item.id===sourceId);
 if(!source||source.type!=='drawing')throw new Error('Calibration requires a registered drawing source.');
 if(!Array.isArray(controlPoints)||![3,4].includes(controlPoints.length))throw new TypeError('Exactly three affine or four projective calibration control points are required.');
 const pixels=controlPoints.map(p=>({x:p.pixel?.x,y:p.pixel?.y}));
 const world=controlPoints.map(p=>({x:p.world?.x,y:p.world?.y}));
 if(!pixels.every(p=>finite(p.x)&&finite(p.y))||!world.every(p=>finite(p.x)&&finite(p.y)))throw new TypeError('Calibration pixel and world coordinates must be finite.');
 const next=clone(document),target=next.sources.find(item=>item.id===sourceId);
 if(controlPoints.length===3){
  const x=affine(pixels,world,'x'),y=affine(pixels,world,'y');
  target.sourceRef={...(target.sourceRef||{}),calibration:{kind:'affine-2d-v1',controlPoints:clone(controlPoints),coefficients:{x,y},confirmed:true}};
 }else{
  const coefficients=projective(pixels,world);
  target.sourceRef={...(target.sourceRef||{}),calibration:{kind:'projective-2d-v1',controlPoints:clone(controlPoints),coefficients,confirmed:true}};
 }
 return validateWorldForgeBlueprint(next);
}

export function drawingPixelToAuthorPosition(document,{sourceId,pixel,z=0}={}) {
 validateWorldForgeBlueprint(document);
 const source=document.sources.find(item=>item.id===sourceId),cal=source?.sourceRef?.calibration;
 if(!cal?.confirmed||!['affine-2d-v1','projective-2d-v1'].includes(cal.kind))throw new Error('Drawing source has no confirmed calibration.');
 if(!pixel||!finite(pixel.x)||!finite(pixel.y)||!finite(z))throw new TypeError('Pixel coordinates and elevation must be finite.');
 if(cal.kind==='affine-2d-v1'){
  const apply=c=>c[0]*pixel.x+c[1]*pixel.y+c[2];
  return {x:apply(cal.coefficients.x),y:apply(cal.coefficients.y),z};
 }
 const h=cal.coefficients,[u,v]=[pixel.x,pixel.y],denominator=h[6]*u+h[7]*v+1;
 if(Math.abs(denominator)<1e-10)throw new Error('Pixel maps to an unstable projective horizon.');
 return {x:(h[0]*u+h[1]*v+h[2])/denominator,y:(h[3]*u+h[4]*v+h[5])/denominator,z};
}

/** Digitization is explicit: the user supplies the pixel point, semantic kind and elevation. */
export function traceBlueprintDrawingPoint(document,{sourceId,pixel,z=0,entityId,kind='control-point',name=null}={}) {
 const position=drawingPixelToAuthorPosition(document,{sourceId,pixel,z});
 if(typeof entityId!=='string'||!entityId.trim())throw new TypeError('A unique entityId is required.');
 const next=clone(document);
 if(next.entities.some(entity=>entity.id===entityId))throw new Error('Blueprint entity already exists: '+entityId);
 next.entities.push({id:entityId,kind,position,locked:true,parameterSources:{position:[sourceId]},properties:{name:name||entityId,digitizedFrom:{sourceId,pixel:clone(pixel),method:'manual-image-trace'}}});
 return validateWorldForgeBlueprint(next);
}


/** Converts a clicked drawing pixel directly to notebook grid coordinates using the confirmed image calibration. */
export function drawingPixelToGridPosition(document,{sourceId,pixel,columns,rows,worldWidth,worldLength}={}) {
 if(!Number.isInteger(columns)||columns<1||!Number.isInteger(rows)||rows<1||
    !finite(worldWidth)||worldWidth<=0||!finite(worldLength)||worldLength<=0) {
  throw new TypeError('Pixel-to-grid conversion requires positive grid and world dimensions.');
 }
 const world=drawingPixelToAuthorPosition(document,{sourceId,pixel});
 const epsilon=1e-6;
 const column=world.x/worldWidth*columns;
 const row=rows-world.y/worldLength*rows;
 if(column< -epsilon||column>columns+epsilon||row< -epsilon||row>rows+epsilon) {
  throw new RangeError('Clicked pixel maps outside the calibrated map frame.');
 }
 return {column:Math.max(0,Math.min(columns,column)),row:Math.max(0,Math.min(rows,row))};
}

/** Calibrates a photographed notebook drawing from its declared square-grid dimensions. */
export function calibrateBlueprintDrawingGrid(document,{sourceId,columns,rows,worldWidth,worldLength,confirmed=false}={}) {
 validateWorldForgeBlueprint(document);
 const source=document.sources.find(item=>item.id===sourceId);
 if(!source||source.type!=='drawing')throw new Error('Grid calibration requires a registered drawing source.');
 if(!Number.isInteger(columns)||columns<1||!Number.isInteger(rows)||rows<1||
    !finite(worldWidth)||worldWidth<=0||!finite(worldLength)||worldLength<=0) {
  throw new TypeError('Grid calibration requires positive integer rows/columns and positive world dimensions.');
 }
 const next=clone(document),target=next.sources.find(item=>item.id===sourceId);
 target.sourceRef={...(target.sourceRef||{}),calibration:{
  kind:'grid-2d-v1',grid:{columns,rows,worldWidth,worldLength,origin:'top-left',rowDirection:'down'},
  confirmed:confirmed===true,
  status:confirmed===true?'confirmed':'provisional'
 }};
 return validateWorldForgeBlueprint(next);
}

/** Verifies a notebook grid against its printed 500 m ticks and MID before it is promoted from candidate metadata. */
export function verifyBlueprintDrawingGridCandidate(candidate,{columns,rows,worldWidth,worldLength,midRow,checkpoints=[]}={}) {
 const values=[columns,rows,worldWidth,worldLength,midRow];
 if(!candidate||!values.every(finite)||!Number.isInteger(columns)||!Number.isInteger(rows)||columns<1||rows<1||worldWidth<=0||worldLength<=0) {
  throw new TypeError('Grid verification requires finite positive dimensions and a candidate.');
 }
 if(candidate.columns!==columns||candidate.rows!==rows||candidate.worldWidth!==worldWidth||candidate.worldLength!==worldLength) {
  throw new Error('Grid candidate dimensions do not match the selected calibration.');
 }
 if(midRow!==rows/2||candidate.midRow!==midRow) throw new Error('Grid MID must coincide with the half-length row.');
 const required=[{row:rows*.25,worldY:worldLength*.75,label:'Y=1500 m'},{row:rows*.5,worldY:worldLength*.5,label:'MID / Y=1000 m'},{row:rows*.75,worldY:worldLength*.25,label:'Y=500 m'},{row:rows,worldY:0,label:'Y=0 m'}];
 if(!Array.isArray(checkpoints)||checkpoints.length!==required.length) throw new TypeError('All four printed Y-axis checkpoints are required.');
 for(let i=0;i<required.length;i++){
  const actual=checkpoints[i],expected=required[i];
  if(!actual||!finite(actual.row)||!finite(actual.worldY)||Math.abs(actual.row-expected.row)>1e-9||Math.abs(actual.worldY-expected.worldY)>1e-9) {
   throw new Error('Grid checkpoint mismatch at '+expected.label+'.');
  }
 }
 return {valid:true,kind:'grid-2d-v1',columns,rows,worldWidth,worldLength,midRow,checkpoints:required};
}

/** Converts notebook grid intersections to author XY; row zero is the top edge. */
export function drawingGridToAuthorPosition(document,{sourceId,gridPoint,z=0}={}) {
 validateWorldForgeBlueprint(document);
 const source=document.sources.find(item=>item.id===sourceId),cal=source?.sourceRef?.calibration;
 if(!cal?.confirmed||cal.kind!=='grid-2d-v1')throw new Error('Drawing source has no confirmed grid calibration.');
 const {columns,rows,worldWidth,worldLength}=cal.grid||{};
 if(!gridPoint||!finite(gridPoint.column)||!finite(gridPoint.row)||!finite(z))throw new TypeError('Grid coordinates and elevation must be finite.');
 if(gridPoint.column<0||gridPoint.column>columns||gridPoint.row<0||gridPoint.row>rows)throw new RangeError('Grid point lies outside the calibrated drawing bounds.');
 return {x:gridPoint.column/columns*worldWidth,y:(rows-gridPoint.row)/rows*worldLength,z};
}

/** Stores a grid-traced point with explicit drawing provenance and its original cell coordinates. */
export function traceBlueprintDrawingGridPoint(document,{sourceId,gridPoint,z=0,entityId,kind='control-point',name=null}={}) {
 const position=drawingGridToAuthorPosition(document,{sourceId,gridPoint,z});
 if(typeof entityId!=='string'||!entityId.trim())throw new TypeError('A unique entityId is required.');
 const next=clone(document);
 if(next.entities.some(entity=>entity.id===entityId))throw new Error('Blueprint entity already exists: '+entityId);
 next.entities.push({id:entityId,kind,position,locked:true,parameterSources:{position:[sourceId]},properties:{
  name:name||entityId,digitizedFrom:{sourceId,gridPoint:clone(gridPoint),method:'manual-grid-trace'}
 }});
 return validateWorldForgeBlueprint(next);
}


function gridSegmentsIntersect(a,b,c,d,epsilon=1e-10){
 const orient=(p,q,r)=>(q.column-p.column)*(r.row-p.row)-(q.row-p.row)*(r.column-p.column);
 const onSegment=(p,q,r)=>Math.min(p.column,r.column)-epsilon<=q.column&&q.column<=Math.max(p.column,r.column)+epsilon&&Math.min(p.row,r.row)-epsilon<=q.row&&q.row<=Math.max(p.row,r.row)+epsilon;
 const o1=orient(a,b,c),o2=orient(a,b,d),o3=orient(c,d,a),o4=orient(c,d,b);
 if(((o1>epsilon&&o2< -epsilon)||(o1< -epsilon&&o2>epsilon))&&((o3>epsilon&&o4< -epsilon)||(o3< -epsilon&&o4>epsilon)))return true;
 return Math.abs(o1)<=epsilon&&onSegment(a,c,b)||Math.abs(o2)<=epsilon&&onSegment(a,d,b)||Math.abs(o3)<=epsilon&&onSegment(c,a,d)||Math.abs(o4)<=epsilon&&onSegment(c,b,d);
}


/** Store grid-cell boundary vertices as a provisional source candidate before world calibration is confirmed. */
export function registerBlueprintGridBoundaryCandidate(document,{sourceId,candidateId,kind='unclassified-boundary',name=null,gridPoints,closed=true,confidence=.5,note='Grid trace is provisional; no author-world coordinates are inferred.'}={}){
 validateWorldForgeBlueprint(document);
 const source=document.sources.find(item=>item.id===sourceId);
 if(!source||source.type!=='drawing')throw new Error('Boundary candidate requires a registered drawing source.');
 if(typeof candidateId!=='string'||!candidateId.trim())throw new TypeError('A stable boundary candidateId is required.');
 if(!Array.isArray(gridPoints)||typeof closed!=='boolean'||!finite(confidence)||confidence<0||confidence>1)throw new TypeError('Boundary candidate grid points, closure and confidence are invalid.');
 const grid=source.sourceRef?.gridCalibrationCandidate||source.sourceRef?.calibration?.grid||source.sourceRef?.calibration;
 const columns=grid?.columns,rows=grid?.rows;
 if(!Number.isInteger(columns)||!Number.isInteger(rows)||columns<1||rows<1)throw new Error('Boundary candidate requires a registered grid-dimension candidate.');
 const minimum=closed?3:2,points=gridPoints.map(point=>{
  if(!point||!finite(point.column)||!finite(point.row)||point.column<0||point.column>columns||point.row<0||point.row>rows)throw new RangeError('Boundary candidate vertex is outside the registered grid.');
  return {column:point.column,row:point.row};
 });
 if(points.length<minimum)throw new RangeError('Boundary candidate has too few vertices.');
 if(closed&&points.length>minimum&&points[0].column===points.at(-1).column&&points[0].row===points.at(-1).row)points.pop();
 if(new Set(points.map(point=>point.column+':'+point.row)).size!==points.length)throw new Error('Boundary candidate contains repeated vertices.');
 const segmentCount=closed?points.length:points.length-1;
 for(let i=0;i<segmentCount;i++)for(let j=i+1;j<segmentCount;j++){
  if(j===i+1||(closed&&i===0&&j===segmentCount-1))continue;
  if(gridSegmentsIntersect(points[i],points[(i+1)%points.length],points[j],points[(j+1)%points.length]))throw new Error('Boundary candidate self-intersects.');
 }
 if(closed){let area=0;for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];area+=a.column*b.row-b.column*a.row;}if(Math.abs(area)<1e-8)throw new Error('Boundary candidate must enclose a non-zero grid area.');}
 const next=clone(document),target=next.sources.find(item=>item.id===sourceId),candidates=target.sourceRef.gridBoundaryCandidates||[];
 if(candidates.some(item=>item.candidateId===candidateId))throw new Error('Boundary candidate already exists: '+candidateId);
 target.sourceRef.gridBoundaryCandidates=[...candidates,{candidateId,kind,name:name||candidateId,gridPoints:points,gridSpec:{columns,rows},closed,confidence,status:'provisional',method:'manual-grid-cell-trace',note,createdAt:new Date().toISOString()}];
 return validateWorldForgeBlueprint(next);
}

/** Promote a stored grid candidate only after its drawing source has an explicitly confirmed calibration. */
export function promoteBlueprintGridBoundaryCandidate(document,{sourceId,candidateId,entityId=candidateId,z=0}={}){
 const source=document.sources.find(item=>item.id===sourceId),candidate=source?.sourceRef?.gridBoundaryCandidates?.find(item=>item.candidateId===candidateId);
 if(!candidate)throw new Error('Saved grid boundary candidate was not found.');
 const calibration=source.sourceRef?.calibration;
 if(!calibration?.confirmed||calibration.kind!=='grid-2d-v1')throw new Error('Boundary promotion requires explicitly confirmed calibration of a grid drawing.');
 const activeGrid=calibration.grid||{};
 if(candidate.gridSpec&&(
  candidate.gridSpec.columns!==activeGrid.columns||candidate.gridSpec.rows!==activeGrid.rows
 ))throw new Error('Boundary candidate grid dimensions do not match the confirmed calibration; re-trace it on the active grid.');
 const next=traceBlueprintDrawingGridBoundary(document,{sourceId,entityId,kind:candidate.kind,name:candidate.name,gridPoints:candidate.gridPoints,z,closed:candidate.closed});
 const target=next.sources.find(item=>item.id===sourceId),saved=target.sourceRef.gridBoundaryCandidates.find(item=>item.candidateId===candidateId);
 const entity=next.entities.find(item=>item.id===entityId);
 entity.properties.boundaryTrace.candidateProvenance={candidateId,confidence:candidate.confidence,note:candidate.note,gridSpec:candidate.gridSpec||{columns:activeGrid.columns,rows:activeGrid.rows},createdAt:candidate.createdAt||null};
 saved.status='promoted';saved.promotedEntityId=entityId;saved.promotedAt=new Date().toISOString();
 return validateWorldForgeBlueprint(next);
}

/** Stores an explicitly traced grid polyline/polygon without inventing its semantic bounds. */
export function traceBlueprintDrawingGridBoundary(document,{
 sourceId,gridPoints,z=0,entityId,kind='unclassified-boundary',name=null,closed=true
}={}) {
 validateWorldForgeBlueprint(document);
 const source=document.sources.find(item=>item.id===sourceId);
 if(!source||source.type!=='drawing')throw new Error('Boundary tracing requires a registered drawing source.');
 if(typeof entityId!=='string'||!entityId.trim())throw new TypeError('A unique entityId is required.');
 if(!Array.isArray(gridPoints))throw new TypeError('Boundary gridPoints must be an array.');
 if(typeof closed!=='boolean')throw new TypeError('Boundary closed flag must be boolean.');
 const minimum=closed?3:2;
 if(gridPoints.length<minimum)throw new RangeError('A closed boundary needs at least three vertices; an open corridor needs at least two.');
 const points=gridPoints.map(point=>{
  if(!point||!finite(point.column)||!finite(point.row))throw new TypeError('Every boundary vertex needs finite column and row coordinates.');
  return {column:point.column,row:point.row};
 });
 for(let i=1;i<points.length;i++){
  if(points[i].column===points[i-1].column&&points[i].row===points[i-1].row)throw new Error('Boundary contains consecutive duplicate vertices.');
 }
 if(closed&&points.length>minimum&&points[0].column===points.at(-1).column&&points[0].row===points.at(-1).row)points.pop();
 if(new Set(points.map(point=>point.column+':'+point.row)).size!==points.length)throw new Error('Boundary contains repeated non-consecutive vertices.');
 if(points.length<minimum)throw new RangeError('Boundary has too few distinct vertices.');
 const vertices=points.map(gridPoint=>drawingGridToAuthorPosition(document,{sourceId,gridPoint,z}));
 const segmentCount=closed?points.length:points.length-1;
 for(let i=0;i<segmentCount;i++){
  const a=points[i],b=points[(i+1)%points.length];
  for(let j=i+1;j<segmentCount;j++){
   if(j===i+1||(closed&&i===0&&j===segmentCount-1))continue;
   const c=points[j],d=points[(j+1)%points.length];
   if(gridSegmentsIntersect(a,b,c,d))throw new Error('Boundary self-intersects or touches a non-adjacent segment.');
  }
 }
 if(closed){
  let twiceArea=0;
  for(let i=0;i<vertices.length;i++){
   const a=vertices[i],b=vertices[(i+1)%vertices.length];
   twiceArea+=a.x*b.y-b.x*a.y;
  }
  if(Math.abs(twiceArea)<1e-8)throw new Error('Closed boundary vertices must enclose a non-zero area.');
 }
 const next=clone(document);
 if(next.entities.some(entity=>entity.id===entityId))throw new Error('Blueprint entity already exists: '+entityId);
 next.entities.push({
  id:entityId,kind,locked:true,parameterSources:{boundary:[sourceId]},
  properties:{
   name:name||entityId,
   boundaryTrace:{
    sourceId,closed,gridPoints:clone(points),vertices,
    coordinateSpace:'author-xy-metres',
    method:'manual-grid-boundary-trace',
    note:'Vertices are user-traced control points; no unmarked edge geometry or width is inferred.'
   }
  }
 });
 return validateWorldForgeBlueprint(next);
}
