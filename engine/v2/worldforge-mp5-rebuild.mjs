// Independent MP5A3 candidate geometry for WorldForge.
// This module intentionally does not import or reuse the accepted MP5 asset or its generator.
// Method: constrained multi-reference parametric reconstruction (not SfM/MVS).
export const MP5A3_REBUILD_ID = 'mp5a3-independent-20261202-r1';
export const MP5A3_REBUILD_SOURCES = Object.freeze([
  { title: 'MP5A3.jpg', url: 'https://commons.wikimedia.org/wiki/File:MP5A3.jpg', license: 'Public domain', role: 'side silhouette and major component proportions' },
  { title: 'MP5side.png', url: 'https://commons.wikimedia.org/wiki/File:MP5side.png', license: 'CC BY-SA 3.0 / GFDL', role: 'independent side-view detail cross-check' },
  { title: 'Heckler & Koch MP5.jpg', url: 'https://commons.wikimedia.org/wiki/File:Heckler_%26_Koch_MP5.jpg', license: 'Wikimedia Commons free-use permission', role: 'MP5A3 variant and component appearance cross-check' }
]);

const finite = Number.isFinite;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Build a closed, capped loft along X. Each station is [x, centerY, halfHeight, halfWidth]. */
export function buildClosedLoft(stations, { sides = 16, exponent = 2.7 } = {}) {
  if (!Array.isArray(stations) || stations.length < 2 ||
      !stations.every(s => Array.isArray(s) && s.length === 4 && s.every(finite) && s[2] > 0 && s[3] > 0)) {
    throw new TypeError('Loft stations must contain finite [x, centerY, halfHeight, halfWidth] values.');
  }
  const n = Math.max(8, Math.min(48, Math.floor(sides)));
  const e = clamp(Number(exponent), 1.4, 5);
  const positions = [], indices = [], uvs = [];
  for (let i = 0; i < stations.length; i++) {
    const [x, cy, ry, rz] = stations[i];
    for (let j = 0; j < n; j++) {
      const a = j / n * Math.PI * 2;
      const cs = Math.cos(a), sn = Math.sin(a);
      const signedPow = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);
      positions.push(x, cy + ry * signedPow(sn, 2 / e), rz * signedPow(cs, 2 / e));
      uvs.push(i / (stations.length - 1), j / n);
      if (i < stations.length - 1) {
        const p = i * n + j, q = i * n + (j + 1) % n;
        indices.push(p, p + n, q, q, p + n, q + n);
      }
    }
  }
  const startCenter = positions.length / 3;
  positions.push(stations[0][0], stations[0][1], 0); uvs.push(0, .5);
  const end = stations[stations.length - 1], endCenter = startCenter + 1;
  positions.push(end[0], end[1], 0); uvs.push(1, .5);
  for (let j = 0; j < n; j++) {
    const next = (j + 1) % n;
    indices.push(startCenter, j, next);
    const a = (stations.length - 1) * n + j, b = (stations.length - 1) * n + next;
    indices.push(endCenter, b, a);
  }
  return { positions, indices, uvs, vertexCount: positions.length / 3, triangleCount: indices.length / 3 };
}

export function buildTubeGeometry(points, radius, radialSegments = 10) {
  if (!Array.isArray(points) || points.length < 2 || !points.every(p => p && [p.x,p.y,p.z].every(finite)) || !finite(radius) || radius <= 0) {
    throw new TypeError('Tube requires finite 3D points and a positive radius.');
  }
  const n = Math.max(6, Math.min(24, Math.floor(radialSegments)));
  const positions = [], indices = [], uvs = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i], before = points[Math.max(0, i - 1)], after = points[Math.min(points.length - 1, i + 1)];
    let tx = after.x - before.x, ty = after.y - before.y, tz = after.z - before.z;
    const tl = Math.hypot(tx,ty,tz) || 1; tx/=tl; ty/=tl; tz/=tl;
    let ax = 0, ay = 0, az = 1;
    if (Math.abs(tz) > .92) { ay = 1; az = 0; }
    let nx = ty*az-tz*ay, ny = tz*ax-tx*az, nz = tx*ay-ty*ax;
    const nl = Math.hypot(nx,ny,nz) || 1; nx/=nl; ny/=nl; nz/=nl;
    const bx = ty*nz-tz*ny, by = tz*nx-tx*nz, bz = tx*ny-ty*nx;
    for (let j=0;j<n;j++) {
      const a=j/n*Math.PI*2,c=Math.cos(a),s=Math.sin(a);
      positions.push(p.x+radius*(nx*c+bx*s),p.y+radius*(ny*c+by*s),p.z+radius*(nz*c+bz*s));
      uvs.push(j/n,i/(points.length-1));
      if(i<points.length-1){const u=i*n+j,v=i*n+(j+1)%n;indices.push(u,v,u+n,v,v+n,u+n);}
    }
  }
  return { positions, indices, uvs, vertexCount: positions.length/3, triangleCount: indices.length/3 };
}

