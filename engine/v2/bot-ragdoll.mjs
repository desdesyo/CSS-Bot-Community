// Bot death: the body drops dead and topples as one piece, like a felled figure.
// Bones are only rotated (never moved or stretched), so the skinned mesh keeps its
// shape: knees buckle briefly, the arms go limp and the whole body falls flat.
// The fall itself is plain math (no Babylon) and testable.

export const FALL_STEP=1/60;
const LIMP_SECONDS=.4,SETTLE_SECONDS=.9,LIFT=.13,REACH=1.6;

// Picks where the body can fall: away from the shooter, mostly along its own facing.
export function chooseFallDirection({x=0,z=0,yaw=0,from=null,blocked=null}){
  const forward={x:Math.sin(yaw),z:Math.cos(yaw)},right={x:forward.z,z:-forward.x};
  let ax=from?x-from.x:-forward.x,az=from?z-from.z:-forward.z;
  const length=Math.hypot(ax,az);
  if(length>1e-6){ax/=length;az/=length;}else{ax=-forward.x;az=-forward.z;}
  const sign=ax*forward.x+az*forward.z>0?1:-1;
  let px=forward.x*sign*.7+ax*.3,pz=forward.z*sign*.7+az*.3;
  const pl=Math.hypot(px,pz)||1;px/=pl;pz/=pl;
  const options=[{x:px,z:pz},{x:-px,z:-pz},right,{x:-right.x,z:-right.z}];
  const free=d=>!blocked||![.6,1.1,REACH].some(s=>blocked(x+d.x*s,z+d.z*s));
  return options.find(free)||options[0];
}

// Inverted-pendulum topple around the feet with one small bounce on impact.
export function createFallSim({x=0,z=0,yaw=0,from=null,groundHeight=()=>0,blocked=null,headshot=false}={}){
  const direction=chooseFallDirection({x,z,yaw,from,blocked});
  const ground=groundHeight(x,z),end=groundHeight(x+direction.x*REACH,z+direction.z*REACH);
  // On a slope the body rests along the terrain instead of floating or sinking.
  const slope=Math.max(-.6,Math.min(.6,Math.atan2(end-ground,REACH)));
  const sim={direction,ground,maxAngle:Math.PI/2-slope,angle:0,time:0,asleep:false,lift:LIFT};
  let speed=headshot?2.2:1.3,bounced=false,carry=0;
  function substep(){
    speed+=(9*Math.sin(sim.angle)+2.5)*FALL_STEP;
    sim.angle+=speed*FALL_STEP;sim.time+=FALL_STEP;
    if(sim.angle>=sim.maxAngle){
      sim.angle=sim.maxAngle;
      if(!bounced&&speed>1.5){bounced=true;speed=-speed*.14;}else speed=0;
    }
    if((sim.angle>=sim.maxAngle&&speed===0&&sim.time>=SETTLE_SECONDS)||sim.time>=3){sim.angle=sim.maxAngle;sim.asleep=true;}
  }
  // Returns true while the pose may have changed.
  sim.step=dt=>{
    if(sim.asleep)return false;
    carry=Math.min(.1,carry+Math.max(0,dt));
    let moved=false;
    while(carry>=FALL_STEP&&!sim.asleep){carry-=FALL_STEP;substep();moved=true;}
    return moved;
  };
  return sim;
}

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

function snapshot(node){
  return {node,position:node.position.clone(),scaling:node.scaling.clone(),rotation:node.rotation.clone(),quaternion:node.rotationQuaternion?.clone()||null};
}
function restoreSnapshot({node,position,scaling,rotation,quaternion}){
  node.position.copyFrom(position);node.scaling.copyFrom(scaling);node.rotation.copyFrom(rotation);
  node.rotationQuaternion=quaternion?quaternion.clone():null;
}

export function fromTo(B,from,to){
  const a=from.normalizeToNew(),b=to.normalizeToNew(),dot=Math.max(-1,Math.min(1,B.Vector3.Dot(a,b)));
  let axis=B.Vector3.Cross(a,b);
  if(axis.length()<1e-6){
    if(dot>0)return B.Matrix.Identity();
    axis=B.Vector3.Cross(a,Math.abs(a.x)<.9?new B.Vector3(1,0,0):new B.Vector3(0,0,1));
  }
  return B.Matrix.RotationAxis(axis.normalize(),Math.acos(dot));
}
export const worldPosition=node=>{node.computeWorldMatrix(true);return node.getAbsolutePosition().clone();};
export function refreshChain(node,root){
  const chain=[];
  for(let current=node;current&&current!==root;current=current.parent)chain.push(current);
  root.computeWorldMatrix(true);
  for(let i=chain.length-1;i>=0;i--)chain[i].computeWorldMatrix(true);
}

