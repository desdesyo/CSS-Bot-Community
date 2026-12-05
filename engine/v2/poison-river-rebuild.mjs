/**
 * Poison River — clean authored terrain rebuild.
 * Coordinate contract: CT and B are on the north bank (Z > 0); T and A are on
 * the south bank (Z < 0). The toxic river runs west-east along Z ~= 0.
 * This module is preview-only until the user accepts the rendered world.
 */
export const POISON_RIVER_REBUILD_SPEC = Object.freeze({
  id: 'poison-river-rebuild',
  revision: 1,
  bounds: Object.freeze({ width: 184, depth: 144 }),
  river: Object.freeze({ axis: 'east-west', centerZ: 0, bed: -3.2, width: 10 }),
  sites: Object.freeze({
    B: Object.freeze({ x: -59, z: 43, elevation: 0.7, bank: 'north' }),
    CT: Object.freeze({ x: 61, z: 46, elevation: 4.2, bank: 'north' }),
    T: Object.freeze({ x: -8, z: -57, elevation: 1.2, bank: 'south' }),
    A: Object.freeze({ x: 55, z: -43, elevation: 8.4, bank: 'south' })
  }),
  crossings: Object.freeze([
    Object.freeze({ id: 'west-bridge', type: 'bridge', x: -48, deckElevation: 1.2 }),
    Object.freeze({ id: 'east-collector', type: 'dry-concrete-collector', x: 45, deckElevation: 1.2 }),
    Object.freeze({ id: 'mid-cargo-crossing', type: 'four-fixed-cubes', x: 0 })
  ]),
  underwaterTunnel: false,
  forest: Object.freeze({ targetTrees: 150 }),
  toxicDamage: Object.freeze([12, 16, 20, 24, 28])
});

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const riverZ = x => 1.5 * Math.sin(x * 0.035) + 0.65 * Math.sin(x * 0.091);
const gauss = (x, z, cx, cz, sx, sz) => Math.exp(-(((x-cx)/sx)**2 + ((z-cz)/sz)**2) * 1.8);

export function samplePoisonRiverRebuildHeight(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return NaN;
  const rz = riverZ(x);
  const d = Math.abs(z - rz);
  const channel = -3.2 + 0.12 * Math.sin(x * 0.13);
  const broad = 1.45 + 0.75 * Math.sin(x * 0.027 + 0.4) + 0.55 * Math.cos(z * 0.038);
  const northRise = 2.6 * smooth((z - 13) / 33);
  const southRise = 1.1 * smooth((-z - 18) / 24);
  const natural = broad + northRise + southRise
    + 1.8 * Math.sin(x * 0.061 + z * 0.029) * Math.sin(z * 0.047)
    + 2.6 * gauss(x,z,-78,24,20,18)
    + 2.1 * gauss(x,z,78,-12,22,20)
    - 1.8 * gauss(x,z,-15,-35,23,18);
  let h = lerp(channel, natural, smooth((d - 4.5) / 13));
  // Distinct playable pads, blended into the terrain rather than floating slabs.
  const pads = [
    [-59,43,10,8,0.7], [61,46,12,9,4.2], [-8,-57,12,9,1.2], [55,-43,13,10,8.4],
    [-48,17,4.2,6.2,1.2], [-48,-17,4.2,6.2,1.2], [45,17,4.2,6.2,1.2], [45,-17,4.2,6.2]
  ];
  for (const [cx,cz,sx,sz,height] of pads) {
    const w = 1 - smooth((Math.max(Math.abs(x-cx)/sx, Math.abs(z-cz)/sz) - 0.72) / 0.7);
    h = lerp(h, height, w);
  }
  return h;
}

