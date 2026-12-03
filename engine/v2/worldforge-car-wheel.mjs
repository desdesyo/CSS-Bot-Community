// SOLO GA authored hyperrealistic road wheel.
// Full tyre cross-section, sculpted alloy spokes, real tread relief, valve and hardware.
export const CAR_WHEEL_SPEC=Object.freeze({
 name:"SOLO · Hyperrealistic alloy car wheel",
 components:["black radial tyre","moulded tread blocks and grooves","curved alloy rim barrel","machined multi-spoke face","hub and lug nuts","rubber valve stem"]
});
const TAU=Math.PI*2;
const V=(B,x,y,z)=>new B.Vector3(x,y,z);
function mat(B,scene,name,color,metallic,roughness){
 const m=new B.PBRMaterial(name,scene);m.albedoColor=B.Color3.FromHexString(color);m.metallic=metallic;m.roughness=roughness;return m;
}
function lathe(B,scene,name,profile,material,segments=160){
 const p=[],idx=[],uv=[];
 for(let j=0;j<profile.length;j++){
  const [r,z]=profile[j];
  for(let i=0;i<=segments;i++){const a=TAU*i/segments;p.push(r*Math.cos(a),r*Math.sin(a),z);uv.push(i/segments,j/(profile.length-1));}
 }
 for(let j=0;j<profile.length-1;j++)for(let i=0;i<segments;i++){
  const a=j*(segments+1)+i,b=a+1,c=b+segments+1,d=a+segments+1;idx.push(a,b,d,b,c,d);
 }
 const mesh=new B.Mesh(name,scene),vd=new B.VertexData();vd.positions=p;vd.indices=idx;vd.uvs=uv;B.VertexData.ComputeNormals(p,idx,vd.normals=[]);vd.applyToMesh(mesh,true);mesh.material=material;return mesh;
}
function patch(B,scene,name,theta0,theta1,r0,r1,z0,z1,material,segments=3){
 const p=[],idx=[];
 for(let j=0;j<=1;j++)for(let i=0;i<=segments;i++){
  const a=theta0+(theta1-theta0)*i/segments,r=j?r1:r0;
  p.push(r*Math.cos(a),r*Math.sin(a),j?z1:z0);
 }
 for(let i=0;i<segments;i++){const a=i,b=i+1,c=segments+2+i,d=segments+1+i;idx.push(a,b,d,b,c,d);}
 const m=new B.Mesh(name,scene),vd=new B.VertexData();vd.positions=p;vd.indices=idx;B.VertexData.ComputeNormals(p,idx,vd.normals=[]);vd.applyToMesh(m,true);m.material=material;return m;
}
function spokeMesh(B,scene,name,angle,material){
 // Swept tapered spoke with a subtle dog-leg, extruded through the wheel face.
 const path=[[.17,-.075],[.28,-.105],[.47,-.075],[.72,-.038],[.745,.012],[.69,.052],[.43,.035],[.27,.075],[.17,.075]];
 const p=[],idx=[];const c=Math.cos(angle),s=Math.sin(angle);
 for(const z of [.205,.285])for(const [r,t] of path){const x=r*c-t*s,y=r*s+t*c;p.push(x,y,z);}
 const n=path.length;for(let i=0;i<n;i++){const k=(i+1)%n;idx.push(i,k,n+i,k,n+k,n+i);}
 for(let i=1;i<n-1;i++){idx.push(0,i,i+1);idx.push(n,n+i+1,n+i);}
 const m=new B.Mesh(name,scene),vd=new B.VertexData();vd.positions=p;vd.indices=idx;B.VertexData.ComputeNormals(p,idx,vd.normals=[]);vd.applyToMesh(m,true);m.material=material;return m;
}
export function createCarWheel(B,scene,{scale=1}={}){
 if(!B?.Mesh||!B?.VertexData||!scene)throw new TypeError("Babylon.js and a scene are required.");
 if(!Number.isFinite(scale)||scale<=0)throw new RangeError("Scale must be positive.");
 const root=new B.TransformNode("SOLO hyperrealistic alloy car wheel",scene);root.scaling.setAll(scale);
 const meshes=[],add=m=>{m.parent=root;m.isPickable=true;meshes.push(m);return m;};
 const tyre=mat(B,scene,"Tyre · deep carbon black radial rubber","#101214",0,.92);
 const side=mat(B,scene,"Tyre · satin sidewall rubber","#17191b",0,.82);
 const tread=mat(B,scene,"Tyre · raised tread compound","#202326",0,.94);
 const groove=mat(B,scene,"Tyre · deep siping shadow","#080a0b",0,1);
 const alloy=mat(B,scene,"Wheel · forged graphite alloy","#555d64",.88,.24);
 const face=mat(B,scene,"Wheel · machined bright alloy","#aeb6bc",.92,.19);
 const dark=mat(B,scene,"Wheel · recessed graphite pockets","#20262b",.8,.34);
 const steel=mat(B,scene,"Wheel · lug steel","#a4a9ad",.94,.2);
 const cap=mat(B,scene,"Wheel · centre cap enamel","#151b20",.72,.26);
 const rubberValve=mat(B,scene,"Valve · black rubber","#090b0c",0,.9);
 // Radial tyre section: rounded shoulders, thick sidewalls and crowned tread.
 add(lathe(B,scene,"Continuous sculpted black tyre",[
  [.675,-.245],[.715,-.255],[.77,-.245],[.825,-.215],[.875,-.165],[.925,-.095],[.965,-.035],[.982,0],[.965,.035],[.925,.095],[.875,.165],[.825,.215],[.77,.245],[.715,.255],[.675,.245],[.665,.18],[.665,-.18],[.675,-.245]
 ],tyre,192));
 // Sidewall raised bead rings and protective ribs.
 for(const z of [-.205,.205]){
  add(lathe(B,scene,"Tyre sidewall bead ring",[[.684,z-.012],[.704,z-.009],[.714,z],[.704,z+.009],[.684,z+.012]],side,160));
  add(lathe(B,scene,"Tyre sidewall fine moulded rib",[[.742,z-.006],[.75,z-.004],[.754,z],[.75,z+.004],[.742,z+.006]],side,160));
 }
 // Tread pattern: staggered shoulder blocks and centre chevrons, each physically raised.
 const rows=[{r0:.895,r1:.952,z:-.095,w:.115},{r0:.895,r1:.952,z:.095,w:.115},{r0:.945,r1:.973,z:0,w:.13}];
 for(let row=0;row<rows.length;row++){
  const q=rows[row],count=row===2?44:38,step=TAU/count;
  for(let i=0;i<count;i++){
   const a=i*step+(row===1?step*.5:0),half=step*.34;
   const z0=q.z-q.w/2,z1=q.z+q.w/2;
   add(patch(B,scene,"Individual raised tyre tread block",a-half,a+half,q.r0,q.r1,z0,z1,tread,2));
  }
 }
 // Deep circumferential channels between tread rows.
 for(const z of [-.16,0,.16]){
  add(lathe(B,scene,"Circumferential tread channel",[[.958,z-.009],[.971,z-.004],[.974,z],[.971,z+.004],[.958,z+.009]],groove,192));
 }
 // One-piece inner barrel and stepped outer rim lip.
 add(lathe(B,scene,"Forged alloy rim barrel",[[.57,-.225],[.61,-.23],[.635,-.205],[.64,.205],[.61,.23],[.57,.225],[.57,-.225]],alloy,160));
 add(lathe(B,scene,"Machined outer rim lip",[[.615,.205],[.635,.212],[.652,.225],[.665,.245],[.65,.258],[.632,.245],[.615,.225]],face,160));
 add(lathe(B,scene,"Inner rim bead seat",[[.615,-.205],[.635,-.212],[.652,-.225],[.665,-.245],[.65,-.258],[.632,-.245],[.615,-.225]],alloy,160));
 // Dark pockets and ten individually sculpted swept spokes.
 add(lathe(B,scene,"Recessed spoke-bay backing",[[.19,.286],[.57,.286],[.615,.274],[.57,.265],[.19,.265]],dark,160));
 for(let i=0;i<10;i++){
  const a=TAU*i/10;
  add(spokeMesh(B,scene,"Sculpted forged alloy spoke "+(i+1),a,alloy));
  // A narrow machined highlight follows the spoke centre.
  const x=.49*Math.cos(a),y=.49*Math.sin(a);
  const stripe=B.MeshBuilder.CreateBox("Machined spoke highlight",{width:.018,height:.28,depth:.006},scene);
  stripe.position.set(x,y,.289);stripe.rotation.z=a;stripe.material=face;add(stripe);
 }
 // Hub boss, centre cap and five recessed lug seats with separate steel fasteners.
 add(lathe(B,scene,"Central hub boss",[[.12,.275],[.18,.285],[.205,.305],[.205,.326],[.18,.34],[.12,.34]],alloy,128));
 add(lathe(B,scene,"Centre cap machined bezel",[[.115,.335],[.14,.348],[.145,.36],[.13,.37],[.115,.36]],face,128));
 add(lathe(B,scene,"Centre cap dark enamel",[[.0,.357],[.112,.357],[.116,.366],[.108,.374],[.0,.374]],cap,128));
 for(let i=0;i<5;i++){
  const a=TAU*i/5+.18,x=.235*Math.cos(a),y=.235*Math.sin(a);
  const seat=B.MeshBuilder.CreateCylinder("Lug recess",{diameter:.09,height:.012,tessellation:32},scene);seat.position.set(x,y,.291);seat.material=dark;add(seat);
  const nut=B.MeshBuilder.CreateCylinder("Hex wheel lug nut",{diameter:.066,height:.035,tessellation:6},scene);nut.position.set(x,y,.318);nut.material=steel;add(nut);
  const bore=B.MeshBuilder.CreateCylinder("Lug nut socket",{diameter:.022,height:.003,tessellation:6},scene);bore.position.set(x,y,.338);bore.material=dark;add(bore);
 }
 // Valve stem on the rim near the outer edge, with cap and metal base.
 const va=.42,vx=.59*Math.cos(va),vy=.59*Math.sin(va);
 const valve=B.MeshBuilder.CreateCylinder("Tyre inflation valve stem",{diameter:.022,height:.105,tessellation:20},scene);valve.position.set(vx,vy,.292);valve.rotation.x=.22;valve.material=rubberValve;add(valve);
 const valveBase=B.MeshBuilder.CreateCylinder("Valve metal base",{diameter:.045,height:.025,tessellation:24},scene);valveBase.position.set(vx,vy,.275);valveBase.material=steel;add(valveBase);
 const valveCap=B.MeshBuilder.CreateCylinder("Valve dust cap",{diameter:.027,height:.026,tessellation:20},scene);valveCap.position.set(vx,vy,.348);valveCap.material=dark;add(valveCap);
 root.rotation.x=0;
 return {root,meshes,materials:{tyre,side,tread,groove,alloy,face,dark,steel},components:CAR_WHEEL_SPEC.components};
}
