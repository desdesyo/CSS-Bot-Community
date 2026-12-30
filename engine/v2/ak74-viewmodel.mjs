// Вид от первого лица: АК-74 в двух руках, отдача, затвор, гильзы, перезарядка.
import { createMuzzleFlash } from './weapon-effects.mjs';
import { reloadPose, createRecoil } from './ak74-animation.mjs';
import { canBatch, batchKey, mergeParts, groupBy } from './mesh-batching.mjs';

const REST=[.135,-.232,.50];
export function createAK74Viewmodel(B,scene,camera){
  const root=new B.TransformNode('solo-ak74-viewmodel',scene);root.parent=camera;root.position.set(...REST);
  const sway=new B.TransformNode('ak74-sway',scene);sway.parent=root;
  const gun=new B.TransformNode('ak74-gun',scene);gun.parent=sway;gun.rotation.y=Math.PI/2-.035;gun.scaling.setAll(.86);
  const modelRoot=new B.TransformNode('ak74-worldforge-authored-model',scene);modelRoot.parent=gun;
  let modelMeshes=[];
  const dress=mesh=>{mesh.isPickable=false;mesh.renderingGroupId=1;mesh.alwaysSelectAsActiveMesh=true;mesh.receiveShadows=false;return mesh;};

  const parts=[];
  const material=(name,hex,roughness)=>{const m=new B.PBRMaterial(name,scene);m.albedoColor=B.Color3.FromHexString(hex);m.roughness=roughness;m.metallic=0;m.environmentIntensity=.7;return m;};
  const skin={sleeve:material('vm sleeve','#46503a',.95),cuff:material('vm cuff','#343c2c',.9),glove:material('vm glove','#24282a',.82),pad:material('vm glove pad','#3a3f40',.7),brass:material('vm brass','#b08a45',.35)};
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
  const chain=(name,parent,points,radius,mat)=>{for(let i=0;i+1<points.length;i++)limb(name+i,parent,points[i],points[i+1],radius*(1-i*.09),radius*(1-(i+1)*.09),mat);};
  const node=(name,parent)=>{const n=new B.TransformNode(name,scene);n.parent=parent;return n;};

  // Правая кисть на пистолетной рукоятке.
  const right=node('ak74-right-hand',gun);
  limb('right palm',right,[.112,.078,.020],[.072,.030,.024],.027,.026,skin.glove);
  limb('right back pad',right,[.108,.074,.040],[.080,.040,.042],.014,.013,skin.pad);
  for(let i=0;i<3;i++){const y=.070-i*.024,x=.068+i*.011;chain('right finger '+i,right,[[x+.040,y,.030],[x-.012,y-.002,.026],[x-.010,y-.004,-.018],[x+.018,y-.004,-.032]],.0115,skin.glove);}
  chain('right trigger finger',right,[[.092,.096,.032],[.040,.093,.031],[.002,.086,.012],[-.008,.084,-.004]],.011,skin.glove);
  chain('right thumb',right,[[.120,.098,.004],[.088,.118,-.030],[.048,.118,-.040]],.0125,skin.glove);
  limb('right wrist',right,[.108,.064,.024],[.160,.040,.046],.029,.032,skin.glove);
  limb('right cuff',right,[.152,.044,.043],[.190,.024,.058],.040,.042,skin.cuff);
  limb('right forearm',right,[.185,.027,.056],[.430,-.150,.150],.042,.062,skin.sleeve);

  // Левая кисть под цевьём; двигается целиком при перезарядке.
  const left=node('ak74-left-hand',gun);
  limb('left palm',left,[-.245,.112,-.022],[-.305,.116,.006],.027,.025,skin.glove);
  for(let i=0;i<4;i++){const x=-.335+i*.026;chain('left finger '+i,left,[[x,.114,-.004],[x-.002,.128,.040],[x-.002,.162,.052],[x-.002,.190,.046]],.0112,skin.glove);}
  chain('left thumb',left,[[-.238,.118,-.040],[-.268,.158,-.052],[-.305,.186,-.046]],.0125,skin.glove);
  limb('left wrist',left,[-.248,.106,-.030],[-.205,.080,-.070],.029,.032,skin.glove);
  limb('left cuff',left,[-.212,.084,-.064],[-.180,.062,-.092],.040,.042,skin.cuff);
  limb('left forearm',left,[-.184,.065,-.089],[.060,-.170,-.250],.042,.062,skin.sleeve);

  // Магазин отделяется от коробки и качается вокруг переднего зацепа.
  const pivot=new B.Vector3(-.148,.118,0),magazine=node('ak74-magazine-pivot',gun);magazine.position.copyFrom(pivot);
  const handle=node('ak74-charging-handle',gun);
  const steel=material('vm AK-74 charging handle','#343b3c',.42);steel.metallic=.7;
  limb('charging handle stem',handle,[.030,.196,.036],[.030,.196,.066],.006,.006,steel);
  limb('charging handle knob',handle,[.030,.196,.066],[.012,.196,.070],.007,.008,steel);

  // Load the exact GLB authored and saved by WorldForge Modeler. No Modeler
  // runtime or procedural rifle is used by the game viewmodel.
  const modelReady=B.SceneLoader.ImportMeshAsync(null,'./assets/weapons/','ak74-classic-01.glb',scene).then(asset=>{
    const imported=[...(asset.transformNodes||[]),...(asset.meshes||[])];
    for(const object of imported.filter(item=>!item.parent))object.parent=modelRoot;
    modelMeshes=(asset.meshes||[]).filter(mesh=>mesh.getTotalVertices?.()>0);
    for(const mesh of modelMeshes)dress(mesh);
    for(const mesh of modelMeshes)if(/magazine/i.test(mesh.name)&&typeof mesh.setParent==='function')mesh.setParent(magazine);
    modelRoot.metadata={worldForge:{modelId:'ak74-classic-01',source:'WorldForge-Modeler exported GLB',meshCount:modelMeshes.length}};
    return {meshCount:modelMeshes.length,source:'ak74-classic-01.glb'};
  }).catch(error=>{console.error('[SOLO] WorldForge AK-74 GLB failed to load',error);return {meshCount:0,error:String(error?.message||error)};});

  // Сотни деталей рук и автомата рисуются несколькими мешами: отдельными остаются
  // только узлы, которые двигаются друг относительно друга (левая рука, магазин, рукоять).
  if(canBatch(B)){
    const moving=new Set([left,magazine,handle]);
    const anchor=mesh=>moving.has(mesh.parent)?mesh.parent:gun;
    let index=0;
    for(const group of groupBy(parts,mesh=>anchor(mesh).name+'|'+batchKey(B,mesh))){
      dress(mergeParts(B,scene,(anchor(group[0])===magazine?'ak74 magazine batch ':'ak74 batch ')+index++,group,anchor(group[0])));
      for(const mesh of group)mesh.dispose(false,false);
    }
  }

  const flash=createMuzzleFlash(B,scene,'rifle-muzzle-flash-ak74');flash.parent=gun;flash.position.set(-.515,.171,0);flash.rotation.y=-Math.PI/2;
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
    s.mesh.position.set(REST[0]+.035,REST[1]+.17,REST[2]-.04);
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
    handle.position.x=.085*Math.max(pose.charge,charge>0?Math.sin(charge/.06*Math.PI):0);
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
  return{root,meshes:gun.getChildMeshes?.(false)??[],modelReady,muzzle:flash,fire,beginReload,completeReload,update,
    setEnabled(value){root.setEnabled(value);if(!value){flash.isVisible=false;for(const s of shells){s.life=0;s.mesh.isVisible=false;}}}};
}
