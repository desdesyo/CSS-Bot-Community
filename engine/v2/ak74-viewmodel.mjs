// Вид от первого лица: АК-74 в двух руках, отдача, затвор, гильзы, перезарядка.
import { parseAK74Glb, ak74PartGroup } from './ak74-asset.mjs?v=winding-r2';
import { RIGHT_HAND, LEFT_HAND } from './ak74-hands.mjs';
import { createMuzzleFlash } from './weapon-effects.mjs';
import { reloadPose, createRecoil } from './ak74-animation.mjs';
import { canBatch, batchKey, mergeParts, groupBy } from './mesh-batching.mjs';

export const AK74_POSE=Object.freeze({rest:[.170,-.160,.540],yaw:-.14,pitch:-.07,scale:.90});
const REST=AK74_POSE.rest,YAW=AK74_POSE.yaw,SCALE=AK74_POSE.scale;
export const AK74_ASSET='./assets/ak74/ak74-classic-01.glb?v=modeler-v1';
const MUZZLE=[-.485,0,0],PORT=[.055,.023,.022];
/** Узкий (портретный) экран: оружие придвигается к центру, чтобы не уйти за край. */
export const restForAspect=aspect=>[REST[0]*Math.max(.32,Math.min(1,(aspect||16/9)/(16/9))),REST[1],REST[2]];
export function createAK74Viewmodel(B,scene,camera){
  const root=new B.TransformNode('solo-ak74-viewmodel',scene);root.parent=camera;root.position.set(...REST);
  const sway=new B.TransformNode('ak74-sway',scene);sway.parent=root;
  const gun=new B.TransformNode('ak74-gun',scene);gun.parent=sway;gun.rotation.set(0,Math.PI/2+YAW,AK74_POSE.pitch);gun.scaling.setAll(SCALE);
  const dress=mesh=>{mesh.isPickable=false;mesh.renderingGroupId=1;mesh.alwaysSelectAsActiveMesh=true;return mesh;};
  const parts=[];
  const material=(name,hex,roughness)=>{const m=new B.PBRMaterial(name,scene);m.albedoColor=B.Color3.FromHexString(hex);m.roughness=roughness;m.metallic=0;m.environmentIntensity=.7;return m;};
  const skin={sleeve:material('vm sleeve','#3a432c',1),cuff:material('vm cuff','#1f2519',1),glove:material('vm glove','#17191a',.95),pad:material('vm glove pad','#2a2d2e',.9),brass:material('vm brass','#b08a45',.35)};
  // ткань и перчатки не должны белеть бликом неба на скользящих углах
  for(const m of [skin.sleeve,skin.cuff,skin.glove,skin.pad]){m.specularIntensity=.12;m.environmentIntensity=.35;}
  if(B.DynamicTexture&&typeof document!=='undefined'){
    const camo=new B.DynamicTexture('vm sleeve camouflage',{width:256,height:256},scene,true),g=camo.getContext();
    g.fillStyle='#4a5235';g.fillRect(0,0,256,256);let seed=17;const R=()=>(seed=(seed*48271)%2147483647)/2147483647;
    for(let i=0;i<190;i++){g.fillStyle=['#2b3120','#5f5a3a','#3a2f22','#69704a'][i%4];g.beginPath();g.ellipse(R()*256,R()*256,6+R()*22,4+R()*11,R()*3.14,0,7);g.fill();}
    camo.update();skin.sleeve.albedoColor=B.Color3.White();skin.sleeve.albedoTexture=camo;
  }
  skin.brass.metallic=.8;
  // коническая «конечность» со скруглёнными концами между двумя точками
  const limb=(name,parent,a,b,ra,rb,mat)=>{
    const av=new B.Vector3(...a),bv=new B.Vector3(...b),d=bv.subtract(av),length=d.length();
    const tube=B.MeshBuilder.CreateCylinder(name,{height:length,diameterTop:rb*2,diameterBottom:ra*2,tessellation:14},scene);
    tube.position.copyFrom(av.add(bv).scale(.5));
    const dir=d.normalize(),axis=B.Vector3.Cross(B.Axis.Y,dir);
    if(axis.lengthSquared()>1e-7)tube.rotationQuaternion=B.Quaternion.RotationAxis(axis.normalize(),Math.acos(Math.max(-1,Math.min(1,B.Vector3.Dot(B.Axis.Y,dir)))));
    tube.parent=parent;tube.material=mat;dress(tube);parts.push(tube);
    for(const [p,r] of [[a,ra],[b,rb]]){const ball=B.MeshBuilder.CreateSphere(name+' joint',{diameter:r*2,segments:8},scene);ball.position.set(...p);ball.parent=parent;ball.material=mat;dress(ball);parts.push(ball);}
  };
  const node=(name,parent)=>{const n=new B.TransformNode(name,scene);n.parent=parent;return n;};
  const hand=(name,spec)=>{
    const group=node(name,gun);
    for(const [part,mat,points,from,to] of spec)for(let i=0;i+1<points.length;i++){
      const at=k=>from+(to-from)*k/(points.length-1);
      limb(name+' '+part+' '+i,group,points[i],points[i+1],at(i),at(i+1),skin[mat]);
    }
    return group;
  };
  hand('ak74-right-hand',RIGHT_HAND);
  const left=hand('ak74-left-hand',LEFT_HAND); // двигается целиком при перезарядке

  // Магазин отделяется от коробки и качается вокруг переднего зацепа.
  const pivot=new B.Vector3(-.030,-.030,0),magazine=node('ak74-magazine-pivot',gun);magazine.position.copyFrom(pivot);
  const handle=node('ak74-charging-handle',gun);

  // Меши автомата создаются сразу (их учитывает фонарь и диагностика), геометрия приходит из GLB.
  const gunMaterial=(name,metallic,roughness)=>{const m=new B.PBRMaterial(name,scene);m.albedoColor=B.Color3.White();m.metallic=metallic;m.roughness=roughness;m.environmentIntensity=.9;m.backFaceCulling=true;return m;};
  const finish={metal:gunMaterial('ak74 steel',.6,.46),matte:gunMaterial('ak74 wood and bakelite',0,.42)};
  const owners={body:gun,magazine,handle},slots=new Map();
  for(const group of Object.keys(owners))for(const kind of Object.keys(finish)){
    const mesh=dress(new B.Mesh('ak74 '+group+' '+kind,scene));mesh.parent=owners[group];mesh.material=finish[kind];
    slots.set(group+'|'+kind,mesh);
  }
  function applyAsset(buffer){
    const merged=new Map();
    for(const part of parseAK74Glb(buffer)){
      const group=ak74PartGroup(part.name),key=group+'|'+(part.metal?'metal':'matte');
      let data=merged.get(key);if(!data)merged.set(key,data={positions:[],normals:[],colors:[],indices:[]});
      const first=data.positions.length/3,offset=group==='magazine'?pivot:null;
      for(let i=0;i<part.positions.length;i+=3)data.positions.push(part.positions[i]-(offset?.x??0),part.positions[i+1]-(offset?.y??0),part.positions[i+2]);
      for(const v of part.normals)data.normals.push(v);
      for(const v of part.colors)data.colors.push(v);
      for(const v of part.indices)data.indices.push(first+v);
    }
    for(const [key,mesh] of slots){
      const data=merged.get(key);if(!data){mesh.setEnabled(false);continue;}
      const geometry=new B.VertexData();Object.assign(geometry,data);geometry.applyToMesh(mesh);
    }
  }
  const ready=typeof fetch==='function'&&B.VertexData&&typeof location!=='undefined'
    ?fetch(new URL(AK74_ASSET,import.meta.url)).then(response=>{if(!response.ok)throw new Error('HTTP '+response.status);return response.arrayBuffer();})
      .then(applyAsset).catch(error=>console.error('[SOLO] AK-74 не загрузился:',error))
    :Promise.resolve();

  // Сотни деталей рук и автомата рисуются несколькими мешами: отдельными остаются
  // только узлы, которые двигаются друг относительно друга (левая рука, магазин, рукоять).
  if(canBatch(B)){
    const moving=new Set([left]);
    const anchor=mesh=>moving.has(mesh.parent)?mesh.parent:gun;
    let index=0;
    for(const group of groupBy(parts,mesh=>anchor(mesh).name+'|'+batchKey(B,mesh))){
      dress(mergeParts(B,scene,'ak74 hands batch '+index++,group,anchor(group[0])));
      for(const mesh of group)mesh.dispose(false,false);
    }
  }

  const flash=createMuzzleFlash(B,scene,'rifle-muzzle-flash-ak74');flash.parent=gun;flash.position.set(...MUZZLE);flash.rotation.y=-Math.PI/2;
  const shells=Array.from({length:8},()=>{
    const mesh=B.MeshBuilder.CreateCylinder('ejected-shell-viewmodel',{height:.034,diameter:.0095,tessellation:8},scene);
    mesh.parent=camera;mesh.material=skin.brass;dress(mesh);mesh.isVisible=false;
    return{mesh,v:new B.Vector3(),life:0};
  });

  const recoil=createRecoil();
  let shell=0,flashTime=0,charge=0,reload=null,time=0,stride=0,move=0,lagX=0,lagY=0,last=null;
  function fire(){
    recoil.kick();flashTime=.045;charge=.06;
    flash.isVisible=true;flash.rotation.x=Math.random()*Math.PI*2;flash.scaling.setAll(.8+Math.random()*.5);
    const s=shells[shell++%shells.length];
    const a=Math.PI/2+YAW,[x,y,z]=PORT.map(v=>v*SCALE);
    s.mesh.position.set(root.position.x+x*Math.cos(a)+z*Math.sin(a),root.position.y+y,root.position.z-x*Math.sin(a)+z*Math.cos(a));
    s.v.set(1.1+Math.random()*.5,.8+Math.random()*.4,-.25+Math.random()*.2);s.life=.7;s.mesh.isVisible=true;
  }
  const beginReload=(seconds,empty)=>{reload={seconds,empty,start:performance.now()};};
  function completeReload(){reload=null;apply(reloadPose(0,false));}
  function apply(p){
    left.position.set(...p.hand);
    magazine.position.set(pivot.x+p.magOffset[0],pivot.y+p.magOffset[1],pivot.z+p.magOffset[2]);
    magazine.rotation.z=p.magAngle;magazine.setEnabled(p.magVisible);
  }
  function update(dt,{speed=0,grounded=true,vy=0,dip=0}={}){
    const d=Math.max(0,Math.min(.05,dt||0));time+=d;
    const engine=scene.getEngine?.();
    if(engine)root.position.set(...restForAspect(engine.getRenderWidth()/engine.getRenderHeight()));
    const target=grounded?Math.min(1.3,speed/4.4):0;move+=(target-move)*Math.min(1,d*8);stride+=d*speed*1.45;
    // ствол отстаёт от поворота головы — ощущается масса оружия
    const rotation=camera.rotation;
    if(last){
      const dy=Math.atan2(Math.sin(rotation.y-last.y),Math.cos(rotation.y-last.y)),dx=rotation.x-last.x;
      lagY=Math.max(-.09,Math.min(.09,lagY-dy*.28));lagX=Math.max(-.07,Math.min(.07,lagX-dx*.28));
    }
    last={x:rotation.x,y:rotation.y};
    const settle=Math.exp(-d*9);lagX*=settle;lagY*=settle;
    const r=recoil.step(d);
    if(flashTime>0&&(flashTime-=d)<=0)flash.isVisible=false;
    charge=Math.max(0,charge-d);
    const pose=reload?reloadPose((performance.now()-reload.start)/1000/reload.seconds,reload.empty):reloadPose(0,false);
    apply(pose);
    handle.position.x=.055*Math.max(pose.charge,charge>0?Math.sin(charge/.06*Math.PI):0);
    const step=stride*Math.PI/1.35,breath=Math.sin(time*1.6)*.0016;
    const air=grounded?0:Math.max(-.035,Math.min(.035,-vy*.008));
    sway.position.set(
      Math.sin(step)*.009*move+lagY*.25+pose.gun[0],
      -Math.abs(Math.cos(step))*.011*move+breath+dip*.35+air-lagX*.2+r.pitch*.012+pose.gun[1],
      -r.back*.75+pose.gun[2]);
    sway.rotation.set(
      lagX-r.pitch*.55+air*1.2+pose.rotation[0],
      lagY+r.yaw*.4+pose.rotation[1],
      r.roll*.3+Math.sin(step)*.012*move+pose.rotation[2]);
    for(const s of shells){
      if(s.life<=0)continue;
      s.life-=d;s.v.y-=9.81*d;s.mesh.position.addInPlace(s.v.scale(d));s.mesh.rotation.x+=d*19;s.mesh.rotation.z+=d*13;
      if(s.life<=0)s.mesh.isVisible=false;
    }
  }
  apply(reloadPose(0,false));
  return{root,meshes:gun.getChildMeshes?.(false)??[...slots.values()],ready,applyAsset,muzzle:flash,fire,beginReload,completeReload,update,
    setEnabled(value){root.setEnabled(value);if(!value){flash.isVisible=false;for(const s of shells){s.life=0;s.mesh.isVisible=false;}}}};
}
