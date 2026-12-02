// Independent MP5A3 candidate geometry for WorldForge.
// This module intentionally does not import or reuse the accepted MP5 asset or its generator.
// Method: constrained multi-reference parametric reconstruction (not SfM/MVS).
export const MP5A3_REBUILD_ID = 'mp5a3-independent-20261202-r2-narrow-orange';
export const MP5A3_WIDTH_SCALE = 0.92;
export const MP5A3_REBUILD_SOURCES = Object.freeze([
  { title: 'MP5A3.jpg', url: 'https://commons.wikimedia.org/wiki/File:MP5A3.jpg', license: 'Public domain', role: 'side silhouette and major component proportions' },
  { title: 'MP5side.png', url: 'https://commons.wikimedia.org/wiki/File:MP5side.png', license: 'CC BY-SA 3.0 / GFDL', role: 'independent side-view detail cross-check' },
  { title: 'Heckler & Koch MP5.jpg', url: 'https://commons.wikimedia.org/wiki/File:Heckler_%26_Koch_MP5.jpg', license: 'Wikimedia Commons free-use permission', role: 'MP5A3 variant and component appearance cross-check' }
]);
export const LEGACY_MP5_REFERENCE_POLICY = Object.freeze({ geometry: 'rejected-do-not-import-or-reuse', retainedAsset: 'cropped-png-only-if-present-in-repository', textureUse: 'optional-source-image-after-UV-unwrapping-and-projection-validation' });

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
  { name:'receiver', material:'metal', stations:[[-1.42,.48,.28,.29],[-1.34,.49,.36,.34],[-1.18,.5,.39,.36],[-.92,.51,.39,.36],[-.55,.52,.38,.36],[-.1,.52,.38,.36],[.38,.51,.38,.36],[.78,.5,.37,.35],[1.04,.48,.35,.33],[1.2,.46,.29,.29]], sides:32, exponent:3.7 },
  { name:'lowerReceiver', material:'polymer', stations:[[-.42,.18,.16,.25],[-.25,.16,.22,.28],[.2,.15,.23,.29],[.68,.15,.23,.29],[1.02,.18,.19,.25],[1.14,.2,.12,.2]], sides:24, exponent:3.1 },
  { name:'barrel', material:'steel', stations:[[-3.3,.53,.065,.065],[-3.22,.53,.078,.078],[-3.08,.53,.085,.085],[-1.36,.53,.09,.09]], sides:20, exponent:2 },
  { name:'handguard', material:'polymer', stations:[[-2.46,.39,.22,.27],[-2.38,.39,.27,.32],[-2.18,.39,.29,.34],[-1.82,.39,.29,.34],[-1.52,.39,.28,.33],[-1.4,.4,.23,.29]], sides:28, exponent:3.0 },
  { name:'magazine', material:'steel', stations:[[-.82,-.02,.12,.17],[-.86,-.22,.15,.19],[-.83,-.46,.17,.2],[-.75,-.7,.17,.19],[-.62,-.92,.14,.17],[-.48,-1.08,.1,.13]], sides:24, exponent:2.2 },
  { name:'grip', material:'polymer', stations:[[.7,.12,.13,.18],[.76,-.1,.18,.2],[.87,-.42,.23,.2],[.98,-.69,.2,.16],[1.02,-.78,.12,.12]], sides:20, exponent:2.4 },
  { name:'stockButt', material:'polymer', stations:[[2.82,.5,.22,.24],[2.94,.5,.25,.27],[3.24,.5,.25,.27],[3.38,.5,.22,.24],[3.44,.5,.18,.2]], sides:24, exponent:3.0 },
  { name:'frontSightBase', material:'steel', stations:[[-2.72,.55,.17,.17],[-2.58,.55,.17,.17]], sides:16, exponent:2.2 },
  { name:'rearSightBase', material:'steel', stations:[[.94,.78,.12,.16],[1.14,.78,.12,.16]], sides:16, exponent:2.4 }
]);

export function getMP5A3RebuildManifest() {
  return {
    candidateId: MP5A3_REBUILD_ID,
    model: 'Heckler & Koch MP5A3',
    profileWidthScale: MP5A3_WIDTH_SCALE,
    finishAccents: 'paired orange receiver stripes on both sides',
    reconstructionMethod: 'independent-constrained-parametric-multireference',
    photogrammetry: false,
    sfmMvsStatus: 'not-run-no-coherent-same-object-orbit-capture',
    sources: MP5A3_REBUILD_SOURCES.map(s => ({...s})),
    legacyAssetPolicy: {...LEGACY_MP5_REFERENCE_POLICY},
    texturePipeline: ['retain original cropped PNG unchanged','unwrap candidate mesh into UV islands','project/paint source image onto UV coordinates','inspect seams, scale, distortion and texel density','export texture maps and verify in GLB viewer'],
    inferredRegions: ['hidden receiver surfaces','internal mechanisms','unseen stock interiors','fine rear-side markings'],
    parts: PARTS.map(p => p.name)
  };
}

