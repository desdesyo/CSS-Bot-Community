// Navaja Negra N85W — authored, non-functional game-asset exterior.
// Visual prop only; hidden surfaces are authored estimates, not a mechanical design.
export const NAVAJA_MODEL_ID = "navaja-negra-n85w";
export const NAVAJA_COMPONENTS = Object.freeze([
  "tapered curved blade silhouette", "softened spine and cutting-edge bevel",
  "dark handle scales", "rounded pivot medallion", "lime and sunset-orange wrap accents",
  "rear handle cap", "subtle inset grip panels"
]);
export function auditNavajaManifest() {
  return {
    id: NAVAJA_MODEL_ID, visualOnly: true, components: [...NAVAJA_COMPONENTS],
    materials: ["satin dark steel", "charcoal handle", "lime wrap", "sunset orange wrap"],
    limitations: ["game prop only", "hidden surfaces are visual estimates", "no functional internals"]
  };
}
export function createNavajaNegraModel(B, scene, options = {}) {
  if (!B?.MeshBuilder || !B?.TransformNode || !scene) throw new TypeError("Babylon.js scene is required.");
  const root = new B.TransformNode("Navaja Negra N85W · visual game prop", scene);
  const meshes = [], materials = {};
  const mat = (name, hex, metallic, roughness) => {
    const m = new B.PBRMaterial("Navaja | " + name, scene);
    m.albedoColor = B.Color3.FromHexString(hex); m.metallic = metallic; m.roughness = roughness;
    m.environmentIntensity = .85; materials[name] = m; return m;
  };
  mat("blade", "#343b3d", .82, .29);
  mat("blade-edge", "#aeb6b4", .88, .23);
  mat("handle", "#171b1b", .08, .78);
  mat("inset", "#090d0d", .12, .86);
  mat("pivot", "#777d78", .78, .3);
  mat("lime", "#b6d52b", .08, .58);
  mat("orange", "#f07824", .08, .58);
  const attach = (mesh, name, role) => {
    mesh.name = name; mesh.material = materials[role]; mesh.parent = root; mesh.isPickable = true;
    mesh.metadata = { worldForge: { modelId: NAVAJA_MODEL_ID, visualOnly: true, component: name, materialRole: role } };
    meshes.push(mesh); return mesh;
  };
  const roundedBox = (name, pos, size, role, radius = .008, rotation = [0,0,0]) => {
    const mesh = B.MeshBuilder.CreateBox(name, {width:size[0],height:size[1],depth:size[2],subdivisions:5}, scene, true);
    const data = mesh.getVerticesData(B.VertexBuffer.PositionKind), half = size.map(v=>v/2), core = half.map(v=>Math.max(.0005,v-radius));
    for(let i=0;i<data.length;i+=3){
      const p=[data[i],data[i+1],data[i+2]],q=p.map((v,j)=>Math.max(-core[j],Math.min(core[j],v))),d=p.map((v,j)=>v-q[j]),len=Math.hypot(...d);
      if(len>1e-8)for(let j=0;j<3;j++)data[i+j]=q[j]+d[j]*radius/len;
    }
    mesh.updateVerticesData(B.VertexBuffer.PositionKind,data);
    const normals=[];B.VertexData.ComputeNormals(data,mesh.getIndices(),normals);mesh.updateVerticesData(B.VertexBuffer.NormalKind,normals);
    mesh.position.set(...pos);mesh.rotation.set(...rotation);return attach(mesh,name,role);
  };
  const tube = (name, points, radius, role, tessellation=16) => attach(
    B.MeshBuilder.CreateTube(name,{path:points.map(p=>new B.Vector3(...p)),radius,tessellation,cap:B.Mesh.CAP_ALL},scene),
    name,role
  );
  // Sculpted tapered blade: broad heel, gently swept spine and a rounded-point tip.
  const outline = [
    [-.055,.025],[-.015,.039],[.105,.041],[.205,.034],[.292,.020],[.355,.002],
    [.371,-.006],[.362,-.012],[.292,-.021],[.205,-.029],[.105,-.034],[-.015,-.030],[-.055,-.018]
  ];
  const positions=[], indices=[];
  const thickness=.008, cx=.145, cy=.002;
  for(const z of [-thickness/2,thickness/2]) for(const [x,y] of outline) positions.push(x,y,z);
  const n=outline.length;
  for(let i=1;i<n-1;i++){indices.push(0,i,i+1);indices.push(n,n+i+1,n+i);}
  for(let i=0;i<n;i++){const j=(i+1)%n;indices.push(i,j,n+i,j,n+j,n+i);}
  const blade=new B.Mesh("Navaja · sculpted blade",scene),vd=new B.VertexData();
  vd.positions=positions;vd.indices=indices;vd.normals=[];B.VertexData.ComputeNormals(positions,indices,vd.normals);vd.applyToMesh(blade,true);
  blade.position.set(-.015,.055,0);attach(blade,"Sculpted blade silhouette","blade");
  // A narrow satin bevel highlight follows the lower blade contour, without functional edge detail.
  tube("Blade bevel highlight",[[-.025,.040,-.005],[.08,.034,-.005],[.19,.026,-.005],[.29,.012,-.005],[.35,-.002,-.005]],.0018,"blade-edge",10);
  // Ergonomic, gently arched handle shell with a continuous rounded silhouette.
  const handle = B.MeshBuilder.CreateCapsule("Navaja · handle core",{height:.305,radius:.043,tessellation:24,subdivisions:8},scene);
  handle.rotation.z=Math.PI/2-.12;handle.position.set(-.205,.012,0);handle.scaling.set(1.12,.78,1.0);attach(handle,"Rounded charcoal handle core","handle");
  roundedBox("Front handle scale",[-.205,.013,-.030],[.275,.064,.012],"handle",.026,[0,0,-.10]);
  roundedBox("Rear handle scale",[-.205,.013,.030],[.275,.064,.012],"handle",.026,[0,0,-.10]);
  roundedBox("Inset grip panel",[-.215,.013,-.037],[.205,.031,.003],"inset",.014,[0,0,-.10]);
  // Two restrained diagonal wrap bands provide the requested lime/orange accent.
  for(let i=0;i<7;i++){
    const x=-.315+i*.036, y=.014-(i*.003);
    tube("Lime wrap band "+(i+1),[[x-.010,y-.030,-.039],[x+.004,y+.030,-.039],[x+.004,y+.030,.039],[x-.010,y-.030,.039]],.0032,"lime",8);
    if(i<6) tube("Orange wrap stitch "+(i+1),[[x+.010,y-.027,-.040],[x+.020,y+.027,-.040],[x+.020,y+.027,.040],[x+.010,y-.027,.040]],.0025,"orange",8);
  }
  // Pivot and end-cap are exterior visual accents only.
  const pivot=B.MeshBuilder.CreateCylinder("Navaja · pivot medallion",{height:.012,diameter:.052,tessellation:48},scene);
  pivot.rotation.x=Math.PI/2;pivot.position.set(-.045,.056,-.040);attach(pivot,"Rounded pivot medallion","pivot");
  const pivotInset=B.MeshBuilder.CreateCylinder("Navaja · pivot inset",{height:.014,diameter:.026,tessellation:40},scene);
  pivotInset.rotation.x=Math.PI/2;pivotInset.position.set(-.045,.056,-.048);attach(pivotInset,"Pivot inset","inset");
  roundedBox("Rounded rear handle cap",[-.350,.010,0],[.025,.071,.073],"pivot",.012);
  root.position.set(options.x||0,options.y||0,options.z||0);root.scaling.setAll(options.scale||1);
  root.metadata={worldForge:{modelId:NAVAJA_MODEL_ID,visualOnly:true,components:[...NAVAJA_COMPONENTS],construction:"authored exterior hard-surface game prop",notFunctional:true}};
  root.computeWorldMatrix(true);
  return {root,meshes:[root,...meshes],components:[...NAVAJA_COMPONENTS],metadata:{modelId:NAVAJA_MODEL_ID,visualOnly:true,triangleCount:meshes.reduce((n,m)=>n+(m.getTotalIndices?.()/3||0),0),meshCount:meshes.length}};
}
