import { validatePoisonRiverBlueprint } from './poison-river-blueprint-contract.mjs';
// Keep statements on real source lines; literal \\n separators between statements break ES-module parsing.
// Adapts a published WorldForge navigation manifest to the SOLO runtime A* grid contract.
export function adaptWorldForgeNavigationForRuntime(manifest,{minX,maxX,minZ,maxZ,cellSize=1.5,runtimeGrid=null}={}){
 if(!manifest||manifest.kind!=='cartography-plan'||manifest.schemaVersion!==1||manifest.qa?.passed!==true) return {applied:false,reason:'no-qa-passed-cartography-plan'};
 const blueprintCheck=validatePoisonRiverBlueprint(manifest.brief,manifest.blueprint);
 if(!blueprintCheck.valid)return {applied:false,reason:blueprintCheck.reason};
 const source=manifest.navigation;
 if(!source||!Array.isArray(source.walkable)||source.walkable.length!==source.width*source.height) return {applied:false,reason:'invalid-navigation-manifest'};
 const sameBounds=Math.abs(source.minX-minX)<.01&&Math.abs(source.maxX-maxX)<.01&&Math.abs(source.minZ-minZ)<.01&&Math.abs(source.maxZ-maxZ)<.01;
 if(!sameBounds) return {applied:false,reason:'map-bounds-mismatch'};
 const width=Math.ceil((maxX-minX)/cellSize),height=Math.ceil((maxZ-minZ)/cellSize),walkable=new Uint8Array(width*height);
 const runtimeCompatible=!runtimeGrid||(runtimeGrid.kind==='solo-nav-grid-v1'&&runtimeGrid.width===width&&runtimeGrid.height===height&&Math.abs(runtimeGrid.minX-minX)<.01&&Math.abs(runtimeGrid.maxX-maxX)<.01&&Math.abs(runtimeGrid.minZ-minZ)<.01&&Math.abs(runtimeGrid.maxZ-maxZ)<.01&&Math.abs(runtimeGrid.cellSize-cellSize)<.01);
 if(!runtimeCompatible)return {applied:false,reason:'runtime-grid-incompatible'};
 for(let z=0;z<height;z++)for(let x=0;x<width;x++){
  const wx=minX+x*cellSize,wz=minZ+z*cellSize;
  const sx=Math.max(0,Math.min(source.width-1,Math.floor((wx-source.minX)/source.cellSize)));
  const sz=Math.max(0,Math.min(source.height-1,Math.floor((wz-source.minZ)/source.cellSize)));
  const planned=source.walkable[sz*source.width+sx]===1,runtimeClear=!runtimeGrid||runtimeGrid.walkable[z*width+x]===1;
  walkable[z*width+x]=planned&&runtimeClear?1:0;
 }
 const jumpLinks=Array.isArray(source.jumpLinks)?source.jumpLinks:[];
 return {applied:true,grid:{kind:'solo-nav-grid-v1',minX,minZ,maxX,maxZ,width,height,cellSize,walkable,jumpLinks},source:{name:manifest.name,createdAt:manifest.createdAt,sourceWidth:source.width,sourceHeight:source.height,runtimeIntersection:!!runtimeGrid}};
}