// Rotates (and optionally moves) a bone in world space, then writes the local transform back.
export function rotateBone(B,root,node,rotation,moveTo=null){
  refreshChain(node,root);
  const world=node.getWorldMatrix().clone(),origin=world.getTranslation(),target=moveTo||origin;
  const desired=world.multiply(B.Matrix.Translation(-origin.x,-origin.y,-origin.z)).multiply(rotation).multiply(B.Matrix.Translation(target.x,target.y,target.z));
  const parentInverse=node.parent?node.parent.getWorldMatrix().clone().invert():B.Matrix.Identity();
  const scaling=new B.Vector3(),quaternion=new B.Quaternion(),position=new B.Vector3();
  desired.multiply(parentInverse).decompose(scaling,quaternion,position);
  node.scaling.copyFrom(scaling);node.position.copyFrom(position);node.rotationQuaternion=quaternion;
  refreshChain(node,root);
}

// Relaxed limb directions in body space (x = outward, y = up, z = forward).
const LIMP=[
  ['shoulderL','elbowL',-.38,-.92,.04],['elbowL','handL',-.24,-.95,.16],
  ['shoulderR','elbowR',.38,-.92,.04],['elbowR','handR',.24,-.95,.16],
  ['hipL','kneeL',-.09,-1,.05,.42],['kneeL','footL',-.05,-1,-.05,-.48],
  ['hipR','kneeR',.09,-1,.05,.22],['kneeR','footR',.05,-1,-.05,-.28]
];

function limpPose(B,bot){
  const transforms=new Map();
  for(const bone of bot.rig?.skeleton?.bones||[]){const node=bone.getTransformNode?.();if(node)transforms.set(bone.name,node);}
  const names=mapRagdollBones([...transforms.keys()]),nodes={};
  for(const [part,name] of Object.entries(names))nodes[part]=transforms.get(name);
  const saved=[...new Set(Object.values(nodes))].map(snapshot);
  return {
    apply(time,yaw){
      for(const item of saved)restoreSnapshot(item);
      const k=Math.min(1,time/LIMP_SECONDS),buckle=Math.sin(Math.PI*Math.min(1,time/.6));
      const sin=Math.sin(yaw),cos=Math.cos(yaw);
      for(const [part,child,x,y,z,bend=0] of LIMP){
        const node=nodes[part],next=nodes[child];if(!node||!next)continue;
        refreshChain(node,bot.root);
        const current=worldPosition(next).subtract(worldPosition(node)).normalize();
        const forward=z+bend*buckle;
        const target=new B.Vector3(x*cos+forward*sin,y,forward*cos-x*sin).normalize();
        rotateBone(B,bot.root,node,fromTo(B,current,B.Vector3.Lerp(current,target,k*.92).normalize()));
      }
    },
    restore(){for(const item of saved)restoreSnapshot(item);}
  };
}

const GRAVITY=-9.81;
// The weapon leaves the hand, tumbles and comes to rest lying flat.
function weaponDrop(B,bot,holder,groundHeight,direction){
  if(!holder)return null;
  const saved=snapshot(holder);
  bot.root.computeWorldMatrix(true);holder.computeWorldMatrix(true);
  const position=holder.getAbsolutePosition().clone(),yaw=bot.root.rotation.y;
  holder.parent=null;holder.position.copyFrom(position);holder.rotationQuaternion=null;holder.rotation.set(0,yaw,0);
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
    restore(){holder.parent=bot.root;holder.rotation.set(0,0,0);restoreSnapshot(saved);}
  };
}

export function startBotRagdoll(B,bot,{groundHeight,blocked=null,from=null,headshot=false}){
  const root=bot.root,start=root.position.clone(),yaw=root.rotation.y;
  const sim=createFallSim({x:start.x,z:start.z,yaw,from,groundHeight,blocked,headshot});
  const limbs=limpPose(B,bot);
  const weapon=weaponDrop(B,bot,bot.weapons?.[bot.activeWeapon||'rifle'],groundHeight,sim.direction);
  const up=new B.Vector3(0,1,0),fall=new B.Vector3(sim.direction.x,0,sim.direction.z);
  let axis=B.Vector3.Cross(up,fall).normalize();
  const probe=B.Vector3.TransformCoordinates(up,B.Matrix.RotationAxis(axis,.5));
  if(B.Vector3.Dot(probe,fall)<0)axis=axis.scale(-1);
  const feet=new B.Vector3(start.x,sim.ground,start.z),stand=start.subtract(feet);
  function apply(){
    // Bones are posed while the body is still upright, then the whole body tips over.
    root.rotationQuaternion=null;root.position.copyFrom(start);root.computeWorldMatrix(true);
    limbs.apply(sim.time,yaw);
    const tilt=B.Matrix.RotationAxis(axis,sim.angle);
    const position=feet.add(B.Vector3.TransformCoordinates(stand,tilt));
    position.y+=sim.lift*Math.sin(Math.min(Math.PI/2,sim.angle));
    root.position.copyFrom(position);
    root.rotationQuaternion=B.Quaternion.RotationAxis(axis,sim.angle).multiply(B.Quaternion.RotationAxis(up,yaw));
    root.computeWorldMatrix(true);
  }
  return {
    sim,
    update(dt){
      if(sim.step(dt))apply();
      weapon?.step(Math.min(.05,dt));
      return !sim.asleep||Boolean(weapon&&!weapon.resting);
    },
    restore(){
      root.rotationQuaternion=null;root.position.copyFrom(start);
      limbs.restore();weapon?.restore();
    }
  };
}
