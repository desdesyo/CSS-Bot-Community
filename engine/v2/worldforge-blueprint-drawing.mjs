import { validateWorldForgeBlueprint } from './worldforge-blueprint.mjs';

const finite=Number.isFinite,clone=value=>JSON.parse(JSON.stringify(value));
const solve3=(a,b,c)=>{
 const det=a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0]);
 if(Math.abs(det)<1e-10)throw new Error('Calibration points must not be collinear.');
 return det;
};
const affine=(pixels,world,key)=>{
 const rows=pixels.map(p=>[p.x,p.y,1]),det=solve3(rows[0],rows[1],rows[2]);
 const detX=solve3(rows.map((r,i)=>[world[i][key],r[1],r[2]]).map(r=>[r[0],r[1],r[2]]),rows[1],rows[2]);
 // Cramer solve with a compact 3x3 inverse.
 const inv=[
  [(rows[1][1]*rows[2][2]-rows[1][2]*rows[2][1])/det,(rows[0][2]*rows[2][1]-rows[0][1]*rows[2][2])/det,(rows[0][1]*rows[1][2]-rows[0][2]*rows[1][1])/det],
  [(rows[1][2]*rows[2][0]-rows[1][0]*rows[2][2])/det,(rows[0][0]*rows[2][2]-rows[0][2]*rows[2][0])/det,(rows[0][2]*rows[1][0]-rows[0][0]*rows[1][2])/det],
  [(rows[1][0]*rows[2][1]-rows[1][1]*rows[2][0])/det,(rows[0][1]*rows[2][0]-rows[0][0]*rows[2][1])/det,(rows[0][0]*rows[1][1]-rows[0][1]*rows[1][0])/det]
 ];
 const coeff=inv.map(row=>row.reduce((sum,v,i)=>sum+v*world[i][key],0));
 if(!coeff.every(finite)||!finite(detX))throw new Error('Calibration is numerically unstable.');
 return coeff;
};

/** Three non-collinear pixel/world control pairs define a reproducible 2D affine calibration. */
export function calibrateBlueprintDrawing(document,{sourceId,controlPoints}={}){
 validateWorldForgeBlueprint(document);
 const source=document.sources.find(item=>item.id===sourceId);
 if(!source||source.type!=='drawing')throw new Error('Calibration requires a registered drawing source.');
 if(!Array.isArray(controlPoints)||controlPoints.length!==3)throw new TypeError('Exactly three calibration control points are required.');
 const pixels=controlPoints.map(p=>({x:p.pixel?.x,y:p.pixel?.y}));
 const world=controlPoints.map(p=>({x:p.world?.x,y:p.world?.y}));
 if(!pixels.every(p=>finite(p.x)&&finite(p.y))||!world.every(p=>finite(p.x)&&finite(p.y)))throw new TypeError('Calibration pixel and world coordinates must be finite.');
 const x=affine(pixels,world,'x'),y=affine(pixels,world,'y');
 const next=clone(document),target=next.sources.find(item=>item.id===sourceId);
 target.sourceRef={...(target.sourceRef||{}),calibration:{kind:'affine-2d-v1',controlPoints:clone(controlPoints),coefficients:{x,y},confirmed:true}};
 return validateWorldForgeBlueprint(next);
}

export function drawingPixelToAuthorPosition(document,{sourceId,pixel,z=0}={}){
 validateWorldForgeBlueprint(document);
 const source=document.sources.find(item=>item.id===sourceId),cal=source?.sourceRef?.calibration;
 if(!cal?.confirmed||cal.kind!=='affine-2d-v1')throw new Error('Drawing source has no confirmed calibration.');
 if(!pixel||!finite(pixel.x)||!finite(pixel.y)||!finite(z))throw new TypeError('Pixel coordinates and elevation must be finite.');
 const apply=c=>c[0]*pixel.x+c[1]*pixel.y+c[2];
 return {x:apply(cal.coefficients.x),y:apply(cal.coefficients.y),z};
}

/** Digitization is explicit: the user supplies the pixel point, semantic kind and elevation. */
export function traceBlueprintDrawingPoint(document,{sourceId,pixel,z=0,entityId,kind='control-point',name=null}={}){
 const position=drawingPixelToAuthorPosition(document,{sourceId,pixel,z});
 if(typeof entityId!=='string'||!entityId.trim())throw new TypeError('A unique entityId is required.');
 const source=document.sources.find(item=>item.id===sourceId);
 const next=clone(document);
 if(next.entities.some(entity=>entity.id===entityId))throw new Error('Blueprint entity already exists: '+entityId);
 next.entities.push({id:entityId,kind,position,locked:true,parameterSources:{position:[sourceId]},properties:{name:name||entityId,digitizedFrom:{sourceId,pixel:clone(pixel),method:'manual-image-trace'}}});
 return validateWorldForgeBlueprint(next);
}
