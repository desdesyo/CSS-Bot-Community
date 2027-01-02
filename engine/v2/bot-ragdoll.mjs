// Bot death animation and ragdoll.
// A tiny position-based (Verlet) skeleton starts from the pose the bot had when it
// was killed: the knees give way, the shot pushes the torso, then gravity and the
// terrain take over. Once the body settles it is no longer simulated, so a corpse
// costs nothing per frame. The simulation is plain math (no Babylon) and testable.

export const RAGDOLL_PARTICLES=Object.freeze([
  'pelvis','chest','neck','head','shoulderL','shoulderR','elbowL','elbowR','handL','handR',
  'hipL','hipR','kneeL','kneeR','footL','footR'
]);
const RADIUS={pelvis:.14,chest:.16,neck:.09,head:.13,shoulderL:.10,shoulderR:.10,elbowL:.06,elbowR:.06,handL:.05,handR:.05,hipL:.11,hipR:.11,kneeL:.08,kneeR:.08,footL:.07,footR:.07};
// Rigid links (bones plus the braces that keep the rib cage and pelvis from folding).
const LINKS=[
  ['pelvis','chest'],['chest','neck'],['neck','head'],['pelvis','neck'],
  ['neck','shoulderL'],['neck','shoulderR'],['chest','shoulderL'],['chest','shoulderR'],['shoulderL','shoulderR'],
  ['pelvis','hipL'],['pelvis','hipR'],['hipL','hipR'],['chest','hipL'],['chest','hipR'],['shoulderL','hipL'],['shoulderR','hipR'],['shoulderL','hipR'],['shoulderR','hipL'],
  ['shoulderL','elbowL'],['elbowL','handL'],['shoulderR','elbowR'],['elbowR','handR'],
  ['hipL','kneeL'],['kneeL','footL'],['hipR','kneeR'],['kneeR','footR']
];
// Minimum distances as a fraction of the starting limb chain: joints cannot fold flat,
// the head cannot sink into the chest and the legs cannot pass through each other.
const MINIMUMS=[
  ['shoulderL','handL','elbowL',.38],['shoulderR','handR','elbowR',.38],
  ['hipL','footL','kneeL',.5],['hipR','footR','kneeR',.5],
  ['chest','head','neck',.9]
];
const SEPARATE=[['kneeL','kneeR',.17],['footL','footR',.16],['handL','chest',.2],['handR','chest',.2],['kneeL','chest',.3],['kneeR','chest',.3]];

export const RAGDOLL_STEP=1/60;
const GRAVITY=-9.81,DRAG=.992,ITERATIONS=8,MAX_SECONDS=4,SETTLE_SECONDS=.35,SETTLE_SPEED=.06;

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);