const PARTS = Object.freeze([
  { name:'receiver', material:'metal', stations:[[-1.42,.48,.34,.31],[-1.28,.49,.43,.36],[-.95,.5,.46,.38],[-.25,.5,.45,.38],[.55,.5,.44,.37],[1.03,.48,.4,.34],[1.22,.46,.34,.3]], sides:24, exponent:3.2 },
  { name:'barrel', material:'steel', stations:[[-3.25,.53,.085,.085],[-3.08,.53,.09,.09],[-1.36,.53,.09,.09]], sides:16, exponent:2 },
  { name:'handguard', material:'polymer', stations:[[-2.42,.39,.24,.29],[-2.32,.39,.29,.34],[-1.52,.39,.29,.34],[-1.4,.4,.25,.31]], sides:24, exponent:2.7 },
  { name:'magazine', material:'steel', stations:[[-.82,-.03,.13,.19],[-.8,-.23,.16,.2],[-.72,-.52,.17,.2],[-.61,-.84,.16,.18],[-.48,-1.06,.12,.14]], sides:20, exponent:2.1 },
  { name:'grip', material:'polymer', stations:[[.7,.12,.13,.18],[.76,-.1,.18,.2],[.87,-.42,.23,.2],[.98,-.69,.2,.16],[1.02,-.78,.12,.12]], sides:20, exponent:2.4 },
  { name:'stockButt', material:'polymer', stations:[[2.82,.49,.36,.29],[3.04,.49,.39,.3],[3.32,.49,.37,.28],[3.42,.49,.31,.25]], sides:20, exponent:2.8 },
  { name:'frontSightBase', material:'steel', stations:[[-2.72,.55,.17,.17],[-2.58,.55,.17,.17]], sides:16, exponent:2.2 },
  { name:'rearSightBase', material:'steel', stations:[[.94,.78,.12,.16],[1.14,.78,.12,.16]], sides:16, exponent:2.4 }
]);

export function getMP5A3RebuildManifest() {
  return {
    candidateId: MP5A3_REBUILD_ID,
    model: 'Heckler & Koch MP5A3',
    reconstructionMethod: 'independent-constrained-parametric-multireference',
    photogrammetry: false,
    sfmMvsStatus: 'not-run-no-coherent-same-object-orbit-capture',
    sources: MP5A3_REBUILD_SOURCES.map(s => ({...s})),
    inferredRegions: ['hidden receiver surfaces','internal mechanisms','unseen stock interiors','fine rear-side markings'],
    parts: PARTS.map(p => p.name)
  };
}

export function buildMP5A3RebuildGeometry() {
  const parts = PARTS.map(part => ({ name:part.name, material:part.material, ...buildClosedLoft(part.stations,{sides:part.sides,exponent:part.exponent}) }));
  const tubes = [
    {name:'stockRailUpper',material:'steel',radius:.055,points:[{x:1.12,y:.7,z:-.18},{x:1.65,y:.78,z:-.18},{x:2.65,y:.7,z:-.18}]},
    {name:'stockRailLower',material:'steel',radius:.055,points:[{x:1.12,y:.28,z:-.18},{x:1.65,y:.2,z:-.18},{x:2.65,y:.28,z:-.18}]},
    {name:'stockRailUpperFar',material:'steel',radius:.055,points:[{x:1.12,y:.7,z:.18},{x:1.65,y:.78,z:.18},{x:2.65,y:.7,z:.18}]},
    {name:'stockRailLowerFar',material:'steel',radius:.055,points:[{x:1.12,y:.28,z:.18},{x:1.65,y:.2,z:.18},{x:2.65,y:.28,z:.18}]},
    {name:'triggerGuard',material:'steel',radius:.045,points:[{x:.52,y:.22,z:0},{x:.58,y:-.22,z:0},{x:.15,y:-.38,z:0},{x:-.32,y:-.32,z:0},{x:-.42,y:-.08,z:0}]},
    {name:'frontSightHood',material:'steel',radius:.05,points:[{x:-2.7,y:.78,z:-.22},{x:-2.7,y:.91,z:0},{x:-2.7,y:.78,z:.22}]},
    {name:'cockingTube',material:'steel',radius:.07,points:[{x:-1.4,y:.85,z:0},{x:-1.08,y:.91,z:0},{x:-.65,y:.91,z:0}]}
  ].map(t=>({...t,...buildTubeGeometry(t.points,t.radius,12)}));
  const details = [];
  for (const z of [-.345,.345]) for (let i=0;i<7;i++) {
    details.push({name:'handguardVent_'+(z<0?'L':'R')+'_'+i,material:'dark',position:[-2.25+i*.105,.4,z],scale:[.052,.085,.012]});
  }
  for (const x of [-1.05,-.9,.75,1.02]) for (const z of [-.385,.385]) {
    details.push({name:'receiverPin_'+x+'_'+z,material:'steel',position:[x,.49,z],scale:[.045,.045,.018]});
  }
  return { candidateId:MP5A3_REBUILD_ID, parts, tubes, details, manifest:getMP5A3RebuildManifest() };
}

