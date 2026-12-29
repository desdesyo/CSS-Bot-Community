/** Этап 1: цельный рельеф и русло. Геометрия строится из poison-river-layout.mjs без масштабирования корня. */
import * as L from './poison-river-layout.mjs';

function mesh(B,scene,name,positions,indices,colors,material){
  const m=new B.Mesh(name,scene),d=new B.VertexData(),normals=[];
  B.VertexData.ComputeNormals(positions,indices,normals);
  // нормали всегда вверх: порядок обхода не должен давать чёрную поверхность
  if(normals[1]<0){for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];for(let i=0;i<normals.length;i++)normals[i]=-normals[i];}
  Object.assign(d,{positions,indices,normals});if(colors)d.colors=colors;d.applyToMesh(m);
  m.material=material;return m;
}
const noise=(x,z)=>{const n=Math.sin(x*12.9898+z*78.233)*43758.5453;return n-Math.floor(n);};

export function buildTerrain(B,scene,{step=.75,margin=12}={}){
  const w=150+margin*2,len=300+margin*2,nz=Math.ceil(len/step)+1;
  // Сетка по X получает линии точно по краям выемки тоннеля, иначе склоны «зубцами» лезут внутрь.
  const tx=L.planToWorld(L.CROSSINGS.tunnel.u,1000).x,edges=[-2.68,-2.64,2.64,2.68].map(d=>tx+d);
  const count=Math.ceil(w/step)+1,xs=[...Array.from({length:count},(_,i)=>-w/2+w*i/(count-1)).filter(x=>Math.abs(x-tx)>3),...edges,...[-2,-1,0,1,2].map(d=>tx+d)].sort((a,b)=>a-b),nx=xs.length;
  const positions=[],colors=[],indices=[];
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const x=xs[i],z=-len/2+len*j/(nz-1),y=L.renderTerrainHeight(x,z);
    positions.push(x,y,z);
    const grain=.86+.22*noise(Math.round(x*1.7),Math.round(z*1.7))+.08*Math.sin(x*.31)*Math.cos(z*.23);
    let c=[.17,.25,.11];                                   // лесная подстилка
    if(L.trailDistance(x,z)<2.4)c=[.40,.30,.18];           // грунтовая тропа
    if(Object.keys(L.ZONES).some(n=>L.zoneDistance(n,x,z)<.5))c=[.38,.36,.31]; // площадка объекта
    if(y<-.25&&Math.abs(z-L.riverCentreZ(x))<L.RIVER.bankHalfWidthM+1)c=[.24,.21,.12];                             // мокрое русло
    if(y>.9&&L.zoneDistance('A',x,z)>L.HEIGHTS.laboratoryRampM)c=[.27,.27,.19]; // склон холма
    const lin=v=>Math.pow(v*grain,1.8); // PBR ждёт линейный цвет
    colors.push(lin(c[0]),lin(c[1]),lin(c[2]),1);
  }
  for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i;indices.push(a,a+nx,a+1,a+1,a+nx,a+nx+1);}
  const material=new B.PBRMaterial('PR forest floor',scene);material.roughness=.93;material.metallic=0;
  return mesh(B,scene,'PR terrain',positions,indices,colors,material);
}

export function buildRiver(B,scene){
  const positions=[],indices=[],colors=[],n=400,half=L.RIVER.bankHalfWidthM-1;
  for(let i=0;i<=n;i++){
    const x=-87+174*i/n,zc=L.riverCentreZ(x);
    for(let k=0;k<=6;k++){
      const z=zc-half+2*half*k/6,flow=.85+.3*noise(Math.floor(x/3),k);
      positions.push(x,L.RIVER.waterY+.025*Math.sin(x*1.3+z*2),z);
      colors.push(.34*flow,.27*flow,.012,1);
    }
  }
  for(let i=0;i<n;i++)for(let k=0;k<6;k++){const a=i*7+k;indices.push(a,a+1,a+7,a+1,a+8,a+7);}
  const water=new B.PBRMaterial('PR toxic water',scene);
  water.roughness=.3;water.metallic=0;water.emissiveColor=new B.Color3(.07,.055,0);
  return mesh(B,scene,'PR toxic river',positions,indices,colors,water);
}

/** Временные метки переправ (их настоящая геометрия — этап 2). */
export function buildCrossingMarkers(B,scene){
  const material=new B.PBRMaterial('PR marker',scene);material.albedoColor=new B.Color3(.55,.5,.42);material.roughness=.9;material.metallic=0;
  const box=(name,x,y,z,w,h,d)=>{const m=B.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);m.position.set(x,y,z);m.material=material;return m;};
  const b=L.CROSSINGS.bridge,bx=L.planToWorld(b.u,1000).x;
  box('marker bridge deck',bx,-.1,0,b.halfWidthM*2,.2,b.z1-b.z0);
  for(const [i,c] of L.CUBES.entries())box('marker cube '+i,c.x,-.65,c.z,c.size,1.3,c.size);
}