export function createRagdollSim(points,{groundHeight=()=>0,blocked=null,direction=null,headshot=false,forward={x:0,z:1}}={}){
  const particles={};
  for(const name of RAGDOLL_PARTICLES){
    const p=points[name];
    if(!p||![p.x,p.y,p.z].every(Number.isFinite))throw new Error('Ragdoll pose is missing '+name);
    particles[name]={x:p.x,y:p.y,z:p.z,px:p.x,py:p.y,pz:p.z,r:RADIUS[name]};
  }
  const links=LINKS.map(([a,b])=>[particles[a],particles[b],distance(particles[a],particles[b])]);
  const minimums=MINIMUMS.map(([a,b,middle,fraction])=>[particles[a],particles[b],(distance(particles[a],particles[middle])+distance(particles[middle],particles[b]))*fraction]);
  const separations=SEPARATE.map(([a,b,d])=>[particles[a],particles[b],Math.min(d,distance(particles[a],particles[b]))]);
  const push=(name,vx,vy,vz)=>{const p=particles[name];p.px-=vx*RAGDOLL_STEP;p.py-=vy*RAGDOLL_STEP;p.pz-=vz*RAGDOLL_STEP;};
  // Death animation: the legs give way (knees forward, hips down)...
  const fl=Math.hypot(forward.x,forward.z)||1,fx=forward.x/fl,fz=forward.z/fl;
  for(const knee of ['kneeL','kneeR'])push(knee,fx*1.5,0,fz*1.5);
  push('pelvis',0,-1.1,0);
  // ...and the hit throws the upper body away from the shooter.
  const dl=direction?Math.hypot(direction.x,direction.z):0;
  const dx=dl>1e-6?direction.x/dl:-fx,dz=dl>1e-6?direction.z/dl:-fz,force=dl>1e-6?1:.35;
  push('chest',dx*2.6*force,.25,dz*2.6*force);
  push('neck',dx*2.2*force,0,dz*2.2*force);
  push('head',dx*(headshot?4.6:1.8)*force,headshot?.5:0,dz*(headshot?4.6:1.8)*force);
  push(headshot?'shoulderL':'shoulderR',dx*3.1*force,0,dz*3.1*force);

  const sim={particles,time:0,still:0,asleep:false};
  let carry=0;

  function solve(a,b,rest,onlyWhenCloser){
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,length=Math.sqrt(dx*dx+dy*dy+dz*dz);
    if(length<1e-6||(onlyWhenCloser&&length>=rest))return;
    const k=(length-rest)/length*.5;
    a.x+=dx*k;a.y+=dy*k;a.z+=dz*k;b.x-=dx*k;b.y-=dy*k;b.z-=dz*k;
  }
  function collide(p){
    // Walls: a particle may not move from open ground into blocked ground.
    if(blocked&&blocked(p.x,p.z)&&!blocked(p.px,p.pz)){p.x=p.px;p.z=p.pz;}
    const floor=groundHeight(p.x,p.z)+p.r;
    if(p.y<floor){p.y=floor;p.px+=(p.x-p.px)*.45;p.pz+=(p.z-p.pz)*.45;if(p.py<p.y)p.py=p.y;}
  }
  function substep(){
    let fastest=0;
    for(const p of Object.values(particles)){
      const vx=(p.x-p.px)*DRAG,vy=(p.y-p.py)*DRAG,vz=(p.z-p.pz)*DRAG;
      p.px=p.x;p.py=p.y;p.pz=p.z;
      p.x+=vx;p.y+=vy+GRAVITY*RAGDOLL_STEP*RAGDOLL_STEP;p.z+=vz;
    }
    for(let i=0;i<ITERATIONS;i++){
      for(const [a,b,rest] of links)solve(a,b,rest,false);
      for(const [a,b,rest] of minimums)solve(a,b,rest,true);
      for(const [a,b,rest] of separations)solve(a,b,rest,true);
      for(const p of Object.values(particles))collide(p);
    }
    for(const p of Object.values(particles))fastest=Math.max(fastest,Math.hypot(p.x-p.px,p.y-p.py,p.z-p.pz)/RAGDOLL_STEP);
    sim.time+=RAGDOLL_STEP;
    sim.still=fastest<SETTLE_SPEED?sim.still+RAGDOLL_STEP:0;
    if((sim.time>.8&&sim.still>=SETTLE_SECONDS)||sim.time>=MAX_SECONDS)sim.asleep=true;
  }
  // Returns true while the pose may have changed.
  sim.step=dt=>{
    if(sim.asleep)return false;
    carry=Math.min(.1,carry+Math.max(0,dt));
    let moved=false;
    while(carry>=RAGDOLL_STEP&&!sim.asleep){carry-=RAGDOLL_STEP;substep();moved=true;}
    return moved;
  };
  return sim;
}

// Starting joint positions in bot-local space for the built-in soldier (and as the
// fallback for any joint a skinned model does not name).
export const STANDING_POSE=Object.freeze({
  pelvis:[0,.9,0],chest:[0,1.2,0],neck:[0,1.5,0],head:[0,1.72,0],
  shoulderL:[-.2,1.42,0],shoulderR:[.2,1.42,0],elbowL:[-.38,1.14,0],elbowR:[.38,1.14,0],handL:[-.42,.86,.08],handR:[.42,.86,.08],
  hipL:[-.14,.86,0],hipR:[.14,.86,0],kneeL:[-.15,.47,.03],kneeR:[.15,.47,.03],footL:[-.15,.09,0],footR:[.15,.09,0]
});

const BONE_PATTERNS={
  pelvis:[/pelvis$/i,/hips$/i],chest:[/spine2$/i,/chest$/i,/spine1$/i,/spine$/i],neck:/neck$/i,head:/head$/i,
  shoulderL:/(\bL|Left)[ _]?(UpperArm|Arm)$/i,shoulderR:/(\bR|Right)[ _]?(UpperArm|Arm)$/i,
  elbowL:/(\bL|Left)[ _]?(Forearm|ForeArm)$/i,elbowR:/(\bR|Right)[ _]?(Forearm|ForeArm)$/i,
  handL:/(\bL|Left)[ _]?Hand$/i,handR:/(\bR|Right)[ _]?Hand$/i,
  hipL:/(\bL|Left)[ _]?(Thigh|UpLeg)$/i,hipR:/(\bR|Right)[ _]?(Thigh|UpLeg)$/i,
  kneeL:/(\bL|Left)[ _]?(Calf|Leg)$/i,kneeR:/(\bR|Right)[ _]?(Calf|Leg)$/i,
  footL:/(\bL|Left)[ _]?Foot$/i,footR:/(\bR|Right)[ _]?Foot$/i
};

