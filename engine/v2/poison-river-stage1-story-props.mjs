/** Spawn-area narrative props, anchored to the authored Stage 1 T/CT spawn zones. */
import * as L from './poison-river-layout.mjs';

const center=(name)=>{const z=L.ZONES[name];return L.planToWorld((z.u0+z.u1)/2,(z.v0+z.v1)/2);};
const rotateOffset=(dx,dz,yaw)=>({x:dx*Math.cos(yaw)+dz*Math.sin(yaw),z:-dx*Math.sin(yaw)+dz*Math.cos(yaw)});

export function planStage1StoryProps(){
  const T=center('T'),CT=center('CT');
  const at=(p,dx,dz,yaw=0)=>{const o=rotateOffset(dx,dz,yaw);return{x:p.x+o.x,z:p.z+o.z,y:L.walkHeight(p.x+o.x,p.z+o.z),yaw};};
  const plan={
    T:{
      spawn:{x:T.x,z:T.z},
      vehicle:{...at(T,-6.125,-7.125),kind:'damaged-pickup'},
      barrier:at(T,8.875,-8.125),
      evidenceTable:at(T,7.875,-.125),
      crates:[at(T,4.875,-9.125),at(T,11.875,-5.125)],
      drums:[at(T,-1.125,-11.125),at(T,1.375,-11.125)]
    },
    CT:{
      spawn:{x:CT.x,z:CT.z},
      vehicle:{...at(CT,-6,-7.15,Math.PI),kind:'assault-van'},
      operationBoard:at(CT,5,-9.15,Math.PI),
      crates:[at(CT,5,0),at(CT,-4,8.15)]
    },
    anchoredToSpawnZones:true,
    routeClearanceMeters:8
  };
  const points=[plan.T.vehicle,plan.T.barrier,plan.T.evidenceTable,...plan.T.crates,...plan.T.drums,plan.CT.vehicle,plan.CT.operationBoard,...plan.CT.crates];
  for(const p of points){
    if(Math.abs(p.x)>73||Math.abs(p.z)>148)throw new Error('Stage 1 story prop outside playable bounds: '+JSON.stringify(p));
    if(L.trailDistance(p.x,p.z)<8)throw new Error('Stage 1 story prop blocks an authored route: '+JSON.stringify(p));
  }
  return plan;
}