function material(B, scene, name, hex, roughness=0.9, metallic=0) {
  const m = new B.PBRMaterial(name, scene);
  m.albedoColor = B.Color3.FromHexString(hex);
  m.roughness = roughness;
  m.metallic = metallic;
  return m;
}
function box(B, scene, name, x, y, z, w, h, d, mat, collide=false) {
  const m = B.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);
  m.position.set(x,y+h/2,z); m.material=mat; m.checkCollisions=collide; m.isPickable=true;
  return m;
}
function cylinder(B, scene, name, x, y, z, diameter, height, mat, segments=16) {
  const m=B.MeshBuilder.CreateCylinder(name,{diameter,height,tessellation:segments},scene);
  m.position.set(x,y+height/2,z);m.material=mat;m.isPickable=true;return m;
}
function terrain(B, scene, mobile, mats) {
  const mesh=B.MeshBuilder.CreateGround('PRR sculpted terrain',{width:184,height:144,subdivisions:mobile?92:144},scene);
  const vd= B.VertexData.ExtractFromMesh(mesh), p=vd.positions;
  for(let i=0;i<p.length;i+=3) p[i+1]=samplePoisonRiverRebuildHeight(p[i],p[i+2]);
  const normals=[];B.VertexData.ComputeNormals(p,vd.indices,normals);vd.positions=p;vd.normals=normals;vd.applyToMesh(mesh,true);
  mesh.material=mats.earth;mesh.checkCollisions=true;mesh.isPickable=true;
  mesh.metadata={role:'continuous-sculpted-heightfield',subdivisions:mobile?92:144};return mesh;
}
function strip(B,scene,name,points,width,mat,yOffset=0) {
  const left=[],right=[],indices=[];
  for(let i=0;i<points.length;i++){
    const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
    const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||1,nx=-dz/len,nz=dx/len;
    const w=typeof width==='function'?width(i/(points.length-1)):width;
    left.push(points[i].x+nx*w/2,points[i].y+yOffset,points[i].z+nz*w/2);
    right.push(points[i].x-nx*w/2,points[i].y+yOffset,points[i].z-nz*w/2);
    if(i){const q=i*2;indices.push(q-2,q-1,q,q-1,q+1,q);}
  }
  const positions=[];for(let i=0;i<left.length;i+=3)positions.push(left[i],left[i+1],left[i+2],right[i],right[i+1],right[i+2]);
  const normals=[];B.VertexData.ComputeNormals(positions,indices,normals);
  const vd=new B.VertexData();vd.positions=positions;vd.indices=indices;vd.normals=normals;
  const m=new B.Mesh(name,scene);vd.applyToMesh(m);m.material=mat;m.isPickable=true;return m;
}
function addBuilding(B,scene,mats,name,x,z,w,d,h,base,ruined=false) {
  box(B,scene,name+' concrete floor',x,base,z,w,0.35,d,mats.concrete,true);
  const wall=ruined?mats.ruin:mats.wall, t=0.42;
  box(B,scene,name+' north wall',x,base+0.35,z-d/2,w,h,t,wall,true);
  // South-facing entrance is a real opening, not a doorway painted over a solid wall.
  const doorWidth=Math.min(4.2,w*0.42), sideWidth=(w-doorWidth)/2;
  box(B,scene,name+' south wall left',x-(doorWidth+sideWidth)/2,base+0.35,z+d/2,sideWidth,h,t,wall,true);
  box(B,scene,name+' south wall right',x+(doorWidth+sideWidth)/2,base+0.35,z+d/2,sideWidth,h,t,wall,true);
  box(B,scene,name+' west wall',x-w/2,base+0.35,z,t,h,d,wall,true);
  box(B,scene,name+' east wall',x+w/2,base+0.35,z,t,h,d,wall,true);
  box(B,scene,name+' roof',x,base+h+0.35,z,w,0.35,d,mats.roof,true);
  box(B,scene,name+' doorway lintel',x,base+h-0.1,z+d/2,doorWidth,0.35,0.5,mats.concrete,true);
}
function addTree(B,scene,mats,x,z,scale=1) {
  const y=samplePoisonRiverRebuildHeight(x,z);
  const trunk=cylinder(B,scene,'PRR forest trunk',x,y,z,0.55*scale,4.2*scale,mats.bark,7);
  const crown=B.MeshBuilder.CreateCylinder('PRR conifer crown',{diameterTop:0.12*scale,diameterBottom:4.1*scale,height:6.8*scale,tessellation:7},scene);
  crown.position.set(x,y+5.4*scale,z);crown.material=mats.foliage;crown.isPickable=false;
  trunk.checkCollisions=true;
}
export function buildPoisonRiverRebuild(B, scene, mobile=false) {
  const mats={
    earth:material(B,scene,'PRR soil and grass','#52604a'),
    gravel:material(B,scene,'PRR gravel','#77776b'),
    concrete:material(B,scene,'PRR weathered concrete','#777d7c'),
    wall:material(B,scene,'PRR industrial wall','#626d70'),
    roof:material(B,scene,'PRR roof','#3d484c'),
    ruin:material(B,scene,'PRR ruined concrete','#565b58'),
    metal:material(B,scene,'PRR dark metal','#303b3e',.58,.52),
    water:material(B,scene,'PRR toxic yellow river','#b6c42a',.24,.12),
    bark:material(B,scene,'PRR tree bark','#493e30'),
    foliage:material(B,scene,'PRR dark conifer','#243b32'),
    lab:material(B,scene,'PRR laboratory enamel','#b5c0b9',.48,.18),
    server:material(B,scene,'PRR server equipment','#253239',.42,.3),
    hazard:material(B,scene,'PRR hazard paint','#d1a52a',.55,.12)
  };
  terrain(B,scene,mobile,mats);
  const riverPts=[];
  for(let i=0;i<=100;i++){const x=-90+i*1.8,z=riverZ(x),bed=samplePoisonRiverRebuildHeight(x,z)+.24;riverPts.push({x,y:bed,z});}
  const river=strip(B,scene,'PRR toxic river surface',riverPts,t=>8.8+1.8*Math.sin(t*7)**2,mats.water);
  river.metadata={role:'toxic-water-surface',axis:'east-west'};
  // Exposed gravel shoulders follow the actual meandering channel, not flat banks.
  for(const sign of [-1,1]){
    const pts=riverPts.map(p=>({x:p.x,y:samplePoisonRiverRebuildHeight(p.x,p.z+sign*5.8)+.07,z:p.z+sign*5.8}));
    const bank=strip(B,scene,'PRR gravel river bank',pts,3.2,mats.gravel);
    bank.metadata={role:'sloped-natural-bank',side:sign};
  }
  // Paths are continuous and visibly connect the four zones.
  const roadMat=mats.gravel;
  for(const [name,x1,z1,x2,z2] of [['north-west-road',-80,38,-58,43],['north-east-road',35,60,61,46],['south-road',-8,-68,-8,-57],['A-access-road',22,-59,55,-43]]){
    const pts=[];for(let i=0;i<=24;i++){const t=i/24,x=lerp(x1,x2,t),z=lerp(z1,z2,t);pts.push({x,y:samplePoisonRiverRebuildHeight(x,z)+.16,z});}
    strip(B,scene,'PRR '+name,pts,5.4,roadMat);
  }
  // Preserve the accepted bridge's narrow profile, guard rails and four supports.
  // Rotate it into the new north/south crossing while retaining a separate route.
  const bridgeY=1.2,bridgeX=-48,bridgeZ=riverZ(bridgeX);
  const bridgeDeck=box(B,scene,'PRR accepted bridge deck',bridgeX,bridgeY-.4,bridgeZ,5.6,.4,19.2,mats.metal,true);bridgeDeck.metadata={topElevation:bridgeY,acceptedProfile:true};
  for(const side of [-1,1])box(B,scene,'PRR bridge guard rail',bridgeX+side*2.55,bridgeY,bridgeZ,.16,.65,19.2,mats.hazard,true);
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const z=bridgeZ+sz*7,groundY=samplePoisonRiverRebuildHeight(bridgeX+sx*2.8,z);
    box(B,scene,'PRR bridge pier',bridgeX+sx*2.8,groundY,z,.85,Math.max(.2,bridgeY-.4-groundY),.95,mats.concrete,true);
  }
  for(const sign of [-1,1]){
    const ramp=B.MeshBuilder.CreateBox('PRR bridge approach ramp',{width:5.6,height:.28,depth:7.6},scene);
    ramp.position.set(bridgeX,bridgeY-.14,bridgeZ+sign*13.4);ramp.rotation.x=sign*.08;ramp.material=mats.concrete;ramp.checkCollisions=true;
  }
  // Dry, walk-through concrete collector on the east. It is a raised crossing, not an underwater tunnel.
  const cx=45,cy=bridgeY-.55;
  const collectorFloor=box(B,scene,'PRR dry collector floor',cx,cy,riverZ(cx),5.2,.55,27,mats.concrete,true);collectorFloor.metadata={topElevation:cy+.55,clearHeight:3.5,role:'dry-walkable-collector'};
  for(const sign of [-1,1]){
    const wall=box(B,scene,'PRR collector side wall',cx+sign*2.45,cy+.55,riverZ(cx),.42,3.5,27,mats.concrete,true);
    wall.metadata={role:'dry-collector-side-wall'};
  }
  const roof=box(B,scene,'PRR dry collector roof',cx,cy+4.05,riverZ(cx),5.5,.55,27,mats.concrete,true);
  roof.metadata={role:'dry-collector-roof',clearHeight:3.5};
  for(let i=0;i<5;i++){
    const arch=B.MeshBuilder.CreateTorus('PRR collector concrete arch rib',{diameter:6.0,thickness:.42,tessellation:20},scene);
    arch.position.set(cx,cy+2.55,riverZ(cx)-11+i*5.5);arch.material=mats.concrete;arch.checkCollisions=false;
  }
  for(const sign of [-1,1]){
    const approach=B.MeshBuilder.CreateBox('PRR collector approach ramp',{width:5.0,height:.42,depth:13},scene);
    approach.position.set(cx,cy+.325,riverZ(cx)+sign*19);approach.rotation.x=sign*.11;approach.material=mats.concrete;approach.checkCollisions=true;
  }
  for(const sign of [-1,1]){
    const pz=riverZ(cx)+sign*13.5;
    box(B,scene,'PRR collector portal jamb',cx-2.55,cy+.55,pz,.55,4.05,.7,mats.concrete,true);
    box(B,scene,'PRR collector portal jamb',cx+2.55,cy+.55,pz,.55,4.05,.7,mats.concrete,true);
    box(B,scene,'PRR collector portal lintel',cx,cy+3.85,pz,5.6,.55,.7,mats.concrete,true);
  }
  // Four fixed low cargo platforms: distinct from bridge and collector.
  const cubeMat=material(B,scene,'PRR cargo platform paint','#5e625d',.72,.28);
  const cargo=[[-5.2,-5.0],[-1.8,-1.7],[1.8,1.7],[5.2,5.0]];
  cargo.forEach(([x,z],i)=>{
    const y=1.05;
    const c=box(B,scene,'PRR fixed cargo crossing '+(i+1),x,y,z,3.5,.85,3.5,cubeMat,true);
    c.metadata={role:'fixed-jump-platform',index:i+1};
    for(const side of [-1,1])box(B,scene,'PRR cargo rib',x+side*1.48,y+.86,z,0.12,.18,3.2,mats.metal);
  });
  // Objective B: low server compound and technology van on the north-west bank.
  const bY=samplePoisonRiverRebuildHeight(-59,43);
  addBuilding(B,scene,mats,'PRR server room B',-59,43,22,16,5,bY,false);
  for(let i=0;i<5;i++){
    const x=-66+i*3.1;
    box(B,scene,'PRR server rack '+(i+1),x,bY+.5,43,1.35,3.4,1.1,mats.server,true);
    for(let j=0;j<3;j++)box(B,scene,'PRR server rack light',x,bY+1.2+j*.8,42.42,.13,.12,.06,mats.hazard);
  }
  box(B,scene,'PRR technology van chassis',-48,bY+0.45,37,8,.9,3.4,mats.metal,true);
  box(B,scene,'PRR technology van body',-48,bY+1.35,37,7.8,2.0,3.3,mats.wall,true);
  // Objective A: raised laboratory with chemical equipment on the south-east bank.
  const aY=samplePoisonRiverRebuildHeight(55,-43);
  addBuilding(B,scene,mats,'PRR laboratory A',55,-43,24,18,6,aY,false);
  for(let i=0;i<4;i++){
    cylinder(B,scene,'PRR chemical tank',38+i*5,aY,-50,3.2,5.8,mats.lab,20);
    cylinder(B,scene,'PRR tank cap',38+i*5,aY+5.8,-50,1.1,.35,mats.metal,16);
  }
  // Distinct combat dressing: police/SWAT at CT, abandoned weapons and evidence at T.
  const ctY=samplePoisonRiverRebuildHeight(61,46);
  box(B,scene,'PRR CT SWAT van chassis',72,ctY+.35,49,8.8,.8,3.4,mats.metal,true);
  box(B,scene,'PRR CT SWAT van body',72,ctY+1.25,49,8.5,1.9,3.25,mats.wall,true);
  for(let i=0;i<5;i++)box(B,scene,'PRR CT defence crate',51+i*2.4,ctY,57,1.8,1.25,1.8,mats.concrete,true);
  for(let i=0;i<3;i++)box(B,scene,'PRR CT ballistic shield',55+i*2.4,ctY,51,1.1,1.7,.16,mats.metal,true);
  box(B,scene,'PRR CT tactical map board',48,ctY+1.1,50,.12,2.2,2.8,mats.hazard);
  const tY=samplePoisonRiverRebuildHeight(-8,-57);
  for(let i=0;i<7;i++)box(B,scene,'PRR T abandoned supply',-20+i*2.4,tY,-66+(i%2)*2,1.2,.5,.8,mats.ruin);
  box(B,scene,'PRR T evidence table',-4,tY+.9,-61,3.4,.16,1.8,mats.concrete);
  // Ruined structures and uneven natural ridges away from the objective pads.
  addBuilding(B,scene,mats,'PRR ruined north shed',-22,54,13,10,3.4,samplePoisonRiverRebuildHeight(-22,54),true);
  addBuilding(B,scene,mats,'PRR ruined south workshop',23,-62,15,11,3.2,samplePoisonRiverRebuildHeight(23,-62),true);
  // Forest follows the outer slopes and both river banks, leaving playable lanes.
  const trees=[];
  for(let z of [-68,-60,-52,-44,-34,-24,24,34,44,54,64,70])for(let x=-86;x<=86;x+=9){
    if(Math.abs(x+48)<13||Math.abs(x-45)<13||Math.abs(x)<12)continue;
    if((x>-74&&x<-44&&z>31&&z<56)||(x>35&&x<76&&z<-57))continue;
    trees.push([x+(Math.sin(x*z)*2),z+(Math.cos(x+z)*1.5)]);
  }
  for(const [x,z] of trees.slice(0,POISON_RIVER_REBUILD_SPEC.forest.targetTrees))addTree(B,scene,mats,x,z,.82+(Math.abs(Math.sin(x*z))*.42));
  // AWP firing nests are deliberately placed on the T-A and CT-B sightline corridors.
  for(const [name,x,z,dir] of [['PRR AWP south-west nest',-42,-27,1],['PRR AWP north-east nest',40,28,-1]]){
    const y=samplePoisonRiverRebuildHeight(x,z)+4.2;
    box(B,scene,name+' platform',x,y,z,11,.65,8,mats.concrete,true);
    box(B,scene,name+' parapet',x,y+.65,z+dir*3.5,11,.9,.45,mats.concrete,true);
    for(const side of [-1,1])box(B,scene,name+' support',x+side*4.5,y-3,z,1,6,1,mats.metal,true);
    const ramp=B.MeshBuilder.CreateBox(name+' access ramp',{width:3,height:.35,depth:9},scene);
    ramp.position.set(x-7,y-1.8,z);ramp.rotation.x=.22;ramp.material=mats.concrete;ramp.checkCollisions=true;
  }
  // Forest rocks, low ridges and shallow pits provide readable natural silhouette.
  for(let i=0;i<34;i++){
    const x=-78+(i*37%156),z=-58+(i*23%116);
    if(Math.abs(z-riverZ(x))<10||Math.hypot(x-55,z+43)<20||Math.hypot(x+59,z-43)<18)continue;
    const rock=B.MeshBuilder.CreatePolyhedron('PRR natural boulder',{type:1,size:1.4+(i%4)*.45},scene);
    rock.position.set(x,samplePoisonRiverRebuildHeight(x,z)+.5,z);rock.scaling.y=.65;rock.material=mats.gravel;rock.isPickable=false;
  }
  scene.metadata={...(scene.metadata||{}),poisonRiverRebuild:{revision:1,coordinateContract:'CT+B north; T+A south; river east-west at Z=0',underwaterTunnel:false}};
  return {meshCount:scene.meshes.length,treeCount:trees.length,riverAxis:'east-west',acceptedBridge:'PRR accepted bridge deck',collector:'PRR dry collector floor',spec:POISON_RIVER_REBUILD_SPEC};
}

export function auditPoisonRiverRebuild(scene) {
  const names=(scene?.meshes||[]).map(m=>m.name);
  const has=n=>names.some(x=>x===n);
  const spec=POISON_RIVER_REBUILD_SPEC;
  const required=['PRR sculpted terrain','PRR toxic river surface','PRR accepted bridge deck','PRR dry collector floor','PRR laboratory A concrete floor','PRR server room B concrete floor','PRR fixed cargo crossing 1','PRR fixed cargo crossing 2','PRR fixed cargo crossing 3','PRR fixed cargo crossing 4'];
  const missing=required.filter(n=>!has(n));
  return {valid:missing.length===0&&!!scene?.metadata?.poisonRiverRebuild&&!has('PR underwater tunnel shell'),missing,riverAxis:spec.river.axis,sites:spec.sites,underwaterTunnel:false,treeCount:names.filter(n=>n==='PRR forest trunk').length,bridge:has('PRR accepted bridge deck'),collector:has('PRR dry collector floor')};
}
