import { buildSweepGeometry } from "./worldforge-reference-modeler.mjs";

/**
 * SOLO:WG — Poison River, WorldForge authored rebuild.
 * World coordinates are authored directly from the recovered top-down blueprint:
 * B upper-left, CT upper-right, T lower-left, A lower-right.
 * No rotated legacy map root, no legacy terrain profile, no mirrored coordinates.
 */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
export const POISON_RIVER_SPEC=Object.freeze({
 id:"poison-river",version:41,orientation:"X-width-1000m_Y-length-2000m_Z-height",mapRotationDegrees:0,
 bounds:Object.freeze({width:1000,length:2000,height:10,units:"meters"}),
 objectives:Object.freeze({A:Object.freeze({name:"SECRET LABORATORY",x:35,z:-42,elevation:2.5,side:"south-east"}),B:Object.freeze({name:"TERRORIST SERVER FACILITY",x:-35,z:42,elevation:.35,side:"north-west"})}),
 river:Object.freeze({axis:"east-west",width:10,length:164,depth:2.8,waterSurface:-1.15,riverBed:-2.55,channelFrame:"world",waterColor:"toxic-yellow"}),
 skyStyle:"overcast-neutral-clouded-atmosphere",forestStyle:"layered-conifer-boughs",
 crossings:Object.freeze([{id:"left-bridge",type:"timber-bridge-over-toxic-river",x:-58,z:0,walkFloor:0,deckHalfLength:23,approachHalfLength:35},{id:"mid-container-jump",type:"four-chemical-containers",x:0,z:0,walkFloor:0},{id:"right-mountain-tunnel",type:"dry-tunnel-under-small-forest-berm",x:58,z:0,walkFloor:0}]),
 spawnAnchors:Object.freeze({T:Object.freeze({x:-45,z:-70,elevation:.2}),CT:Object.freeze({x:45,z:70,elevation:.35})}),
 verticalRange:Object.freeze({min:-3,max:5.5}),
 tacticalLanes:Object.freeze({long:Object.freeze([{id:"T-to-B",from:"T",to:"B",crossing:"left-bridge"},{id:"CT-to-A",from:"CT",to:"A",crossing:"right-mountain-tunnel"}]),short:Object.freeze([{id:"T-to-A",from:"T",to:"A"},{id:"CT-to-B",from:"CT",to:"B"}]),mid:Object.freeze({id:"four-containers-five-jumps",cubeCount:4,jumpCount:5,bypassAllowed:false})}),
 terrain:Object.freeze({style:"mostly-flat-forest-floor",maximumNaturalRelief:1.2,laboratoryRise:2.5,localTunnelBerm:4.2,largeMountains:false,deepGorges:false}),
 forestTreeCount:280,perimeterFence:Object.freeze({type:"chain-link",height:2.1,barbedWire:true,continuous:true})
 });
