// MP5A3 clean-room exterior candidate. Independent geometry; no accepted asset imports.
export const MP5A3_CLEAN_ID = 'mp5a3-cleanroom-20261202-c1';
export const MP5A3_PROFILE = Object.freeze({
  variant: 'MP5A3, retractable stock, standard handguard, 30-round curved magazine',
  units: 'metres',
  overallLengthExtended: 0.694,
  overallLengthCollapsed: 0.535,
  overallHeight: 0.260,
  overallWidth: 0.050,
  barrelLength: 0.225,
  sightRadius: 0.340,
  emptyWeightKg: 3.25,
  source: 'H&K Military/LE Catalog 2018; values are published external specifications, not factory drawings or tolerances'
});
export const MP5A3_REFERENCE_SOURCES = Object.freeze([
  {id:'iwm-left',url:'https://media.iwm.org.uk/ciim5/247/528/large_000000.jpg',page:'https://www.iwm.org.uk/collections/item/object/30030054',role:'museum specimen, side A; overall silhouette and finish',license:'IWM rights apply; reference only, not redistributed'},
  {id:'iwm-right',url:'https://media.iwm.org.uk/ciim5/247/527/large_000000.jpg',page:'https://www.iwm.org.uk/collections/item/object/30030054',role:'same catalogued specimen, opposite side',license:'IWM rights apply; reference only, not redistributed'},
  {id:'hk-brochure',url:'https://hk-manuals.s3.amazonaws.com/files/Catalogs/Product_Flyers/HK_Weapons_Systems.pdf#page=21',role:'H&K MP5A3 component callouts and variant confirmation',license:'manufacturer publication; reference only'},
  {id:'hk-specs',url:'https://hk-manuals.s3.amazonaws.com/files/Catalogs/Military/HK_Military_LE_Catalog_2018.pdf#page=41',role:'external dimension profile',license:'manufacturer publication; reference only'},
  {id:'commons-profile',url:'https://commons.wikimedia.org/wiki/File:MP5A3.jpg',role:'public-domain side silhouette cross-check',license:'Public domain'}
]);

const finite = Number.isFinite;
const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
const vec = (B,p)=>new B.Vector3(p[0],p[1],p[2]);

