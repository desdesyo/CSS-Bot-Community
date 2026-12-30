/** Этап 2: настоящие переправы Poison River. Координаты и высоты только из layout. */
import * as L from './poison-river-layout.mjs';
import {slopeColour,linearColour} from './poison-river-stage1.mjs';

const mat=(B,scene,name,rgb,roughness=.86)=>{
  const m=new B.PBRMaterial(name,scene);
  m.albedoColor=new B.Color3(...rgb);m.roughness=roughness;m.metallic=0;
  return m;
};
const box=(B,scene,name,x,y,z,w,h,d,material)=>{
  const m=B.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);
  m.position.set(x,y,z);m.material=material;return m;
};
const cylinder=(B,scene,name,x,y,z,diameter,height,material)=>{
  const m=B.MeshBuilder.CreateCylinder(name,{diameter,height,tessellation:10},scene);
  m.position.set(x,y,z);m.material=material;return m;
};
const customMesh=(B,scene,name,positions,indices,material,doubleSided=true)=>{
  const m=new B.Mesh(name,scene),data=new B.VertexData(),normals=[];
  B.VertexData.ComputeNormals(positions,indices,normals);
  data.positions=positions;data.indices=indices;data.normals=normals;data.applyToMesh(m);
  m.material=material;material.backFaceCulling=!doubleSided;material.twoSidedLighting=doubleSided;return m;
};

function buildBridge(B,scene){
  const c=L.CROSSINGS.bridge,x=L.planToWorld(c.u,1000).x,z0=c.z0,z1=c.z1,len=z1-z0,w=c.halfWidthM*2;
  const deckA=mat(B,scene,'PR bridge aged timber', [.34,.22,.11]);
  const deckB=mat(B,scene,'PR bridge alternate timber', [.40,.27,.14]);
  const beam=mat(B,scene,'PR bridge structural timber', [.19,.13,.075]);
  const iron=mat(B,scene,'PR bridge dark fasteners', [.16,.18,.17],.48);
  const rail=mat(B,scene,'PR bridge handrails', [.27,.18,.095]);
  const piers=mat(B,scene,'PR bridge submerged piles', [.12,.105,.075]);
  // Continuous 3.5 m deck; the top face of every plank is exactly Y=0.
  const count=24,pitch=len/count;
  for(let i=0;i<count;i++){
    const z=z0+(i+.5)*pitch;
    box(B,scene,'PR bridge deck plank '+i,x,-.08,z,w,.16,pitch-.018,i%3===0?deckB:deckA);
  }
  // Three longitudinal stringers and transverse joists support the deck.
  for(const dx of [-1.34,0,1.34])box(B,scene,'PR bridge longitudinal bearer '+dx,x+dx,-.32,(z0+z1)/2,.24,.32,len,beam);
  for(const z of [-5.4,0,5.4]){
    box(B,scene,'PR bridge cross bearer '+z,x,-.32,z,w,.28,.3,beam);
    for(const dx of [-1.34,1.34]){const depth=-L.bedHeight(x)-.3;cylinder(B,scene,'PR bridge timber pile '+z+' '+dx,x+dx,-.4-depth/2,z,.34,depth,piers);}
  }
  // Guard rails on both sides, with repeated uprights and two rails.
  for(const side of [-1,1]){
    const rx=x+side*1.62;
    for(let i=0;i<=8;i++){
      const z=z0+i*len/8;
      box(B,scene,'PR bridge rail post '+side+' '+i,rx,.48,z,.13,.96,.13,rail);
      cylinder(B,scene,'PR bridge post bolt '+side+' '+i,rx+side*.071,.52,z,.055,.055,iron);
    }
    box(B,scene,'PR bridge upper handrail '+side,rx,.93,(z0+z1)/2,.16,.14,len,rail);
    box(B,scene,'PR bridge lower handrail '+side,rx,.38,(z0+z1)/2,.12,.12,len,rail);
  }
  // Timber approach wedges interpolate from the mapped bank to the exact Y=0 deck edge.
  for(const [name,za,zb] of [['south',z0-1.5,z0],['north',z1,z1+1.5]]){
    const positions=[
      x-w/2,L.walkHeight(x-w/2,za),za, x+w/2,L.walkHeight(x+w/2,za),za,
      x-w/2,L.walkHeight(x-w/2,zb),zb, x+w/2,L.walkHeight(x+w/2,zb),zb
    ];
    customMesh(B,scene,'PR bridge bank approach '+name,positions,[0,2,1,1,2,3],deckA);
  }
  // End threshold boards meet the deck edge without changing the authored crossing bounds.
  for(const end of [z0,z1])box(B,scene,'PR bridge end threshold '+end,x,-.075,end,w,.15,.22,deckB);
}