const V=(x,y,z)=>({x,y,z});
function riverCenter(t){const x=-82+164*clamp(t,0,1),z=2.1*Math.sin(t*Math.PI*2)+.45*Math.sin(t*Math.PI*6);return{x,z};}
function riverFrame(t){const a=riverCenter(Math.max(0,t-.002)),b=riverCenter(Math.min(1,t+.002));const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1;return{nx:dz/l,nz:-dx/l};}
function projectToRiver(x,z){
 let t=clamp((x+82)/164,0,1),p,f,tangentOffset=0;
 for(let i=0;i<4;i++){p=riverCenter(t);f=riverFrame(t);tangentOffset=(x-p.x)*(-f.nz)+(z-p.z)*f.nx;t=clamp((p.x+tangentOffset+82)/164,0,1);}
 p=riverCenter(t);f=riverFrame(t);
 const dx=x-p.x,dz=z-p.z,cross=dx*f.nx+dz*f.nz;
 tangentOffset=dx*(-f.nz)+dz*f.nx;
 return{cross,along:p.x+tangentOffset,t,distance:Math.abs(cross)};
}
function channelDistance(x,z){return projectToRiver(x,z);}
function distanceToSegment(x,z,ax,az,bx,bz){const dx=bx-ax,dz=bz-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);return Math.hypot(x-(ax+dx*t),z-(az+dz*t));}
function latticeNoise(ix,iz){let n=Math.imul(ix|0,374761393)+Math.imul(iz|0,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;}
function smoothValueNoise(x,z){const ix=Math.floor(x),iz=Math.floor(z),tx=smooth(x-ix),tz=smooth(z-iz),a=lerp(latticeNoise(ix,iz),latticeNoise(ix+1,iz),tx),b=lerp(latticeNoise(ix,iz+1),latticeNoise(ix+1,iz+1),tx);return lerp(a,b,tz);}
let activeTerrain={laboratoryRise:2.5,tunnelBerm:4.2};
function terrainHeight(x,z){
 const riverCross=projectToRiver(x,z).cross;
 const rolling=.22*Math.sin(x*.027+z*.018)+.16*Math.cos(z*.034-x*.019);
 const detail=(smoothValueNoise(x*.075,z*.075)-.5)*.18+Math.sin(x*.13+Math.cos(z*.1))*Math.cos(z*.11-x*.06)*.045;
 const riverCut=-2.65*Math.exp(-Math.pow(riverCross/9.5,2));
 const smallTunnelBerm=activeTerrain.tunnelBerm*Math.exp(-Math.pow((x-58)/22,2))*Math.exp(-Math.pow(z/29,2));
 let h=.34+rolling+detail+riverCut+smallTunnelBerm;
 const tunnelOpening=Math.exp(-Math.pow((x-58)/4.5,4))*(1-smooth((Math.abs(z)-11)/89));
 h=lerp(h,0,tunnelOpening);
 const labEdge=Math.max(Math.abs(x-35)/20,Math.abs(z+42)/18);
 h=lerp(h,activeTerrain.laboratoryRise,1-smooth((labEdge-.62)/.38));
 const serverEdge=Math.max(Math.abs(x+35)/19,Math.abs(z-42)/17);
 h=lerp(h,.35,1-smooth((serverEdge-.62)/.38));
 for(const [sx,sz,target] of [[-45,-70,.2],[45,70,.35]]){
  const edge=Math.max(Math.abs(x-sx)/24,Math.abs(z-sz)/23),weight=1-smooth((edge-.58)/.42);h=lerp(h,target,weight);
 }
 return h;
}
export function samplePoisonRiverHeight(x,z){return terrainHeight(x,z);}
export function samplePoisonRiverTerrainSlope(x,z,step=.5){const h=Math.max(.1,Math.min(2,Number(step)||.5)),heightAt=(px,pz)=>samplePoisonRiverWalkHeight(px,pz),dx=(heightAt(x+h,z)-heightAt(x-h,z))/(2*h),dz=(heightAt(x,z+h)-heightAt(x,z-h))/(2*h);return Math.hypot(dx,dz);}
function crossingSurface(x,z){
 for(const p of POISON_RIVER_JUMP_PLATFORMS)if(Math.abs(x-p.x)<=1.3&&Math.abs(z-p.z)<=1.3)return 0;
 if(Math.abs(x+58)<=5.0&&Math.abs(z)<=35){
  if(Math.abs(z)<=23)return 0;
  return lerp(0,terrainHeight(x,z),smooth((Math.abs(z)-23)/12));
 }
 if(Math.abs(x-58)<=2.5&&Math.abs(z)<=100){if(Math.abs(z)<=11)return 0;return lerp(0,terrainHeight(x,z),smooth((Math.abs(z)-11)/89));}
 return null;
}
export function samplePoisonRiverWalkHeight(x,z){return crossingSurface(x,z)??terrainHeight(x,z);}
export function samplePoisonRiverLocalWalkHeight(x,z){return samplePoisonRiverWalkHeight(x,z);}
export function isPoisonRiverChannelAt(x,z){return channelDistance(x,z).distance<7.4;}
export function isPoisonRiverWaterAt(x,z,footY=-1.2){return isPoisonRiverChannelAt(x,z)&&crossingSurface(x,z)===null&&footY<-.2;}
export function isPoisonRiverWalkableAt(x,z){if(!Number.isFinite(x)||!Number.isFinite(z))return false;const platform=POISON_RIVER_JUMP_PLATFORMS.find(p=>Math.abs(x-p.x)<=p.halfWidth&&Math.abs(z-p.z)<=p.halfDepth);if(platform&&!(Math.abs(x-platform.x)<=platform.halfWidth-.55&&Math.abs(z-platform.z)<=platform.halfDepth-.55))return false;if(!platform&&isPoisonRiverChannelAt(x,z)&&crossingSurface(x,z)===null)return false;const slope=samplePoisonRiverTerrainSlope(x,z),height=samplePoisonRiverWalkHeight(x,z),step=.25,maxStep=Math.max(Math.abs(samplePoisonRiverWalkHeight(x+step,z)-height),Math.abs(samplePoisonRiverWalkHeight(x-step,z)-height),Math.abs(samplePoisonRiverWalkHeight(x,z+step)-height),Math.abs(samplePoisonRiverWalkHeight(x,z-step)-height));return slope<=1.15&&maxStep<.35;}
export function isPoisonRiverTunnelAt(x,z){return Math.abs(x-58)<=2.2&&Math.abs(z)<=11;}
export const isPoisonRiverCollectorAt=isPoisonRiverTunnelAt;
export const POISON_RIVER_JUMP_PLATFORMS=Object.freeze([-5.4,-1.8,1.8,5.4].map((cross,i)=>{const p=poisonRiverChannelToLocal(cross,i%2?.7:-.7);return Object.freeze({id:"container-"+(i+1),x:p.x,z:p.z,top:0,halfWidth:1.3,halfDepth:1.3,crossingOrder:i+1});}));
export const POISON_RIVER_LOCAL_JUMP_PLATFORMS=POISON_RIVER_JUMP_PLATFORMS;
export function findPoisonRiverJumpPadAt(x,z,margin=.55){if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(margin)||margin<0)return -1;return POISON_RIVER_JUMP_PLATFORMS.findIndex(p=>Math.abs(x-p.x)<=Math.max(.05,p.halfWidth-margin)&&Math.abs(z-p.z)<=Math.max(.05,p.halfDepth-margin));}
export const POISON_RIVER_JUMP_LINKS=Object.freeze(Array.from({length:5},(_,i)=>{const start=poisonRiverChannelToLocal(-8.5,-1.0),end=poisonRiverChannelToLocal(8.5,1.0);const a=i===0?start:POISON_RIVER_JUMP_PLATFORMS[i-1],b=i===4?end:POISON_RIVER_JUMP_PLATFORMS[i];return Object.freeze([a,b]);}));
export function poisonRiverLocalToWorld(x,z){return{x,z};}
export function poisonRiverWorldToLocal(x,z){return{x,z};}
export function poisonRiverChannelToLocal(cross,along){const t=clamp((along+82)/164,0,1),p=riverCenter(t),f=riverFrame(t),tangentOffset=along-p.x;return{x:p.x+f.nx*cross-f.nz*tangentOffset,z:p.z+f.nz*cross+f.nx*tangentOffset};}
export function poisonRiverLocalToChannel(x,z){const p=projectToRiver(x,z);return{cross:p.cross,along:p.along};}
export function poisonRiverChannelToWorld(cross,along,tangentOffset=0){const t=clamp((along+82)/164,0,1),p=riverCenter(t),f=riverFrame(t),offset=along-p.x+tangentOffset;return{x:p.x+f.nx*cross-f.nz*offset,z:p.z+f.nz*cross+f.nx*offset};}
export function poisonRiverActorFootY(rootY,floorOffset=0){return Number(rootY)-(Number(floorOffset)||0);}
export function advancePoisonRiverExposure(elapsedSeconds,deltaSeconds){
 const previous=Math.max(0,Number(elapsedSeconds)||0),next=previous+Math.max(0,Number(deltaSeconds)||0);
 const previousSecond=Math.floor(previous+1e-9),second=Math.floor(next+1e-9),firstTick=Math.max(1,previousSecond+1),lastTick=Math.min(5,second);
 const damagePerSecond=[0,12,16,20,24,28];
 let damage=0;
 for(let tick=firstTick;tick<=lastTick;tick++)damage+=damagePerSecond[tick];
 const ticks=Math.max(0,lastTick-firstTick+1);
 return{elapsedSeconds:next,second,ticks,damage,dead:second>=5};
}
function mat(B,scene,name,color,rough=.88,metal=0,alpha=1){const m=new B.PBRMaterial(name,scene);m.albedoColor=B.Color3.FromHexString(color);m.roughness=rough;m.metallic=metal;m.alpha=alpha;if(alpha<1){m.transparencyMode=B.PBRMaterial.PBRMATERIAL_ALPHABLEND;m.backFaceCulling=false;}return m;}
function meshFrom(B,scene,name,positions,indices,material,uvs=null){const m=new B.Mesh(name,scene),vd=new B.VertexData();vd.positions=positions;vd.indices=indices;if(uvs)vd.uvs=uvs;vd.normals=[];B.VertexData.ComputeNormals(positions,indices,vd.normals);vd.applyToMesh(m,true);m.material=material;m.checkCollisions=true;m.isPickable=true;return m;}
function terrainMesh(B,scene,material){
 const n=160,span=176,step=span/(n-1),pos=[],uv=[],idx=[],colors=[];
 for(let iz=0;iz<n;iz++)for(let ix=0;ix<n;ix++){
  const x=-88+ix*step,z=-88+iz*step,y=terrainHeight(x,z),slope=samplePoisonRiverTerrainSlope(x,z,step);
  pos.push(x,y,z);uv.push(ix/(n-1)*14,iz/(n-1)*14);
  const rock=Math.max(smooth((y-3.1)/1.8)*.34,smooth((slope-.45)/.7)*.22);
  const grass=[.58,.76,.40],stone=[.82,.81,.76];
  colors.push(lerp(grass[0],stone[0],rock),lerp(grass[1],stone[1],rock),lerp(grass[2],stone[2],rock),1);
 }
 for(let iz=0;iz<n-1;iz++)for(let ix=0;ix<n-1;ix++){const a=iz*n+ix,b=a+1,c=a+n,d=c+1;idx.push(a,c,b,b,c,d);}
 const m=meshFrom(B,scene,"PR authored sculpted forest terrain",pos,idx,material,uv);
 m.setVerticesData(B.VertexBuffer.ColorKind,colors,true,4);material.useVertexColors=true;
 material.backFaceCulling=false;material.twoSidedLighting=true;material.emissiveColor=new B.Color3(.012,.016,.01);
 m.alwaysSelectAsActiveMesh=true;m.computeWorldMatrix(true);m.refreshBoundingInfo();
 m.metadata={worldForge:{kind:"mostly-flat-forest-floor-with-small-lab-rise-and-local-tunnel-berm",resolution:n,source:"latest-user-scenario-and-blueprint",doubleSided:true,vertexPaint:"natural-forest-soil-with-local-rockfall-accents"},receivesShadows:true};return m;
}
function addBox(B,scene,name,x,y,z,w,h,d,material,collide=true){const m=B.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);m.position.set(x,y,z);m.material=material;m.checkCollisions=collide;m.isPickable=true;return m;}
function addCylinder(B,scene,name,x,y,z,diameter,height,material,segments=16){const m=B.MeshBuilder.CreateCylinder(name,{diameter,height,tessellation:segments},scene);m.position.set(x,y,z);m.material=material;m.checkCollisions=true;return m;}
function addHollowTunnelTube(B,scene,name,cx,cy,cz,ax,az,length,outerRadius,innerRadius,material){
 // Arched road tunnel: open floor, vertical concrete sidewalls and a curved roof.
 const tx=-az,tz=ax,angleSteps=28,lengthSegments=Math.max(2,Math.ceil(length/1.25)),positions=[],indices=[],uvs=[];
 const stride=angleSteps+1,layerSize=(lengthSegments+1)*stride;
 for(const radius of [outerRadius,innerRadius]){
  for(let j=0;j<=lengthSegments;j++){
   const along=-length*.5+length*j/lengthSegments;
   for(let i=0;i<=angleSteps;i++){
    const angle=Math.PI*i/angleSteps;
    positions.push(cx+ax*along+tx*Math.cos(angle)*radius,cy+Math.sin(angle)*radius,cz+az*along+tz*Math.cos(angle)*radius);
    uvs.push(j/lengthSegments,i/angleSteps);
   }
  }
 }
 for(let layer=0;layer<2;layer++){
  const base=layer*layerSize;
  for(let j=0;j<lengthSegments;j++)for(let i=0;i<angleSteps;i++){
   const p=base+j*stride+i,q=p+stride;
   if(layer===0)indices.push(p,q,p+1,p+1,q,q+1);
   else indices.push(p,p+1,q,p+1,q+1,q);
  }
 }
 // Portal annuli join the outer and inner arch at both ends.
 const innerBase=layerSize;
 for(const j of [0,lengthSegments])for(let i=0;i<angleSteps;i++){
  const o=j*stride+i,oi=o+1,inn=innerBase+o,ini=inn+1;
  indices.push(o,inn,oi,oi,inn,ini);
 }
 const mesh=meshFrom(B,scene,name,positions,indices,material,uvs);
 mesh.checkCollisions=false;mesh.isPickable=false;mesh.material.backFaceCulling=false;
 mesh.metadata={worldForge:{kind:"arched-concrete-earth-berm-tunnel",innerRadius,outerRadius,length,openFloor:true,roof:"semicircular",sidewalls:true}};
 for(const side of [-1,1]){
  const wallX=cx+tx*side*(outerRadius+innerRadius)*.5;
  const wall=addBox(B,scene,name+" vertical concrete sidewall "+side,wallX,cy*.5,cz,outerRadius-innerRadius,cy,length,material);
  wall.checkCollisions=false;
 }
 return mesh;
}
function addNorthSouthCrossingRamp(B,scene,name,p,side,width,material,outerDistance=23,innerDistance=11){
 const half=width*.5,inner=innerDistance,segments=24,positions=[],indices=[],uvs=[];
 for(let i=0;i<=segments;i++){
  const t=i/segments,offset=side*(inner+(outerDistance-inner)*t),z=p.z+offset;
  const y=outerDistance>=50?terrainHeight(p.x,z):(t===0?0:lerp(0,terrainHeight(p.x,z),smooth((Math.abs(offset)-inner)/(outerDistance-inner))));
  for(const x of [p.x-half,p.x+half]){positions.push(x,y,z);uvs.push(t,x===p.x-half?0:1);}
  if(i<segments){const a=i*2,b=a+1,c=a+2,d=a+3;indices.push(a,c,b,b,c,d);}
 }
 const mesh=meshFrom(B,scene,name,positions,indices,material,uvs);mesh.checkCollisions=false;mesh.isPickable=false;mesh.material.backFaceCulling=false;mesh.metadata={worldForge:{kind:"north-south-crossing-ramp",side,width,innerHeight:0,outerDistance,walkHeightSource:"crossingSurface"}};return mesh;
}
function buildNeedleSprayGeometry(center,dx,dz,phase=0){
 const positions=[],indices=[],sx=-dz,sz=dx;
 for(let i=0;i<10;i++){
  const a=i/10*Math.PI*2+phase,spread=Math.cos(a),lift=Math.sin(a),len=.46+(i%3)*.12;
  const vx=dx*.72+sx*spread*.42,vz=dz*.72+sz*spread*.42,vy=-.12+lift*.32;
  const tip={x:center.x+vx*len,y:center.y+vy*len,z:center.z+vz*len};
  const wx=sx*.048+lift*.012,wy=.018,wz=sz*.048-spread*.012,b=positions.length/3;
  positions.push(center.x-wx,center.y-wy,center.z-wz,center.x+wx,center.y+wy,center.z+wz,tip.x,tip.y,tip.z);
  indices.push(b,b+1,b+2,b+2,b+1,b);
 }
 return{positions,indices};
}
function createTreeTemplates(B,scene,mats){
 // Authored trunks, boughs and dense needle sprays. No smooth sphere-tier canopy.
 const trunkGeo=buildSweepGeometry({points:[{x:0,y:0,z:0},{x:-.08,y:2.0,z:.03},{x:.04,y:4.6,z:-.04},{x:.16,y:7.4,z:0},{x:.12,y:8.8,z:-.02}],radius:.29,radialSegments:9,curveSegments:5,maxTriangles:1800});
 const trunk=meshFrom(B,scene,"PR WorldForge tree trunk",trunkGeo.positions,trunkGeo.indices,mats.bark);trunk.isVisible=false;trunk.checkCollisions=false;
 const woody=[],needles=[],needlesDark=[];
 for(let tier=0;tier<7;tier++){
  const h=1.05+tier*.91,rad=3.5-tier*.48;
  for(let branchIndex=0;branchIndex<6;branchIndex++){
   const a=branchIndex*Math.PI/3+tier*.31,dx=Math.cos(a),dz=Math.sin(a),dark=(tier+branchIndex)%3===0,target=dark?needlesDark:needles;
   const points=[{x:0,y:h,z:0},{x:dx*rad*.34,y:h+.18,z:dz*rad*.34},{x:dx*rad*.72,y:h-.08,z:dz*rad*.72},{x:dx*rad,y:h-.48,z:dz*rad}];
   const bough=buildSweepGeometry({points,radius:.105,radialSegments:5,curveSegments:3,maxTriangles:96});
   const branch=meshFrom(B,scene,"PR WorldForge authored conifer bough",bough.positions,bough.indices,dark?mats.foliageDark:mats.foliage);branch.checkCollisions=false;target.push(branch);
   for(const t of [.24,.48,.72]){
    const center={x:dx*rad*t,y:h+.16*t-.28*t*t,z:dz*rad*t},spray=buildNeedleSprayGeometry(center,dx,dz,a+t);
    const foliage=meshFrom(B,scene,"PR WorldForge dense pine needle spray",spray.positions,spray.indices,dark?mats.foliageDark:mats.foliage);foliage.checkCollisions=false;target.push(foliage);
   }
   if(branchIndex%2===0){const twig=buildSweepGeometry({points:[{x:dx*rad*.42,y:h+.02,z:dz*rad*.42},{x:dx*rad*.68-dz*.18,y:h+.12,z:dz*rad*.68+dx*.18},{x:dx*rad*.9-dz*.28,y:h-.2,z:dz*rad*.9+dx*.28}],radius:.046,radialSegments:4,curveSegments:2,maxTriangles:48});const twigMesh=meshFrom(B,scene,"PR WorldForge conifer secondary twig",twig.positions,twig.indices,dark?mats.foliageDark:mats.foliage);twigMesh.checkCollisions=false;target.push(twigMesh);}
   if(branchIndex%3===0){const wood=buildSweepGeometry({points:[{x:0,y:h-.12,z:0},{x:dx*rad*.48,y:h+.02,z:dz*rad*.48},{x:dx*rad*.78,y:h-.25,z:dz*rad*.78}],radius:.072,radialSegments:4,curveSegments:2,maxTriangles:48});const woodMesh=meshFrom(B,scene,"PR WorldForge conifer woody limb",wood.positions,wood.indices,mats.bark);woodMesh.checkCollisions=false;woody.push(woodMesh);}
  }
 }
 const all=[...woody,...needles,...needlesDark];for(const m of [trunk,...all])m.computeWorldMatrix(true);
 mats.foliage.backFaceCulling=false;mats.foliageDark.backFaceCulling=false;
 const branchMesh=B.Mesh.MergeMeshes(woody,true,true,undefined,false,true);branchMesh.name="PR WorldForge tree woody limbs";branchMesh.material=mats.bark;branchMesh.isVisible=false;branchMesh.checkCollisions=false;
 const leaves=B.Mesh.MergeMeshes(needles,true,true,undefined,false,true);leaves.name="PR WorldForge authored conifer bough mesh";leaves.material=mats.foliage;leaves.isVisible=false;leaves.checkCollisions=false;
 const leavesDark=B.Mesh.MergeMeshes(needlesDark,true,true,undefined,false,true);leavesDark.name="PR WorldForge authored dark conifer bough mesh";leavesDark.material=mats.foliageDark;leavesDark.isVisible=false;leavesDark.checkCollisions=false;
 return{trunk,branches:branchMesh,leaves,leavesDark};
}
function createGrassTemplate(B,scene,material){
 const positions=[],indices=[];
 for(let i=0;i<7;i++){const a=i/7*Math.PI*2,len=.34+(i%3)*.1,dx=Math.cos(a),dz=Math.sin(a),wx=-dz*.045,wz=dx*.045,b=positions.length/3;positions.push(-wx,0,-wz,wx,0,wz,dx*len*.36,.38+(i%3)*.09,dz*len*.36);indices.push(b,b+1,b+2,b+2,b+1,b);}
 const mesh=meshFrom(B,scene,"PR WorldForge authored summer grass tuft",positions,indices,material);mesh.checkCollisions=false;mesh.isPickable=false;material.backFaceCulling=false;return mesh;
}
function buildRiverBanks(B,scene,wetMaterial,gravelMaterial){
 const addStrip=(side,inner,outer,material,name)=>{const positions=[],indices=[],uvs=[],steps=240;for(let i=0;i<=steps;i++){const t=i/steps,p=riverCenter(t),f=riverFrame(t);for(const [j,cross] of [inner,outer].entries()){const x=p.x+f.nx*side*cross,z=p.z+f.nz*side*cross,ground=terrainHeight(x,z),y=j===0?-1.105:Math.max(-1.0,ground+.075);positions.push(x,y,z);uvs.push(t*22,j);if(i<steps){const a=i*2,b=a+1,c=a+2,d=a+3;indices.push(a,c,b,b,c,d);}}}const m=meshFrom(B,scene,name,positions,indices,material,uvs);m.checkCollisions=false;m.isPickable=false;m.material.backFaceCulling=false;m.metadata={worldForge:{kind:"layered-river-bank-spline",side,inner,outer,samples:steps}};};
 for(const side of [-1,1]){addStrip(side,5.0,7.7,wetMaterial,"PR wet silt riverbank "+side);addStrip(side,7.7,10.8,gravelMaterial,"PR gravel shelf riverbank "+side);}
}
function buildWater(B,scene,waterMat){
 const pos=[],idx=[],uv=[],steps=240;
 for(let i=0;i<=steps;i++){const t=i/steps,p=riverCenter(t),f=riverFrame(t);for(const side of [-1,1]){pos.push(p.x+f.nx*side*5.1,-1.15+Math.sin(t*30)*.045,p.z+f.nz*side*5.1);uv.push(side*.5+.5,t*18);if(i<steps){const a=i*2,b=a+1,c=a+2,d=a+3;idx.push(a,c,b,b,c,d);}}}
 const m=meshFrom(B,scene,"PR winding toxic yellow river surface",pos,idx,waterMat,uv);m.checkCollisions=false;m.isPickable=false;m.metadata={worldForge:{kind:"spline-ribbon-water",centerlineSamples:steps,width:10}};return m;
}
function addTrail(B,scene,name,start,control,end,material){
 const steps=72,pos=[],idx=[],uv=[];
 for(let i=0;i<=steps;i++){const t=i/steps,u=1-t;
  const x=u*u*start[0]+2*u*t*control[0]+t*t*end[0],z=u*u*start[1]+2*u*t*control[1]+t*t*end[1];
  const dx=2*u*(control[0]-start[0])+2*t*(end[0]-control[0]),dz=2*u*(control[1]-start[1])+2*t*(end[1]-control[1]),len=Math.hypot(dx,dz)||1,nx=-dz/len,nz=dx/len;
  for(const side of [-1,1]){const px=x+nx*side*1.55,pz=z+nz*side*1.55;pos.push(px,terrainHeight(px,pz)+.055,pz);uv.push(side*.5+.5,t*12);if(i<steps){const a=i*2,b=a+1,c=a+2,d=a+3;idx.push(a,c,b,b,c,d);}}
 }
 const trail=meshFrom(B,scene,name,pos,idx,material,uv);trail.checkCollisions=false;trail.isPickable=false;trail.material.backFaceCulling=false;trail.metadata={worldForge:{kind:"packed-earth-curved-trail",width:3.1,samples:steps}};return trail;
}
function addTacticalVehicle(B,scene,name,x,y,z,kind,mats){
 const van=kind==="van",pickup=kind==="pickup",length=van?6.4:pickup?5.6:4.7,width=van?2.45:pickup?2.25:2.05;
 const bodyH=van?1.55:pickup?1.25:1.05,bodyMat=kind==="police"?mats.police:kind==="pickup"?mats.rust:mats.vehicle;
 // Lower chassis, raised cab, hood and rear body form a readable vehicle silhouette.
 addBox(B,scene,name+" lower chassis",x,y+.72,z,width,bodyH,length,bodyMat);
 const cabLen=van?3.25:pickup?2.25:2.65,cabZ=z+(van?-.05:pickup?-.2:-.05);
 addBox(B,scene,name+" cabin shell",x,y+1.62,cabZ,width*.88,1.18,cabLen,bodyMat);
 addBox(B,scene,name+" front bonnet",x,y+1.05,z+length*.34,width*.94,.55,length*.24,bodyMat);
 if(pickup){addBox(B,scene,name+" open cargo bed",x,y+1.05,z-length*.34,width*.82,.18,length*.28,mats.steel);for(const side of [-1,1])addBox(B,scene,name+" cargo bed rail "+side,x+side*width*.42,y+1.38,z-length*.34,.12,.62,length*.31,bodyMat);}
 if(!van&&!pickup)addBox(B,scene,name+" rear trunk",x,y+1.02,z-length*.36,width*.9,.5,length*.2,bodyMat);
 // Windscreen, rear glass and side windows are separate dark glazed panels.
 addBox(B,scene,name+" front windscreen",x,y+1.83,z+cabLen*.42,width*.78,.72,.10,mats.glass);
 addBox(B,scene,name+" rear window",x,y+1.83,z-cabLen*.42,width*.76,.64,.10,mats.glass);
 for(const side of [-1,1])for(let w=0;w<(van?3:2);w++)addBox(B,scene,name+" side glazing "+side+" "+w,x+side*(width*.445),y+1.83,z+(w-(van?1:0))*cabLen/(van?3:2),.09,.66,van?1.0:1.05,mats.glass);
 // Four rubber tyres with inset hubs, bumpers, lamps and a front grille.
 for(const side of [-1,1])for(const end of [-1,1]){
  const wheel=addCylinder(B,scene,name+" rubber wheel "+side+" "+end,x+side*(width*.51),y+.53,z+end*length*.31,.9,.28,mats.wheel,18);wheel.rotation.z=Math.PI/2;
  const hub=addCylinder(B,scene,name+" wheel hub "+side+" "+end,x+side*(width*.51+.02*Math.sign(side)),y+.53,z+end*length*.31,.38,.30,mats.steel,16);hub.rotation.z=Math.PI/2;
 }
 addBox(B,scene,name+" front bumper",x,y+.48,z+length*.51,width*1.04,.28,.22,mats.steel);
 addBox(B,scene,name+" rear bumper",x,y+.48,z-length*.51,width*1.04,.28,.22,mats.steel);
 addBox(B,scene,name+" radiator grille",x,y+1.0,z+length*.505,width*.48,.42,.06,mats.steel);
 for(const side of [-1,1])addBox(B,scene,name+" headlamp "+side,x+side*width*.34,y+1.12,z+length*.51,.34,.26,.08,mats.lamp,false);
 if(kind==="police"||van){
  addBox(B,scene,name+" roof lightbar base",x,y+2.28,z,.95,.12,.32,mats.steel,false);
  addBox(B,scene,name+" red emergency beacon",x-.34,y+2.39,z,.32,.16,.28,mats.rust,false);
  addBox(B,scene,name+" blue emergency beacon",x+.34,y+2.39,z,.32,.16,.28,mats.lab,false);
 }
 return {x,y,z,length,width,kind};
}
function addOperationBoard(B,scene,x,y,z,mats){
 const tex=new B.DynamicTexture("PR CT operation map board texture",{width:512,height:320},scene,false),ctx=tex.getContext();
 ctx.fillStyle="#253c37";ctx.fillRect(0,0,512,320);ctx.strokeStyle="#91a98b";ctx.lineWidth=3;
 for(let i=0;i<9;i++){ctx.beginPath();ctx.moveTo(30+i*56,18);ctx.lineTo(12+i*54,300);ctx.stroke();}
 ctx.strokeStyle="#d8c79a";ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(54,268);ctx.bezierCurveTo(160,230,220,90,456,55);ctx.stroke();
 ctx.strokeStyle="#d44e3c";ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(90,70);ctx.lineTo(220,160);ctx.lineTo(400,230);ctx.stroke();
 ctx.fillStyle="#f2e6c8";ctx.font="bold 28px sans-serif";ctx.fillText("OPERATION / POISON RIVER",20,34);
 ctx.fillStyle="#f0d04c";ctx.beginPath();ctx.arc(220,160,13,0,Math.PI*2);ctx.fill();
 tex.update(false);
 const boardMat=new B.StandardMaterial("PR CT operation map board material",scene);boardMat.diffuseTexture=tex;boardMat.emissiveTexture=tex;boardMat.specularColor=new B.Color3(.04,.04,.04);
 addBox(B,scene,"PR CT operation map board frame",x,y+2.0,z,3.5,2.25,.2,mats.steel);
 const panel=addBox(B,scene,"PR CT operation map board display",x,y+2.0,z+.12,3.22,1.98,.04,mats.paper);panel.material=boardMat;
 for(const side of [-1,1])addBox(B,scene,"PR CT map board leg "+side,x+side*1.35,y+.92,z,.16,1.9,.16,mats.steel);
}
function addFieldRifle(B,scene,name,x,y,z,mats){
 addBox(B,scene,name+" receiver",x,y,z,.22,.22,1.0,mats.steel);
 addBox(B,scene,name+" barrel",x,y+.02,z+.72,.09,.09,.9,mats.wheel);
 addBox(B,scene,name+" stock",x,y,z-.72,.18,.2,.52,mats.rust);
 addBox(B,scene,name+" magazine",x,y-.24,z+.05,.18,.42,.28,mats.steel);
 addBox(B,scene,name+" handguard",x,y+.08,z+.42,.25,.2,.62,mats.vehicle);
}
function addTFieldBody(B,scene,x,y,z,mats){
 addBox(B,scene,"PR T base abandoned tactical body torso",x,y+.62,z,.62,.9,.3,mats.rust);
 const head=B.MeshBuilder.CreateSphere("PR T base abandoned tactical helmeted head",{segments:10,diameter:.34},scene);head.position.set(x,y+1.22,z+.04);head.material=mats.steel;
 for(const side of [-1,1]){
  const arm=addCylinder(B,scene,"PR T base body arm "+side,x+side*.42,y+.72,z,.18,.82,mats.rust,10);arm.rotation.z=side*.75;
  const leg=addCylinder(B,scene,"PR T base body leg "+side,x+side*.17,y+.16,z-.1,.2,.72,mats.vehicle,10);leg.rotation.z=side*.28;
 }
}
function addPerimeterFence(B,scene,mats){
 const half=86,lines=[],barbs=[],gate={from:-78,to:-63},add=(arr,a,b)=>arr.push([new B.Vector3(...a),new B.Vector3(...b)]);
 const sides=[{name:"north",axis:"x"},{name:"south",axis:"x"},{name:"west",axis:"z"},{name:"east",axis:"z"}];
 for(const side of sides){
  const point=t=>side.axis==="x"?[t,side.name==="north"?half:-half]:[side.name==="west"?-half:half,t];
  for(const y of [.22,.62,1.02,1.42,1.82])for(let t=-half;t<half;t+=.5){const p=point(t),q=point(t+.5),skip=side.name==="south"&&(t+.25>gate.from&&t+.25<gate.to);if(!skip)add(lines,[p[0],y,p[1]],[q[0],y,q[1]]);}
  for(let t=-half;t<half;t+=.55){const p=point(t),q=point(t+.55),skip=side.name==="south"&&(t+.275>gate.from&&t+.275<gate.to);if(!skip){add(lines,[p[0],.22,p[1]],[q[0],1.82,q[1]]);add(lines,[p[0],1.82,p[1]],[q[0],.22,q[1]]);}}
  for(let t=-half;t<=half;t+=4){const p=point(t);if(side.name==="south"&&t>gate.from&&t<gate.to)continue;addCylinder(B,scene,"PR perimeter fence steel post "+side.name+" "+t,p[0],1.05,p[1],.16,2.1,mats.fence,8);}
  for(let t=-half;t<half;t+=.8){const p=point(t),q=point(t+.8);add(barbs,[p[0],2.18,p[1]],[q[0],2.28,q[1]]);add(barbs,[p[0],2.28,p[1]],[q[0],2.18,q[1]]);if(Math.round((t+half)*10)%8===0){add(barbs,[p[0]-.18,2.28,p[1]],[p[0]+.18,2.48,p[1]]);add(barbs,[p[0]+.18,2.28,p[1]],[p[0]-.18,2.48,p[1]]);}}
 }
 const net=B.MeshBuilder.CreateLineSystem("PR full perimeter galvanized chain-link mesh",{lines},scene);net.color=new B.Color3(.38,.43,.45);net.alpha=.9;net.isPickable=false;net.checkCollisions=false;
 const wire=B.MeshBuilder.CreateLineSystem("PR perimeter continuous barbed wire",{lines:barbs},scene);wire.color=new B.Color3(.58,.61,.6);wire.isPickable=false;wire.checkCollisions=false;
 for(const h of [-1,1]){const leaf=addBox(B,scene,"PR breached south perimeter gate leaf "+h,h<0?-77:-64,.95,-86,7.5,1.9,.12,mats.fence,false);leaf.rotation.y=h*.58;}
 addBox(B,scene,"PR perimeter restricted-area sign",78,1.45,86,3.2,1,.12,mats.yellow,false);
 return{continuousSides:4,chainLink:true,barbedWire:true,gateOpeningWidth:15,postCount:scene.meshes.filter(m=>m.name.startsWith("PR perimeter fence steel post")).length};
}
function addChemicalYard(B,scene,mats){
 const colors=[mats.lab,mats.yellow,mats.glass,mats.rust,mats.equipment,mats.lab],points=[[20,-57],[26,-58],[33,-58],[41,-57],[48,-54],[53,-49]];
 points.forEach(([x,z],i)=>{const y=terrainHeight(x,z),tank=addCylinder(B,scene,"PR A laboratory chemical storage tank "+(i+1),x,y+1.05,z,1.65,2.1,colors[i],18);tank.metadata={worldForge:{kind:"sealed-color-coded-chemical-tank"}};addCylinder(B,scene,"PR A chemical tank lid "+i,x,y+2.15,z,.48,.16,mats.steel,12);});
 addTacticalVehicle(B,scene,"PR A chemical barrel transport van",53,terrainHeight(53,-61),-61,"van",mats);
 for(let i=0;i<4;i++){const x=50+(i%2)*2,z=-64+Math.floor(i/2)*1.8,y=terrainHeight(x,z);addCylinder(B,scene,"PR A loaded chemical transport drum "+i,x,y+.62,z,.82,1.24,i%2?mats.yellow:mats.lab,16);}
}
function addHackerCompound(B,scene,mats){
 const x=-18,z=54,y=terrainHeight(x,z);addTacticalVehicle(B,scene,"PR B hacker network service van",x,y,z,"van",mats);
 const mast=addCylinder(B,scene,"PR B hacker van antenna mast",x+.7,y+3,z-.6,.075,3.4,mats.steel,10);mast.rotation.z=.08;
 addCylinder(B,scene,"PR B satellite uplink dish",x-.72,y+2.8,z-.55,1.1,.12,mats.glass,20);
 for(let i=0;i<3;i++)addBox(B,scene,"PR B external network equipment case "+i,-8+i*1.4,y+.55,57,.9,1,.8,mats.server);
}
function addTerroristArrivalStory(B,scene,mats){
 const gy=terrainHeight(-70,-86),pole=addCylinder(B,scene,"PR T breached barrier impact pole",-70,gy+1.4,-86,.18,2.8,mats.steel,10);pole.rotation.z=.48;
 addBox(B,scene,"PR T broken barrier arm",-72,gy+1.15,-85,.22,.2,5.8,mats.rust).rotation.z=.14;
 for(let i=0;i<8;i++){const x=-65+(i%4)*2.5,z=-75+Math.floor(i/4)*3.4,y=terrainHeight(x,z),rock=B.MeshBuilder.CreateIcoSphere("PR T localized rockfall boulder "+i,{radius:1,subdivisions:1},scene);rock.position.set(x,y+.48,z);rock.scaling.set(.9+(i%3)*.45,.55+(i%2)*.35,.75+(i%4)*.22);rock.material=mats.rock;rock.checkCollisions=true;}
 [[-84,-72],[-81,-67],[-75,-76],[-70,-66],[-61,-80],[-58,-74],[-76,-61]].forEach(([x,z],i)=>{const p=addBox(B,scene,"PR T scattered handwritten operation paper "+i,x,terrainHeight(x,z)+.035,z,.82,.025,.56,mats.paper,false);p.rotation.y=i%2?-.5:.34;});
 const smoke=mat(B,scene,"PR T pickup lingering smoke material","#6d7473",.98,0,.22);
 for(let i=0;i<4;i++){const puff=B.MeshBuilder.CreateSphere("PR T damaged pickup lingering smoke "+i,{segments:8,diameter:1.2+i*.32},scene);puff.position.set(-68+i*.35,terrainHeight(-68,-72)+2.7+i*.8,-70);puff.material=smoke;puff.isPickable=false;puff.checkCollisions=false;}
 addBox(B,scene,"PR T briefing map on bomb table",-79,terrainHeight(-79,-82)+1.31,-82,.92,.025,.64,mats.paper,false);
}
function addBuilding(B,scene,prefix,cx,cz,base,kind,mats){
 const lab=kind==="lab",w=lab?25:23,d=lab?19:18,h=lab?9:7;
 addBox(B,scene,prefix+" reinforced foundation",cx,base+.25,cz,w+1,.5,d+1,mats.concrete);
 // authored wall bays and recessed glazing, split into readable architectural modules
 for(const side of [-1,1]){const wallMat=lab?mats.labWall:mats.serverWall,frontZ=cz+side*d/2;addBox(B,scene,prefix+" long wall left bay "+side,cx-w*.31,base+h/2,frontZ,w*.38,h,.55,wallMat);addBox(B,scene,prefix+" long wall right bay "+side,cx+w*.31,base+h/2,frontZ,w*.38,h,.55,wallMat);addBox(B,scene,prefix+" door lintel "+side,cx,base+2.35,frontZ,2.8,.55,.55,wallMat);for(const xoff of [-1.38,1.38])addBox(B,scene,prefix+" door jamb "+side,cx+xoff,base+1.2,frontZ, .22,2.4,.65,mats.steel);for(let i=0;i<5;i++){const wx=cx-w*.4+i*w*.2;addBox(B,scene,prefix+" window mullion "+side+" "+i,wx,base+h*.57,cz+side*(d/2+.3),.12,2.4,.12,mats.steel);addBox(B,scene,prefix+" glazed panel "+side+" "+i,wx,base+h*.57,cz+side*(d/2+.38),2.6,2.2,.08,mats.glass);}}
 for(const side of [-1,1])addBox(B,scene,prefix+" end wall "+side,cx+side*w/2,base+h/2,cz,.55,h,d,lab?mats.labWall:mats.serverWall);
 for(const side of [-1,1])for(const hinge of [-1,1]){const door=addBox(B,scene,prefix+" open access door "+side+" "+hinge,cx+hinge*.92,base+1.15,cz+side*(d/2+.35),1.75,2.2,.16,mats.steel);door.rotation.y=hinge*side*.55;}
 addBox(B,scene,prefix+" reinforced industrial roof deck",cx,base+h+.22,cz,w+1,.44,d+1,mats.roof);
 for(let i=0;i<4;i++){const x=cx-w*.32+i*w*.21;addBox(B,scene,prefix+" rooftop ventilation housing "+i,x,base+h+.78,cz-d*.18,2.35,.72,1.55,mats.steel);addBox(B,scene,prefix+" rooftop louver grille "+i,x,base+h+.8,cz-d*.18,1.72,.38,1.62,mats.concrete);}
 for(const side of [-1,1]){addBox(B,scene,prefix+" roof perimeter parapet "+side,cx,base+h+.58,cz+side*(d/2),w+1,.34,.42,mats.concrete);addBox(B,scene,prefix+" exterior service conduit "+side,cx+side*(w/2+.42),base+2.0,cz,.18,.18,d*.72,mats.steel);}
 // interior floor, ceiling, partitioned rooms, equipment rows and service runs
 addBox(B,scene,prefix+" interior floor",cx,base+.55,cz,w-1,.18,d-1,mats.interior);
 addBox(B,scene,prefix+" interior ceiling",cx,base+h-.4,cz,w-1,.12,d-1,mats.ceiling);
 for(let i=0;i<4;i++){const x=cx-w*.36+i*w*.24;addBox(B,scene,prefix+" interior partition "+i,x,base+2.3,cz,.16,3.4,d-2,mats.partition);}
 for(let i=0;i<6;i++){
  const x=cx-w*.38+i*w*.15,z=cz+(i%2?3:-3);
  if(lab){
   addBox(B,scene,prefix+" stainless laboratory worktop "+i,x,base+1.42,z,2.45,.16,1.34,mats.steel);
   for(const side of [-1,1])for(const end of [-1,1])addBox(B,scene,prefix+" laboratory bench leg "+i+" "+side+" "+end,x+side*1.02,base+.86,z+end*.52,.12,1.05,.12,mats.steel);
   addBox(B,scene,prefix+" laboratory instrument console "+i,x+.48,base+1.86,z,.76,.68,.62,mats.equipment);
   for(let vial=0;vial<3;vial++){const glassware=B.MeshBuilder.CreateCylinder(prefix+" reagent vessel "+i+" "+vial,{diameter:.22,height:.62,tessellation:12},scene);glassware.position.set(x-.72+vial*.34,base+1.82,z+.18);glassware.material=mats.glass;glassware.checkCollisions=false;const neck=B.MeshBuilder.CreateCylinder(prefix+" reagent neck "+i+" "+vial,{diameter:.09,height:.22,tessellation:10},scene);neck.position.set(x-.72+vial*.34,base+2.23,z+.18);neck.material=mats.glass;neck.checkCollisions=false;}
  }else{
   addBox(B,scene,prefix+" server rack cabinet frame "+i,x,base+2.18,z,1.48,3.35,.96,mats.server);
   addBox(B,scene,prefix+" server rack front bezel "+i,x,base+2.18,z+.51,1.3,3.08,.08,mats.steel);
   for(let level=0;level<6;level++){const yy=base+.88+level*.49;addBox(B,scene,prefix+" server rack equipment tray "+i+" "+level,x,yy,z+.57,1.16,.34,.12,mats.interior);for(let led=0;led<4;led++){const lamp=addBox(B,scene,prefix+" server rack status light "+i+" "+level+" "+led,x-.45+led*.3,yy,z+.65,.075,.075,.035,led%2?mats.lab:mats.lamp,false);lamp.checkCollisions=false;}}
   for(let cable=0;cable<2;cable++){const pipe=B.MeshBuilder.CreateCylinder(prefix+" server rack cable conduit "+i+" "+cable,{diameter:.065,height:3.05,tessellation:8},scene);pipe.position.set(x+(cable?-.58:.58),base+2.15,z-.53);pipe.rotation.z=Math.PI/2;pipe.material=mats.steel;pipe.checkCollisions=false;}
  }
 }
 for(let i=0;i<10;i++){const x=cx-w*.42+(i%5)*w*.21,z=cz+(i<5?-d*.25:d*.25);addBox(B,scene,prefix+" ceiling light "+i,x,base+h-.62,z,1.4,.08,.24,mats.lamp,false);}
 for(let i=0;i<3;i++)addBox(B,scene,prefix+" external ventilation "+i,cx-w*.25+i*w*.25,base+h+.75,cz-d*.58,2.0,.8,1.2,mats.steel);
}
export function auditPoisonRiverGeometry(scene){
 const names=scene.meshes.map(m=>m.name);
 const terrainMesh=scene.getMeshByName("PR authored sculpted forest terrain");
 const terrain={visible:!!terrainMesh&&terrainMesh.isVisible&&terrainMesh.isEnabled()&&terrainMesh.getTotalVertices()>=16000,vertexCount:terrainMesh?.getTotalVertices?.()||0,uvCount:terrainMesh?.getVerticesData?.("uv")?.length||0,textured:!!terrainMesh?.material?.albedoTexture,backFaceCulling:terrainMesh?.material?.backFaceCulling??null};terrain.visible=terrain.visible&&terrain.uvCount>=terrain.vertexCount*2&&terrain.textured;
 const waterMesh=scene.meshes.find(m=>m.name==="PR winding toxic yellow river surface");
 const waterColor=waterMesh?.material?.albedoColor;
 const water={toxicYellow:!!waterColor&&waterColor.r>waterColor.b*1.8&&waterColor.g>waterColor.b*1.8&&waterColor.r>waterColor.g*.98,
  uvCount:waterMesh?.getVerticesData?.("uv")?.length||0,textured:!!waterMesh?.material?.albedoTexture,
  color:waterColor?[Number(waterColor.r.toFixed(3)),Number(waterColor.g.toFixed(3)),Number(waterColor.b.toFixed(3))]:null,reflectionReady:!!waterMesh?.material?.reflectionTexture,reflectionType:waterMesh?.material?.reflectionTexture?.getClassName?.()||null};water.textured=water.textured&&water.uvCount>=waterMesh.getTotalVertices()*2;
 const skyMesh=scene.getMeshByName("PR overcast sky");
 const skyTexture=skyMesh?.material?.emissiveTexture?.name||null;
 const clear=scene.clearColor;
 const cityV3Atmosphere=!!skyMesh&&skyTexture==="PR overcast equirectangular atmosphere"&&!!skyMesh.material?.diffuseTexture&&skyMesh.infiniteDistance&&skyMesh.alwaysSelectAsActiveMesh&&skyMesh.material.disableLighting===true&&skyMesh.material.fogEnabled===false&&skyMesh.material.disableDepthWrite===true;
 const sky={passed:cityV3Atmosphere,cityV3Atmosphere,texture:skyTexture,clearColor:clear?[Number(clear.r.toFixed(3)),Number(clear.g.toFixed(3)),Number(clear.b.toFixed(3))]:null};
 const boughMesh=scene.getMeshByName("PR WorldForge authored conifer bough mesh");
 const forest={modeler:"WorldForge",treeCount:scene.metadata?.poisonRiverTreeCount||0,treeStyle:scene.metadata?.poisonRiverForestStyle||null,boughGeometry:!!boughMesh,boughInstanceCount:boughMesh?.thinInstanceCount||0};
 forest.shrubCount=scene.metadata?.poisonRiverShrubCount||0;forest.grassCount=scene.metadata?.poisonRiverGrassCount||0;forest.passed=forest.treeCount===POISON_RIVER_SPEC.forestTreeCount&&forest.treeStyle==="layered-conifer-boughs"&&forest.shrubCount>=60&&forest.grassCount>=1800&&!!boughMesh&&boughMesh.isVisible&&forest.boughInstanceCount===forest.treeCount;
 const errors=[];
 if(!terrain.visible)errors.push("authored terrain surface is not visible, textured or UV-mapped");
 if(!water.toxicYellow||!water.textured||!water.reflectionReady)errors.push("river material is missing toxic yellow color, mapped flow texture or live reflections");
 if(!sky.cityV3Atmosphere)errors.push("City V3 equirectangular sky is not active");
 if(!forest.passed)errors.push("WorldForge layered conifer forest is not active");
 return{valid:errors.length===0,meshCount:names.filter(n=>n.startsWith("PR ")).length,terrain,water,sky,forest,errors};
}