export function buildMP5A3RebuildGeometry() {
  const parts = PARTS.map(part => ({ name:part.name, material:part.material, ...buildClosedLoft(part.stations,{sides:part.sides,exponent:part.exponent}) }));
  const tubes = [
    {name:'stockRailNear',material:'steel',radius:.045,points:[{x:1.12,y:.51,z:-.18},{x:1.72,y:.51,z:-.18},{x:2.78,y:.51,z:-.18}]},
    {name:'stockRailFar',material:'steel',radius:.045,points:[{x:1.12,y:.51,z:.18},{x:1.72,y:.51,z:.18},{x:2.78,y:.51,z:.18}]},
    {name:'triggerGuardNear',material:'steel',radius:.035,points:[{x:.55,y:.18,z:-.2},{x:.57,y:-.2,z:-.2},{x:.18,y:-.34,z:-.2},{x:-.27,y:-.3,z:-.2},{x:-.38,y:-.08,z:-.2}]},
    {name:'triggerGuardFar',material:'steel',radius:.035,points:[{x:.55,y:.18,z:.2},{x:.57,y:-.2,z:.2},{x:.18,y:-.34,z:.2},{x:-.27,y:-.3,z:.2},{x:-.38,y:-.08,z:.2}]},
    {name:'trigger',material:'steel',radius:.025,points:[{x:.3,y:.12,z:0},{x:.34,y:-.04,z:0},{x:.22,y:-.12,z:0}]},
    {name:'frontSightHood',material:'steel',radius:.045,points:[{x:-2.7,y:.72,z:-.2},{x:-2.7,y:.88,z:-.16},{x:-2.7,y:.94,z:0},{x:-2.7,y:.88,z:.16},{x:-2.7,y:.72,z:.2}]},
    {name:'cockingTube',material:'steel',radius:.065,points:[{x:-1.42,y:.82,z:0},{x:-1.12,y:.88,z:0},{x:-.72,y:.88,z:0}]},
    {name:'rearSightAperture',material:'steel',radius:.035,points:[{x:1.02,y:.88,z:-.12},{x:1.02,y:.99,z:-.08},{x:1.02,y:1.02,z:0},{x:1.02,y:.99,z:.08},{x:1.02,y:.88,z:.12}]}
  ].map(t=>({...t,...buildTubeGeometry(t.points,t.radius,12)}));
  const details = [];
  for (const z of [-.345,.345]) for (let i=0;i<7;i++) {
    details.push({name:'handguardVent_'+(z<0?'L':'R')+'_'+i,material:'dark',shape:'sphere',position:[-2.3+i*.12,.4,z],scale:[.043,.073,.012]});
  }
  for (const x of [-1.05,-.9,.72,1.02]) for (const z of [-.375,.375]) {
    details.push({name:'receiverPin_'+x+'_'+z,material:'steel',shape:'sphere',position:[x,.49,z],scale:[.04,.04,.018]});
  }
  for (const z of [-.375,.375]) {
    details.push({name:'ejectionPort_'+z,material:'dark',shape:'box',position:[-.05,.56,z],scale:[.48,.12,.018]});
    details.push({name:'selector_'+z,material:'steel',shape:'cylinder',position:[.78,.2,z],scale:[.07,.07,.025],rotation:[Math.PI/2,0,0]});
    details.push({name:'boltCatch_'+z,material:'steel',shape:'box',position:[.35,.06,z],scale:[.16,.045,.025]});
  }
  details.push({name:'cockingHandle',material:'steel',shape:'cylinder',position:[-.72,.91,0],scale:[.045,.12,.045],rotation:[0,0,Math.PI/2]});
  details.push({name:'muzzleRing',material:'steel',shape:'cylinder',position:[-3.22,.53,0],scale:[.095,.025,.095],rotation:[0,0,Math.PI/2]});
  // Restrict the complete cross-section width while leaving the MP5A3 length,
  // height, stock extension and component proportions along X/Y unchanged.
  for (const mesh of [...parts, ...tubes]) {
    for (let i=2;i<mesh.positions.length;i+=3) mesh.positions[i] *= MP5A3_WIDTH_SCALE;
  }
  for (const detail of details) {
    detail.position[2] *= MP5A3_WIDTH_SCALE;
    detail.scale[2] *= MP5A3_WIDTH_SCALE;
  }
  // Paired, restrained orange receiver accents on both visible sides.
  for (const side of [-1, 1]) {
    details.push({name:'receiverOrangeStripeUpper_'+side,material:'orange',shape:'box',position:[-.16,.66,side*.335],scale:[1.52,.038,.018]});
    details.push({name:'receiverOrangeStripeLower_'+side,material:'orange',shape:'box',position:[-.22,.59,side*.34],scale:[1.16,.026,.016]});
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
  return {candidateId:geometry.candidateId,widthScale:MP5A3_WIDTH_SCALE,orangeStripeCount:geometry.details.filter(d=>d.material==='orange').length,partCount:meshes.length+geometry.details.length,vertices,triangles,invalid,degenerateFaces,boundaryEdges,nonManifoldEdges,bounds,hasSeparateStock:geometry.parts.some(p=>p.name==='stockButt')&&geometry.tubes.some(t=>t.name==='stockRailNear'),hasMagazine:geometry.parts.some(p=>p.name==='magazine'),hasTriggerGuard:geometry.tubes.some(t=>t.name==='triggerGuardNear')};
}

export function createMP5A3RebuildMeshes(B, scene) {
  const geometry=buildMP5A3RebuildGeometry();
  const materials={
    metal:new B.PBRMaterial('MP5A3 receiver polymerized metal',scene),
    steel:new B.PBRMaterial('MP5A3 blued steel',scene),
    polymer:new B.PBRMaterial('MP5A3 black polymer',scene),
    dark:new B.PBRMaterial('MP5A3 recessed details',scene),
    orange:new B.PBRMaterial('MP5A3 orange receiver accents',scene)
  };
  materials.metal.albedoColor=new B.Color3(.17,.18,.19);materials.metal.metallic=.58;materials.metal.roughness=.48;
  materials.steel.albedoColor=new B.Color3(.12,.13,.14);materials.steel.metallic=.78;materials.steel.roughness=.36;
  materials.polymer.albedoColor=new B.Color3(.065,.072,.078);materials.polymer.metallic=.04;materials.polymer.roughness=.72;
  materials.dark.albedoColor=new B.Color3(.012,.014,.016);materials.dark.metallic=.02;materials.dark.roughness=.9;
  materials.orange.albedoColor=new B.Color3(1,.235,.035);materials.orange.metallic=.18;materials.orange.roughness=.48;
  const root=new B.TransformNode('MP5A3 independent rebuild '+MP5A3_REBUILD_ID,scene),meshes=[];
  const makeMesh=(name,data,material)=>{const mesh=new B.Mesh(name,scene),vd=new B.VertexData();vd.positions=data.positions;vd.indices=data.indices;vd.uvs=data.uvs;vd.normals=[];B.VertexData.ComputeNormals(vd.positions,vd.indices,vd.normals);vd.applyToMesh(mesh,true);mesh.material=material;mesh.parent=root;mesh.isPickable=true;mesh.metadata={candidateId:MP5A3_REBUILD_ID,sourceMethod:'independent-constrained-parametric-multireference'};meshes.push(mesh);return mesh;};
  for(const part of geometry.parts)makeMesh(part.name,part,materials[part.material]);
  for(const tube of geometry.tubes)makeMesh(tube.name,tube,materials[tube.material]);
  for(const d of geometry.details){let mesh;if(d.shape==='box')mesh=B.MeshBuilder.CreateBox(d.name,{size:1},scene);else if(d.shape==='cylinder')mesh=B.MeshBuilder.CreateCylinder(d.name,{height:1,diameter:1,tessellation:20},scene);else mesh=B.MeshBuilder.CreateSphere(d.name,{diameter:1,segments:16},scene);mesh.position.set(...d.position);mesh.scaling.set(...d.scale);if(d.rotation)mesh.rotation.set(...d.rotation);mesh.material=materials[d.material];mesh.parent=root;mesh.isPickable=true;mesh.metadata={candidateId:MP5A3_REBUILD_ID};meshes.push(mesh);}
  root.metadata={candidateId:MP5A3_REBUILD_ID,manifest:geometry.manifest,method:'independent-constrained-parametric-multireference'};
  return {root,meshes,geometry,manifest:geometry.manifest};
}
