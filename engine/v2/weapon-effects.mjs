// Дульная вспышка, трассер и след от пули — вместо светящихся шариков.
function glow(B,scene,name,rgb){
  const m=new B.StandardMaterial(name,scene);
  m.emissiveColor=new B.Color3(...rgb);m.diffuseColor=B.Color3.Black();m.specularColor=B.Color3.Black();
  m.disableLighting=true;m.backFaceCulling=false;m.alphaMode=B.Engine?.ALPHA_ADD??1;m.alpha=.85;
  return m;
}
// Звёздчатое пламя вдоль ствола (+Z локально): острые лепестки разной длины.
export function createMuzzleFlash(B,scene,name='muzzle-flash'){
  const positions=[],indices=[];
  const tri=(a,b,c)=>{const i=positions.length/3;positions.push(...a,...b,...c);indices.push(i,i+1,i+2);};
  for(let i=0;i<4;i++){
    const a=i*Math.PI/4,c=Math.cos(a),s=Math.sin(a),w=.035;
    tri([-w*c,-w*s,0],[w*c,w*s,0],[0,0,i%2?.19:.28]);
  }
  for(let i=0;i<7;i++){
    const a=i*Math.PI*2/7,r=i%2?.055:.095;
    tri([Math.cos(a-.22)*.016,Math.sin(a-.22)*.016,.008],[Math.cos(a+.22)*.016,Math.sin(a+.22)*.016,.008],[Math.cos(a)*r,Math.sin(a)*r,.035]);
  }
  const mesh=new B.Mesh(name,scene),data=new B.VertexData();
  data.positions=positions;data.indices=indices;data.applyToMesh(mesh);
  mesh.material=glow(B,scene,name+'-material',[1,.66,.24]);
  mesh.isPickable=false;mesh.isVisible=false;mesh.renderingGroupId=1;mesh.alwaysSelectAsActiveMesh=true;
  return mesh;
}
let streakMaterial=null;
// Светящийся след за пулей; дочерний к самой пуле, исчезает вместе с ней.
export function addTracerStreak(B,scene,bullet){
  if(!streakMaterial||streakMaterial.getScene()!==scene){streakMaterial=glow(B,scene,'tracer-streak-material',[1,.82,.55]);streakMaterial.alpha=.6;}
  const streak=B.MeshBuilder.CreateCylinder('tracer-projectile-streak',{height:1.6,diameterTop:.012,diameterBottom:0,tessellation:5},scene);
  streak.parent=bullet;streak.position.y=-.8;streak.material=streakMaterial;streak.isPickable=false;
  streak.setEnabled(false);
  return streak;
}
const holes=[];let holeMaterial=null,puffMaterial=null;
// Отверстие на поверхности и короткое облачко пыли в точке попадания.
export function spawnBulletMark(B,scene,point,normal){
  if(!point||!normal)return;
  if(!holeMaterial||holeMaterial.getScene()!==scene){
    holeMaterial=new B.StandardMaterial('bullet-hole-material',scene);holeMaterial.diffuseColor=new B.Color3(.03,.028,.025);holeMaterial.specularColor=B.Color3.Black();holeMaterial.backFaceCulling=false;holeMaterial.zOffset=-4;
    puffMaterial=new B.StandardMaterial('bullet-dust-material',scene);puffMaterial.emissiveColor=new B.Color3(.45,.4,.33);puffMaterial.disableLighting=true;puffMaterial.backFaceCulling=false;
  }
  const n=normal.clone().normalize();
  const place=(mesh,offset)=>{mesh.position.copyFrom(point.add(n.scale(offset)));mesh.lookAt(mesh.position.add(n));mesh.isPickable=false;};
  const hole=B.MeshBuilder.CreateDisc('bullet-hole-projectile',{radius:.028,tessellation:9},scene);hole.material=holeMaterial;place(hole,.006);
  holes.push(hole);if(holes.length>40)holes.shift().dispose();
  const puff=B.MeshBuilder.CreateDisc('bullet-dust-projectile',{radius:.06,tessellation:8},scene);puff.material=puffMaterial;place(puff,.03);puff.visibility=.55;
  const started=performance.now(),observer=scene.onBeforeRenderObservable.add(()=>{
    const t=(performance.now()-started)/260;
    if(t>=1){scene.onBeforeRenderObservable.remove(observer);puff.dispose();return;}
    puff.scaling.setAll(1+t*3);puff.visibility=.55*(1-t);puff.position.addInPlace(n.scale(.004));
  });
}
