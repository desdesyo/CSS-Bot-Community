// SOLO WorldForge — AK-74 external visual game prop, fully offline authored geometry.
// Non-functional exterior asset only. No mechanisms, internal parts or manufacturing data.
export const AK74_MODEL_ID="solo-ak74-exterior-r1";
export const AK74_ENVELOPE_MM=Object.freeze({length:940,height:270,width:70});
export const AK74_COMPONENTS=Object.freeze([
 "receiver shell","dust cover","wooden handguard","gas-tube cover","front sight block","front sight hood",
 "barrel exterior","muzzle brake exterior","rear sight block","fixed stock","buttplate","pistol grip",
 "curved magazine shell","magazine ribs","trigger guard silhouette","external pins and fasteners"
]);
export function auditAK74Manifest(){return {id:AK74_MODEL_ID,visualOnly:true,dimensions:AK74_ENVELOPE_MM,components:AK74_COMPONENTS,limitations:["visual game prop only","hidden surfaces are authored estimates","not a functional or manufacturing model"]};}
export function createAK74Model(B,scene){
 const root=new B.TransformNode("SOLO AK-74 exterior visual prop",scene),meshes=[],materials={};
 const mat=(name,hex,metallic,roughness,coat=0)=>{
  const m=new B.PBRMaterial("AK74 "+name,scene);m.albedoColor=B.Color3.FromHexString(hex);
  m.metallic=metallic;m.roughness=roughness;m.environmentIntensity=1.15;m.clearCoat.isEnabled=coat>0;m.clearCoat.intensity=coat;m.clearCoat.roughness=.32;materials[name]=m;return m;
 };
 mat("steel","#30383b",.82,.29,.18);mat("darkSteel","#171e21",.88,.36);
 mat("wood","#76502d",.02,.48,.12);mat("woodDark","#4d321e",.03,.56);
 mat("polymer","#242a29",.04,.72);mat("rubber","#111516",0,.9);
 mat("markings","#c3bba3",.12,.62);mat("recess","#080c0e",.02,.92);
 // Fine procedural grain and restrained surface breakup, generated locally on-device.
 const woodTex=new B.DynamicTexture("AK74 natural wood grain",{width:512,height:128},scene,false),wctx=woodTex.getContext();
 wctx.fillStyle="#76502d";wctx.fillRect(0,0,512,128);let seed=74123;
 for(let i=0;i<1800;i++){seed=(seed*1664525+1013904223)>>>0;const y=(seed>>>8)%128,x=(seed>>>16)%512;wctx.strokeStyle=(seed&1)?"rgba(31,17,8,.16)":"rgba(220,166,91,.13)";wctx.lineWidth=.5+(seed%3)*.35;wctx.beginPath();wctx.moveTo(x,y);wctx.bezierCurveTo(x+25,y-3,x+55,y+4,x+110,y+(seed%7)-3);wctx.stroke();}
 woodTex.update();woodTex.wrapU=woodTex.wrapV=B.Texture.WRAP_ADDRESSMODE;woodTex.uScale=2.4;woodTex.vScale=1;
 materials.wood.albedoTexture=woodTex;materials.wood.albedoColor=B.Color3.White();
 const attach=(mesh,name,material)=>{mesh.name=name;mesh.material=material;mesh.parent=root;mesh.isPickable=false;mesh.metadata={worldForge:{modelId:AK74_MODEL_ID,visualOnly:true,component:name}};meshes.push(mesh);return mesh;};
 const box=(name,pos,size,material,bevel=0)=>{
  const m=B.MeshBuilder.CreateBox(name,{width:size[0],height:size[1],depth:size[2]},scene);
  m.position.set(...pos);
  return attach(m,name,materials[material]);
 };
 const cyl=(name,pos,r,len,material,axis="x",segments=32)=>{
  const m=B.MeshBuilder.CreateCylinder(name,{diameter:2*r,height:len,tessellation:segments},scene);m.position.set(...pos);
  if(axis==="x")m.rotation.z=Math.PI/2;else if(axis==="z")m.rotation.x=Math.PI/2;
  return attach(m,name,materials[material]);
 };
 const tube=(name,points,r,material,segments=12)=>{
  const m=B.MeshBuilder.CreateTube(name,{path:points.map(p=>new B.Vector3(...p)),radius:r,tessellation:segments,cap:B.Mesh.CAP_ALL},scene);
  return attach(m,name,materials[material]);
 };
 const profile=(name,points,depth,material)=>{
  // Self-contained ear-clipped polygon extrusion: no network geometry library or Earcut dependency.
  const n=points.length,area=points.reduce((sum,p,i)=>{const q=points[(i+1)%n];return sum+p[0]*q[1]-q[0]*p[1]},0),sign=area>=0?1:-1;
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const inside=(p,a,b,c)=>cross(a,b,p)*sign>=-1e-9&&cross(b,c,p)*sign>=-1e-9&&cross(c,a,p)*sign>=-1e-9;
  const remain=Array.from({length:n},(_,i)=>i),caps=[];let guard=0;
  while(remain.length>3&&guard++<n*n){let clipped=false;for(let k=0;k<remain.length;k++){
   const ia=remain[(k+remain.length-1)%remain.length],ib=remain[k],ic=remain[(k+1)%remain.length],A=points[ia],C=points[ib],D=points[ic];
   if(cross(A,C,D)*sign<=1e-10)continue;let occupied=false;
   for(const ix of remain){if(ix!==ia&&ix!==ib&&ix!==ic&&inside(points[ix],A,C,D)){occupied=true;break;}}
   if(!occupied){caps.push([ia,ib,ic]);remain.splice(k,1);clipped=true;break;}
  }if(!clipped)throw new Error("AK-74 profile triangulation failed: "+name);}
  if(remain.length!==3)throw new Error("AK-74 profile incomplete: "+name);caps.push(remain);
  const positions=[],indices=[],uvs=[];
  for(const z of [-depth/2,depth/2])for(const [x,y] of points){positions.push(x,y,z);uvs.push((x+.5)*2,(y+.1)*3);}
  for(const [i,j,k] of caps){if(sign>0)indices.push(i,k,j,i+n,j+n,k+n);else indices.push(i,j,k,i+n,k+n,j+n);}
  for(let i=0;i<n;i++){const j=(i+1)%n;if(sign>0)indices.push(i,j,i+n,j,j+n,i+n);else indices.push(i,i+n,j,j,i+n,j+n);}
  const mesh=new B.Mesh(name,scene),data=new B.VertexData();data.positions=positions;data.indices=indices;data.uvs=uvs;data.normals=[];B.VertexData.ComputeNormals(positions,indices,data.normals);data.applyToMesh(mesh,true);return attach(mesh,name,materials[material]);
 };
 // Main silhouette is oriented along X: muzzle left, stock right; Y is vertical.
 // Receiver: angular, closed side profile instead of a plain rectangular radio-like box.
 profile("receiver lower shell",[[-.158,.105],[-.145,.180],[-.116,.202],[.082,.202],[.132,.174],[.128,.112],[.094,.092],[-.104,.092]],.070,"steel");
 profile("receiver upper cover",[[-.142,.190],[-.124,.222],[-.092,.231],[.091,.231],[.126,.211],[.126,.190]],.073,"darkSteel");
 box("rear cover lip",[.124,.202,0],[.014,.035,.076],"steel");
 box("ejection-port dark recess",[.030,.165,.0365],[.091,.023,.002],"recess");
 box("ejection-port cover",[.030,.180,.038],[.084,.006,.0025],"steel");
 // Raised external side features make the receiver read as a firearm silhouette, not a plain appliance.
 for(const z of [-.038,.038]){
  for(const x of [-.125,-.075,.075,.115])cyl("receiver external pin "+x+" "+z,[x,.137,z],.005,.003,"darkSteel","z",20);
  cyl("selector pivot "+z,[.073,.112,z],.009,.003,"steel","z",24);
  box("selector lever "+z,[.060,.126,z],[.035,.005,.003],"darkSteel");
  box("receiver seam "+z,[-.018,.205,z],[.19,.0018,.0018],"darkSteel");
 }
 // Barrel, gas tube and muzzle are exterior visual elements only.
 cyl("barrel exterior",[-.292,.158,0],.010,.285,"steel");
 cyl("barrel shoulder",[-.158,.158,0],.018,.026,"darkSteel");
 cyl("gas tube exterior",[-.205,.222,0],.014,.205,"darkSteel");
 cyl("gas tube collar",[-.105,.222,0],.018,.012,"steel");
 // Handguard with gently faceted wood profile and shallow cooling ribs.
 profile("lower wooden handguard",[[-.397,.158],[-.384,.198],[-.355,.207],[-.180,.207],[-.159,.188],[-.160,.145],[-.184,.130],[-.365,.132]],.078,"wood");
 profile("upper wooden handguard",[[-.375,.211],[-.356,.238],[-.194,.238],[-.173,.218],[-.180,.205],[-.355,.205]],.066,"woodDark");
 for(const z of [-.040,.040])for(let i=0;i<5;i++){
  box("handguard cooling groove "+z+" "+i,[-.345+i*.034,.174,z],[.003,.030,.002],"woodDark");
 }
 for(const z of [-.039,.039])box("handguard end ferrule "+z,[-.169,.177,z],[.012,.072,.003],"steel");
 // Front sight block and protective ears; rear sight is a simple external silhouette.
 box("front sight block",[-.438,.171,0],[.040,.078,.048],"steel");
 box("front sight base",[-.438,.215,0],[.050,.012,.058],"darkSteel");
 tube("front sight protective hood",[[-.459,.206,-.027],[-.459,.249,-.027],[-.459,.260,0],[-.459,.249,.027],[-.459,.206,.027]],.004,"steel");
 cyl("front sight post",[-.459,.241,0],.003,.028,"steel","y",16);
 box("rear sight block",[.116,.238,0],[.052,.042,.052],"darkSteel");
 box("rear sight leaf",[.116,.262,0],[.046,.008,.040],"steel");
 box("rear sight notch",[.116,.268,0],[.010,.003,.018],"recess");
 // Exterior muzzle brake silhouette: ported outer sleeve only.
 cyl("muzzle brake body",[-.468,.158,0],.017,.060,"darkSteel");
 cyl("muzzle brake collar",[-.435,.158,0],.019,.010,"steel");
 for(const z of [-.012,.012])box("muzzle brake side port "+z,[-.468,.158,z],[.030,.008,.003],"recess");
 // Fixed stock and butt pad.
 profile("fixed stock body",[[.112,.175],[.155,.190],[.235,.172],[.330,.132],[.410,.105],[.448,.088],[.452,.034],[.435,.018],[.390,.030],[.310,.068],[.220,.111],[.130,.137]],.060,"wood");
 box("stock comb",[.263,.174,0],[.150,.012,.064],"woodDark");
 box("stock buttplate",[.447,.060,0],[.018,.068,.064],"rubber");
 for(let i=0;i<7;i++)box("buttplate traction rib "+i,[.458,.032+i*.009,0],[.003,.002,.052],"darkSteel");
 // Grip and trigger guard silhouette, with no trigger mechanism geometry.
 profile("pistol grip",[[.040,.112],[.098,.108],[.118,.050],[.146,-.015],[.130,-.045],[.088,-.032],[.058,.027]],.046,"polymer");
 tube("trigger guard exterior",[[-.067,.108,-.026],[-.055,.065,-.026],[-.005,.056,-.026],[.021,.073,-.026],[.021,.108,-.026]],.004,"steel");
 // Curved external magazine shell with broad, closed low-poly body and ribs.
 profile("curved magazine shell",[[-.105,.123],[-.154,.090],[-.188,.042],[-.215,-.020],[-.209,-.055],[-.178,-.060],[-.145,-.018],[-.113,.047],[-.074,.103]],.044,"darkSteel");
 box("magazine upper collar",[-.105,.111,0],[.066,.018,.050],"steel");
 for(let z of [-.024,.024])for(let i=0;i<5;i++){
  tube("magazine rib "+z+" "+i,[[-.142-i*.008,.070-i*.027,z],[-.169-i*.008,.047-i*.027,z],[-.191-i*.006,.010-i*.027,z]],.0018,"steel",8);
 }
 box("magazine floorplate",[-.195,-.052,0],[.046,.008,.050],"steel");
 // Restrained external rivet heads and small fasteners; no moving parts.
 for(const x of [-.095,-.055,.010,.080])for(const z of [-.036,.036])cyl("external fastener "+x+" "+z,[x,.151,z],.0028,.002,"markings","z",16);
 // Small stamped markings are visual-only, kept subtle to avoid noisy text geometry.
 box("receiver maker plate",[-.025,.232,.034],[.055,.006,.0015],"darkSteel");
 for(let i=0;i<4;i++)box("maker plate engraving "+i,[-.044+i*.012,.233,.035],[.004,.001,.0008],"markings");
 const bounds=meshes.reduce((b,m)=>{m.computeWorldMatrix(true);const q=m.getBoundingInfo().boundingBox;return {minX:Math.min(b.minX,q.minimumWorld.x),maxX:Math.max(b.maxX,q.maximumWorld.x),minY:Math.min(b.minY,q.minimumWorld.y),maxY:Math.max(b.maxY,q.maximumWorld.y),minZ:Math.min(b.minZ,q.minimumWorld.z),maxZ:Math.max(b.maxZ,q.maximumWorld.z)};},{minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity,minZ:Infinity,maxZ:-Infinity});
 root.metadata={worldForge:{modelId:AK74_MODEL_ID,visualOnly:true,components:AK74_COMPONENTS,dimensionsMm:AK74_ENVELOPE_MM,bounds,construction:"offline authored hard-surface meshes with local wood grain and PBR environment response",qaRequired:true}};
 return {root,meshes,components:[...AK74_COMPONENTS],metadata:{triangleCount:meshes.reduce((n,m)=>n+(m.getTotalIndices?.()/3||0),0),visualOnly:true,bounds}};
}