function makeMaterial(B,scene,name,hex,roughness=.92){
  const m=new B.StandardMaterial(name,scene);m.diffuseColor=B.Color3.FromHexString(hex);m.specularColor=new B.Color3(.035,.035,.035);m.backFaceCulling=false;return m;
}
function box(B,scene,name,x,y,z,w,h,d,mat,collide=false,yaw=0){
  const m=B.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);m.position.set(x,y,z);m.rotation.y=yaw;m.material=mat;m.checkCollisions=collide;m.isPickable=collide;return m;
}
function cylinder(B,scene,name,x,y,z,diameter,height,mat,tess=14,yaw=0,axisX=false){
  const m=B.MeshBuilder.CreateCylinder(name,{diameter,height,tessellation:tess},scene);m.position.set(x,y,z);m.material=mat;m.checkCollisions=false;m.isPickable=false;
  if(axisX)m.rotationQuaternion=B.Quaternion.RotationYawPitchRoll(yaw,0,Math.PI/2);else m.rotation.y=yaw;
  return m;
}
function vehicle(B,scene,name,p,kind,mats){
  const van=kind==='van',length=van?6.4:5.6,width=van?2.45:2.25,cabLen=van?3.25:2.25,y=p.y,yaw=p.yaw;
  const point=(dx,dz)=>{const o=rotateOffset(dx,dz,yaw);return{x:p.x+o.x,z:p.z+o.z};};
  const part=(n,dx,dy,dz,w,h,d,mat,solid=false)=>{const q=point(dx,dz);return box(B,scene,name+' '+n,q.x,y+dy,q.z,w,h,d,mat,solid,yaw);};
  part('lower chassis',0,.72,0,width,1.25,length,mats.paint,true);
  part('cabin shell',0,1.62,van?-.05:-.2,width*.88,1.18,cabLen,mats.paint,true);
  part('front bonnet',0,1.05,length*.34,width*.94,.55,length*.24,mats.paint);
  if(!van){part('open cargo bed',0,1.05,-length*.34,width*.82,.18,length*.28,mats.steel);for(const side of [-1,1])part('cargo bed rail '+side,side*width*.42,1.38,-length*.34,.12,.62,length*.31,mats.rust);}
  else part('rear equipment compartment',0,1.08,-length*.36,width*.9,.58,length*.2,mats.paint,true);
  part('front windscreen',0,1.83,cabLen*.42,width*.78,.72,.10,mats.glass);
  part('rear window',0,1.83,-cabLen*.42,width*.76,.64,.10,mats.glass);
  for(const side of [-1,1])for(let w=0;w<(van?3:2);w++)part('side glazing '+side+' '+w,side*(width*.445),1.83,(w-(van?1:0))*cabLen/(van?3:2),.09,.66,van?1.0:1.05,mats.glass);
  for(const side of [-1,1])for(const end of [-1,1]){
    const q=point(side*(width*.51),end*length*.31);
    cylinder(B,scene,name+' rubber wheel '+side+' '+end,q.x,y+.53,q.z,.9,.28,mats.wheel,18,yaw,true);
    const h=point(side*(width*.51+.02*Math.sign(side)),end*length*.31);
    cylinder(B,scene,name+' wheel hub '+side+' '+end,h.x,y+.53,h.z,.38,.30,mats.steel,16,yaw,true);
  }
  part('front bumper',0,.48,length*.51,width*1.04,.28,.22,mats.steel);
  part('rear bumper',0,.48,-length*.51,width*1.04,.28,.22,mats.steel);
  part('radiator grille',0,1.0,length*.505,width*.48,.42,.06,mats.steel);
  for(const side of [-1,1])part('headlamp '+side,side*width*.34,1.12,length*.51,.34,.26,.08,mats.lamp);
  if(van){
    part('roof lightbar base',0,2.28,0,.95,.12,.32,mats.steel);
    part('red emergency beacon',-.34,2.39,0,.32,.16,.28,mats.rust);
    part('blue emergency beacon',.34,2.39,0,.32,.16,.28,mats.blue);
  }else{
    part('damaged hood panel',0,1.35,length*.16,width*.72,.055,.92,mats.rust);
    part('broken rear glass',0,1.83,-cabLen*.42,width*.55,.08,.08,mats.glass);
  }
  return{kind,position:{x:p.x,y:p.y,z:p.z},length,width};
}
function textureMaterial(B,scene,name,draw){
  const tex=new B.DynamicTexture(name+' texture',{width:512,height:320},scene,false),ctx=tex.getContext();draw(ctx);tex.update(false);
  const m=new B.StandardMaterial(name+' material',scene);m.diffuseTexture=tex;m.emissiveTexture=tex;m.specularColor=new B.Color3(.02,.02,.02);m.backFaceCulling=false;return m;
}
function crate(B,scene,name,p,mats,size=1.25){
  box(B,scene,name+' body',p.x,p.y+size*.48,p.z,size,size*.96,size,mats.crate,true);
  for(const dx of [-.38,.38])box(B,scene,name+' timber strap '+dx,p.x+dx*size,p.y+size*.48,p.z,.09,size*.98,size+.025,mats.steel);
}
function evidenceTable(B,scene,p,mats){
  box(B,scene,'PR T evidence briefing table top',p.x,p.y+1.05,p.z,1.9,.14,1.25,mats.steel,true);
  for(const dx of [-.78,.78])for(const dz of [-.48,.48])box(B,scene,'PR T evidence table leg '+dx+' '+dz,p.x+dx,p.y+.52,p.z+dz,.12,1.02,.12,mats.rust);
  const paper=textureMaterial(B,scene,'PR T exposed laboratory evidence dossier',ctx=>{ctx.fillStyle='#d5c7a5';ctx.fillRect(0,0,512,320);ctx.fillStyle='#392d23';ctx.font='bold 34px sans-serif';ctx.fillText('EXPOSED FACILITY',24,54);ctx.font='26px sans-serif';ctx.fillText('LAB A  /  SERVER B',24,105);ctx.fillText('EVIDENCE TRANSFER',24,155);ctx.strokeStyle='#8c4937';ctx.lineWidth=7;ctx.strokeRect(22,18,468,280);ctx.beginPath();ctx.moveTo(40,215);ctx.lineTo(460,215);ctx.stroke();});
  const sheet=box(B,scene,'PR T evidence dossier paper',p.x,p.y+1.13,p.z,1.55,.025,.92,mats.paper);sheet.material=paper;sheet.rotation.y=-.16;
}
function barrier(B,scene,p,mats){
  for(const dx of [-2.5,2.5])cylinder(B,scene,'PR T damaged checkpoint barrier post',p.x+dx,p.y+1.0,p.z,.24,2.0,mats.rust,10);
  const arm=box(B,scene,'PR T broken checkpoint barrier arm',p.x,p.y+1.35,p.z,5.7,.18,.2,mats.rust);arm.rotation.z=.12;arm.rotation.y=p.yaw;
  box(B,scene,'PR T checkpoint concrete footing',p.x-2.5,p.y+.18,p.z,.65,.36,.65,mats.concrete,true);
  box(B,scene,'PR T checkpoint concrete footing right',p.x+2.5,p.y+.18,p.z,.65,.36,.65,mats.concrete,true);
}
function operationBoard(B,scene,p,mats){
  const tex=textureMaterial(B,scene,'PR CT assault plan board',ctx=>{
    ctx.fillStyle='#243b33';ctx.fillRect(0,0,512,320);ctx.strokeStyle='#a4b99a';ctx.lineWidth=3;
    ctx.fillStyle='#eee4c9';ctx.font='bold 34px sans-serif';ctx.fillText('ASSAULT PLAN',24,42);
    ctx.font='bold 27px sans-serif';ctx.fillStyle='#f0d56a';ctx.fillText('SITE A',42,94);ctx.fillStyle='#75b5d0';ctx.fillText('SITE B',370,94);
    ctx.strokeStyle='#d6c89a';ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(62,260);ctx.bezierCurveTo(150,210,180,120,240,115);ctx.stroke();
    ctx.strokeStyle='#d05b4c';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(450,260);ctx.bezierCurveTo(370,215,320,160,260,115);ctx.stroke();
    ctx.fillStyle='#fff0c8';ctx.font='22px sans-serif';ctx.fillText('POISON RIVER / A-B',24,300);
  });
  const yaw=p.yaw,front=rotateOffset(0,.14,yaw),boardX=p.x+front.x,boardZ=p.z+front.z;
  const frame=box(B,scene,'PR CT operation board frame',p.x,p.y+2.0,p.z,3.5,2.25,.2,mats.steel,false,yaw);
  const panel=box(B,scene,'PR CT operation board display',boardX,p.y+2.0,boardZ,3.22,1.98,.04,mats.paper,false,yaw);panel.material=tex;
  for(const dx of [-1.35,1.35]){const q=rotateOffset(dx,-.03,yaw);box(B,scene,'PR CT operation board leg '+dx,p.x+q.x,p.y+.94,p.z+q.z,.16,1.9,.16,mats.steel,false,yaw);}
  return{frame,panel};
}