export function mapRagdollBones(names){
  const mapped={};
  for(const [part,pattern] of Object.entries(BONE_PATTERNS)){
    // A list is a priority order: the first pattern with any match wins.
    const found=[pattern].flat().map(option=>names.find(name=>option.test(name))).find(Boolean);
    if(found)mapped[part]=found;
  }
  return mapped;
}
const REQUIRED_RAGDOLL_BONES=['pelvis','neck','shoulderL','shoulderR','hipL','hipR'];
function resolveRagdollBones(skeleton){
  const entries=[];
  for(const bone of skeleton?.bones||[]){
    let node=null;try{node=bone.getTransformNode?.()||null;}catch{}
    if(node)entries.push({boneName:String(bone.name||''),nodeName:String(node.name||''),node});
  }
  const candidates=entries.flatMap(entry=>[entry.boneName,entry.nodeName]).filter(Boolean);
  const mappedNames=mapRagdollBones(candidates),byName=new Map();
  for(const entry of entries){
    if(entry.boneName)byName.set(entry.boneName,entry.node);
    if(entry.nodeName)byName.set(entry.nodeName,entry.node);
  }
  const nodes={};
  for(const [part,name] of Object.entries(mappedNames))nodes[part]=byName.get(name)||null;
  const missing=REQUIRED_RAGDOLL_BONES.filter(part=>!nodes[part]);
  return{nodes,diagnostics:{boneCount:(skeleton?.bones||[]).length,transformCount:entries.length,boneNames:entries.map(entry=>entry.boneName),transformNames:entries.map(entry=>entry.nodeName),mappedNames,missing}};
}
export function getRagdollBoneAudit(skeleton){return resolveRagdollBones(skeleton).diagnostics;}

// Order matters: parents are posed before their children.
const SKINNED_CHAIN=[
  ['shoulderL','elbowL'],['elbowL','handL'],['shoulderR','elbowR'],['elbowR','handR'],
  ['hipL','kneeL'],['kneeL','footL'],['hipR','kneeR'],['kneeR','footR']
];

function snapshot(node){
  return {node,position:node.position.clone(),scaling:node.scaling.clone(),rotation:node.rotation.clone(),quaternion:node.rotationQuaternion?.clone()||null};
}
function restoreSnapshot({node,position,scaling,rotation,quaternion}){
  node.position.copyFrom(position);node.scaling.copyFrom(scaling);node.rotation.copyFrom(rotation);
  node.rotationQuaternion=quaternion?quaternion.clone():null;
}

function fromTo(B,from,to){
  const a=from.normalizeToNew(),b=to.normalizeToNew(),dot=Math.max(-1,Math.min(1,B.Vector3.Dot(a,b)));
  let axis=B.Vector3.Cross(a,b);
  if(axis.length()<1e-6){
    if(dot>0)return B.Matrix.Identity();
    axis=B.Vector3.Cross(a,Math.abs(a.x)<.9?new B.Vector3(1,0,0):new B.Vector3(0,0,1));
  }
  return B.Matrix.RotationAxis(axis.normalize(),Math.acos(dot));
}
const worldPosition=node=>{node.computeWorldMatrix(true);return node.getAbsolutePosition().clone();};
function refreshChain(node,root){
  const chain=[];
  for(let current=node;current&&current!==root;current=current.parent)chain.push(current);
  root.computeWorldMatrix(true);
  for(let i=chain.length-1;i>=0;i--)chain[i].computeWorldMatrix(true);
}

// Rotates (and optionally moves) a bone in world space, then writes the local transform back.
function rotateBone(B,root,node,rotation,moveTo=null){
  refreshChain(node,root);
  const world=node.getWorldMatrix().clone(),origin=world.getTranslation(),target=moveTo||origin;
  const desired=world.multiply(B.Matrix.Translation(-origin.x,-origin.y,-origin.z)).multiply(rotation).multiply(B.Matrix.Translation(target.x,target.y,target.z));
  const parentInverse=node.parent?node.parent.getWorldMatrix().clone().invert():B.Matrix.Identity();
  const scaling=new B.Vector3(),quaternion=new B.Quaternion(),position=new B.Vector3();
  desired.multiply(parentInverse).decompose(scaling,quaternion,position);
  node.scaling.copyFrom(scaling);node.position.copyFrom(position);node.rotationQuaternion=quaternion;
  refreshChain(node,root);
}