function material(B,scene,name,color,metallic,roughness){
  const m=new B.PBRMaterial(name,scene);
  m.albedoColor=B.Color3.FromHexString(color);
  m.metallic=metallic;m.roughness=roughness;
  return m;
}
function finish(mesh,root,name,mat,parts){
  mesh.name=name;mesh.material=mat;mesh.parent=root;mesh.isPickable=true;
  mesh.metadata={worldForge:{candidate:MP5A3_CLEAN_ID,part:name,nonFunctional:true}};
  parts.push(mesh);return mesh;
}
function roundedPrism(B,scene,root,parts,name,size,pos,mat,radius=.004,rotation=[0,0,0],subdivisions=8){
  const mesh=B.MeshBuilder.CreateBox(name,{width:size[0],height:size[1],depth:size[2],subdivisions},scene,true);
  const p=mesh.getVerticesData(B.VertexBuffer.PositionKind),h=size.map(v=>v*.5),core=h.map(v=>Math.max(.0005,v-radius));
  for(let i=0;i<p.length;i+=3){
    const q=[p[i],p[i+1],p[i+2]],c=q.map((v,j)=>clamp(v,-core[j],core[j]));
    const d=q.map((v,j)=>v-c[j]),len=Math.hypot(...d);
    if(len>1e-9)for(let j=0;j<3;j++)p[i+j]=c[j]+d[j]*radius/len;
  }
  mesh.updateVerticesData(B.VertexBuffer.PositionKind,p);
  const n=[];B.VertexData.ComputeNormals(p,mesh.getIndices(),n);mesh.updateVerticesData(B.VertexBuffer.NormalKind,n);
  mesh.position.set(...pos);mesh.rotation.set(...rotation);
  return finish(mesh,root,name,mat,parts);
}
function loft(B,scene,root,parts,name,stations,mat,{sides=40,exponent=4.2}={}){
  const positions=[],indices=[],uvs=[],n=Math.max(16,sides),pow=2/exponent;
  for(let i=0;i<stations.length;i++){
    const [x,cy,ry,rz]=stations[i];
    for(let j=0;j<n;j++){
      const a=j/n*Math.PI*2,cs=Math.cos(a),sn=Math.sin(a);
      positions.push(x,cy+ry*Math.sign(sn)*Math.pow(Math.abs(sn),pow),rz*Math.sign(cs)*Math.pow(Math.abs(cs),pow));
      uvs.push(i/(stations.length-1),j/n);
      if(i<stations.length-1){const p=i*n+j,q=i*n+(j+1)%n;indices.push(p,p+n,q,q,p+n,q+n);}
    }
  }
  const first=positions.length/3;positions.push(stations[0][0],stations[0][1],0);uvs.push(0,.5);
  const last=stations[stations.length-1],end=first+1;positions.push(last[0],last[1],0);uvs.push(1,.5);
  for(let j=0;j<n;j++){const k=(j+1)%n;indices.push(first,j,k);const a=(stations.length-1)*n+j,b=(stations.length-1)*n+k;indices.push(end,b,a);}
  const mesh=new B.Mesh(name,scene),vd=new B.VertexData();vd.positions=positions;vd.indices=indices;vd.uvs=uvs;vd.normals=[];
  B.VertexData.ComputeNormals(positions,indices,vd.normals);vd.applyToMesh(mesh,true);
  return finish(mesh,root,name,mat,parts);
}
function tube(B,scene,root,parts,name,path,radius,mat,tessellation=16){
  const mesh=B.MeshBuilder.CreateTube(name,{path:path.map(p=>vec(B,p)),radius,tessellation,cap:B.Mesh.CAP_ALL,updatable:false},scene);
  return finish(mesh,root,name,mat,parts);
}
function profile(B,scene,root,parts,name,points,depth,mat){
  // Convex side-profile extrusion with real front, rear and perimeter faces.
  const positions=[],indices=[],n=points.length,z0=-depth/2,z1=depth/2;
  for(const z of [z0,z1])for(const p of points)positions.push(p[0],p[1],z);
  const c0=positions.length/3;positions.push(points.reduce((s,p)=>s+p[0],0)/n,points.reduce((s,p)=>s+p[1],0)/n,z0);
  const c1=positions.length/3;positions.push(points.reduce((s,p)=>s+p[0],0)/n,points.reduce((s,p)=>s+p[1],0)/n,z1);
  for(let i=0;i<n;i++){const j=(i+1)%n;indices.push(c0,j,i);indices.push(c1,n+i,n+j);indices.push(i,j,n+i,j,n+j,n+i);}
  const mesh=new B.Mesh(name,scene),vd=new B.VertexData();vd.positions=positions;vd.indices=indices;vd.normals=[];B.VertexData.ComputeNormals(positions,indices,vd.normals);vd.applyToMesh(mesh,true);
  return finish(mesh,root,name,mat,parts);
}
function textDecal(B,scene,root,parts,name,text,width,height,z,matColor='#b7b9b0'){
  const tex=new B.DynamicTexture(name+' texture',{width:512,height:128},scene,false);
  tex.hasAlpha=true;const c=tex.getContext();c.clearRect(0,0,512,128);c.fillStyle=matColor;c.font='bold 42px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(text,256,64);tex.update();
  const m=new B.StandardMaterial(name+' material',scene);m.diffuseTexture=tex;m.opacityTexture=tex;m.useAlphaFromDiffuseTexture=true;m.disableLighting=true;m.backFaceCulling=false;
  const plane=B.MeshBuilder.CreatePlane(name,{width,height},scene);plane.position.set(.015,.035,z);plane.rotation.y=z<0?Math.PI:0;
  return finish(plane,root,name,m,parts);
}
export function buildMP5A3CleanGeometry(){
  // Geometry manifest is deliberately independent of the accepted in-game preset.
  const x={muzzle:-.347,frontSight:-.286,receiverFront:-.112,receiverRear:.145,rearSight:.054,stockEnd:.347};
  return {candidateId:MP5A3_CLEAN_ID,profile:MP5A3_PROFILE,referenceSources:MP5A3_REFERENCE_SOURCES,
    axes:'X=muzzle-to-stock; Y=vertical; Z=weapon width',landmarks:x,
    componentPlan:['receiver shell','upper cover','lower trigger housing','handguard','barrel','muzzle','front sight','rear diopter','cocking tube','charging handle','telescoping stock rails','stock shoulder pad','pistol grip','trigger guard','trigger','curved magazine','magazine well','selector details','fasteners','surface markings'],
    inferred:['hidden surfaces not shown in the references','internal mechanism','underside details with no reference coverage']};
}
export function createMP5A3CleanMeshes(B,scene){
  if(!B?.MeshBuilder||!scene)throw new TypeError('Babylon.js scene required.');
  const root=new B.TransformNode('MP5A3 clean-room candidate '+MP5A3_CLEAN_ID,scene),parts=[];
  const steel=material(B,scene,'MP5A3 | parkerized steel','#242927',.78,.48);
  const edge=material(B,scene,'MP5A3 | worn steel edges','#48504a',.82,.36);
  const polymer=material(B,scene,'MP5A3 | black polymer','#171b19',.05,.82);
  const polymerHi=material(B,scene,'MP5A3 | polymer highlights','#252a26',.08,.7);
  const recess=material(B,scene,'MP5A3 | deep recesses','#090c0b',.12,.92);
  const rubber=material(B,scene,'MP5A3 | stock rubber','#101311',.02,.94);
  const markings=material(B,scene,'MP5A3 | markings','#c0c0b2',.05,.7);

  // Receiver envelope and formed upper cover: rounded, shallow pressed-metal profile.
  loft(B,scene,root,parts,'Upper receiver shell',[
    [-.118,.038,.030,.021],[-.108,.040,.037,.024],[-.085,.041,.039,.025],
    [-.045,.041,.039,.025],[.015,.041,.038,.025],[.078,.040,.037,.024],
    [.124,.038,.035,.023],[.145,.034,.027,.020]
  ],steel,{sides:48,exponent:4.8});
  roundedPrism(B,scene,root,parts,'Receiver top seam cover',[.245,.009,.044],[.012,.079,0],edge,.004);
  roundedPrism(B,scene,root,parts,'Rear receiver cap',[.024,.061,.046],[.137,.028,0],steel,.008);
  roundedPrism(B,scene,root,parts,'Front receiver collar',[.025,.061,.046],[-.111,.032,0],edge,.006);
  for(const z of [-.0248,.0248]){
    roundedPrism(B,scene,root,parts,'Receiver pressed side rib',[.205,.004,.0018],[.005,.018,z],edge,.001);
    for(const px of [-.086,-.058,.096,.121]){
      const pin=B.MeshBuilder.CreateCylinder('Receiver flush pin',{height:.002,diameter:.009,tessellation:24},scene);
      pin.position.set(px,.006,z*1.025);pin.rotation.x=Math.PI/2;finish(pin,root,'Receiver flush pin',edge,parts);
    }
  }
  // Ejection-port recess and raised cover on the visible side.
  roundedPrism(B,scene,root,parts,'Ejection port dark recess',[.068,.019,.002],[-.018,.047,-.026],recess,.003);
  roundedPrism(B,scene,root,parts,'Ejection port cover',[.054,.012,.003],[-.005,.052,-.028],steel,.003);
  roundedPrism(B,scene,root,parts,'Port rear bevel',[.006,.021,.003],[-.054,.045,-.027],edge,.002);

  // Standard handguard with a tapered rounded nose and shallow longitudinal ribs.
  loft(B,scene,root,parts,'Slimline handguard',[
    [-.282,.024,.019,.022],[-.273,.026,.026,.024],[-.25,.027,.027,.024],
    [-.205,.027,.027,.024],[-.16,.027,.026,.024],[-.133,.031,.022,.022],[-.119,.035,.014,.018]
  ],polymer,{sides:40,exponent:3.6});
  for(const z of [-.0228,.0228])for(let i=0;i<13;i++){
    const px=-.265+i*.0102;
    roundedPrism(B,scene,root,parts,'Handguard grip rib',[.004,.033,.0015],[px,.026,z],polymerHi,.001);
  }
  for(const z of [-.0248,.0248]){
    roundedPrism(B,scene,root,parts,'Handguard rear collar',[.012,.048,.003],[-.126,.03,z],edge,.003);
    roundedPrism(B,scene,root,parts,'Handguard front collar',[.009,.047,.003],[-.272,.03,z],polymerHi,.003);
  }

  // Barrel and muzzle are exterior visual components only.
  const barrel=B.MeshBuilder.CreateCylinder('Barrel',{height:.225,diameter:.012,tessellation:48,subdivisions:2},scene);
  barrel.rotation.z=Math.PI/2;barrel.position.set(-.2345,.051,0);finish(barrel,root,'Barrel',steel,parts);
  const muzzle=B.MeshBuilder.CreateCylinder('Muzzle collar',{height:.012,diameter:.018,tessellation:40},scene);
  muzzle.rotation.z=Math.PI/2;muzzle.position.set(-.341,.051,0);finish(muzzle,root,'Muzzle collar',edge,parts);
  const muzzleFace=B.MeshBuilder.CreateCylinder('Muzzle face',{height:.002,diameter:.012,tessellation:40},scene);
  muzzleFace.rotation.z=Math.PI/2;muzzleFace.position.set(-.347,.051,0);finish(muzzleFace,root,'Muzzle face',recess,parts);

  // Front post/hood and rotary rear sight silhouette.
  roundedPrism(B,scene,root,parts,'Front sight base',[.028,.035,.032],[-.286,.075,0],steel,.008);
  roundedPrism(B,scene,root,parts,'Front sight hood left',[.012,.051,.010],[-.286,.105,-.012],edge,.005);
  roundedPrism(B,scene,root,parts,'Front sight hood right',[.012,.051,.010],[-.286,.105,.012],edge,.005);
  roundedPrism(B,scene,root,parts,'Front sight bridge',[.012,.009,.034],[-.286,.128,0],steel,.004);
  roundedPrism(B,scene,root,parts,'Front sight blade',[.003,.024,.003],[-.286,.114,0],markings,.001);
  roundedPrism(B,scene,root,parts,'Rear sight base',[.036,.018,.040],[.055,.084,0],steel,.006);
  const drum=B.MeshBuilder.CreateCylinder('Rear diopter drum',{height:.042,diameter:.026,tessellation:48},scene);
  drum.rotation.x=Math.PI/2;drum.position.set(.055,.098,0);finish(drum,root,'Rear diopter drum',edge,parts);
  const aperture=B.MeshBuilder.CreateCylinder('Rear aperture face',{height:.044,diameter:.014,tessellation:40},scene);
  aperture.rotation.x=Math.PI/2;aperture.position.set(.055,.098,0);finish(aperture,root,'Rear aperture face',recess,parts);

  // Cocking tube and handle on the upper front section.
  loft(B,scene,root,parts,'Cocking tube',[
    [-.17,.071,.010,.010],[-.15,.073,.011,.011],[-.085,.073,.011,.011],[-.072,.070,.009,.009]
  ],edge,{sides:32,exponent:2.2});
  roundedPrism(B,scene,root,parts,'Cocking handle base',[.026,.012,.012],[-.087,.083,0],steel,.003);
  roundedPrism(B,scene,root,parts,'Cocking handle knob',[.013,.014,.014],[-.077,.092,0],edge,.004);

  // Lower receiver, trigger housing and ergonomic grip profile.
  profile(B,scene,root,parts,'Lower trigger housing',[
    [-.105,.012],[-.083,-.014],[-.052,-.028],[.071,-.026],[.12,-.008],[.126,.015],[-.08,.019]
  ],.046,polymer);
  profile(B,scene,root,parts,'Pistol grip',[
    [-.006,-.026],[.055,-.028],[.047,-.069],[.019,-.122],[-.008,-.128],[-.037,-.111],[-.021,-.066]
  ],.044,polymer);
  roundedPrism(B,scene,root,parts,'Grip heel',[.052,.010,.047],[.006,-.125,0],polymerHi,.004);
  // Grip texture panels.
  for(const z of [-.023,.023])for(let i=0;i<8;i++){
    roundedPrism(B,scene,root,parts,'Grip texture groove',[.003,.008,.001],[-.012+i*.004,-.075,z],recess,.0005);
  }

  // Trigger guard and trigger: closed, non-functional exterior geometry.
  tube(B,scene,root,parts,'Trigger guard',[
    [-.047,-.028,-.024],[-.048,-.067,-.024],[-.030,-.081,-.024],[.032,-.081,-.024],[.047,-.066,-.024],[.043,-.03,-.024]
  ],.0022,edge,16);
  tube(B,scene,root,parts,'Trigger',[
    [.012,-.031,-.025],[.015,-.051,-.025],[.005,-.064,-.025]
  ],.0018,edge,12);
  roundedPrism(B,scene,root,parts,'Selector axle',[.009,.009,.003],[.069,-.006,-.025],edge,.003);
  roundedPrism(B,scene,root,parts,'Selector lever',[.021,.005,.003],[.079,-.004,-.028],edge,.002,[0,0,.3]);
  for(let i=0;i<3;i++)roundedPrism(B,scene,root,parts,'Selector pictogram mark',[.004,.002,.001],[.047+i*.008,-.015,-.026],markings,.0005);

  // Curved 30-round magazine, built as a smooth variable-section volume.
  loft(B,scene,root,parts,'Curved 30-round magazine',[
    [-.004,-.035,.010,.011],[-.006,-.052,.012,.012],[-.012,-.073,.013,.012],
    [-.021,-.095,.013,.011],[-.033,-.116,.012,.010],[-.044,-.132,.009,.009]
  ],steel,{sides:36,exponent:3.2});
  roundedPrism(B,scene,root,parts,'Magazine floorplate',[.024,.006,.020],[-.044,-.137,0],edge,.002,[0,0,-.25]);
  for(const z of [-.010,.010]){
    roundedPrism(B,scene,root,parts,'Magazine side reinforcement rib',[.004,.066,.001],[-.022,-.088,z],edge,.001,[0,0,-.25]);
  }

  // Telescoping stock: twin guide rods, bridge, cheek line and rubber butt pad.
  for(const z of [-.010,.010]){
    const rod=B.MeshBuilder.CreateCylinder('Stock guide rail',{height:.154,diameter:.006,tessellation:24},scene);
    rod.rotation.z=Math.PI/2;rod.position.set(.235,.039,z);finish(rod,root,'Stock guide rail',edge,parts);
  }
  roundedPrism(B,scene,root,parts,'Stock receiver collar',[.026,.064,.044],[.151,.034,0],steel,.006);
  roundedPrism(B,scene,root,parts,'Stock cheek bridge',[.112,.009,.030],[.248,.071,0],polymer,.004);
  roundedPrism(B,scene,root,parts,'Stock lower bridge',[.106,.008,.026],[.249,-.002,0],polymer,.004);
  profile(B,scene,root,parts,'Retractable stock shoulder pad',[
    [.286,.068],[.328,.070],[.347,.052],[.347,-.022],[.331,-.040],[.292,-.028]
  ],.038,rubber);
  roundedPrism(B,scene,root,parts,'Buttpad rear face',[.006,.087,.040],[.345,.019,0],rubber,.006);
  for(const z of [-.019,.019]){
    roundedPrism(B,scene,root,parts,'Stock pad grip rib',[.006,.046,.001],[.338,.018,z],polymerHi,.002);
  }

  // Magazine catch, sling loops and external fasteners.
  roundedPrism(B,scene,root,parts,'Magazine release button',[.012,.014,.005],[-.028,-.008,-.027],edge,.003);
  tube(B,scene,root,parts,'Front sling loop',[
    [-.13,-.012,-.025],[-.14,-.022,-.025],[-.13,-.031,-.025],[-.115,-.027,-.025]
  ],.0016,edge,10);
  tube(B,scene,root,parts,'Rear sling loop',[
    [.128,-.012,-.024],[.139,-.023,-.024],[.132,-.034,-.024],[.119,-.03,-.024]
  ],.0016,edge,10);
  textDecal(B,scene,root,parts,'Receiver marking','MP5 A3',.065,.012,-.026);
  // Thin edge highlights and a few restrained stamped marks preserve material readability.
  for(const z of [-.025,.025]){
    roundedPrism(B,scene,root,parts,'Receiver lower seam',[.16,.0015,.001],[.01,-.002,z],edge,.0005);
  }
  // Fit the authored exterior envelope to the published MP5A3 dimensions without changing part relationships.
  root.computeWorldMatrix(true);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const mesh of parts){
    mesh.computeWorldMatrix(true);
    const bb=mesh.getBoundingInfo().boundingBox;
    const lo=bb.minimumWorld,hi=bb.maximumWorld;
    min[0]=Math.min(min[0],lo.x);min[1]=Math.min(min[1],lo.y);min[2]=Math.min(min[2],lo.z);
    max[0]=Math.max(max[0],hi.x);max[1]=Math.max(max[1],hi.y);max[2]=Math.max(max[2],hi.z);
  }
  root.scaling.set(
    MP5A3_PROFILE.overallLengthExtended/(max[0]-min[0]),
    MP5A3_PROFILE.overallHeight/(max[1]-min[1]),
    MP5A3_PROFILE.overallWidth/(max[2]-min[2])
  );
  root.computeWorldMatrix(true);
  root.metadata={worldForge:{candidateId:MP5A3_CLEAN_ID,profile:MP5A3_PROFILE,sourceCount:MP5A3_REFERENCE_SOURCES.length,method:'constrained-reference-reconstruction',photogrammetry:false,inferred:['hidden surfaces','internal mechanism','unseen underside']},nonFunctional:true};
  return {root,meshes:[root,...parts],parts,profile:MP5A3_PROFILE,manifest:buildMP5A3CleanGeometry(),authoredBounds:{min,max},dimensionFit:{x:MP5A3_PROFILE.overallLengthExtended/(max[0]-min[0]),y:MP5A3_PROFILE.overallHeight/(max[1]-min[1]),z:MP5A3_PROFILE.overallWidth/(max[2]-min[2])}};
}