function buildChemicalCubes(B,scene){
  const bodyMats=[
    mat(B,scene,'PR chemical tank muted amber',[.48,.39,.18]),
    mat(B,scene,'PR chemical tank faded olive',[.36,.39,.25]),
    mat(B,scene,'PR chemical tank pale polymer',[.53,.50,.36]),
    mat(B,scene,'PR chemical tank ochre polymer',[.46,.34,.15])
  ];
  const rib=mat(B,scene,'PR chemical tank reinforcing ribs',[.25,.27,.20]);
  const lid=mat(B,scene,'PR chemical tank sealed lids',[.29,.30,.24]);
  const cap=mat(B,scene,'PR chemical tank cap details',[.18,.20,.17],.58);
  for(const [i,c] of L.CUBES.entries()){
    const s=c.size,h=1.12,base=-h/2;
    box(B,scene,'PR chemical cube body '+i,c.x,base,c.z,s*.92,h,s*.92,bodyMats[i]);
    // Four corner uprights and horizontal reinforcing bands make each tank readable as a container.
    for(const dx of [-1,1])for(const dz of [-1,1])
      box(B,scene,'PR chemical cube corner rib '+i+' '+dx+' '+dz,c.x+dx*s*.42,base,c.z+dz*s*.42,.095,h*.9,.095,rib);
    for(const y of [-.27,-.67,-1.02]){
      box(B,scene,'PR chemical cube front band '+i+' '+y,c.x,y,c.z-s*.455,s*.88,.065,.055,rib);
      box(B,scene,'PR chemical cube rear band '+i+' '+y,c.x,y,c.z+s*.455,s*.88,.065,.055,rib);
      box(B,scene,'PR chemical cube left band '+i+' '+y,c.x-s*.455,y,c.z,.055,.065,s*.88,rib);
      box(B,scene,'PR chemical cube right band '+i+' '+y,c.x+s*.455,y,c.z,.055,.065,s*.88,rib);
    }
    // Lid and recessed filler cap stay at or below the authored top plane Y=0.
    box(B,scene,'PR chemical cube lid '+i,c.x,-.045,c.z,s,.09,s,lid);
    cylinder(B,scene,'PR chemical cube filler ring '+i,c.x,-.055,c.z,.30,.06,cap);
    cylinder(B,scene,'PR chemical cube filler cap '+i,c.x,-.055,c.z,.19,.06,rib);
    box(B,scene,'PR chemical cube inspection label '+i,c.x,-.48,c.z-s*.468,.34,.22,.018,lid);
  }
}