function skinnedDriver(B,bot){
  const resolved=resolveRagdollBones(bot.rig.skeleton),nodes=resolved.nodes;
  if(resolved.diagnostics.missing.length){
    bot.ragdollFailure={reason:'missing-required-ragdoll-bones',...resolved.diagnostics};
    return null;
  }
  const saved=[...new Set(Object.values(nodes))].map(snapshot);
  const initial={};
  for(const name of RAGDOLL_PARTICLES)if(nodes[name]){refreshChain(nodes[name],bot.root);initial[name]=nodes[name].getAbsolutePosition().clone();}
  const vector=p=>new B.Vector3(p.x,p.y,p.z);
  // The head bone sits at the base of the skull: simulate the centre of the head instead.
  if(initial.head&&initial.neck)initial.head.addInPlace(initial.head.subtract(initial.neck).normalize().scale(.12));
  // Turns the bone so that its segment and its left-right axis follow the particles.
  function orient(bone,upChild,left,right,targetUp,targetRight,moveTo=null){
    refreshChain(bone,bot.root);
    const currentUp=worldPosition(upChild).subtract(worldPosition(bone));
    const first=fromTo(B,currentUp,targetUp);
    const currentRight=B.Vector3.TransformNormal(worldPosition(right).subtract(worldPosition(left)),first);
    const axis=targetUp.normalizeToNew();
    const flat=v=>v.subtract(axis.scale(B.Vector3.Dot(v,axis)));
    const a=flat(currentRight),b=flat(targetRight);
    const twist=a.length()>1e-5&&b.length()>1e-5?fromTo(B,a,b):B.Matrix.Identity();
    rotateBone(B,bot.root,bone,first.multiply(twist),moveTo);
  }
  return {
    initial,
    apply(particles){
      for(const item of saved)restoreSnapshot(item);
      const v=name=>vector(particles[name]);
      const spineTop=nodes.chest||nodes.neck;
      orient(nodes.pelvis,spineTop,nodes.hipL,nodes.hipR,v('chest').subtract(v('pelvis')),v('hipR').subtract(v('hipL')),v('pelvis'));
      if(nodes.chest)orient(nodes.chest,nodes.neck,nodes.shoulderL,nodes.shoulderR,v('neck').subtract(v('chest')),v('shoulderR').subtract(v('shoulderL')));
      const aim=(part,child,from,to)=>{
        if(!nodes[part]||!nodes[child])return;
        refreshChain(nodes[part],bot.root);
        const current=worldPosition(nodes[child]).subtract(worldPosition(nodes[part]));
        rotateBone(B,bot.root,nodes[part],fromTo(B,current,v(to).subtract(v(from))));
      };
      aim('neck','head','neck','head');
      for(const [part,child] of SKINNED_CHAIN)aim(part,child,part,child);
    },
    restore(){for(const item of saved)restoreSnapshot(item);}
  };
}

// The built-in low-poly soldier is a set of parts parented to the bot root.
function partsDriver(B,bot){
  const parts=bot.root.getChildMeshes(false).filter(mesh=>mesh.name.startsWith('fallback-')&&mesh.parent===bot.root);
  const saved=parts.map(snapshot),used={};
  const segments=parts.map(mesh=>{
    const kind=mesh.name.split('-')[1],side=mesh.position.x<0?'L':'R';
    used[kind+side]=true;
    const map={torso:['pelvis','neck',.5],vest:['pelvis','neck',.52],head:['head','head',0],helmet:['neck','head',1.5],arm:['shoulder'+side,'hand'+side,.5],leg:['hip'+side,'foot'+side,.5],boot:['foot'+side,'foot'+side,0]};
    return map[kind]?{mesh,segment:map[kind]}:null;
  }).filter(Boolean);
  return {
    initial:{},
    apply(particles){
      bot.root.computeWorldMatrix(true);
      const inverse=bot.root.getWorldMatrix().clone().invert();
      const local=name=>B.Vector3.TransformCoordinates(new B.Vector3(particles[name].x,particles[name].y,particles[name].z),inverse);
      const up=local('neck').subtract(local('pelvis'));
      for(const {mesh,segment:[a,b,t]} of segments){
        const start=local(a),end=local(b),position=B.Vector3.Lerp(start,end,t),along=a===b?up:end.subtract(start);
        // Capsules and boxes are modelled upright; limbs run downwards from their first joint.
        const axis=a.startsWith('shoulder')||a.startsWith('hip')?along.scale(-1):along;
        const matrix=fromTo(B,new B.Vector3(0,1,0),axis),quaternion=new B.Quaternion();
        matrix.decompose(new B.Vector3(),quaternion,new B.Vector3());
        mesh.position.copyFrom(position);mesh.rotationQuaternion=quaternion;
      }
    },
    restore(){for(const item of saved)restoreSnapshot(item);}
  };
}