export function buildStage1StoryProps(B,scene,mobile=false){
  const plan=planStage1StoryProps();
  const mats={
    paint:makeMaterial(B,scene,'PR spawn vehicle olive paint','#4b503b'),
    rust:makeMaterial(B,scene,'PR spawn rusted steel','#79523a'),
    steel:makeMaterial(B,scene,'PR spawn dark steel','#4b5557'),
    glass:makeMaterial(B,scene,'PR spawn smoked vehicle glass','#253f47'),
    wheel:makeMaterial(B,scene,'PR spawn rubber tyres','#171b1c'),
    lamp:makeMaterial(B,scene,'PR spawn vehicle lamps','#d8c99a'),
    blue:makeMaterial(B,scene,'PR CT blue beacon','#315d83'),
    crate:makeMaterial(B,scene,'PR spawn equipment crate','#5a4935'),
    paper:makeMaterial(B,scene,'PR evidence paper','#c9bd9e'),
    concrete:makeMaterial(B,scene,'PR spawn concrete footing','#5d625f')
  };
  const tVehicle=vehicle(B,scene,'PR T damaged arrival pickup',plan.T.vehicle,'pickup',mats);
  barrier(B,scene,plan.T.barrier,mats);evidenceTable(B,scene,plan.T.evidenceTable,mats);
  plan.T.crates.forEach((p,i)=>crate(B,scene,'PR T evidence equipment crate '+i,p,mats,1.2));
  plan.T.drums.forEach((p,i)=>cylinder(B,scene,'PR T chemical evidence drum '+i,p.x,p.y+.62,p.z,.82,1.24,i?mats.rust:mats.paint,16));
  const ctVehicle=vehicle(B,scene,'PR CT assault preparation van',plan.CT.vehicle,'van',mats);
  operationBoard(B,scene,plan.CT.operationBoard,mats);
  plan.CT.crates.forEach((p,i)=>crate(B,scene,'PR CT assault equipment crate '+i,p,mats,1.25));
  const result={T:{vehicleCount:1,vehicle:tVehicle.kind,barrier:true,evidenceTable:true,crateCount:plan.T.crates.length,drumCount:plan.T.drums.length,anchor:plan.T.spawn},CT:{vehicleCount:1,vehicle:ctVehicle.kind,operationBoard:true,crateCount:plan.CT.crates.length,anchor:plan.CT.spawn},anchoredToSpawnZones:true,routeClearanceMeters:8,interactive:false,samplePositions:{T:plan.T.vehicle,CT:plan.CT.vehicle,board:plan.CT.operationBoard}};
  scene.metadata=scene.metadata||{};scene.metadata.poisonRiverStage1StoryProps=result;return result;
}
