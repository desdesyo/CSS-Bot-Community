/**
 * POISON RIVER — blueprint-scale terrain iteration 1.
 * Coordinate convention: X = width (1000 m), Y = length (2000 m), Z = elevation.
 * Babylon maps elevation to world Y and plan-length to world Z.
 */
export const POISON_RIVER_LAYOUT = Object.freeze({
  width: 1000, length: 2000, mountainHeight: 300, gorgeDepth: -300,
  axes: "author-X=world-X; author-Y=world-Z; author-Z=world-Y",
  river: { axis: "X", centerY: 0, width: 30, flowLength: 1000 },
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
 const profile=smooth((Math.abs(x)-90*sx)/(240*sx));
 const longitudinal=.97+.03*Math.cos(z/1000*Math.PI);
 const mountain=x>0?mountainHeight*profile*longitudinal:0;
 const gorge=x<0?gorgeDepth*profile*longitudinal:0;
 const tunnelFade=Math.exp(-Math.pow(z/28,4));
 const tunnelCut=mountain*tunnelFade;
 const riverCut=-18*Math.exp(-Math.pow(x/(9*sx),4));
 const slopeDetail=(1-Math.exp(-Math.pow((Math.abs(x)-90*sx)/(85*sx),2)))*(1-tunnelFade)
   *(1.2*Math.sin(x*.012+z*.004)+.8*Math.cos(x*.009-z*.003));
 return mountain+gorge-tunnelCut+riverCut+slopeDetail;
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
 const segments=160,half=15,positions=[],indices=[],uvs=[];
 for(let i=0;i<=segments;i++){const x=-width/2+width*i/segments;for(const z of [-half,half]){positions.push(x,-2.2,z);uvs.push(i/segments*24,z/(half*2)+.5);}if(i<segments){const a=i*2,b=a+1,c=a+2,d=a+3;indices.push(a,c,b,b,c,d);}}
 const water=addMesh(B,scene,"PR / crosswise toxic river at MID",positions,indices,waterMat,uvs);water.checkCollisions=false;water.isPickable=false;water.metadata.poisonRiver={kind:"river",axis:"X",width:30,length:width};
 const bp=[],bi=[],bu=[];
 for(let i=0;i<=segments;i++){const x=-width/2+width*i/segments;for(const z of [-23,-15,15,23]){bp.push(x,terrainHeight(x,z,mountainHeight,gorgeDepth,width)+.25,z);bu.push(i/segments*24,z/8);}if(i<segments)for(let k=0;k<3;k++){const a=i*4+k,b=a+1,c=a+4,d=c+1;bi.push(a,c,b,b,c,d);}}
 const banks=addMesh(B,scene,"PR / crosswise gravel and silt river banks",bp,bi,bankMat,bu);banks.checkCollisions=false;banks.isPickable=false;return{water,banks};
}function crossings(B,scene,materials,width){
 const sx=width/1000;
 const bridgeDeck=box(B,scene,"PR / bridge deck Z0",-330*sx,-1.5,0,12,3,150,materials.concrete);
 for(const side of [-1,1]){box(B,scene,"PR / bridge abutment "+side,-330*sx,-3,side*68,18,6,12,materials.stone);for(let p=-2;p<=2;p++)box(B,scene,"PR / bridge support pier",-330*sx,-8,p*22,4,12,4,materials.concrete);}
 const cubes=[];for(let i=0;i<4;i++){const z=-13+i*8.7,x=(i%2===0?-2.2:2.2);const c=box(B,scene,"PR / toxic water crossing cube "+(i+1),x,-1.2,z,5.2,2.4,5.2,materials.cube);c.metadata.poisonRiver={kind:"water-crossing-cube",order:i+1,topElevation:0};cubes.push(c);}
 const collectorFloor=box(B,scene,"PR / dry concrete collector floor",330*sx,-.6,0,12,1.2,150,materials.concrete);
 for(const side of [-1,1])box(B,scene,"PR / collector sidewall "+side,330*sx,4,side*6,12,8,1.6,materials.concrete);
 const roof=B.MeshBuilder.CreateCylinder("PR / arched collector roof",{diameter:14,height:150,tessellation:32,arc:.5},scene);roof.rotation.x=Math.PI/2;roof.position.set(330*sx,4,0);roof.material=materials.concrete;roof.checkCollisions=true;roof.isPickable=true;roof.metadata={poisonRiver:{kind:"dry-collector-arched-roof",walkDatum:0}};
 for(const [x,label] of [[-330,"bridge route"],[0,"four cube route"],[330,"collector route"]]){const m=box(B,scene,"PR / Z0 crossing marker "+label,x*sx,.1,0,2.2,.18,2.2,materials.marker);m.isPickable=false;m.checkCollisions=false;}
 return{bridgeDeck,cubes,collectorFloor,collectorRoof:roof};
}export function buildPoisonRiverBlueprintMap(B,scene,options={}){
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
  {id:"T",x:-85*sx,z:-820*sy,elevation:-10,color:"#b95b43"},
  {id:"CT",x:85*sx,z:820*sy,elevation:10,color:"#4d82bd"},
  {id:"A",x:110*sx,z:-610*sy,elevation:10,color:"#d1a94f"},
  {id:"B",x:-110*sx,z:610*sy,elevation:-10,color:"#70a66c"}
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