// The weapon leaves the hand, tumbles and comes to rest lying flat.
function weaponDrop(B,bot,holder,groundHeight,direction){
  if(!holder)return null;
  const saved=snapshot(holder);
  bot.root.computeWorldMatrix(true);holder.computeWorldMatrix(true);
  const position=holder.getAbsolutePosition().clone(),yaw=bot.root.rotation.y;
  holder.parent=null;holder.position.copyFrom(position);holder.rotation.set(0,yaw,0);
  const velocity={x:(direction?.x||0)*1.1,y:.8,z:(direction?.z||0)*1.1};
  let resting=false,roll=0;
  return {
    step(dt){
      if(resting)return;
      velocity.y+=GRAVITY*dt;
      holder.position.x+=velocity.x*dt;holder.position.y+=velocity.y*dt;holder.position.z+=velocity.z*dt;
      roll=Math.min(Math.PI/2,roll+dt*4.5);holder.rotation.z=roll;holder.rotation.y+=dt*2.4*(1-roll/(Math.PI/2));
      const floor=groundHeight(holder.position.x,holder.position.z)+.07;
      if(holder.position.y<=floor){holder.position.y=floor;holder.rotation.z=Math.PI/2;resting=true;}
    },
    get resting(){return resting;},
    restore(){holder.parent=bot.root;restoreSnapshot(saved);holder.rotation.set(0,0,0);}
  };
}

export function startBotRagdoll(B,bot,{groundHeight,blocked=null,from=null,headshot=false}){
  const length=from?Math.hypot(bot.root.position.x-from.x,bot.root.position.z-from.z):0;
  const direction=length>1e-6?{x:(bot.root.position.x-from.x)/length,z:(bot.root.position.z-from.z)/length}:null;
  bot.ragdollFailure=null;
  const driver=bot.rig.skeleton?skinnedDriver(B,bot):partsDriver(B,bot);
  if(!driver){
    bot.ragdollFailure||={reason:'skinned-driver-missing-required-bones',boneAudit:bot.rig.skeleton?getRagdollBoneAudit(bot.rig.skeleton):null};
    return null;
  }
  bot.root.computeWorldMatrix(true);
  const matrix=bot.root.getWorldMatrix(),points={};
  const floorLift=bot.floorOffset||0;
  for(const name of RAGDOLL_PARTICLES){
    const [x,y,z]=STANDING_POSE[name];
    points[name]=driver.initial[name]||B.Vector3.TransformCoordinates(new B.Vector3(x,y-floorLift,z),matrix);
  }
  const yaw=bot.root.rotation.y;
  const sim=createRagdollSim(points,{groundHeight,blocked,direction,headshot,forward:{x:Math.sin(yaw),z:Math.cos(yaw)}});
  const weapon=weaponDrop(B,bot,bot.weapons?.[bot.activeWeapon||'rifle'],groundHeight,direction);
  // The skinned mesh keeps its standing bounds, so a fallen body must not be frustum culled by them.
  const meshes=bot.root.getChildMeshes(false).filter(mesh=>mesh.isVisible&&mesh.visibility>0),culling=meshes.map(mesh=>mesh.alwaysSelectAsActiveMesh);
  for(const mesh of meshes)mesh.alwaysSelectAsActiveMesh=true;
  return {
    sim,
    update(dt){
      if(sim.step(dt))driver.apply(sim.particles);
      weapon?.step(Math.min(.05,dt));
      return !sim.asleep||Boolean(weapon&&!weapon.resting);
    },
    restore(){
      driver.restore();weapon?.restore();
      meshes.forEach((mesh,index)=>{mesh.alwaysSelectAsActiveMesh=culling[index];});
    }
  };
}
