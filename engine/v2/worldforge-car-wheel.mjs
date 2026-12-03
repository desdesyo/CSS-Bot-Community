// SOLO GA — opaque, fully closed hyperrealistic road wheel.
// Every visible part is solid geometry: no paper-thin tread patches or open spoke shells.
export const CAR_WHEEL_SPEC=Object.freeze({
 name:"SOLO · Solid forged alloy car wheel",
 components:["closed radial tyre carcass","moulded three-row tread blocks","raised sidewall bead and lettering ribs","forged rim barrel and lips","ten solid swept alloy spokes","hub, five lug fasteners and valve"]
});
const TAU=Math.PI*2;
function opaque(B,scene,name,color,metallic,roughness){
 const m=new B.PBRMaterial(name,scene);
 m.albedoColor=B.Color3.FromHexString(color);
 m.metallic=metallic;m.roughness=roughness;
 m.alpha=1;m.transparencyMode=0;m.backFaceCulling=false;m.twoSidedLighting=true;
 m.forceDepthWrite=true;
 return m;
}
function meshFrom(B,scene,name,positions,indices,material,uvs){
 const m=new B.Mesh(name,scene),vd=new B.VertexData();
 vd.positions=positions;vd.indices=indices;
 if(uvs)vd.uvs=uvs;
 vd.normals=[];B.VertexData.ComputeNormals(positions,indices,vd.normals);
 vd.applyToMesh(m,true);m.material=material;m.isPickable=true;
 return m;
}
function lathe(B,scene,name,profile,material,segments=192){
 const p=[],idx=[],uv=[];
 for(let j=0;j<profile.length;j++){
  const [r,z]=profile[j];
  for(let i=0;i<=segments;i++){const a=TAU*i/segments;p.push(r*Math.cos(a),r*Math.sin(a),z);uv.push(i/segments,j/(profile.length-1));}
 }
 for(let j=0;j<profile.length-1;j++)for(let i=0;i<segments;i++){
  const a=j*(segments+1)+i,b=a+1,c=b+segments+1,d=a+segments+1;
  idx.push(a,b,d,b,c,d);
 }
 return meshFrom(B,scene,name,p,idx,material,uv);
}
function solidSpoke(B,scene,name,angle,material){
 const path=[[.17,-.078],[.27,-.108],[.45,-.082],[.72,-.044],[.765,-.012],[.75,.038],[.68,.066],[.43,.046],[.27,.084],[.17,.078]];
 const p=[],idx=[],n=path.length,z0=.205,z1=.292,c=Math.cos(angle),s=Math.sin(angle);
 for(const z of [z0,z1])for(const [r,t] of path)p.push(r*c-t*s,r*s+t*c,z);
 // Front and rear caps, plus a closed wall around every edge.
 for(let i=1;i<n-1;i++){idx.push(0,i,i+1);idx.push(n,n+i+1,n+i);}
 for(let i=0;i<n;i++){const k=(i+1)%n;idx.push(i,k,n+i,k,n+k,n+i);}
 return meshFrom(B,scene,name,p,idx,material);
}
function treadBlock(B,scene,name,angle,r,z,width,length,depth,material){
 const m=B.MeshBuilder.CreateBox(name,{width:length,height:depth,depth:width},scene);
 m.position.set(r*Math.cos(angle),r*Math.sin(angle),z);
 m.rotation.z=angle+Math.PI/2;m.material=material;m.isPickable=true;
 return m;
}
export function createCarWheel(B,scene,{scale=1}={}){
 if(!B?.Mesh||!B?.VertexData||!scene)throw new TypeError("Babylon.js and a scene are required.");
 if(!Number.isFinite(scale)||scale<=0)throw new RangeError("Scale must be positive.");
 const root=new B.TransformNode("SOLO solid hyperrealistic alloy car wheel",scene);root.scaling.setAll(scale);
 const meshes=[],add=m=>{m.parent=root;m.isPickable=true;meshes.push(m);return m;};
 const tyre=opaque(B,scene,"Tyre · opaque carbon-black radial rubber","#111315",0,.94);
 const side=opaque(B,scene,"Tyre · satin sidewall rubber","#1b1e20",0,.88);
 const tread=opaque(B,scene,"Tyre · solid raised tread compound","#24282a",0,.96);
 const groove=opaque(B,scene,"Tyre · recessed siping","#080a0b",0,1);
 const alloy=opaque(B,scene,"Wheel · forged graphite alloy","#555e66",.88,.27);
 const face=opaque(B,scene,"Wheel · machined bright alloy","#b7c0c6",.94,.2);
 const dark=opaque(B,scene,"Wheel · recessed graphite pockets","#20262b",.82,.36);
 const steel=opaque(B,scene,"Wheel · lug steel","#aeb5ba",.95,.22);
 const cap=opaque(B,scene,"Wheel · centre cap enamel","#151b20",.72,.28);
 const rubberValve=opaque(B,scene,"Valve · black rubber","#090b0c",0,.92);
 // Closed, continuous tyre cross-section. The profile returns to its start and seals the carcass.
 add(lathe(B,scene,"Continuous sealed radial tyre carcass",[
  [.635,-.205],[.655,-.238],[.705,-.258],[.765,-.252],[.825,-.222],[.885,-.168],[.935,-.102],[.972,-.042],[.986,0],[.972,.042],[.935,.102],[.885,.168],[.825,.222],[.765,.252],[.705,.258],[.655,.238],[.635,.205],[.635,-.205]
 ],tyre,256));
 // Thick sidewall bands and moulded bead ribs on both faces.
 for(const z of [-.222,.222]){
  add(lathe(B,scene,"Raised tyre sidewall bead",[[.642,z-.012],[.66,z-.017],[.69,z-.014],[.706,z],[.69,z+.014],[.66,z+.017],[.642,z+.012]],side,192));
  for(const r of [.735,.755,.775])add(lathe(B,scene,"Fine moulded sidewall rib",[[r-.004,z-.004],[r,z-.006],[r+.004,z],[r,z+.006],[r-.004,z+.004]],side,192));
 }
 // Deep channels are inset between solid tread rows.
 for(const z of [-.145,0,.145])add(lathe(B,scene,"Circumferential tread channel",[[.966,z-.012],[.982,z-.008],[.988,z],[.982,z+.008],[.966,z+.012]],groove,256));
 // Three staggered rows of actual 3D rubber blocks; each block has six closed faces.
 const rows=[{z:-.145,count:48,r:.975,w:.105,l:.092,d:.028},{z:0,count:52,r:.991,w:.105,l:.088,d:.03},{z:.145,count:48,r:.975,w:.105,l:.092,d:.028}];
 for(let row=0;row<rows.length;row++){
  const q=rows[row],step=TAU/q.count;
  for(let i=0;i<q.count;i++)add(treadBlock(B,scene,"Solid moulded tread lug",i*step+(row===2?step*.5:0),q.r,q.z,q.w,q.l,q.d,tread));
 }
 // Sculpted inner barrel, front/rear stepped rim lips and machined bead seats.
 add(lathe(B,scene,"One-piece forged rim barrel",[[.565,-.225],[.605,-.232],[.635,-.215],[.642,.215],[.605,.232],[.565,.225],[.565,-.225]],alloy,192));
 add(lathe(B,scene,"Front machined rim flange",[[.59,.205],[.625,.212],[.65,.229],[.667,.247],[.66,.263],[.638,.26],[.62,.24],[.59,.225]],face,192));
 add(lathe(B,scene,"Rear rim flange",[[.59,-.205],[.625,-.212],[.65,-.229],[.667,-.247],[.66,-.263],[.638,-.26],[.62,-.24],[.59,-.225]],alloy,192));
 add(lathe(B,scene,"Recessed spoke-bay backing",[[.17,.278],[.57,.278],[.615,.27],[.57,.258],[.17,.258],[.17,.278]],dark,192));
 // Ten fully enclosed swept spokes, each with a separate machined centre highlight.
 for(let i=0;i<10;i++){
  const a=TAU*i/10;
  add(solidSpoke(B,scene,"Closed sculpted forged spoke "+(i+1),a,alloy));
  const x=.49*Math.cos(a),y=.49*Math.sin(a);
  const stripe=B.MeshBuilder.CreateBox("Raised machined spoke inlay",{width:.018,height:.285,depth:.012},scene);
  stripe.position.set(x,y,.299);stripe.rotation.z=a;stripe.material=face;add(stripe);
 }
 // Hub boss, stepped centre cap, five lug wells and real hex fasteners.
 add(lathe(B,scene,"Central hub boss",[[.105,.27],[.16,.282],[.195,.302],[.205,.326],[.18,.345],[.105,.345]],alloy,160));
 add(lathe(B,scene,"Machined centre-cap bezel",[[.105,.337],[.132,.35],[.146,.365],[.132,.38],[.105,.38]],face,160));
 add(lathe(B,scene,"Centre-cap enamel face",[[0,.374],[.105,.374],[.112,.383],[.105,.39],[0,.39]],cap,160));
 for(let i=0;i<5;i++){
  const a=TAU*i/5+.18,x=.235*Math.cos(a),y=.235*Math.sin(a);
  const seat=B.MeshBuilder.CreateCylinder("Recessed lug well",{diameter:.09,height:.018,tessellation:40},scene);seat.position.set(x,y,.292);seat.material=dark;add(seat);
  const nut=B.MeshBuilder.CreateCylinder("Solid hex wheel fastener",{diameter:.064,height:.04,tessellation:6},scene);nut.position.set(x,y,.319);nut.material=steel;add(nut);
  const socket=B.MeshBuilder.CreateCylinder("Hex fastener socket",{diameter:.022,height:.004,tessellation:6},scene);socket.position.set(x,y,.341);socket.material=dark;add(socket);
 }
 // Valve stem, base, cap and a small retaining detail.
 const va=.42,vx=.59*Math.cos(va),vy=.59*Math.sin(va);
 const valve=B.MeshBuilder.CreateCylinder("Rubber inflation valve stem",{diameter:.022,height:.105,tessellation:24},scene);valve.position.set(vx,vy,.292);valve.rotation.x=.22;valve.material=rubberValve;add(valve);
 const valveBase=B.MeshBuilder.CreateCylinder("Valve metal base",{diameter:.046,height:.026,tessellation:32},scene);valveBase.position.set(vx,vy,.275);valveBase.material=steel;add(valveBase);
 const valveCap=B.MeshBuilder.CreateCylinder("Valve dust cap",{diameter:.028,height:.028,tessellation:24},scene);valveCap.position.set(vx,vy,.348);valveCap.material=dark;add(valveCap);
 // Enforce opaque rendering on every mesh and material, including future additions.
 for(const m of meshes){m.material.alpha=1;m.material.transparencyMode=0;m.material.backFaceCulling=false;m.material.twoSidedLighting=true;m.material.forceDepthWrite=true;}
 root.rotation.set(0,0,0);
 return {root,meshes,materials:{tyre,side,tread,groove,alloy,face,dark,steel,cap},components:CAR_WHEEL_SPEC.components};
}
