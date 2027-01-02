/** Babylon 3D renderer for the single underground Tactical Sandbox.
 * The tactical kernel remains authoritative; this module only renders its geometry,
 * agents, lighting and continuous character motion.
 */
export function createSandbox3DRenderer(B, canvas, {mobile=false}={}) {
  if(!B?.Engine||!B?.Scene||!canvas)throw new TypeError("Babylon engine and canvas are required");
  const engine=new B.Engine(canvas,true,{preserveDrawingBuffer:false,stencil:true,antialias:!mobile,powerPreference:"high-performance"},true);
  engine.setHardwareScalingLevel(mobile?1.5:1);
  const scene=new B.Scene(engine);scene.clearColor=new B.Color4(.012,.02,.028,1);
  scene.ambientColor=new B.Color3(.12,.14,.16);scene.skipPointerMovePicking=true;
  const camera=new B.ArcRotateCamera("blacksite-camera",-Math.PI/2,1.02,178,new B.Vector3(0,0,0),scene);
  camera.lowerRadiusLimit=112;camera.upperRadiusLimit=245;camera.wheelPrecision=38;camera.pinchPrecision=75;camera.panningSensibility=0;camera.inertia=.72;camera.attachControl(canvas,true);
  const ambient=new B.HemisphericLight("blacksite-ambient",new B.Vector3(0,1,0),scene);ambient.intensity=.42;ambient.groundColor=new B.Color3(.035,.045,.055);
  const key=new B.DirectionalLight("blacksite-key",new B.Vector3(-.35,-1,.28),scene);key.intensity=.48;key.position=new B.Vector3(35,90,-35);
  const mats={};
  const material=(name,color,roughness=.85,metallic=0,emissive=null,alpha=1)=>{
    if(mats[name])return mats[name];
    const m=new B.StandardMaterial(name,scene);m.diffuseColor=B.Color3.FromHexString(color);m.specularColor=new B.Color3(.12,.14,.16);m.specularPower=roughness<.4?64:24;m.alpha=alpha;
    if(emissive)m.emissiveColor=B.Color3.FromHexString(emissive);
    mats[name]=m;return m;
  };
  const floorMat=material("floor-concrete","#252d31",.95),wallMat=material("reinforced-concrete","#596166"),wallDark=material("wall-shadow","#343e44"),metal=material("aged-metal","#53636a",.38,.55),rust=material("rusted-metal","#75543d",.65,.35),crateMat=material("crate-wood","#745b40"),blueMat=material("blue-water","#163f50",.22,.3,"#071c28",.82),blackoutMat=material("blackout-volume","#03080d",1,0,null,.76),yellow=material("hazard-yellow","#b18b42",.5,.15),teamT=material("team-t-uniform","#795044",.72),teamCT=material("team-ct-uniform","#456b84",.72),gear=material("soldier-gear","#202a30",.6,.18),skin=material("soldier-skin","#98745e"),helmetT=material("helmet-t","#77765e",.6,.25),helmetCT=material("helmet-ct","#526e78",.6,.25),rifleMat=material("rifle-metal","#1a2228",.32,.7);
  const staticMeshes=[],bots=new Map(),lights=new Map();let worldId="";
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
    const part=(name,mesh,x,y,z,mat)=>{mesh.name=name+"-"+agent.id;mesh.parent=root;mesh.position.set(x,y,z);mesh.material=mat;mesh.isPickable=false;return mesh;};
    part("torso",B.MeshBuilder.CreateCapsule("torso",{height:1.12,radius:.29,tessellation:8},scene),0,1.03,0,uniform);
    part("plate-carrier",B.MeshBuilder.CreateBox("plate-carrier",{width:.54,height:.54,depth:.25},scene),0,1.08,-.035,gear);
    part("backpack",B.MeshBuilder.CreateBox("backpack",{width:.38,height:.54,depth:.24},scene),-.23,1.15,-.02,gear);
    part("head",B.MeshBuilder.CreateSphere("head",{diameter:.34,segments:10},scene),.02,1.78,0,skin);
    part("helmet",B.MeshBuilder.CreateSphere("helmet",{diameter:.4,segments:10},scene),0,1.91,0,helmet);
    const legs=[],arms=[];
    for(const side of [-1,1]){
      const leg=part("leg",B.MeshBuilder.CreateCapsule("leg",{height:.84,radius:.13,tessellation:7},scene),-.12,.46,side*.16,gear);legs.push(leg);
      part("boot",B.MeshBuilder.CreateBox("boot",{width:.24,height:.14,depth:.34},scene),-.13,.1,side*.16,gear);
      const arm=part("arm",B.MeshBuilder.CreateCapsule("arm",{height:.72,radius:.105,tessellation:7},scene),.12,1.2,side*.34,uniform);arm.rotation.z=side*.28;arms.push(arm);
      part("glove",B.MeshBuilder.CreateSphere("glove",{diameter:.2,segments:7},scene),.39,1.03,side*.34,gear);
    }
    part("rifle",B.MeshBuilder.CreateBox("rifle",{width:1.05,height:.085,depth:.13},scene),.55,1.28,0,rifleMat);
    part("rifle-stock",B.MeshBuilder.CreateBox("rifle-stock",{width:.3,height:.12,depth:.17},scene),.05,1.27,0,gear);
    const beam=part("flashlight-beam",B.MeshBuilder.CreateCylinder("flashlight-beam",{height:agent.flashlight?.range??25,diameterTop:.04,diameterBottom:2*(agent.flashlight?.range??25)*Math.tan((agent.flashlight?.coneAngle??Math.PI/10)/2),tessellation:14,sideOrientation:B.Mesh.DOUBLESIDE},scene),(agent.flashlight?.range??25)/2,1.2,0,material("beam-"+agent.id,team?"#9acdf0":"#f3d9a1",.2,0,team?"#47799a":"#927446",.11));
    beam.rotation.z=-Math.PI/2;beam.isPickable=false;
    const ring=keep(B.MeshBuilder.CreateTorus("selection-"+agent.id,{diameter:1.55,thickness:.045,tessellation:24},scene));ring.parent=root;ring.position.y=.045;ring.material=material("selection-ring-"+agent.id,team?"#5aa9ff":"#ff8b72",.3,.15,team?"#28659a":"#8c3d32");ring.setEnabled(false);
    const health=part("health-bar",B.MeshBuilder.CreateBox("health-bar",{width:1,height:.07,depth:.08},scene),0,2.25,0,material("health-"+agent.id,team?"#5aa9ff":"#ff6b68",.2,0,team?"#1b4e76":"#71322e")); 
    const light=new B.SpotLight("flashlight-"+agent.id,new B.Vector3(0,1.2,0),new B.Vector3(1,0,0),Math.min(agent.flashlight?.coneAngle??Math.PI/10,Math.PI/10),18,scene);
    light.range=agent.flashlight?.range??25;light.intensity=index<4?.72:0;light.diffuse=team?new B.Color3(.48,.72,1):new B.Color3(1,.76,.45);lights.set(agent.id,light);
    return {root,legs,arms,beam,ring,health,light,agent};
  }
  function setWorld(config,sim){
    if(worldId===config.scenarioId)return;
    for(const m of staticMeshes)m.dispose();staticMeshes.length=0;
    for(const b of bots.values()){b.root.dispose(false,true);b.light.dispose();}bots.clear();lights.clear();
    worldId=config.scenarioId;
    for(const o of config.obstacles)createObstacle(o);
    config.agents.forEach((a,i)=>bots.set(a.id,createBot(a,i)));
    // Wall-top conduit runs and overhead cable bridges add a readable industrial silhouette.
    for(const [x,z,len] of [[-55,-38,30],[-5,-38,35],[42,-38,26],[-57,48,20],[45,48,32]]){
      const pipe=keep(B.MeshBuilder.CreateCylinder("overhead-conduit",{height:len,diameter:.28,tessellation:8},scene));pipe.rotation.x=Math.PI/2;pipe.position.set(x,4.1,z);pipe.material=metal;
      for(const side of [-1,1])box("pipe-bracket",x+side*.4,3.8,z,.12,.8,.18,rust);
    }
  }
  function render(snapshot,sim,alpha=1,getPosition=(_,p)=>p,getMotion=()=>({vx:0,vz:0})){
    if(!snapshot||!sim)return;
    const now=performance.now()/1000;
    for(const a of snapshot.agents){
      const b=bots.get(a.id);if(!b)continue;
      b.root.setEnabled(a.alive);if(!a.alive)continue;
      const p=getPosition(a.id,a.position,alpha);b.root.position.set(p.x-90,0,p.z-55);
      const motion=getMotion(a.id),moving=Math.hypot(motion.vx,motion.vz)>.12;
      const angle=Number.isFinite(a.facingAngle)?a.facingAngle:(a.team==="CT"?Math.PI:0);
      b.root.rotation.y=-angle;
      const gait=now*(moving?Math.min(13,Math.max(5,Math.hypot(motion.vx,motion.vz)*2.8)):1.1)+a.id.length*.73;
      b.legs[0].rotation.z=moving?Math.sin(gait)*.48:Math.sin(gait)*.025;
      b.legs[1].rotation.z=moving?Math.sin(gait+Math.PI)*.48:Math.sin(gait+Math.PI)*.025;
      b.arms[0].rotation.z=-.22+(moving?Math.sin(gait+Math.PI)*.18:0);
      b.arms[1].rotation.z=.22+(moving?Math.sin(gait)*.18:0);
      b.root.position.y=Math.sin(now*2.4+a.id.length)*.018;
      b.health.scaling.x=Math.max(.02,a.health/Math.max(1,a.maxHealth));
      b.ring.setEnabled(a.id===snapshot.selectedAgentId);
      const lightPos=b.root.position.add(new B.Vector3(Math.cos(angle)*.35,1.2,Math.sin(angle)*.35));
      b.light.position.copyFrom(lightPos);b.light.direction.set(Math.cos(angle),-.08,Math.sin(angle));
      b.light.setEnabled(a.flashlight?.equipped&&a.flashlight.enabled&&a.id===snapshot.selectedAgentId);
    }
    scene.render();
  }
  window.addEventListener("resize",()=>engine.resize(),{passive:true});
  return {setWorld,render,dispose(){engine.stopRenderLoop();scene.dispose();engine.dispose();}};
}
