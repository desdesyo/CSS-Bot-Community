/**
 * POISON RIVER — blueprint-scale terrain iteration 1.
 * Coordinate convention: X = width (1000 m), Y = length (2000 m), Z = elevation.
 * Babylon maps elevation to world Y and plan-length to world Z.
 */
export const POISON_RIVER_LAYOUT = Object.freeze({
  width: 1000, length: 2000, mountainHeight: 300, gorgeDepth: -300,
  axes: "author-X=world-X; author-Y=world-Z; author-Z=world-Y",
  river: { axis: "Y", centerX: 0, width: 30, flowLength: 2000 },
  crossings: [
    { id: "bridge", kind: "bridge-over-gorge", x: -330, y: 0, elevation: 0 },
    { id: "water-cubes", kind: "four-water-chemical-cubes", x: 0, y: 0, elevation: 0 },
    { id: "collector", kind: "dry-concrete-collector", x: 330, y: 0, elevation: 0 }
  ],
  spawns: { T: { elevation: -10 }, CT: { elevation: 10 } },
  objectives: { A: { elevation: 10 }, B: { elevation: -10 } }
});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const hex=(B,s)=>B.Color3.FromHexString(s);
function material(B,scene,name,color,roughness=.9,alpha=1){
 const m=new B.PBRMaterial(name,scene);m.albedoColor=hex(B,color);m.roughness=roughness;m.metallic=.02;m.alpha=alpha;
 if(alpha<1){m.transparencyMode=B.PBRMaterial.PBRMATERIAL_ALPHABLEND;m.backFaceCulling=false;}
 return m;
}
function terrainHeight(x,z,mountainHeight=300,gorgeDepth=-300,width=1000){
 const sx=width/1000;
 // A west-side gorge descends to -300 m; an east-side massif rises to +300 m.
 // Both profiles taper smoothly toward the central MID saddle.
 const west= Math.exp(-Math.pow((x+330*sx)/(145*sx),2));
 const east= Math.exp(-Math.pow((x-330*sx)/(145*sx),2));
 const midFade=smooth(Math.abs(x)/(115*sx));
 const longitudinal=0.94+0.06*Math.cos(z/1000*Math.PI);
 const gorge=gorgeDepth*west*midFade*longitudinal;
 const mountain=mountainHeight*east*midFade*longitudinal;
 // Keep MID as a broad, calm platform; the river is a narrow recessed channel within it.
 const midPlatformFade=smooth(Math.abs(x)/110);
 const tunnelFade=Math.exp(-Math.pow(z/28,4));
 const undulation=(2.2*Math.sin(x*.021+z*.009)+1.4*Math.cos(x*.014-z*.012))*midPlatformFade*(1-tunnelFade);
 // A super-Gaussian channel gives the water a recessed bed while keeping both banks above it.
 const riverCut=-18*Math.exp(-Math.pow(x/9,4));
 // Carve a level-zero corridor through the east massif for the dry concrete tunnel.
 // The corridor follows X through the ridge and is roofed by the authored arched collector.
 const tunnelCut=mountain*tunnelFade;
 return gorge+mountain+undulation+riverCut-tunnelCut;
}
function addMesh(B,scene,name,positions,indices,mat,uvs){
 const mesh=new B.Mesh(name,scene),data=new B.VertexData();data.positions=positions;data.indices=indices;data.uvs=uvs;data.normals=[];
 B.VertexData.ComputeNormals(positions,indices,data.normals);data.applyToMesh(mesh,true);mesh.material=mat;mesh.checkCollisions=true;mesh.isPickable=true;
 mesh.metadata={poisonRiver:{authored:true}};return mesh;
}
function terrain(B,scene,mat,width,length,mountainHeight,gorgeDepth){
 const nx=101,nz=201,positions=[],indices=[],uvs=[],colors=[];
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const x=-width/2+width*i/(nx-1),z=-length/2+length*j/(nz-1),h=terrainHeight(x,z,mountainHeight,gorgeDepth,width);
  positions.push(x,h,z);uvs.push(i/(nx-1)*18,j/(nz-1)*36);
  const steep=Math.min(1,Math.max(0,(Math.abs(h)-18)/100));
  const grass=[.25,.36,.17],rock=[.39,.40,.36],t=steep;
  colors.push(grass[0]*(1-t)+rock[0]*t,grass[1]*(1-t)+rock[1]*t,grass[2]*(1-t)+rock[2]*t,1);
 }
 for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i,b=a+1,c=a+nx,d=c+1;indices.push(a,c,b,b,c,d);}
 const mesh=addMesh(B,scene,"PR / continuous 1000x2000 sculpted terrain",positions,indices,mat,uvs);
 mesh.setVerticesData(B.VertexBuffer.ColorKind,colors,true,4);mat.useVertexColors=true;mat.backFaceCulling=false;
 mesh.metadata.poisonRiver={kind:"terrain",width,length,nx,nz,minElevation:gorgeDepth,maxElevation:mountainHeight};return mesh;
}
function box(B,scene,name,x,y,z,w,h,d,mat){
 const m=B.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);m.position.set(x,y,z);m.material=mat;m.checkCollisions=true;m.isPickable=true;m.metadata={poisonRiver:{kind:"crossing"}};return m;
}
function river(B,scene,waterMat,bankMat,length,mountainHeight,gorgeDepth,width){
 const segments=240,half=15,positions=[],indices=[],uvs=[];
 for(let i=0;i<=segments;i++){
  const z=-length/2+length*i/segments;
  for(const x of [-half,half]){positions.push(x,-2.2,z);uvs.push(x/(half*2)+.5,i/segments*24);}
  if(i<segments){const a=i*2,b=a+1,c=a+2,d=a+3;indices.push(a,c,b,b,c,d);}
 }
 const water=addMesh(B,scene,"PR / continuous toxic river through full map length",positions,indices,waterMat,uvs);
 water.checkCollisions=false;water.isPickable=false;water.metadata.poisonRiver={kind:"river",axis:"Y",width:30,length};
 const bankPositions=[],bankIndices=[],bankUvs=[];
 for(let i=0;i<=segments;i++){
  const z=-length/2+length*i/segments;
  for(const x of [-23,-15,15,23]){bankPositions.push(x,terrainHeight(x,z,mountainHeight,gorgeDepth,width)+.25,z);bankUvs.push(x/8,i/segments*24);}
  if(i<segments)for(let s=0;s<3;s++){const a=i*4+s,b=a+1,c=a+4,d=c+1;bankIndices.push(a,c,b,b,c,d);}
 }
 const banks=addMesh(B,scene,"PR / layered gravel and silt river banks",bankPositions,bankIndices,bankMat,bankUvs);
 banks.checkCollisions=false;banks.isPickable=false;return{water,banks};
}
function crossings(B,scene,materials,width){
 const sx=width/1000;
 // All three routes share the same world-Y deck height: exactly Z=0 in author coordinates.
 const bridgeDeck=box(B,scene,"PR / bridge deck Z0",-330*sx,-1.5,0,150*sx,3,12,materials.concrete);
 for(const side of [-1,1]){
  box(B,scene,"PR / bridge abutment "+side,(-330+side*72)*sx,-7,0,7*sx,14,18,materials.stone);
  for(let p=-2;p<=2;p++)box(B,scene,"PR / bridge support pier",(-330+p*22)*sx,-150,0,4*sx,300,4,materials.concrete);
 }
 const cubes=[];
 for(let i=0;i<4;i++){
  const x=(-9+i*6)*sx,z=(i%2===0?-1.25:1.25);
  const c=box(B,scene,"PR / toxic water crossing cube "+(i+1),x,-1.2,z,5.2,2.4,5.2,materials.cube);
  c.metadata.poisonRiver={kind:"water-crossing-cube",order:i+1,topElevation:0};cubes.push(c);
 }
 // Dry collector: a real arched concrete shell and a walkable flat floor, aligned to the same Z=0 datum.
 const collectorFloor=box(B,scene,"PR / dry concrete collector floor",330*sx,-.6,0,240*sx,1.2,12,materials.concrete);
 for(const side of [-1,1]){
  box(B,scene,"PR / collector sidewall "+side,330*sx,4,side*6,240*sx,8,1.6,materials.concrete);
 }
 const roof=B.MeshBuilder.CreateCylinder("PR / arched collector roof",{diameter:14,height:240*sx,tessellation:32,arc:.5},scene);
 roof.rotation.z=Math.PI/2;roof.position.set(330*sx,4,0);roof.material=materials.concrete;roof.checkCollisions=true;roof.isPickable=true;
 roof.metadata={poisonRiver:{kind:"dry-collector-arched-roof",walkDatum:0}};
 for(const [x,label] of [[-330,"T / bridge approach"],[0,"MID / four cube water crossing"],[330,"collector / mountain approach"]]){
  const marker=box(B,scene,"PR / Z0 crossing marker "+label,x*sx,.1,0,2.2,.18,2.2,materials.marker);marker.isPickable=false;marker.checkCollisions=false;
 }
 return{bridgeDeck,cubes,collectorFloor,collectorRoof:roof};
}
export function buildPoisonRiverBlueprintMap(B,scene,options={}){
 const width=Number(options.width)||1000,length=Number(options.length)||2000;
 if(width<200||width>2000||length<400||length>4000)throw new RangeError("Map dimensions are outside the supported authoring range.");
 const terrainMat=material(B,scene,"PR summer terrain","#8b9871"),waterMat=material(B,scene,"PR toxic yellow river","#d5cf35",.24,.88);
 const bankMat=material(B,scene,"PR gravel banks","#766d4c"),concrete=material(B,scene,"PR aged concrete","#777b77"),stone=material(B,scene,"PR gorge stone","#62645f");
 const cube=material(B,scene,"PR chemical container surface","#b8a94b"),marker=material(B,scene,"PR crossing datum","#e4c17a");
 const mountainHeight=Number(options.mountainHeight??300),gorgeDepth=Number(options.gorgeDepth??-300);
 const meshes=[];
 meshes.push(terrain(B,scene,terrainMat,width,length,mountainHeight,gorgeDepth));
 const waterParts=river(B,scene,waterMat,bankMat,length,mountainHeight,gorgeDepth,width);meshes.push(waterParts.water,waterParts.banks);
 const crossingParts=crossings(B,scene,{concrete,stone,cube,marker},width);meshes.push(crossingParts.bridgeDeck,crossingParts.collectorFloor,crossingParts.collectorRoof,...crossingParts.cubes);
 const sx=width/1000,sy=length/2000;
 const anchors=[
  {id:"T",x:-45*sx,z:-70*sy,elevation:-10,color:"#b95b43"},
  {id:"CT",x:45*sx,z:70*sy,elevation:10,color:"#4d82bd"},
  {id:"A",x:35*sx,z:-42*sy,elevation:10,color:"#d1a94f"},
  {id:"B",x:-35*sx,z:42*sy,elevation:-10,color:"#70a66c"}
 ];
 for(const a of anchors){
  const markerMat=material(B,scene,"PR anchor "+a.id,a.color,.58);
  const m=box(B,scene,"PR / "+a.id+" authored anchor",a.x,a.elevation+1,a.z,18,2,18,markerMat);
  m.metadata.poisonRiver={kind:a.id==="T"||a.id==="CT"?"spawn":"objective",id:a.id,planX:a.x,planY:a.z,elevation:a.elevation};
  meshes.push(m);
 }
 scene.metadata=scene.metadata||{};
 scene.metadata.poisonRiverBlueprint={...POISON_RIVER_LAYOUT,width,length,mountainHeight,gorgeDepth,terrainResolution:"101 x 201",terrainSampleBounds:{xMin:-width/2,xMax:width/2,yMin:gorgeDepth,yMax:mountainHeight,zMin:-length/2,zMax:length/2},crossingElevation:0,allCrossingsSameDatum:true};
 return{valid:true,name:"Poison River",width,length,meshCount:meshes.length,meshes,terrainResolution:"101x201",crossingElevation:0,allCrossingsSameDatum:true,anchors:[{id:"T",x:-45*width/1000,y:-10,z:-70*length/2000},{id:"CT",x:45*width/1000,y:10,z:70*length/2000},{id:"A",x:35*width/1000,y:10,z:-42*length/2000},{id:"B",x:-35*width/1000,y:-10,z:42*length/2000}],source:"blueprint-scale-v1"};
}
export function getPoisonRiverBlueprintHeight(x,y,options={}){return terrainHeight(x,y,options.mountainHeight??300,options.gorgeDepth??-300,options.width??1000);}