export function validatePoisonRiverLayout(scene){const a=auditPoisonRiverGeometry(scene);if(!a.valid)throw new Error("WorldForge Poison River geometry audit failed: "+JSON.stringify({errors:a.errors,water:a.water,sky:a.sky,forest:a.forest}));return{...a,layoutVersion:38,blueprintNative:true};}

/**
 * Iteration 1/10 terrain profile transcribed from logs/IMG_20261205_193101.jpg.
 * The drawing defines X as width, Y as length and Z as height; the mountain spine crosses west-east through the three level-zero passages.
 * between two parallel ridges. It is not a left/right half-map ramp.
 */
export function samplePoisonRiverTerrainIterationHeight(x,z){return terrainHeight(x,z);}
export function samplePoisonRiverTerrainIterationSlope(x,z,step=.5){
 const h=Math.max(.1,Math.min(2,Number(step)||.5));
 return Math.hypot((samplePoisonRiverTerrainIterationHeight(x+h,z)-samplePoisonRiverTerrainIterationHeight(x-h,z))/(2*h),(samplePoisonRiverTerrainIterationHeight(x,z+h)-samplePoisonRiverTerrainIterationHeight(x,z-h))/(2*h));
}
export function buildPoisonRiverTerrainIteration(B,scene,mobile=false,blueprintInfo={}){
 const start=scene.meshes.length,n=192,step=176/(n-1),positions=[],indices=[],uv=[],colors=[];
 const soil=mat(B,scene,"PR iteration 01 forest floor terrain","#66734b",.98);soil.backFaceCulling=false;soil.twoSidedLighting=true;soil.useVertexColors=true;
 for(let iz=0;iz<n;iz++)for(let ix=0;ix<n;ix++){
  const x=-88+ix*step,z=-88+iz*step,y=samplePoisonRiverTerrainIterationHeight(x,z),slope=samplePoisonRiverTerrainIterationSlope(x,z,step);
  positions.push(x,y,z);uv.push(ix/(n-1)*12,iz/(n-1)*12);
  const rock=Math.max(smooth((y-3.2)/1.8)*.3,smooth((slope-.48)/.65)*.18);
  const grass=[.34,.43,.22],stone=[.39,.38,.34];
  colors.push(lerp(grass[0],stone[0],rock),lerp(grass[1],stone[1],rock),lerp(grass[2],stone[2],rock),1);
 }
 for(let iz=0;iz<n-1;iz++)for(let ix=0;ix<n-1;ix++){const a=iz*n+ix,b=a+1,c=a+n,d=c+1;indices.push(a,c,b,b,c,d);}
 const ground=meshFrom(B,scene,"PR ITERATION 01 mostly-flat forest floor",positions,indices,soil,uv);
 ground.setVerticesData(B.VertexBuffer.ColorKind,colors,true,4);
 ground.metadata={worldForge:{kind:"blueprint-x-width-y-length-z-height-forest-floor",resolution:n,planningWidthMeters:176,terrainStyle:"mostly-flat-forest-with-local-lab-rise-and-tunnel-berm",riverAxis:"east-west",riverSurface:false,source:"latest-user-brief-and-logs/IMG_20261206_133022.jpg",crossingHeights:{bridge:0,mid:0,tunnel:0},largeMountains:false,visibleSoilVertexColors:true}};
 const mats={bark:mat(B,scene,"PR iteration pine bark","#49382b"),foliage:mat(B,scene,"PR iteration summer pine","#4f783d"),foliageDark:mat(B,scene,"PR iteration dark pine","#315c32")};
 const templates=createTreeTemplates(B,scene,mats);
 let state=0x71a4c39;const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 const matrices=[];let count=0;
 for(let i=0;i<18000&&count<260;i++){
  const x=-84+rand()*168,z=-84+rand()*168,y=samplePoisonRiverTerrainIterationHeight(x,z);
  if(samplePoisonRiverTerrainIterationSlope(x,z)>1.15||y>45)continue;
  if(Math.abs(x-riverCenter(clamp((z+82)/164,0,1)).x)<13)continue;
  const scale=.78+rand()*.62,q=B.Quaternion.RotationYawPitchRoll(rand()*Math.PI*2,0,0),p=new B.Vector3(x,y,z),v=new B.Vector3(scale,scale,scale);
  matrices.push(...B.Matrix.Compose(v,q,p).m);count++;
 }
 const matrix=new Float32Array(matrices);
 for(const mesh of [templates.trunk,templates.branches,templates.leaves,templates.leavesDark]){mesh.thinInstanceSetBuffer("matrix",matrix,16,true);mesh.isVisible=true;mesh.metadata={worldForge:{kind:"instanced-authored-conifer",count}};}
 scene.clearColor=new B.Color4(.48,.62,.72,1);scene.fogEnabled=true;scene.fogMode=B.Scene.FOGMODE_EXP2;scene.fogDensity=mobile?.00022:.00015;scene.fogColor=new B.Color3(.55,.66,.69);
 scene.metadata=scene.metadata||{};
 scene.metadata.poisonRiverTerrainIteration={iteration:2,planningWidthMeters:176,terrainStyle:"mostly-flat-forest-with-small-local-berm",riverAxis:"east-west",crossingHeights:{bridge:0,mid:0,tunnel:0},largeMountains:false,riverSurface:false,trees:count,terrainResolution:n,blueprintSource:"logs/IMG_20261206_133022.jpg",blueprintReferenceCount:blueprintInfo.referenceCount||1};
 return{valid:count>=180,mapId:"poison-river-terrain-iteration-02",iteration:2,meshCount:scene.meshes.length-start,terrain:{resolution:n,vertexCount:positions.length/3,style:"mostly-flat-forest-floor",peakHeight:Math.max(...positions.filter((_,i)=>i%3===1))},forest:{trees:count},river:{axis:"east-west",surface:false},crossings:{bridge:0,mid:0,tunnel:0},blueprint:{source:"logs/IMG_20261206_133022.jpg",referenceCount:blueprintInfo.referenceCount||1},objectives:false};
}