function archSurface(B,scene,name,cx,z0,z1,width,spring,rise,material,face='both'){
  const segments=32,positions=[],indices=[];
  for(let row=0;row<2;row++)for(let i=0;i<=segments;i++){
    const t=-1+2*i/segments,x=(width/2)*t;
    const y=spring+rise*Math.sqrt(Math.max(0,1-t*t));
    positions.push(cx+x,y,row?z1:z0);
  }
  const stride=segments+1;
  for(let i=0;i<segments;i++){
    if(face==='outside')indices.push(i,stride+i,i+1,i+1,stride+i,stride+i+1);
    else indices.push(i,i+1,stride+i,i+1,stride+i+1,stride+i);
  }
  return customMesh(B,scene,name,positions,indices,material,face==='both');
}
function portalRing(B,scene,name,cx,z,widthInner,springInner,riseInner,widthOuter,springOuter,riseOuter,material){
  const segments=32,positions=[],indices=[];
  for(let i=0;i<=segments;i++){
    const t=-1+2*i/segments;
    const yi=springInner+riseInner*Math.sqrt(Math.max(0,1-t*t));
    const yo=springOuter+riseOuter*Math.sqrt(Math.max(0,1-t*t));
    positions.push(cx+(widthOuter/2)*t,yo,z,cx+(widthInner/2)*t,yi,z);
  }
  for(let i=0;i<segments;i++){
    const a=i*2,b=a+2;indices.push(a,b,a+1,b,b+1,a+1);
  }
  return customMesh(B,scene,name,positions,indices,material);
}
/** Массив горы над сводом: рельеф-сетка не умеет нависать, поэтому «крышка» — отдельный меш. */
function buildMountainCap(B,scene,x,z0,z1,material){
  const half=2.72,nx=12,nz=80,positions=[],indices=[];
  const px=i=>x-half+2*half*i/nx,pz=j=>z0+(z1-z0)*j/nz;
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++)positions.push(px(i),Math.max(4.4,L.mountainHeight(px(i),pz(j))),pz(j));
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i;indices.push(a,a+nx+1,a+1,a+1,a+nx+1,a+nx+2);}
  // торцы над порталами
  for(const j of [0,nz]){
    const first=positions.length/3;
    for(let i=0;i<=nx;i++){const fz=pz(j)+(j?-.07:.07);positions.push(px(i),3.35,fz,px(i),Math.max(4.4,L.mountainHeight(px(i),pz(j))),fz);}
    for(let i=0;i<nx;i++){const a=first+i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
  }
  // Натуральная поверхность отсекает задние грани: верх смотрит вверх, торцы — наружу.
  for(let i=0;i<indices.length;i+=3){
    const [a,b,c]=[0,1,2].map(k=>positions.slice(indices[i+k]*3,indices[i+k]*3+3));
    const u=b.map((v,k)=>v-a[k]),w=c.map((v,k)=>v-a[k]);
    const ny=u[2]*w[0]-u[0]*w[2],nz3=u[0]*w[1]-u[1]*w[0],top=i<nx*nz*6;
    const outward=top?ny:nz3*((a[2]+b[2]+c[2])/3<(z0+z1)/2?-1:1);
    // ComputeNormals в Babylon даёт нормаль, противоположную u×w
    if(outward>0)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
  }
  const cap=customMesh(B,scene,'PR tunnel mountain cap',positions,indices,material),colors=[];
  for(let i=0;i<positions.length;i+=3)colors.push(...linearColour(slopeColour(positions[i],positions[i+1],positions[i+2]),1));
  cap.setVerticesData(B.VertexBuffer.ColorKind,colors);
  return cap;
}
function buildTunnel(B,scene){
  const c=L.CROSSINGS.tunnel,x=L.planToWorld(c.u,1000).x,z0=c.z0,z1=c.z1,len=z1-z0,zc=(z0+z1)/2;
  const concrete=mat(B,scene,'PR tunnel aged concrete',[.34,.35,.33]);
  const concreteEdge=mat(B,scene,'PR tunnel portal concrete',[.43,.43,.40]);
  const floor=mat(B,scene,'PR tunnel worn floor',[.27,.28,.26]);
  const earth=mat(B,scene,'PR tunnel earth-covered crown',[1,1,1],.93);
  // Floor top is exactly Y=0; the corridor is already cut to these limits in layout.
  box(B,scene,'PR tunnel walk floor',x,-.12,zc,5,.24,len,floor);
  for(const side of [-1,1])box(B,scene,'PR tunnel side wall '+side,x+side*2.66,1.16,zc,.34,2.32,len,concrete);
  // Inner concrete arch (3.4 m clear height) and an earth-coloured outer crown below the mapped berm.
  archSurface(B,scene,'PR tunnel inner concrete vault',x,z0,z1,5,2.25,1.15,concrete,'both');
  buildMountainCap(B,scene,x,z0,z1,earth);
  for(const z of [z0,z1]){
    for(const side of [-1,1])box(B,scene,'PR tunnel portal pier '+z+' '+side,x+side*2.75,1.175,z,.5,2.35,.42,concreteEdge);
    portalRing(B,scene,'PR tunnel arched portal '+z,x,z,5,2.25,1.15,6,2.35,2.1,concreteEdge);
    // Small portal footings visually tie the side walls into the floor.
    for(const side of [-1,1])box(B,scene,'PR tunnel portal footing '+z+' '+side,x+side*2.48,.13,z,.55,.26,.55,concreteEdge);
  }
}

export function buildCrossings(B,scene){
  const firstMesh=scene.meshes.length;
  buildBridge(B,scene);
  buildChemicalCubes(B,scene);
  buildTunnel(B,scene);
  return scene.meshes.slice(firstMesh);
}
