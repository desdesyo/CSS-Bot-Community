/** Babylon 3D renderer for the single underground Tactical Sandbox.
 * The tactical kernel remains authoritative; this module only renders its geometry,
 * agents, lighting and continuous character motion.
 */
export function createSandbox3DRenderer(B, canvas, {mobile=false}={}) {
  if(!B?.Engine||!B?.Scene||!canvas)throw new TypeError("Babylon engine and canvas are required");
  const engine=new B.Engine(canvas,true,{preserveDrawingBuffer:false,stencil:true,antialias:true,powerPreference:"high-performance"},true);
  const headless=/HeadlessChrome/i.test(globalThis.navigator?.userAgent??"")||globalThis.navigator?.webdriver===true;
  const constrained=mobile||headless||(globalThis.navigator?.hardwareConcurrency??8)<=4||(globalThis.navigator?.deviceMemory??8)<=4;
  // A scaling level above 1 renders fewer pixels; this is critical on software WebGL
  // (CI/headless) and low-memory phones. High-end desktop keeps near-native resolution.
  const renderScale=headless?1.75:1.0;
  engine.setHardwareScalingLevel(renderScale);
  const scene=new B.Scene(engine);scene.clearColor=new B.Color4(.012,.02,.028,1);
  scene.ambientColor=new B.Color3(.12,.14,.16);scene.skipPointerMovePicking=true;
  const camera=new B.ArcRotateCamera("blacksite-camera",-Math.PI/2,1.08,220,new B.Vector3(0,0,0),scene);
  camera.mode=B.Camera.ORTHOGRAPHIC_CAMERA;camera.panningSensibility=0;camera.inertia=0;camera.lowerRadiusLimit=95;camera.upperRadiusLimit=235;camera.attachControl(canvas,true);
  let zoom=1.0;function fitCamera(){const aspect=Math.max(.5,canvas.clientWidth/Math.max(1,canvas.clientHeight)),halfWidth=94/zoom,halfHeight=halfWidth/aspect;camera.orthoLeft=-halfWidth;camera.orthoRight=halfWidth;camera.orthoTop=halfHeight;camera.orthoBottom=-halfHeight;}fitCamera();
  const ambient=new B.HemisphericLight("blacksite-ambient",new B.Vector3(0,1,0),scene);ambient.intensity=.55;ambient.groundColor=new B.Color3(.035,.045,.055);
  const key=new B.DirectionalLight("blacksite-key",new B.Vector3(-.35,-1,.28),scene);key.intensity=.65;key.position=new B.Vector3(35,90,-35);
  const mats={};
  const material=(name,color,roughness=.85,metallic=0,emissive=null,alpha=1)=>{
    if(mats[name])return mats[name];
    const m=new B.StandardMaterial(name,scene);m.diffuseColor=B.Color3.FromHexString(color);m.specularColor=new B.Color3(.12,.14,.16);m.specularPower=roughness<.4?64:24;m.alpha=alpha;
    if(emissive)m.emissiveColor=B.Color3.FromHexString(emissive);
    mats[name]=m;return m;
  };
  const floorMat=material("floor-concrete","#252d31",.95),wallMat=material("reinforced-concrete","#596166"),wallDark=material("wall-shadow","#343e44"),metal=material("aged-metal","#53636a",.38,.55),rust=material("rusted-metal","#75543d",.65,.35),crateMat=material("crate-wood","#745b40"),blueMat=material("blue-water","#163f50",.22,.3,"#071c28",.82),blackoutMat=material("blackout-volume","#03080d",1,0,null,.76),yellow=material("hazard-yellow","#b18b42",.5,.15),teamT=material("team-t-uniform","#795044",.72),teamCT=material("team-ct-uniform","#456b84",.72),gear=material("soldier-gear","#202a30",.6,.18),skin=material("soldier-skin","#98745e"),helmetT=material("helmet-t","#77765e",.6,.25),helmetCT=material("helmet-ct","#526e78",.6,.25),rifleMat=material("rifle-metal","#1a2228",.32,.7);
  const beamT=material("beam-t","#9acdf0",.2,0,"#47799a",.09),beamCT=material("beam-ct","#f3d9a1",.2,0,"#927446",.09),selectionT=material("selection-t","#ff8b72",.3,.15,"#8c3d32"),selectionCT=material("selection-ct","#5aa9ff",.3,.15,"#28659a"),healthT=material("health-t","#ff6b68",.2,0,"#71322e"),healthCT=material("health-ct","#5aa9ff",.2,0,"#1b4e76");
  const staticMeshes=[],bots=new Map();let worldId="";
  const activeFlashlight=new B.SpotLight("active-agent-flashlight",new B.Vector3(0,1.2,0),new B.Vector3(1,-.08,0),Math.PI/10,18,scene);activeFlashlight.range=25;activeFlashlight.intensity=.82;activeFlashlight.setEnabled(false); const selectionRing=B.MeshBuilder.CreateTorus("selected-agent-ring",{diameter:1.55,thickness:.045,tessellation:16},scene);selectionRing.material=selectionT;selectionRing.position.y=.045;selectionRing.isPickable=false;selectionRing.setEnabled(false); const healthBar=B.MeshBuilder.CreateBox("selected-agent-health",{width:1,height:.07,depth:.08},scene);healthBar.material=healthT;healthBar.isPickable=false;healthBar.setEnabled(false);
  const keep=mesh=>{staticMeshes.push(mesh);return mesh;};
  const box=(name,x,y,z,w,h,d,mat)=>{const m=keep(B.MeshBuilder.CreateBox(name,{width:Math.max(.05,w),height:Math.max(.05,h),depth:Math.max(.05,d)},scene));m.position.set(x,y,z);m.material=mat;m.isPickable=false;return m;};
  const ground=keep(B.MeshBuilder.CreateGround("blacksite-floor",{width:180,height:110,subdivisions:2},scene));ground.material=floorMat;ground.position.y=0;
  // Floor panels, trench rails and safety markings give the complex scale and depth.
  for(let x=-80;x<=80;x+=20)box("floor-joint",x,.012,0,.035,.012,108,wallDark);
  for(let z=-45;z<=45;z+=15)box("floor-joint",0,.013,z,178,.012,.035,wallDark);
  for(const [x,z,w,d] of [[-72,-18,35,23],[-25,-35,38,28],[12,-26,25,18],[56,-29,32,36],[-68,30,26,24],[-42,30,40,22],[38,16,43,35]]){
    const panel=keep(B.MeshBuilder.CreateGround("room-floor",{width:w,height:d},scene));panel.position.set(x,.025,z);panel.material=floorMat;
  }
  for(const [x,z,w,d] of [[-49,1,25,2],[0,-3,38,2],[42,0,18,2],[-12,23,30,2],[35,28,30,2]]){
    box("cable-tray",x,.18,z,w,.16,d,metal);
  }
  // Emergency light pools, wall-mounted lamps and hazard bars.
  for(const [x,z] of [[-70,-12],[-20,-35],[12,-24],[56,-25],[-68,29],[0,30],[48,28]]){
    const lamp=keep(B.MeshBuilder.CreateBox("emergency-lamp",{width:2.2,height:.12,depth:.5},scene));lamp.position.set(x,3.8,z);lamp.material=material("lamp-emissive-"+x+"-"+z,"#b5a16f",.2,0,"#a98a48");
  }
  function createObstacle(o){
    const x=o.x+o.width/2-90,z=o.z+o.depth/2-55,w=o.width,d=o.depth;
    if(o.kind==="darkness"){
      const plane=keep(B.MeshBuilder.CreateGround("blackout-"+o.id,{width:w,height:d},scene));plane.position.set(x,.055,z);plane.material=blackoutMat;return;
    }
    if(o.kind==="water"){
      const plane=keep(B.MeshBuilder.CreateGround("water-"+o.id,{width:w,height:d},scene));plane.position.set(x,.07,z);plane.material=blueMat;
      for(let k=0;k<4;k++)box("water-ripple",x-w*.3+k*w*.2,.085,z+k*.7,w*.12,.012,.05,material("water-glint-"+k,"#5a8993",.15,.25,"#183c46"));
      return;
    }
    if(o.kind==="door"&&o.open)return;
    if(o.kind==="gate"&&o.open)return;
    if(o.kind==="elevation"){box(o.id,x,.65,z,w,1.3,d,wallDark);box("elevation-top",x,1.32,z,w-.3,.06,d-.3,metal);return;}
    if(o.kind==="pillar"){
      const p=keep(B.MeshBuilder.CreateCylinder(o.id,{height:4.4,diameter:Math.max(1.1,Math.min(w,d)*1.3),tessellation:8},scene));p.position.set(x,2.2,z);p.material=wallMat;return;
    }
    if(o.kind==="rubble"){
      for(let k=0;k<7;k++){const a=k*2.399963,rr=.15+(k%3)*.17;const p=keep(B.MeshBuilder.CreateBox(o.id+"-debris-"+k,{width:1.1+(k%2)*.7,height:.45+(k%3)*.3,depth:.8+(k%2)*.4},scene));p.position.set(x+Math.cos(a)*w*.22,.25+(k%2)*.12,z+Math.sin(a)*d*.22);p.rotation.y=a;p.rotation.z=(k%2)*.12;p.material=wallDark;}
      return;
    }
    const heights={wall:3.7,building:4.5,container:2.9,vehicle:1.6,crate:1.25,cover:1.05,barrier:1.45,door:3.2,gate:2.4};
    const h=heights[o.kind]??2.4;
    const mat=o.kind==="container"?metal:o.kind==="crate"?crateMat:o.kind==="vehicle"?wallDark:o.kind==="cover"?rust:o.kind==="barrier"?yellow:o.kind==="door"||o.kind==="gate"?rust:wallMat;
    box(o.id,x,h/2,z,w,h,d,mat);
    if(o.kind==="container"){
      for(let rib=1;rib<8;rib++)box(o.id+"-rib-"+rib,x-w/2+w*rib/8,h/2,z,w*.025,h-.12,d+.03,wallDark);
      box(o.id+"-corner",x,h+.07,z,w,.14,d,metal);
    }else if(o.kind==="vehicle"){
      box(o.id+"-cab",x-w*.08,h*.95,z,w*.42,h*.68,d*.78,metal);
      for(const side of [-1,1])for(const end of [-1,1]){const wheel=keep(B.MeshBuilder.CreateCylinder(o.id+"-wheel",{height:.22,diameter:.62,tessellation:10},scene));wheel.rotation.z=Math.PI/2;wheel.position.set(x+end*w*.32,.42,z+side*d*.42);wheel.material=gear;}
    }else if(o.kind==="crate"){
      box(o.id+"-lid",x,h+.04,z,w+.08,.08,d+.08,rust);
      box(o.id+"-brace",x,h*.5,z,w*.92,.07,.07,wallDark);
    }else if(o.kind==="cover"){
      box(o.id+"-top",x,h+.04,z,w+.12,.08,d+.12,metal);
    }else if(o.kind==="door"||o.kind==="gate"){
      for(let k=1;k<5;k++)box(o.id+"-rib-"+k,x-w/2+w*k/5,h/2,z,.06,h-.15,d+.04,yellow);
    }
  }
  function createBot(agent,index){
    const root=new B.TransformNode("agent-"+agent.id,scene);
    const team=agent.team==="CT",uniform=team?teamCT:teamT,helmet=team?helmetCT:helmetT;
    const staticParts=[],legs=[],arms=[];
    const part=(name,mesh,x,y,z,mat,dynamic=false)=>{
      mesh.name=name+"-"+agent.id;mesh.parent=root;mesh.position.set(x,y,z);mesh.material=mat;mesh.isPickable=false;
      if(dynamic)return mesh;
      staticParts.push(mesh);return mesh;
    };
    part("torso",B.MeshBuilder.CreateBox("torso",{width:.58,height:.82,depth:.34},scene),0,1.12,0,uniform);
    part("plate-carrier",B.MeshBuilder.CreateBox("plate-carrier",{width:.62,height:.48,depth:.38},scene),0,1.17,-.015,gear);
    part("backpack",B.MeshBuilder.CreateBox("backpack",{width:.42,height:.58,depth:.2},scene),0,1.18,-.25,gear);
    part("helmet",B.MeshBuilder.CreateSphere("helmet",{diameter:.43,segments:10},scene),0,1.83,0,helmet);
    part("helmet-rim",B.MeshBuilder.CreateCylinder("helmet-rim",{height:.07,diameter:.5,tessellation:10},scene),0,1.77,0,gear);
    part("face",B.MeshBuilder.CreateBox("face",{width:.22,height:.2,depth:.23},scene),0,1.58,.12,skin);
    for(const side of [-1,1]){
      const leg=part("leg",B.MeshBuilder.CreateCapsule("leg",{height:.7,radius:.115,tessellation:7},scene),-.04,.43,side*.17,gear,true);legs.push(leg);
      part("boot",B.MeshBuilder.CreateBox("boot",{width:.2,height:.16,depth:.34},scene),.04,.12,side*.17,rifleMat);
      const arm=part("arm",B.MeshBuilder.CreateCapsule("arm",{height:.64,radius:.095,tessellation:7},scene),.15,1.17,side*.39,uniform,true);arm.rotation.z=side*.3;arms.push(arm);
      part("shoulder",B.MeshBuilder.CreateSphere("shoulder",{diameter:.27,segments:8},scene),.1,1.43,side*.39,gear);
    }
    // Local +Z is the soldier front; rifle, muzzle and flashlight share this axis.
    part("rifle-stock",B.MeshBuilder.CreateBox("rifle-stock",{width:.14,height:.12,depth:.32},scene),0,1.26,.34,gear);
    part("rifle",B.MeshBuilder.CreateBox("rifle",{width:.085,height:.13,depth:1.05},scene),0,1.28,.76,rifleMat);
    const barrel=part("rifle-barrel",B.MeshBuilder.CreateCylinder("rifle-barrel",{height:.36,diameter:.035,tessellation:6},scene),0,1.28,1.42,metal);barrel.rotation.x=Math.PI/2;
    const beamRange=agent.flashlight?.range??25,beam=part("flashlight-beam",B.MeshBuilder.CreateCylinder("flashlight-beam",{height:beamRange,diameterTop:2*beamRange*Math.tan((agent.flashlight?.coneAngle??Math.PI/10)/2),diameterBottom:.035,tessellation:6,sideOrientation:B.Mesh.DOUBLESIDE},scene),0,1.2,beamRange/2,team?beamCT:beamT);
    beam.rotation.x=Math.PI/2;
    // Keep per-agent body parts as child meshes. Babylon's MergeMeshes path
    // produced roots with valid positions but missing visible soldier geometry in mobile WebGL.
    const rigid=staticParts.slice();
    root.scaling.set(2.9,2.9,2.9);
    return {root,legs,arms,beam,agent,flashlightActive:false,alive:null,lastAngle:NaN,lastMovementAngle:Number.isFinite(agent.facingAngle)?agent.facingAngle:NaN,lastPosition:null,lastRenderTime:0,bodyMeshes:[...rigid.filter(mesh=>mesh!==beam),...legs,...arms],rigidMeshes:rigid,intentLine:null};
  }
  function mergeStaticGeometry(){
    const groups=new Map();
    for(const mesh of staticMeshes){if(!mesh||!mesh.material)continue;const key=mesh.material.uniqueId??mesh.material.name;if(!groups.has(key))groups.set(key,{material:mesh.material,meshes:[]});groups.get(key).meshes.push(mesh);}
    const merged=[];
    for(const group of groups.values()){
      if(group.meshes.length<2){merged.push(...group.meshes);continue;}
      const combined=B.Mesh.MergeMeshes(group.meshes,false,true,undefined,false,false);
      if(combined){for(const mesh of group.meshes)mesh.dispose();combined.material=group.material;combined.isPickable=false;merged.push(combined);}else merged.push(...group.meshes);
    }
    staticMeshes.splice(0,staticMeshes.length,...merged);
  }
  function setWorld(config,sim){
    if(worldId===config.scenarioId)return;
    for(const m of staticMeshes)m.dispose();staticMeshes.length=0;
    for(const b of bots.values()){b.intentLine?.dispose();b.root.dispose(false,true);}bots.clear();activeFlashlight.setEnabled(false);
    worldId=config.scenarioId;
    for(const o of config.obstacles)createObstacle(o);
    config.agents.forEach((a,i)=>bots.set(a.id,createBot(a,i)));
    // Wall-top conduit runs and overhead cable bridges add a readable industrial silhouette.
    for(const [x,z,len] of [[-55,-38,30],[-5,-38,35],[42,-38,26],[-57,48,20],[45,48,32]]){
      const pipe=keep(B.MeshBuilder.CreateCylinder("overhead-conduit",{height:len,diameter:.28,tessellation:8},scene));pipe.rotation.x=Math.PI/2;pipe.position.set(x,4.1,z);pipe.material=metal;
      for(const side of [-1,1])box("pipe-bracket",x+side*.4,3.8,z,.12,.8,.18,rust);
    }
    mergeStaticGeometry();scene.freezeMaterials();
  }
  let showIntents=true,showFlashlights=true;
  function render(snapshot,sim,alpha=1,getPosition=(_,p)=>p,getMotion=()=>({vx:0,vz:0}),selectedId=null){
    if(!snapshot||!sim)return;
    const now=performance.now()/1000;
    let selectedFlashlightAgent=null,selectedBot=null;
    for(const a of snapshot.agents){
      const b=bots.get(a.id);if(!b)continue;
      if(b.alive!==a.alive){b.root.setEnabled(a.alive);b.alive=a.alive;}
      if(!a.alive)continue;
      const p=getPosition(a.id,a.position,alpha),px=p.x-90,pz=p.z-55,previous=b.lastPosition,nowDelta=Math.max(.001,now-(b.lastRenderTime||now-.05));
      const suppliedMotion=getMotion(a.id),suppliedSpeed=Math.hypot(suppliedMotion.vx,suppliedMotion.vz);
      const fallbackMotion=previous?{vx:(px-previous.x)/nowDelta,vz:(pz-previous.z)/nowDelta}:{vx:0,vz:0};
      const motion=suppliedSpeed>.12?suppliedMotion:fallbackMotion,moving=Math.hypot(motion.vx,motion.vz)>.12;
      const motionAngle=moving?Math.atan2(motion.vz,motion.vx):NaN;
      if(Number.isFinite(motionAngle))b.lastMovementAngle=motionAngle;
      const angle=Number.isFinite(motionAngle)?motionAngle:(Number.isFinite(b.lastMovementAngle)?b.lastMovementAngle:(Number.isFinite(a.facingAngle)?a.facingAngle:(a.team==="CT"?Math.PI:0)));
      if(!previous||Math.abs(previous.x-px)>.0005||Math.abs(previous.z-pz)>.0005){b.root.position.x=px;b.root.position.z=pz;b.lastPosition={x:px,z:pz};}
      b.lastRenderTime=now;
      b.flashlightActive=Boolean(a.flashlight?.equipped&&a.flashlight.enabled);b.beam.setEnabled(showFlashlights&&b.flashlightActive);
      const yaw=Math.PI/2-angle;
      if(Math.abs(b.lastAngle-yaw)>.0005){b.root.rotation.y=yaw;b.lastAngle=yaw;}
      const gait=now*(moving?Math.min(13,Math.max(5,Math.hypot(motion.vx,motion.vz)*2.8)):1.1)+a.id.length*.73;
      b.legs[0].rotation.z=moving?Math.sin(gait)*.48:Math.sin(gait)*.025;
      b.legs[1].rotation.z=moving?Math.sin(gait+Math.PI)*.48:Math.sin(gait+Math.PI)*.025;
      b.arms[0].rotation.z=-.22+(moving?Math.sin(gait+Math.PI)*.18:0);
      b.arms[1].rotation.z=.22+(moving?Math.sin(gait)*.18:0);
      b.root.position.y=Math.sin(now*2.4+a.id.length)*.018;
      const target=a.perception?.intent?.target;
      if(showIntents&&target){const points=[new B.Vector3(px,.18,pz),new B.Vector3(target.x-90,.18,target.z-55)];if(!b.intentLine)b.intentLine=B.MeshBuilder.CreateLines("intent-"+a.id,{points,updatable:true},scene);else B.MeshBuilder.CreateLines("intent-"+a.id,{points,instance:b.intentLine});b.intentLine.color=a.team==="CT"?new B.Color3(.25,.62,1):new B.Color3(1,.38,.3);b.intentLine.alpha=.72;b.intentLine.isPickable=false;b.intentLine.setEnabled(true);}else if(b.intentLine)b.intentLine.setEnabled(false);
      if(a.id===selectedId){selectedFlashlightAgent=a;selectedBot=b;selectionRing.material=a.team==="CT"?selectionCT:selectionT;healthBar.material=a.team==="CT"?healthCT:healthT;selectionRing.position.set(b.root.position.x,.045,b.root.position.z);healthBar.position.set(b.root.position.x,2.25,b.root.position.z);healthBar.scaling.x=Math.max(.02,a.health/Math.max(1,a.maxHealth));selectionRing.setEnabled(true);healthBar.setEnabled(true);}
    }
    if(!selectedBot){selectionRing.setEnabled(false);healthBar.setEnabled(false);} if(selectedFlashlightAgent?.flashlight?.equipped&&selectedFlashlightAgent.flashlight.enabled&&showFlashlights){const a=selectedFlashlightAgent,b=bots.get(a.id),angle=Number.isFinite(b.lastMovementAngle)?b.lastMovementAngle:(Number.isFinite(a.facingAngle)?a.facingAngle:0);const dx=Math.cos(angle),dz=Math.sin(angle);activeFlashlight.position.set(b.root.position.x+dx*.92,1.28,b.root.position.z+dz*.92);activeFlashlight.direction.set(dx,-.08,dz);activeFlashlight.range=a.flashlight.range??25;activeFlashlight.angle=Math.min(a.flashlight.coneAngle??Math.PI/10,Math.PI/10);activeFlashlight.intensity=.38;activeFlashlight.diffuse=a.team==="CT"?new B.Color3(.38,.58,.78):new B.Color3(.78,.58,.34);activeFlashlight.setEnabled(true);}else activeFlashlight.setEnabled(false);
    scene.render();
  }
  window.addEventListener("resize",()=>{engine.resize();fitCamera();},{passive:true});
  return {setWorld,render,setShowIntents(value){showIntents=Boolean(value);for(const b of bots.values())if(b.intentLine)b.intentLine.setEnabled(showIntents);return showIntents;},setShowFlashlights(value){showFlashlights=Boolean(value);for(const b of bots.values())b.beam.setEnabled(showFlashlights&&b.flashlightActive);if(!showFlashlights)activeFlashlight.setEnabled(false);return showFlashlights;},resize(){engine.resize();fitCamera();},setZoom(value){zoom=Math.max(.7,Math.min(1.8,value));fitCamera();return zoom;},getZoom(){return zoom;},getDiagnostics(){const width=engine.getRenderWidth(),height=engine.getRenderHeight(),viewport=camera.viewport.toGlobal(width,height),transform=scene.getTransformMatrix(),agents=[...bots].map(([id,b])=>{const p=B.Vector3.Project(new B.Vector3(b.root.position.x,b.root.position.y+1.1,b.root.position.z),B.Matrix.Identity(),transform,viewport);return{id,enabled:b.root.isEnabled(),x:p.x,y:p.y,z:p.z,inViewport:p.x>=0&&p.x<=width&&p.y>=0&&p.y<=height&&p.z>=0&&p.z<=1};});const bodyParts=[...bots.values()].flatMap(b=>b.bodyMeshes);const projectedParts=[...bots].map(([id,b])=>{const parts=b.bodyMeshes.slice(0,6).map(m=>{m.computeWorldMatrix(true);const center=m.getBoundingInfo().boundingBox.centerWorld,p=B.Vector3.Project(center,B.Matrix.Identity(),transform,viewport);return{name:m.name,x:center.x,y:center.y,z:center.z,screenX:p.x,screenY:p.y,depth:p.z,visible:m.isVisible&&m.isEnabled()&&m.getTotalVertices()>0};});const screenY=b.bodyMeshes.filter(m=>m.isVisible&&m.isEnabled()&&m.getTotalVertices()>0).flatMap(m=>{m.computeWorldMatrix(true);const bb=m.getBoundingInfo().boundingBox,min=bb.minimumWorld,max=bb.maximumWorld;return[[min.x,min.y,min.z],[min.x,min.y,max.z],[min.x,max.y,min.z],[min.x,max.y,max.z],[max.x,min.y,min.z],[max.x,min.y,max.z],[max.x,max.y,min.z],[max.x,max.y,max.z]].map(v=>B.Vector3.Project(new B.Vector3(v[0],v[1],v[2]),B.Matrix.Identity(),transform,viewport).y);});const projectedHeightPx=screenY.length?Math.max(...screenY)-Math.min(...screenY):0;return{id,root:{x:b.root.position.x,y:b.root.position.y,z:b.root.position.z},projectedHeightPx,parts};});return{zoom,agents,visibleAgentCount:agents.filter(a=>a.enabled&&a.inViewport).length,bodyMeshCount:bodyParts.length,visibleBodyMeshCount:bodyParts.filter(m=>m.isVisible&&m.isEnabled()&&m.getTotalVertices()>0).length,perAgentBodyMeshes:[...bots].map(([id,b],i)=>({id,parts:b.bodyMeshes.filter(m=>m.isVisible&&m.isEnabled()&&m.getTotalVertices()>0).length,projectedHeightPx:projectedParts[i]?.projectedHeightPx??0})),projectedParts};},dispose(){engine.stopRenderLoop();scene.dispose();engine.dispose();}};
}