export function buildPoisonRiverMap(B,scene,mobile=false,shadowGen=null,dimensions={}){
 const start=scene.meshes.length;
 const mapWidth=clamp(Number(dimensions.width)||1000,500,1500),mapLength=clamp(Number(dimensions.length)||2000,1000,3000);activeTerrain={laboratoryRise:clamp(Number(dimensions.laboratoryRise)||2.5,1,3.5),tunnelBerm:clamp(Number(dimensions.tunnelBerm)||4.2,2,5.5)};
 const soilTexture=new B.DynamicTexture("PR authored forest soil texture",{width:512,height:512},scene,false);{
 const ctx=soilTexture.getContext(),img=ctx.createImageData(512,512);let s=0x3a91f2;for(let i=0;i<img.data.length;i+=4){s=(Math.imul(s,1664525)+1013904223)>>>0;const n=(s>>>24)/255,v=clamp(.48+n*.28,0,1);img.data[i]=Math.round(65+v*34);img.data[i+1]=Math.round(61+v*29);img.data[i+2]=Math.round(51+v*26);img.data[i+3]=255;}ctx.putImageData(img,0,0);soilTexture.update(false);soilTexture.wrapU=soilTexture.wrapV=B.Texture.WRAP_ADDRESSMODE;soilTexture.uScale=soilTexture.vScale=14;
}
 const waterTexture=new B.DynamicTexture("PR toxic yellow water texture",{width:512,height:512},scene,false);{
 const ctx=waterTexture.getContext();ctx.fillStyle="#625a22";ctx.fillRect(0,0,512,512);
 const base=ctx.createLinearGradient(0,0,512,512);base.addColorStop(0,"#8b812b");base.addColorStop(.34,"#d5c94a");base.addColorStop(.68,"#a9a13a");base.addColorStop(1,"#665e24");ctx.fillStyle=base;ctx.fillRect(0,0,512,512);
 for(let i=0;i<320;i++){const y=(i*37)%512;ctx.strokeStyle=i%4===0?"rgba(255,244,125,.55)":i%4===1?"rgba(219,213,88,.36)":"rgba(42,36,9,.32)";ctx.lineWidth=i%9===0?4:i%3===0?2:1;ctx.beginPath();ctx.moveTo(0,y);for(let x=0;x<=512;x+=12)ctx.lineTo(x,y+Math.sin(x*.019+i*.73)*3.5+Math.sin(x*.047+i)*1.2);ctx.stroke();}
 for(let i=0;i<230;i++){const x=(i*97)%512,y=(i*53)%512;ctx.fillStyle=i%3===0?"rgba(255,248,135,.22)":i%3===1?"rgba(226,211,83,.16)":"rgba(42,36,9,.18)";ctx.beginPath();ctx.ellipse(x,y,6+(i%11)*2,2+(i%5),-.08,0,Math.PI*2);ctx.fill();}
 waterTexture.update(false);waterTexture.wrapU=waterTexture.wrapV=B.Texture.WRAP_ADDRESSMODE;waterTexture.uScale=2.4;waterTexture.vScale=18;
}
 const mats={
 terrain:mat(B,scene,"PR summer forest grass and soil","#526a3f"),water:mat(B,scene,"PR toxic yellow water","#d7c83e",.26,.05,1),grass:mat(B,scene,"PR sunlit summer grass blades","#83a84f",.98),wetBank:mat(B,scene,"PR wet dark river silt","#3d4935",.96),gravelBank:mat(B,scene,"PR river gravel shelf","#82765b",.94),
 bark:mat(B,scene,"PR bark","#49382b"),foliage:mat(B,scene,"PR summer pine foliage","#4b7b3d"),foliageDark:mat(B,scene,"PR deep pine foliage","#2d5c31"),rock:mat(B,scene,"PR natural river rock","#655b49",.98),path:mat(B,scene,"PR packed earth trail","#62563d",.98),vehicle:mat(B,scene,"PR SWAT vehicle graphite","#28343c",.58,.28),police:mat(B,scene,"PR police vehicle enamel","#c2c9c7",.5,.18),wheel:mat(B,scene,"PR tire rubber","#171c20",.94),shield:mat(B,scene,"PR ballistic shield","#26343b",.5,.2),paper:mat(B,scene,"PR field paper","#d2c7a7",.9),explosive:mat(B,scene,"PR device casing","#4b554d",.6,.18),wood:mat(B,scene,"PR field timber","#705a3e",.92),
 concrete:mat(B,scene,"PR weathered concrete","#777b77"),steel:mat(B,scene,"PR dark steel","#303b42",.48,.55),fence:mat(B,scene,"PR galvanized chain-link fence","#657176",.72,.62),glass:mat(B,scene,"PR blue glass","#83aeb1",.15,.2,.68),
 labWall:mat(B,scene,"PR lab composite","#aeb8b3"),serverWall:mat(B,scene,"PR server cladding","#505e62"),roof:mat(B,scene,"PR industrial roof","#263238",.65,.3),
 interior:mat(B,scene,"PR interior floor","#343b3d"),ceiling:mat(B,scene,"PR ceiling","#6a7474"),partition:mat(B,scene,"PR interior partitions","#596366"),equipment:mat(B,scene,"PR laboratory equipment","#78918d",.35,.25),server:mat(B,scene,"PR server rack","#202a31",.4,.6),lamp:mat(B,scene,"PR cold lamps","#d9e7cf",.2,0,.95),
 rust:mat(B,scene,"PR rusted metal","#754b35"),yellow:mat(B,scene,"PR safety yellow","#d7b63d"),lab:mat(B,scene,"PR lab marker","#64a8a0")
 };
 mats.terrain.albedoTexture=soilTexture;mats.terrain.roughness=.96;mats.water.albedoTexture=waterTexture;mats.water.roughness=.22;mats.water.metallic=.08;mats.water.emissiveColor=new B.Color3(.24,.20,.035);mats.water.albedoColor=new B.Color3(.96,.88,.20);
 const sky=B.MeshBuilder.CreateSphere("PR overcast sky",{diameter:420,segments:32},scene);
 const skyTexture=new B.DynamicTexture("PR overcast equirectangular atmosphere",{width:1024,height:512},scene,false);
 const skyContext=skyTexture.getContext();
 const skyGradient=skyContext.createLinearGradient(0,0,0,512);
 [[0,"#52616d"],[.18,"#687984"],[.34,"#8d9ba2"],[.44,"#aeb9bd"],[.50,"#c3c9c7"],[.56,"#b5c0c2"],[.68,"#89989f"],[.82,"#667680"],[1,"#52616d"]].forEach(([stop,color])=>skyGradient.addColorStop(stop,color));
 skyContext.fillStyle=skyGradient;skyContext.fillRect(0,0,1024,512);
 const sunsetHalo=skyContext.createRadialGradient(512,258,8,512,258,172);
 sunsetHalo.addColorStop(0,"rgba(235,241,242,.10)");sunsetHalo.addColorStop(.16,"rgba(218,228,232,.08)");
 sunsetHalo.addColorStop(.48,"rgba(198,211,217,.035)");sunsetHalo.addColorStop(1,"rgba(198,211,217,0)");
 skyContext.fillStyle=sunsetHalo;skyContext.fillRect(330,76,364,364);
 const sunGlow=skyContext.createRadialGradient(512,258,2,512,258,38);
 sunGlow.addColorStop(0,"rgba(238,243,244,.035)");sunGlow.addColorStop(.62,"rgba(225,233,235,.02)");
 sunGlow.addColorStop(1,"rgba(225,233,235,0)");
 skyContext.fillStyle=sunGlow;skyContext.beginPath();skyContext.arc(512,258,40,0,Math.PI*2);skyContext.fill();
 skyTexture.update(false);skyTexture.wrapU=B.Texture.CLAMP_ADDRESSMODE;skyTexture.wrapV=B.Texture.CLAMP_ADDRESSMODE;skyTexture.gammaSpace=true;
 const skyMat=new B.StandardMaterial("PR overcast sky material",scene);
 skyMat.diffuseColor=new B.Color3(1,1,1);skyMat.emissiveColor=new B.Color3(1,1,1);
 skyMat.diffuseTexture=skyTexture;skyMat.emissiveTexture=skyTexture;skyMat.disableLighting=true;skyMat.backFaceCulling=false;skyMat.fogEnabled=false;skyMat.disableDepthWrite=true;skyMat.useAlphaFromDiffuseTexture=false;skyMat.useVertexColors=false;skyMat.specularColor=new B.Color3(0,0,0);
 sky.material=skyMat;sky.infiniteDistance=true;sky.isPickable=false;sky.renderingGroupId=0;sky.checkCollisions=false;sky.applyFog=false;sky.alwaysSelectAsActiveMesh=true;
 const followCamera=()=>{const active=scene.activeCamera;if(active)sky.position.copyFrom(active.position);};
 scene.onBeforeRenderObservable.add(followCamera);followCamera();
 scene.clearColor=B.Color4.FromHexString("#7f9098ff");scene.fogMode=B.Scene.FOGMODE_EXP2;scene.fogDensity=mobile?.00034:.00024;scene.fogColor=B.Color3.FromHexString("#87969b");scene.fogEnabled=true;
 const ground=terrainMesh(B,scene,mats.terrain);ground.checkCollisions=false;ground.isPickable=false;
 // river gorge banks: raised rough escarpment ribs following both sides of the water
 for(let i=0;i<30;i++){const t=(i+.5)/30,p=riverCenter(t),f=riverFrame(t);
  for(const side of [-1,1]){const x=p.x+f.nx*side*(10+(i%4)*2.4),z=p.z+f.nz*side*(10+(i%4)*2.4),y=terrainHeight(x,z);
   if(Math.abs(t-.19)<.07||Math.abs(t-.5)<.09||Math.abs(t-.82)<.07)continue;
   const rock=B.MeshBuilder.CreateIcoSphere("PR natural river-bank boulder "+i+" "+side,{radius:1,subdivisions:1},scene);rock.position.set(x,y+.52,z);rock.scaling.set(1.15+(i%4)*.22,.58+(i%3)*.18,.82+(i%5)*.13);rock.rotation.set((i%5)*.08,(i*1.7)%6,.13*side);rock.material=mats.rock;rock.checkCollisions=true;
  }
 }
 const riverSurface=buildWater(B,scene,mats.water);buildRiverBanks(B,scene,mats.wetBank,mats.gravelBank);
 addTrail(B,scene,"PR southern T to A packed-earth trail",[-68,-22],[-15,-36],[35,-42],mats.path);
 addTrail(B,scene,"PR northern CT to B packed-earth trail",[68,22],[14,34],[-35,42],mats.path);
 let riverFlow=0;scene.onBeforeRenderObservable.add(()=>{riverFlow+=Math.max(0,scene.getEngine().getDeltaTime())*.000018;waterTexture.uOffset=riverFlow%1;waterTexture.vOffset=(riverFlow*2.7)%1;});
 riverSurface.metadata={...(riverSurface.metadata||{}),worldForge:{kind:"animated-toxic-yellow-water",reflectionReady:!!scene.environmentTexture,flowTexture:true}};
 // Three passages on one dividing line: left bridge over a gorge, four-container MID, right tunnel through the high massif.
 {const p={x:-58,z:0},y=0;
  for(let i=-16;i<=16;i++){const z=p.z+i*1.45,plank=addBox(B,scene,"PR left bridge individually laid timber plank "+i,p.x,y-.11,z,7.35,.22,1.34,mats.wood);plank.checkCollisions=false;}
  for(const side of [-1,1]){addBox(B,scene,"PR bridge longitudinal steel girder "+side,p.x+side*3.25,y-.38,p.z,.34,.58,46.2,mats.steel);
   for(let i=-8;i<=8;i++)addBox(B,scene,"PR bridge timber guardrail post "+side+" "+i,p.x+side*3.62,y+.72,p.z+i*2.65,.18,1.48,.22,mats.wood);
   addBox(B,scene,"PR bridge continuous timber handrail "+side,p.x+side*3.62,y+1.42,p.z,.24,.24,46.3,mats.wood);
  }
  for(let i=-2;i<=2;i++)addBox(B,scene,"PR bridge under-deck cross bearer "+i,p.x,y-.58,p.z+i*9.2,7.5,.32,.42,mats.steel,false);
  for(const side of [-1,1])addNorthSouthCrossingRamp(B,scene,"PR bridge stone approach ramp "+side,p,side,7.8,mats.concrete,35,23);
 }
 {const p={x:58,z:0},y=2.15;
  const tube=addHollowTunnelTube(B,scene,"PR right dry forest-berm tunnel",p.x,y,p.z,0,1,22,2.15,1.72,mats.concrete);tube.checkCollisions=false;tube.isPickable=false;
  const tunnelFloor=addBox(B,scene,"PR right mountain tunnel continuous walk floor",p.x,-.12,p.z,3.35,.24,22,mats.concrete);tunnelFloor.checkCollisions=false;
  for(const end of [-1,1]){const ex=p.x,ez=p.z+end*11,collar=addHollowTunnelTube(B,scene,"PR dry mountain tunnel portal collar "+end,ex,y,ez,0,1,.62,2.42,1.72,mats.concrete);collar.checkCollisions=false;collar.isPickable=false;
   for(const side of [-1,1])addBox(B,scene,"PR dry mountain tunnel portal wing pier "+end+" "+side,ex+side*2.85,2.2,ez,.75,4.4,.85,mats.concrete);
   addBox(B,scene,"PR dry mountain tunnel portal headwall lintel "+end,ex,4.5,ez,6.4,.8,1.0,mats.concrete);
  }
  for(const side of [-1,1])addNorthSouthCrossingRamp(B,scene,"PR tunnel approach ramp "+side,p,side,3.6,mats.concrete,100);
 }
 for(let i=0;i<4;i++){const p=POISON_RIVER_JUMP_PLATFORMS[i];const c=addBox(B,scene,"PR molded plastic crossing container "+(i+1),p.x,-.4,p.z,2.6,.8,2.6,i%2?mats.lab:mats.yellow);c.rotation.y=(i%2?-.18:.18);for(let side of [-1,1])addBox(B,scene,"PR container molded rib "+i+" "+side,p.x+side*1.05,-.38,p.z,.08,.65,2.4,mats.steel,false);}
 // A elevated laboratory SE, B recessed server compound NW
 addBuilding(B,scene,"PR A secret laboratory",35,-42,terrainHeight(35,-42), "lab",mats);
 addChemicalYard(B,scene,mats);
 addBuilding(B,scene,"PR B terrorist server facility",-35,42,terrainHeight(-35,42),"server",mats);
 addHackerCompound(B,scene,mats);
 // CT forward operating base: SWAT transport, two patrol cars, shields, crates and briefing board.
 const ctX=68,ctZ=62,ctY=terrainHeight(ctX,ctZ);
 addTacticalVehicle(B,scene,"PR CT SWAT armored transport van",ctX,ctY,ctZ,"van",mats);
 addTacticalVehicle(B,scene,"PR CT marked patrol sedan west",28,terrainHeight(28,80),80,"police",mats);
 addTacticalVehicle(B,scene,"PR CT marked patrol sedan east",77,terrainHeight(77,80),80,"police",mats);
 for(let i=0;i<5;i++)addBox(B,scene,"PR CT field crate "+i,45+(i%3)*8,ctY+.65,53+Math.floor(i/3)*4,1.5,1.3,1.4,mats.concrete);
 for(let i=0;i<3;i++){const shield=addBox(B,scene,"PR CT ballistic shield "+i,43+i*2.3,ctY+1.05,58,.78,1.7,.18,mats.shield);shield.rotation.y=-.08+i*.08;addBox(B,scene,"PR CT shield viewport "+i,43+i*2.3,ctY+1.42,57.89,.36,.18,.035,mats.glass,false);}
 addOperationBoard(B,scene,76,ctY,52,mats);
 for(let i=0;i<4;i++)addBox(B,scene,"PR CT perimeter barrier "+i,82,ctY+1,82-i*4,.55,2,1.1,mats.steel);
 // T staging area: damaged pickup, abandoned kit, a body and a device-preparation table.
 const tX=-45,tZ=-70,tY=terrainHeight(tX,tZ);
 addTacticalVehicle(B,scene,"PR T damaged technical pickup",-68,terrainHeight(-68,-72),-72,"pickup",mats);
 for(let i=0;i<5;i++)addBox(B,scene,"PR T discarded field crate "+i,-82+(i%3)*6,terrainHeight(-82+(i%3)*6,-63)+.55,-62-Math.floor(i/3)*5,1.4,1.1,1.3,i%2?mats.rust:mats.concrete);
 addFieldRifle(B,scene,"PR T abandoned rifle west",-77,terrainHeight(-77,-82)+.22,-82,mats);
 addFieldRifle(B,scene,"PR T abandoned rifle east",-57,terrainHeight(-57,-57)+.22,-57,mats);
 addTFieldBody(B,scene,-30,terrainHeight(-30,-80),-80,mats);
 addBox(B,scene,"PR T explosive preparation table",-79,terrainHeight(-79,-82)+1.15,-82,3.2,.22,1.8,mats.wood);
 for(const side of [-1,1])for(const end of [-1,1])addBox(B,scene,"PR T table leg "+side+" "+end,-79+side*1.35,terrainHeight(-79,-82)+.55,-82+end*.68,.14,1.1,.14,mats.wood);
 addBox(B,scene,"PR T explosive device casing",-79,terrainHeight(-79,-82)+1.42,-82,.68,.42,.42,mats.explosive);
 addCylinder(B,scene,"PR T device timer",-79,terrainHeight(-79,-82)+1.68,-82,.2,.12,mats.yellow,16);
 for(let i=0;i<3;i++){const note=addBox(B,scene,"PR T preparation note "+i,-81+i*1.8,terrainHeight(-79,-82)+1.29,-83.1,.65,.025,.5,mats.paper,false);note.rotation.y=(i-1)*.16;}

 addTerroristArrivalStory(B,scene,mats);
 const fenceAudit=addPerimeterFence(B,scene,mats);
 // 280 authored conifer models in irregular woodland clusters, preserving lanes and objective compounds.
 let treeCount=0;const seed=0x51f15e;let state=seed;const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 const templates=createTreeTemplates(B,scene,mats),trunkMatrices=[],branchMatrices=[],crownMatrices=[],keepouts=[[-45,-70,18],[45,70,18],[-35,42,22],[35,-42,24],[-58,0,14],[58,0,14],[0,0,12],[68,62,16],[76,52,12],[-79,-82,12],[-68,-72,10]];
 for(let i=0;i<10000&&treeCount<POISON_RIVER_SPEC.forestTreeCount;i++){const x=-84+rand()*168,z=-84+rand()*168,ch=channelDistance(x,z);if(ch.distance<8.5)continue;if(keepouts.some(([kx,kz,r])=>Math.hypot(x-kx,z-kz)<r))continue;if(distanceToSegment(x,z,-45,-70,35,-42)<7||distanceToSegment(x,z,45,70,-35,42)<7)continue;const scale=.62+rand()*.5,y=terrainHeight(x,z),yaw=rand()*Math.PI*2,q=B.Quaternion.RotationYawPitchRoll(yaw,0,0),v=new B.Vector3(scale,scale,scale),p=new B.Vector3(x,y,z),matrix=B.Matrix.Compose(v,q,p);trunkMatrices.push(...matrix.m);branchMatrices.push(...matrix.m);crownMatrices.push(...matrix.m);treeCount++;}
 if(treeCount!==POISON_RIVER_SPEC.forestTreeCount)throw new Error("WorldForge Poison River forest placement failed: "+treeCount+"/"+POISON_RIVER_SPEC.forestTreeCount+" trees after 10000 deterministic placement attempts");
 const scaleInstanceAnchors=matrices=>{for(let i=0;i<matrices.length;i+=16){for(let k=0;k<3;k++)matrices[i+k]*=176/mapWidth;for(let k=8;k<11;k++)matrices[i+k]*=176/mapLength;}};
 scaleInstanceAnchors(trunkMatrices);scaleInstanceAnchors(branchMatrices);scaleInstanceAnchors(crownMatrices);
 templates.trunk.thinInstanceSetBuffer("matrix",new Float32Array(trunkMatrices),16,true);templates.branches.thinInstanceSetBuffer("matrix",new Float32Array(branchMatrices),16,true);templates.leaves.thinInstanceSetBuffer("matrix",new Float32Array(crownMatrices),16,true);templates.leavesDark.thinInstanceSetBuffer("matrix",new Float32Array(crownMatrices),16,true);templates.trunk.isVisible=true;templates.branches.isVisible=true;templates.leaves.isVisible=true;templates.leavesDark.isVisible=true;templates.trunk.metadata={worldForge:{kind:"instanced-authored-conifer-trunks",count:treeCount}};templates.branches.metadata={worldForge:{kind:"instanced-bark-boughs",count:treeCount}};templates.leaves.metadata={worldForge:{kind:"instanced-layered-conifer-needle-tiers",count:treeCount}};templates.leavesDark.metadata={worldForge:{kind:"instanced-layered-conifer-dark-needle-tiers",count:treeCount}};
 // Natural understory: three overlapping smooth foliage lobes per instanced bush cluster.
 const shrubTemplates=[0,1,2].map(k=>{const mesh=B.MeshBuilder.CreateSphere("PR WorldForge understory shrub lobe "+k,{segments:8,diameter:2},scene);mesh.material=k===1?mats.foliageDark:mats.foliage;mesh.isPickable=false;mesh.checkCollisions=false;return mesh;});
 const shrubMatrices=[[],[],[]];let shrubCount=0;
 for(let i=0;i<5200&&shrubCount<90;i++){
  const x=-84+rand()*168,z=-84+rand()*168,ch=channelDistance(x,z);
  if(ch.distance<12.5||keepouts.some(([kx,kz,r])=>Math.hypot(x-kx,z-kz)<r+3))continue;
  if(Math.hypot(x+45,z+70)<13||Math.hypot(x-45,z-70)<13)continue;if(distanceToSegment(x,z,-45,-70,35,-42)<4.2||distanceToSegment(x,z,45,70,-35,42)<4.2)continue;
  const scale=.72+rand()*.62,y=terrainHeight(x,z),yaw=rand()*Math.PI*2,q=B.Quaternion.RotationYawPitchRoll(yaw,0,0);
  const offsets=[[0,.34,0],[.58,.26,.2],[-.48,.22,-.32]];
  for(let k=0;k<3;k++){const off=new B.Vector3(offsets[k][0]*scale,offsets[k][1]*scale,offsets[k][2]*scale);off.rotateByQuaternionToRef(q,off);const pos=new B.Vector3(x+off.x,y+off.y,z+off.z),sc=new B.Vector3(scale*(k===0?1:.72),scale*(k===0?.62:.5),scale*(k===0?.92:.7)),matrix=B.Matrix.Compose(sc,q,pos);shrubMatrices[k].push(...matrix.m);}
  shrubCount++;
 }
 shrubMatrices.forEach(scaleInstanceAnchors);shrubTemplates.forEach((mesh,k)=>{mesh.thinInstanceSetBuffer("matrix",new Float32Array(shrubMatrices[k]),16,true);mesh.isVisible=true;mesh.metadata={worldForge:{kind:"instanced-understory-shrub-lobes",clusters:shrubCount}};});
 const grassTemplate=createGrassTemplate(B,scene,mats.grass),grassMatrices=[];let grassCount=0;
 for(let i=0;i<18000&&grassCount<2400;i++){const x=-85+rand()*170,z=-85+rand()*170,ch=channelDistance(x,z);if(ch.distance<11.5||keepouts.some(([kx,kz,r])=>Math.hypot(x-kx,z-kz)<r+2))continue;if(Math.hypot(x+45,z+70)<15||Math.hypot(x-45,z-70)<15)continue;const scale=.62+rand()*.62,y=terrainHeight(x,z),yaw=rand()*Math.PI*2,q=B.Quaternion.RotationYawPitchRoll(yaw,0,0),v=new B.Vector3(scale,scale,scale),p=new B.Vector3(x,y+.025,z),matrix=B.Matrix.Compose(v,q,p);grassMatrices.push(...matrix.m);grassCount++;}
 if(grassCount<1800)throw new Error("WorldForge summer grass placement failed: "+grassCount+"/1800 clumps");
 scaleInstanceAnchors(grassMatrices);grassTemplate.thinInstanceSetBuffer("matrix",new Float32Array(grassMatrices),16,true);grassTemplate.isVisible=true;grassTemplate.metadata={worldForge:{kind:"instanced-summer-grass-clumps",count:grassCount}};
 // Spawns are in their intended blueprint quadrants; no root rotation or mirroring.
 for(const s of [{team:"T",x:-45,z:-70},{team:"CT",x:45,z:70}])for(let i=0;i<5;i++){const x=s.x+(i%2?3:-3),z=s.z+Math.floor(i/2)*2-2,y=terrainHeight(x,z);const m=B.MeshBuilder.CreateCylinder("PR "+s.team+" spawn marker "+(i+1),{diameter:.65,height:.12,tessellation:12},scene);m.position.set(x,y+.12,z);m.material=mats.yellow;m.metadata={team:s.team,spawnIndex:i+1};}
 const meshes=scene.meshes.slice(start);const activeSky=scene.getMeshByName("PR overcast sky");for(const mesh of meshes)if(mesh!==activeSky)mesh.renderingGroupId=1;if(shadowGen){for(const m of meshes){if(m.name.includes("tree")||m.name.includes("needle")||m.name.includes("escarpment")||m.name.includes("laboratory")||m.name.includes("server"))shadowGen.addShadowCaster(m);m.receiveShadows=true;}}
 scene.metadata=scene.metadata||{};scene.metadata.poisonRiver=POISON_RIVER_SPEC;scene.metadata.poisonRiverTreeCount=treeCount;scene.metadata.poisonRiverShrubCount=shrubCount;scene.metadata.poisonRiverGrassCount=grassCount;scene.metadata.poisonRiverForestStyle="layered-conifer-boughs";scene.metadata.poisonRiverBlueprint={axes:{X:"width",Y:"length",Z:"height"},quadrants:{B:"upper-left",CT:"upper-right",T:"lower-left",A:"lower-right"},terrain:"mostly-flat forest floor; A laboratory on a 2.5m rise; small local earth berm around dry tunnel; no large mountains or deep gorges",river:"east-west toxic yellow",crossings:{leftBridgeHeight:0,midContainersHeight:0,rightTunnelFloor:0},sky:"overcast neutral clouded atmosphere",forest:"layered conifer boughs and user-drawn walkable trails",rootRotationDegrees:0,awpLanes:["T-to-A","CT-to-B"],awpTreeClearanceMeters:14,story:"CT assault staging; B hacker server compound; T crashed pickup, rockfall and bomb-planning table; A chemical yard and barrel van",perimeterFence:"continuous galvanized chain-link with barbed wire",source:"logs/IMG_20261206_133022.jpg and latest user scenario",sourceMode:"latest user brief overrides previous mountain massif interpretation"};
 const waterReflectionMesh=scene.getMeshByName("PR winding toxic yellow river surface");
  if(waterReflectionMesh){const reflection=new B.MirrorTexture("PR live river surface reflection",{ratio:mobile?.125:.25},scene,true);reflection.mirrorPlane=new B.Plane(0,0,1,1.2);reflection.level=mobile?.16:.28;reflection.refreshRate=2;reflection.renderList=scene.meshes.filter(mesh=>mesh!==waterReflectionMesh&&mesh.isEnabled()&&mesh.name!=="PR live river surface reflection");mats.water.reflectionTexture=reflection;mats.water.reflectivityColor=new B.Color3(.42,.36,.12);mats.water.useReflectionFresnelFromSpecular=true;waterReflectionMesh.metadata={...(waterReflectionMesh.metadata||{}),worldForge:{...(waterReflectionMesh.metadata?.worldForge||{}),kind:"animated-toxic-water-with-live-planar-reflection",reflectionReady:true,reflectionResolution:mobile?"1/8":"1/4",refreshRate:2}};}
 const result=validatePoisonRiverLayout(scene);
 const bridgeCheck={x:-58,z:0},collectorCheck={x:58,z:0},bridgeApproaches=[-32,32].map(z=>({x:-58,z}));
 const jumpApproaches=[poisonRiverChannelToWorld(-8.5,-1.0),poisonRiverChannelToWorld(8.5,1.0)];const rampsPassed=Math.abs(samplePoisonRiverWalkHeight(bridgeCheck.x,bridgeCheck.z))<.02&&Math.abs(samplePoisonRiverWalkHeight(collectorCheck.x,collectorCheck.z))<.02&&POISON_RIVER_JUMP_PLATFORMS.every(p=>Math.abs(samplePoisonRiverWalkHeight(p.x,p.z))<.001)&&jumpApproaches.every(p=>Math.abs(samplePoisonRiverWalkHeight(p.x,p.z)-samplePoisonRiverHeight(p.x,p.z))<.001&&isPoisonRiverWalkableAt(p.x,p.z))&&bridgeApproaches.every(p=>isPoisonRiverWalkableAt(p.x,p.z)&&Number.isFinite(samplePoisonRiverWalkHeight(p.x,p.z)));
  const visualAudit=auditPoisonRiverGeometry(scene),skyPassed=visualAudit.sky.cityV3Atmosphere;
 const crossingAudit={bridgeFloor:samplePoisonRiverWalkHeight(bridgeCheck.x,bridgeCheck.z),bridgeDeckSamples:[-23,-18,0,18,23].map(z=>samplePoisonRiverWalkHeight(-58,z)),bridgeDeckLevelZero:[-23,-18,0,18,23].every(z=>Math.abs(samplePoisonRiverWalkHeight(-58,z))<.001),bridgeApproachesWalkable:bridgeApproaches.every(p=>isPoisonRiverWalkableAt(p.x,p.z)),midContainerFloors:POISON_RIVER_JUMP_PLATFORMS.map(p=>samplePoisonRiverWalkHeight(p.x,p.z)),tunnelFloor:samplePoisonRiverWalkHeight(collectorCheck.x,collectorCheck.z),allLevelZero:Math.abs(samplePoisonRiverWalkHeight(bridgeCheck.x,bridgeCheck.z))<.02&&POISON_RIVER_JUMP_PLATFORMS.every(p=>Math.abs(samplePoisonRiverWalkHeight(p.x,p.z))<.001)&&Math.abs(samplePoisonRiverWalkHeight(collectorCheck.x,collectorCheck.z))<.02};
 const terrainProfile={forestFloor:samplePoisonRiverHeight(-10,30),laboratoryRise:samplePoisonRiverHeight(35,-42),serverGround:samplePoisonRiverHeight(-35,42),smallTunnelBerm:samplePoisonRiverHeight(68,18)};
 // Convert authored local X/Y(height)/Z(length) into blueprint world axes.
 // World X = 1000m width, world Y = 2000m length, world Z = elevation.
 // Terrain and water expand with the map; props retain their authored proportions.
 const worldRoot=new B.TransformNode("PR blueprint world axes X-width Y-up Z-length",scene);
 worldRoot.rotation.set(0,0,0);
 worldRoot.scaling.set(mapWidth/176,1,mapLength/176);
 const stretchSurface=name=>/terrain|river|bank|ramp|trail|escarpment|gorge|perimeter|chain-link|barbed/i.test(name);
 for(const mesh of scene.meshes.slice(start)){
  if(mesh===activeSky||mesh.parent)continue;
  mesh.parent=worldRoot;
  if(!stretchSurface(mesh.name))mesh.scaling.set(mesh.scaling.x*(176/mapWidth),mesh.scaling.y,mesh.scaling.z*(176/mapLength));
 }
 worldRoot.computeWorldMatrix(true);
 scene.metadata.poisonRiverWorldRoot=worldRoot;
 scene.metadata.poisonRiverWorldAxes={worldX:"width",worldY:"elevation",worldZ:"length",bounds:{width:mapWidth,length:mapLength},terrainRelief:"mostly-flat-forest-with-local-4.2m-berm",largeMountains:false,deepGorges:false,perimeterFence:fenceAudit,spawns:{T:{elevation:.2},CT:{elevation:.35}},objectives:{A:{elevation:2.5},B:{elevation:.35}},rootRotationDegrees:0};
 return{...result,width:mapWidth,length:mapLength,mapId:"poison-river",mapVersion:42,forests:{authoredTrees:treeCount,instanced:true,grassClumps:grassCount},geometry:{ramps:{passed:rampsPassed},crossings:crossingAudit,terrainProfile,perimeterFence:fenceAudit,water:visualAudit.water,sky:visualAudit.sky,terrain:{resolution:128,sculpted:true,visible:visualAudit.terrain.visible,vertexCount:visualAudit.terrain.vertexCount},forest:{...visualAudit.forest,instanced:true}},crossings:["left-bridge","mid-container-jump","right-mountain-tunnel"],objectives:["A secret laboratory","B terrorist server facility"],storyObjects:["hacker van","chemical tanks","chemical barrel transport van","breached gate","wrecked pickup","localized rockfall","scattered notes","bomb planning table"],prototype:false,runtimeIntegrated:true};
}