export function auditMP5A3RebuildGeometry(geometry = buildMP5A3RebuildGeometry()) {
  const meshes=[...geometry.parts,...geometry.tubes];
  let vertices=0,triangles=0,invalid=0,boundaryEdges=0,nonManifoldEdges=0,degenerateFaces=0;
  for(const mesh of meshes){
    vertices+=mesh.vertexCount;triangles+=mesh.triangleCount;
    if(mesh.positions.some(v=>!finite(v))||mesh.indices.some(i=>!Number.isInteger(i)||i<0||i>=mesh.vertexCount))invalid++;
    const edges=new Map();
    for(let i=0;i<mesh.indices.length;i+=3){
      const ia=mesh.indices[i],ib=mesh.indices[i+1],ic=mesh.indices[i+2];
      if(ia===ib||ib===ic||ia===ic){invalid++;continue;}
      const ax=mesh.positions[ia*3],ay=mesh.positions[ia*3+1],az=mesh.positions[ia*3+2];
      const bx=mesh.positions[ib*3],by=mesh.positions[ib*3+1],bz=mesh.positions[ib*3+2];
      const cx=mesh.positions[ic*3],cy=mesh.positions[ic*3+1],cz=mesh.positions[ic*3+2];
      const ab=[bx-ax,by-ay,bz-az],ac=[cx-ax,cy-ay,cz-az];
      const area2=Math.hypot(ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]);
      if(!finite(area2)||area2<1e-10)degenerateFaces++;
      for(const [u,v] of [[ia,ib],[ib,ic],[ic,ia]]){const key=u<v?u+':'+v:v+':'+u;edges.set(key,(edges.get(key)||0)+1);}
    }
    if(geometry.parts.includes(mesh))for(const count of edges.values()){if(count===1)boundaryEdges++;else if(count!==2)nonManifoldEdges++;}
  }
  const xs=[],ys=[],zs=[];
  for(const mesh of meshes)for(let i=0;i<mesh.positions.length;i+=3){xs.push(mesh.positions[i]);ys.push(mesh.positions[i+1]);zs.push(mesh.positions[i+2]);}
  const bounds={min:[Math.min(...xs),Math.min(...ys),Math.min(...zs)],max:[Math.max(...xs),Math.max(...ys),Math.max(...zs)]};
  return {candidateId:geometry.candidateId,partCount:meshes.length+geometry.details.length,vertices,triangles,invalid,degenerateFaces,boundaryEdges,nonManifoldEdges,bounds,hasSeparateStock:geometry.parts.some(p=>p.name==='stockButt')&&geometry.tubes.some(t=>t.name==='stockRailUpper'),hasMagazine:geometry.parts.some(p=>p.name==='magazine'),hasTriggerGuard:geometry.tubes.some(t=>t.name==='triggerGuard')};
}

export function createMP5A3RebuildMeshes(B, scene) {
  const geometry=buildMP5A3RebuildGeometry();
  const materials={
    metal:new B.PBRMaterial('MP5A3 receiver polymerized metal',scene),
    steel:new B.PBRMaterial('MP5A3 blued steel',scene),
    polymer:new B.PBRMaterial('MP5A3 black polymer',scene),
    dark:new B.PBRMaterial('MP5A3 recessed details',scene)
  };
  materials.metal.albedoColor=new B.Color3(.105,.115,.12);materials.metal.metallic=.72;materials.metal.roughness=.42;
  materials.steel.albedoColor=new B.Color3(.075,.085,.09);materials.steel.metallic=.88;materials.steel.roughness=.3;
  materials.polymer.albedoColor=new B.Color3(.035,.042,.045);materials.polymer.metallic=.08;materials.polymer.roughness=.78;
  materials.dark.albedoColor=new B.Color3(.008,.01,.012);materials.dark.metallic=.05;materials.dark.roughness=.94;
  const root=new B.TransformNode('MP5A3 independent rebuild '+MP5A3_REBUILD_ID,scene),meshes=[];
  const makeMesh=(name,data,material)=>{const mesh=new B.Mesh(name,scene),vd=new B.VertexData();vd.positions=data.positions;vd.indices=data.indices;vd.uvs=data.uvs;vd.normals=[];B.VertexData.ComputeNormals(vd.positions,vd.indices,vd.normals);vd.applyToMesh(mesh,true);mesh.material=material;mesh.parent=root;mesh.isPickable=true;mesh.metadata={candidateId:MP5A3_REBUILD_ID,sourceMethod:'independent-constrained-parametric-multireference'};meshes.push(mesh);return mesh;};
  for(const part of geometry.parts)makeMesh(part.name,part,materials[part.material]);
  for(const tube of geometry.tubes)makeMesh(tube.name,tube,materials[tube.material]);
  for(const d of geometry.details){const mesh=B.MeshBuilder.CreateSphere(d.name,{diameter:1,segments:12},scene);mesh.position.set(...d.position);mesh.scaling.set(...d.scale);mesh.material=materials[d.material];mesh.parent=root;mesh.isPickable=true;mesh.metadata={candidateId:MP5A3_REBUILD_ID};meshes.push(mesh);}
  root.metadata={candidateId:MP5A3_REBUILD_ID,manifest:geometry.manifest,method:'independent-constrained-parametric-multireference'};
  return {root,meshes,geometry,manifest:geometry.manifest};
}
