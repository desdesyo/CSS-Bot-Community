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


/** Calibrates a photographed notebook drawing from its declared square-grid dimensions. */
export function calibrateBlueprintDrawingGrid(document,{sourceId,columns,rows,worldWidth,worldLength}={}) {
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
  confirmed:true
 }};
 return validateWorldForgeBlueprint(next);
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
