import {createWeaponAnimationState,triggerWeaponAnimation,stepWeaponAnimation} from "./weapon-animation.mjs";
// First-person weapon viewmodel for SOLO Engine V2 (Babylon.js).
// Procedural, self-contained asset: no external model downloads or texture requests.
export function createWeaponViewmodel(B, scene, camera, mobile = false) {
  const root = new B.TransformNode('solo-fps-viewmodel', scene);
  root.parent = camera;
  root.position.set(.16, -.27, .68);
  // The arms stay in their authored orientation; each weapon mesh is flipped independently below to face the camera's +Z forward axis.
  root.rotation.set(0, 0, 0);
  root.scaling.setAll(1.0);

  const material = (name, hex, roughness = .7, metallic = 0) => {
    const m = new B.PBRMaterial(name, scene);
    m.albedoColor = B.Color3.FromHexString(hex);
    m.roughness = roughness;
    m.metallic = metallic;
    return m;
  };
  const m = {
    cloth: material('VM olive combat fabric', '#303b30', .96),
    clothDark: material('VM fabric shadow', '#202a22', .98),
    glove: material('VM black tactical glove', '#141a17', .91),
    gloveRaised: material('VM glove reinforcement', '#2b342d', .78),
    polymer: material('VM rifle polymer matte black', '#171c1a', .78, .025),
    polymerEdge: material('VM polymer edges graphite', '#303735', .72, .035),
    metal: material('VM parkerized steel', '#4b5350', .43, .68),
    metalDark: material('VM blued steel', '#202725', .48, .62),
    rubber: material('VM rubber', '#111614', .96, .0),
    glass: material('VM optic glass', '#263d3b', .18, .22),
    brass: material('VM brass', '#80633b', .46, .58),
    red: material('VM optic emitter', '#d64b38', .3, .25),
    flash: material('VM muzzle flash', '#ffb64d', .25, .05)
  };

  // Real tiled micro-surfaces: the old viewmodel used flat solid colours only.
  // These repeatable 1K albedo + tangent-space normal maps add cloth weave,
  // polymer grain, fine steel brushing and rubber stipple without external assets.
  const makeSurface=(name,pattern)=>{
    const size=mobile?512:1024;
    const albedo=new B.DynamicTexture(name+' albedo',{width:size,height:size},scene,true);
    const ac=albedo.getContext();ac.fillStyle='#dedede';ac.fillRect(0,0,size,size);
    for(let i=0;i<size*size/34;i++){
      const x=Math.random()*size,y=Math.random()*size,v=155+Math.floor(Math.random()*85);
      ac.fillStyle='rgba('+v+','+v+','+v+','+(.035+Math.random()*.12)+')';
      ac.fillRect(x,y,1+Math.random()*2,1+Math.random()*2);
    }
    if(pattern==='fabric'){
      ac.strokeStyle='rgba(95,95,95,.16)';ac.lineWidth=1;
      for(let i=0;i<size;i+=5){ac.beginPath();ac.moveTo(i,0);ac.lineTo(i,size);ac.stroke();ac.beginPath();ac.moveTo(0,i);ac.lineTo(size,i);ac.stroke();}
    }else if(pattern==='metal'){
      for(let i=0;i<260;i++){const y=Math.random()*size;ac.strokeStyle='rgba(75,75,75,'+(.08+Math.random()*.18)+')';ac.lineWidth=.5+Math.random()*1.2;ac.beginPath();ac.moveTo(Math.random()*size,y);ac.lineTo(Math.random()*size,y+(Math.random()-.5)*2);ac.stroke();}
    }else if(pattern==='polymer'){
      for(let i=0;i<2400;i++){const x=Math.random()*size,y=Math.random()*size;ac.fillStyle='rgba(70,70,70,.16)';ac.fillRect(x,y,2,2);}
    }else{
      for(let y=4;y<size;y+=9)for(let x=4;x<size;x+=9){ac.fillStyle='rgba(80,80,80,.13)';ac.beginPath();ac.arc(x,y,1.7,0,Math.PI*2);ac.fill();}
    }
    albedo.update(false);albedo.wrapU=albedo.wrapV=B.Texture.WRAP_ADDRESSMODE;
    albedo.anisotropicFilteringLevel=Math.min(mobile?8:16,scene.getEngine().getCaps().maxAnisotropy||1);
    const normalSize=mobile?256:512;
    const normal=new B.DynamicTexture(name+' normal',{width:normalSize,height:normalSize},scene,true);
    const nc=normal.getContext();nc.fillStyle='rgb(128,128,255)';nc.fillRect(0,0,normalSize,normalSize);
    const step=pattern==='fabric'?5:pattern==='rubber'?9:pattern==='metal'?18:7;
    nc.strokeStyle='rgb(116,128,249)';nc.lineWidth=1;
    for(let i=0;i<normalSize;i+=step){nc.beginPath();nc.moveTo(i,0);nc.lineTo(i,normalSize);nc.stroke();}
    if(pattern==='fabric'||pattern==='rubber'){
      nc.strokeStyle='rgb(140,128,255)';
      for(let i=0;i<normalSize;i+=step){nc.beginPath();nc.moveTo(0,i);nc.lineTo(normalSize,i);nc.stroke();}
    }
    normal.update(false);normal.wrapU=normal.wrapV=B.Texture.WRAP_ADDRESSMODE;normal.gammaSpace=false;
    normal.anisotropicFilteringLevel=Math.min(mobile?8:16,scene.getEngine().getCaps().maxAnisotropy||1);
    return {albedo,normal};
  };
  const applySurface=(materials,surface,normalLevel)=>{
    for(const material of materials){material.albedoTexture=surface.albedo;material.bumpTexture=surface.normal;material.bumpTexture.level=normalLevel;}
  };
  applySurface([m.cloth,m.clothDark],makeSurface('woven combat fabric','fabric'),.18);
  applySurface([m.glove,m.gloveRaised,m.rubber],makeSurface('tactical polymer rubber','rubber'),.14);
  applySurface([m.polymer,m.polymerEdge],makeSurface('reinforced weapon polymer','polymer'),.12);
  applySurface([m.metal,m.metalDark,m.brass],makeSurface('brushed parkerized steel','metal'),.1);

  const node = (name, parent = root) => {
    const n = new B.TransformNode(name, scene);
    n.parent = parent;
    return n;
  };
  const box = (name, parent, pos, size, mat, bevel = false) => {
    const mesh = B.MeshBuilder.CreateBox(name, { width:size[0], height:size[1], depth:size[2] }, scene);
    mesh.parent = parent;
    mesh.position.set(...pos);
    mesh.material = mat;
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.renderingGroupId = 1;
    return mesh;
  };
  const sphere = (name, parent, pos, scale, mat, segments = 12) => {
    const mesh = B.MeshBuilder.CreateSphere(name, { diameter:1, segments:Math.max(20,segments) }, scene);
    mesh.parent = parent;
    mesh.position.set(...pos);
    mesh.scaling.set(...scale);
    mesh.material = mat;
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.renderingGroupId = 1;
    return mesh;
  };
  const cylinder = (name, parent, a, b, rA, rB, mat, sides = 14) => {
    const av = new B.Vector3(...a), bv = new B.Vector3(...b);
    const d = bv.subtract(av);
    const mesh = B.MeshBuilder.CreateCylinder(name, {
      height:d.length(), diameterTop:rA*2, diameterBottom:rB*2, tessellation:sides
    }, scene);
    mesh.parent = parent;
    mesh.position.copyFrom(av.add(bv).scale(.5));
    const dir = d.normalize(), axis = B.Vector3.Cross(B.Axis.Y, dir);
    if (axis.lengthSquared() > 1e-7) {
      axis.normalize();
      mesh.rotationQuaternion = B.Quaternion.RotationAxis(axis, Math.acos(B.Scalar.Clamp(B.Vector3.Dot(B.Axis.Y, dir), -1, 1)));
    } else if (dir.y < 0) mesh.rotation.x = Math.PI;
    mesh.material = mat;
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.renderingGroupId = 1;
    return mesh;
  };
  const capsule = (name, parent, a, b, radius, mat) => {
    const av = new B.Vector3(...a), bv = new B.Vector3(...b), d = bv.subtract(av);
    const mesh = B.MeshBuilder.CreateCapsule(name, { height:d.length()+radius*2, radius, tessellation:18, subdivisions:2 }, scene);
    mesh.parent = parent;
    mesh.position.copyFrom(av.add(bv).scale(.5));
    const dir = d.normalize(), axis = B.Vector3.Cross(B.Axis.Y, dir);
    if (axis.lengthSquared() > 1e-7) {
      axis.normalize();
      mesh.rotationQuaternion = B.Quaternion.RotationAxis(axis, Math.acos(B.Scalar.Clamp(B.Vector3.Dot(B.Axis.Y, dir), -1, 1)));
    } else if (dir.y < 0) mesh.rotation.x = Math.PI;
    mesh.material = mat;
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.renderingGroupId = 1;
    return mesh;
  };

  const roundedBox = (name,parent,pos,size,mat,radius=.018) => {
    const [w,h,d]=size, r=Math.min(radius,w*.22,h*.22);
    const core=B.MeshBuilder.CreateBox(name+' core',{width:Math.max(.001,w-2*r),height:Math.max(.001,h-2*r),depth:d},scene);
    core.parent=parent;core.position.set(...pos);core.material=mat;core.isPickable=false;core.alwaysSelectAsActiveMesh=true;core.renderingGroupId=1;
    for(const sx of [-1,1])for(const sy of [-1,1]){
      const x=pos[0]+sx*(w/2-r),y=pos[1]+sy*(h/2-r);
      cylinder(name+' radiused edge',parent,[x,y,pos[2]-d/2],[x,y,pos[2]+d/2],r,r,mat,20);
    }
    return core;
  };

  // Slim segmented first-person arms. Forearms, wrists and hands have independent
  // pivots; the previous single-piece capsules made the sleeves look oversized.
  const arms = node('viewmodel-arms-rig');
  const armPart=(name,parent,a,b,r,mat)=>capsule(name,parent,a,b,r,mat);
  const leftArm = node('left-arm-pivot', arms);
  const rightArm = node('right-arm-pivot', arms);
  leftArm.position.set(-.24,-.20,-.02);
  rightArm.position.set(.26,-.28,.075);
  const leftElbow=node('left-elbow-joint',leftArm);
  leftElbow.position.set(.08,.015,-.035);
  const rightElbow=node('right-elbow-joint',rightArm);
  rightElbow.position.set(-.075,.015,-.035);
  const leftWrist=node('left-wrist-joint',leftElbow);
  leftWrist.position.set(.22,.13,.29);
  const rightWrist=node('right-wrist-joint',rightElbow);
  rightWrist.position.set(-.20,.13,-.19);
  armPart('left upper sleeve',leftArm,[0,-.17,.20],[.075,.015,-.035],.078,m.cloth);
  sphere('left shoulder seam',leftArm,[.005,-.13,.17],[.15,.13,.15],m.clothDark,20);
  armPart('left forearm sleeve',leftElbow,[0,0,0],[.22,.13,.29],.054,m.cloth);
  sphere('left elbow pad',leftArm,[.075,.015,-.035],[.125,.105,.12],m.clothDark,20);
  cylinder('left cuff seam',leftElbow,[.19,.11,.24],[.235,.14,.32],.054,.05,m.clothDark,20);
  // Anatomical glove construction: shaped palms, raised knuckles, two phalanges
  // per finger and opposing thumbs. The old single capsules read as mittens.
  const leftPalm=roundedBox('left anatomical palm',leftWrist,[.012,.006,-.018],[.112,.052,.128],m.glove,.022);
  roundedBox('left dorsal glove panel',leftWrist,[.012,.034,-.026],[.091,.018,.075],m.gloveRaised,.012);
  const leftFingers=[];
  for(let i=0;i<4;i++){
    const x=-.044+i*.029, finger=node('left articulated finger '+i,leftWrist);
    finger.position.set(x,.004,-.064);
    capsule('left proximal finger segment '+i,finger,[0,0,0],[.004,-.006,-.035],.0125,m.glove);
    capsule('left distal finger segment '+i,finger,[.004,-.006,-.035],[.009,-.019,-.064],.0105,m.glove);
    sphere('left finger knuckle '+i,finger,[.002,.008,-.025],[.022,.014,.022],m.gloveRaised,16);
    leftFingers.push(finger);
  }
  const leftThumb=node('left opposing thumb',leftWrist);
  leftThumb.position.set(-.052,.006,-.018);
  capsule('left thumb proximal',leftThumb,[0,0,0],[-.026,-.008,-.035],.016,m.glove);
  capsule('left thumb distal',leftThumb,[-.026,-.008,-.035],[-.012,-.018,-.064],.013,m.glove);
  armPart('right upper sleeve',rightArm,[0,-.17,.20],[-.075,.015,-.035],.079,m.cloth);
  sphere('right shoulder seam',rightArm,[-.005,-.13,.17],[.15,.13,.15],m.clothDark,20);
  armPart('right forearm sleeve',rightElbow,[0,0,0],[-.20,.13,-.19],.055,m.cloth);
  sphere('right elbow pad',rightArm,[-.075,.015,-.035],[.125,.105,.12],m.clothDark,20);
  cylinder('right cuff seam',rightElbow,[-.17,.11,-.16],[-.215,.14,-.22],.052,.048,m.clothDark,20);
  roundedBox('right anatomical palm',rightWrist,[-.012,.006,-.014],[.108,.052,.124],m.glove,.022);
  roundedBox('right dorsal glove panel',rightWrist,[-.012,.034,-.025],[.088,.018,.073],m.gloveRaised,.012);
  const rightFingers=[];
  for(let i=0;i<4;i++){
    const x=-.052+i*.029, finger=node('right articulated finger '+i,rightWrist);
    finger.position.set(x,.004,-.059);
    capsule('right proximal finger segment '+i,finger,[0,0,0],[-.003,-.006,-.031],.012,m.glove);
    capsule('right distal finger segment '+i,finger,[-.003,-.006,-.031],[-.008,-.019,-.057],.010,m.glove);
    sphere('right finger knuckle '+i,finger,[-.002,.008,-.023],[.021,.014,.021],m.gloveRaised,16);
    rightFingers.push(finger);
  }
  const rightThumb=node('right opposing thumb',rightWrist);
  rightThumb.position.set(.052,.006,-.012);
  capsule('right thumb proximal',rightThumb,[0,0,0],[.026,-.008,-.031],.016,m.glove);
  capsule('right thumb distal',rightThumb,[.026,-.008,-.031],[.012,-.018,-.059],.013,m.glove);
  // Production rigged FPS arms asset. The procedural hands remain as a guaranteed
  // offline fallback until the local CC0 GLB and its skeleton finish loading.
  const riggedArmsRoot=node('CC0 rigged FPS arms');
  riggedArmsRoot.setEnabled(false);
  const useRiggedArms=new URLSearchParams(location.search).get('viewmodel')==='rigged';
  window.__SOLO_VIEWMODEL_MODE__=useRiggedArms?'rigged-preview':'procedural-articulated';
  let riggedArmsLoaded=false;
  let riggedArmAnimationGroups=[];
  const riggedArmsReady=(async()=>{
     if(!useRiggedArms){arms.setEnabled(true);return 'procedural-articulated';}
     try{
      if(!B.SceneLoader?.ImportMeshAsync)throw new Error('Babylon glTF loader unavailable');
      const asset=await B.SceneLoader.ImportMeshAsync(null,'./assets/','fps-arms-rigged.glb',scene);
      const imported=[...new Set([...(asset.transformNodes||[]),...(asset.meshes||[])])];
      for(const item of imported.filter(object=>!object.parent))item.parent=riggedArmsRoot;
      const parts=(asset.meshes||[]).filter(mesh=>mesh.getTotalVertices?.()>0);
      const skeletons=asset.skeletons||[];
      if(!parts.length||!skeletons.length)throw new Error('Rigged arms GLB must contain skinned meshes and a skeleton');
      for(const mesh of parts){
        mesh.isPickable=false;
        mesh.alwaysSelectAsActiveMesh=true;
        mesh.renderingGroupId=1;
        mesh.receiveShadows=false;
      }
      let minX=Infinity,minY=Infinity,minZ=Infinity,maxX=-Infinity,maxY=-Infinity,maxZ=-Infinity;
      for(const mesh of parts){
        mesh.computeWorldMatrix(true);
        const bounds=mesh.getBoundingInfo().boundingBox;
        minX=Math.min(minX,bounds.minimumWorld.x);minY=Math.min(minY,bounds.minimumWorld.y);minZ=Math.min(minZ,bounds.minimumWorld.z);
        maxX=Math.max(maxX,bounds.maximumWorld.x);maxY=Math.max(maxY,bounds.maximumWorld.y);maxZ=Math.max(maxZ,bounds.maximumWorld.z);
      }
      const sizeX=maxX-minX,sizeY=maxY-minY,sizeZ=maxZ-minZ;
      const longest=Math.max(sizeX,sizeY,sizeZ);
      if(!Number.isFinite(longest)||longest<.1)throw new Error('Rigged arms GLB has invalid dimensions');
      const cx=(minX+maxX)/2,cy=(minY+maxY)/2,cz=(minZ+maxZ)/2;
      const modelScale=.72/Math.max(sizeX,.001);
      riggedArmsRoot.scaling.setAll(modelScale);
      riggedArmsRoot.position.set(-cx*modelScale,-cy*modelScale-.205,-cz*modelScale+.12);
      riggedArmAnimationGroups=asset.animationGroups||[];
      for(const group of riggedArmAnimationGroups)group.stop();
      // The source archive contains a 55-frame rig test action plus a static T-pose.
      // Prefer the animated action as the base pose; firearm recoil/bob remain layered
      // on the common camera parent so they stay synchronized with the weapon.
      const basePose=riggedArmAnimationGroups.find(group=>!/t.?pose/i.test(group.name)&&group.to>group.from);
      if(basePose)basePose.start(true,1,basePose.from,basePose.to);
      riggedArmsLoaded=true;
      arms.setEnabled(false);
      riggedArmsRoot.setEnabled(true);
      console.info('Loaded CC0 rigged FPS arms:',{meshes:parts.length,skeletons:skeletons.length,animations:riggedArmAnimationGroups.map(group=>group.name),size:[sizeX,sizeY,sizeZ]});
      return 'loaded';
    }catch(error){
      riggedArmsRoot.setEnabled(false);
      arms.setEnabled(true);
      console.warn('Rigged FPS arms unavailable; procedural fallback remains active.',error);
      return 'fallback';
    }
  })();

  // Carbine assembly. The weapon is split into receiver, bolt, magazine and handguard
  // so its moving parts can be animated independently during reload and firing.
  const rifle = node('M4A1-realistic-viewmodel');
  rifle.rotation.y=Math.PI;
  const receiver = node('upper-lower-receiver', rifle);
  roundedBox('upper receiver',receiver,[0,.02,0],[.15,.115,.39],m.polymer,.024);
  // Receiver machining, engraved controls and fasteners catch highlights at close range.
  box('receiver top chamfer',receiver,[0,.083,-.015],[.135,.012,.31],m.polymerEdge);
  box('receiver left bevel',receiver,[-.076,.012,.005],[.008,.072,.29],m.polymerEdge);
  box('receiver right bevel',receiver,[.076,.012,.005],[.008,.072,.29],m.polymerEdge);
  for(const x of [-.079,.079])for(const z of [-.115,-.065,.075,.13]){
    const screw=B.MeshBuilder.CreateCylinder('receiver recessed fastener',{height:.006,diameter:.014,tessellation:20},scene);
    screw.parent=receiver;screw.position.set(x,.018,z);screw.rotation.z=Math.PI/2;screw.material=m.metalDark;screw.isPickable=false;screw.renderingGroupId=1;
    const slot=box('fastener slot',receiver,[x*1.02,.018,z],[.003,.002,.009],m.rubber);
  }
  box('ejection port recess',receiver,[-.079,.025,-.02],[.006,.033,.085],m.rubber);
  box('bolt catch',receiver,[.079,-.035,.045],[.012,.04,.055],m.metal);
  box('magazine release',receiver,[.082,-.075,.075],[.014,.028,.035],m.metal);
  box('trigger guard front',receiver,[.035,-.16,.015],[.018,.012,.12],m.metalDark);
  box('trigger guard rear',receiver,[-.035,-.16,.12],[.018,.012,.12],m.metalDark);
  
  roundedBox('lower receiver',receiver,[0,-.065,.055],[.145,.095,.30],m.polymerEdge,.02);
  box('ejection port',receiver,[-.078,.026,-.02],[.009,.045,.11],m.metalDark);
  box('dust cover',receiver,[-.084,.022,-.02],[.008,.03,.085],m.metal);
  box('charging handle',receiver,[0,.105,.145],[.12,.02,.075],m.metalDark);
  box('trigger guard',receiver,[0,-.145,.085],[.075,.025,.12],m.metalDark);
  cylinder('trigger',receiver,[0,-.145,.04],[0,-.20,.04],.012,.012,m.metal,10);
  box('pistol grip',receiver,[0,-.18,.15],[.095,.23,.13],m.rubber);
  box('grip backstrap',receiver,[0,-.18,.215],[.08,.17,.015],m.polymerEdge);
  for(let i=0;i<5;i++)box('grip texture '+i,receiver,[0,-.12-i*.027,.224],[.075,.008,.006],m.gloveRaised);

  const stock = node('adjustable-stock', rifle);
  stock.position.z=.30;
  box('buffer tube',stock,[0,.02,.02],[.09,.09,.27],m.metalDark);
  roundedBox('six-position stock',stock,[0,.005,.19],[.16,.14,.25],m.polymer,.025);
  box('stock cheek weld',stock,[0,.078,.19],[.145,.035,.20],m.polymerEdge);
  box('rubber buttpad',stock,[0,.005,.325],[.17,.15,.035],m.rubber);
  box('stock sling loop',stock,[0,.09,.06],[.08,.018,.035],m.metalDark);

  const handguard = node('classic-ribbed-handguard', rifle);
  handguard.position.z=-.29;
  cylinder('classic round polymer handguard',handguard,[0,.015,-.215],[0,.015,.215],.071,.071,m.polymer,32);
  for(const z of [-.205,.205])cylinder('handguard steel end collar',handguard,[0,.015,z-.012],[0,.015,z+.012],.073,.073,m.metalDark,32);
  for(let i=0;i<13;i++){
    const z=-.18+i*.03;
    for(const side of [-1,1]){
      const vent=box('classic handguard oval heat vent',handguard,[side*.069,.018,z],[.008,.022,.014],m.rubber);
      vent.rotation.z=side*.12;
    }
  }
  for(let i=0;i<9;i++){
    const z=-.17+i*.043;
    const rib=cylinder('classic handguard circumferential rib',handguard,[0,.015,z-.003],[0,.015,z+.003],.073,.073,m.polymerEdge,32);
  }
  const barrel = node('barrel-assembly', rifle);
  cylinder('5.56 barrel',barrel,[0,.018,-.43],[0,.018,-.76],.018,.018,m.metal,24);
  cylinder('M4 gas tube',barrel,[0,.092,-.43],[0,.092,-.69],.009,.009,m.metalDark,12);
  cylinder('front gas block',barrel,[0,.018,-.49],[0,.018,-.535],.034,.034,m.metalDark,16);
  cylinder('barrel shoulder ring',barrel,[0,.018,-.70],[0,.018,-.715],.025,.025,m.metal,20);
  for(let i=0;i<3;i++)cylinder('gas block ring '+i,barrel,[0,.018,-.47-i*.018],[0,.018,-.48-i*.018],.027,.027,m.metalDark,16);
  cylinder('A2 flash hider',barrel,[0,.018,-.75],[0,.018,-.825],.027,.021,m.metalDark,16);
  for(let i=0;i<4;i++)box('flash hider vent '+i,barrel,[0,.018+(i%2-.5)*.022,-.79],[.047,.008,.014],m.rubber);

  const optic = node('red-dot-optic', rifle);
  optic.position.set(0,.145,-.12);
  box('optic mount',optic,[0,-.035,0],[.12,.045,.17],m.metalDark);
  box('optic housing',optic,[0,.025,0],[.105,.105,.13],m.rubber);
  box('optic front lens',optic,[0,.025,-.068],[.075,.073,.008],m.glass);
  box('optic rear lens',optic,[0,.025,.068],[.075,.073,.008],m.glass);
  sphere('red dot emitter',optic,[0,.025,-.055],[.012,.012,.008],m.red,8);
  box('optic brightness dial',optic,[.061,.015,0],[.018,.035,.035],m.metal);
  optic.setEnabled(false);
  // Classic fixed M4A1 carry handle and rear aperture, matching the restrained
  // Counter-Strike: Source silhouette instead of a modern red-dot / M-LOK build.
  const carryHandle=node('classic fixed carry handle',rifle);
  roundedBox('carry handle left wall',carryHandle,[-.047,.145,.015],[.018,.085,.30],m.polymer,.008);
  roundedBox('carry handle right wall',carryHandle,[.047,.145,.015],[.018,.085,.30],m.polymer,.008);
  roundedBox('carry handle top bridge',carryHandle,[0,.185,.015],[.105,.018,.30],m.polymerEdge,.008);
  box('carry handle open sight channel',carryHandle,[0,.205,.015],[.032,.008,.19],m.rubber);
  box('rear aperture sight block',carryHandle,[0,.218,.145],[.07,.045,.035],m.metalDark);
  cylinder('rear sight aperture ring',carryHandle,[0,.218,.16],[0,.218,.18],.018,.018,m.metal,20);
  const frontSight = node('folding-front-sight', rifle);
  frontSight.position.set(0,.12,-.55);
  box('front sight base',frontSight,[0,-.02,0],[.07,.035,.08],m.metalDark);
  box('front sight ears',frontSight,[0,.055,0],[.05,.11,.025],m.metal);
  box('front sight post',frontSight,[0,.11,-.005],[.012,.045,.012],m.metal);
  box('rear backup sight',rifle,[0,.12,.07],[.065,.065,.045],m.metalDark);

  // Moving bolt and magazine; magazine well remains fixed to the receiver.
  const bolt = node('bolt-carrier', rifle);
  bolt.position.set(-.02,.045,-.02);
  box('bolt carrier body',bolt,[0,0,0],[.045,.035,.16],m.metal);
  box('bolt carrier handle',bolt,[-.045,.005,0],[.025,.018,.07],m.metalDark);
  const magPivot = node('drop-free-magazine', rifle);
  magPivot.position.set(0,-.12,.005);
  roundedBox('magazine steel body',magPivot,[0,-.10,0],[.105,.25,.13],m.metalDark,.014);
  box('magazine front rib',magPivot,[0,-.10,-.069],[.087,.20,.008],m.metal);
  box('magazine floorplate',magPivot,[0,-.232,0],[.115,.022,.14],m.polymer);
  for(let i=0;i<5;i++)box('magazine rib '+i,magPivot,[0,-.035-i*.033,.067],[.088,.009,.006],m.metal);
  // Selector, pins, sling mounts, fasteners and tactile controls.
  box('fire selector',receiver,[.08,-.04,.08],[.018,.026,.055],m.metal);
  for(const x of [-.077,.077])for(const z of [-.105,.12]){
    const pin=B.MeshBuilder.CreateCylinder('receiver takedown pin',{height:.012,diameter:.025,tessellation:14},scene);
    pin.parent=receiver;pin.position.set(x,-.008,z);pin.rotation.x=Math.PI/2;pin.material=m.metal;pin.isPickable=false;pin.renderingGroupId=1;
  }
  box('front sling QD',rifle,[0,.06,.39],[.09,.025,.025],m.metalDark);
  box('rear sling QD',rifle,[0,.035,.46],[.07,.018,.025],m.metalDark);

  const muzzleFlash = sphere('rifle-muzzle-flash', rifle, [0,.018,-.84], [.18,.15,.26], m.flash, 8);
  muzzleFlash.isVisible = false;
  // Detailed compact 9mm service pistol: frame, moving slide, controls and magazine.
  const pistol = node('9mm-service-pistol');
  pistol.rotation.y=Math.PI;
  pistol.scaling.setAll(1.08);
  pistol.position.set(.018,-.012,-.018);
  pistol.setEnabled(false);
  const pistolFrame=node('pistol-frame',pistol);
  roundedBox('pistol polymer frame',pistolFrame,[.015,-.075,-.015],[.105,.095,.235],m.polymer,.018);
  box('pistol dustcover rail',pistolFrame,[.015,-.025,-.105],[.075,.025,.12],m.metalDark);
  box('pistol trigger guard',pistolFrame,[.015,-.12,.045],[.07,.018,.085],m.metalDark);
  cylinder('pistol trigger',pistolFrame,[.015,-.115,.01],[.015,-.16,.01],.009,.009,m.metal,8);
  const pistolGrip=node('pistol-textured-grip',pistolFrame);
  roundedBox('pistol grip core',pistolGrip,[.015,-.18,.075],[.09,.19,.115],m.rubber,.018);
  box('pistol grip backstrap',pistolGrip,[.015,-.18,.132],[.075,.16,.012],m.polymerEdge);
  for(let i=0;i<7;i++)box('pistol grip stippling '+i,pistolGrip,[.015,-.115-i*.019,.137],[.067,.007,.006],m.gloveRaised);
  const pistolSlide=node('pistol-reciprocating-slide',pistol);
  roundedBox('pistol steel slide',pistolSlide,[.015,-.005,-.12],[.105,.075,.31],m.metalDark,.017);
  box('pistol slide side flat',pistolSlide,[-.039,-.005,-.12],[.008,.043,.26],m.metal);
  box('pistol extractor',pistolSlide,[-.041,.005,-.015],[.006,.018,.038],m.metal);
  box('pistol chamber indicator',pistolSlide,[.071,-.012,-.01],[.005,.012,.025],m.brass);
  box('pistol rear plate',pistolSlide,[.015,-.005,.041],[.084,.064,.012],m.polymerEdge);
  for(const x of [-.041,.071])for(const z of [-.23,.015]){
    const pin=B.MeshBuilder.CreateCylinder('pistol slide pin',{height:.006,diameter:.012,tessellation:18},scene);
    pin.parent=pistolSlide;pin.position.set(x,-.005,z);pin.rotation.z=Math.PI/2;pin.material=m.metal;pin.isPickable=false;pin.renderingGroupId=1;
  }
  box('pistol slide top flat',pistolSlide,[.015,.035,-.12],[.075,.012,.28],m.metal);
  box('pistol front sight',pistolSlide,[.015,.042,-.255],[.025,.018,.018],m.metal);
  box('pistol rear sight',pistolSlide,[.015,.042,.005],[.055,.025,.018],m.metal);
  for(let i=0;i<6;i++){
    box('pistol slide serration L '+i, pistolSlide,[-.04,.002,-.025+i*.016],[.006,.045,.006],m.metal);
    box('pistol slide serration R '+i,pistolSlide,[.07,.002,-.025+i*.016],[.006,.045,.006],m.metal);
  }
  cylinder('pistol barrel',pistol,[.015,.002,-.13],[.015,.002,-.29],.014,.014,m.metal,14);
  const pistolMag=node('pistol-drop-magazine',pistol);
  pistolMag.position.set(.015,-.14,.085);
  box('pistol magazine body',pistolMag,[0,-.055,0],[.065,.16,.075],m.metalDark);
  box('pistol magazine floorplate',pistolMag,[0,-.14,0],[.078,.018,.085],m.polymerEdge);
  box('pistol mag witness window',pistolMag,[.049,-.045,0],[.004,.055,.028],m.metal);
  box('pistol takedown pin',pistolFrame,[.071,-.075,.005],[.012,.018,.018],m.metal);
  // Final service-pistol detail pass: open ejection port, extractor, controls and a crowned muzzle.
  roundedBox('pistol ejection-port recess',pistolSlide,[-.045,.004,-.082],[.006,.029,.092],m.rubber,.003);
  box('pistol ejection-port brass case',pistolSlide,[-.049,.003,-.078],[.003,.012,.034],m.brass);
  box('pistol extractor claw',pistolSlide,[-.048,.014,-.025],[.006,.012,.034],m.metal);
  roundedBox('pistol slide-stop lever',pistolFrame,[-.043,-.048,.012],[.012,.018,.075],m.metal,.004);
  cylinder('pistol slide-stop pin',pistolFrame,[-.046,-.075,.012],[-.052,-.075,.012],.012,.012,m.metal,16);
  roundedBox('pistol magazine release',pistolFrame,[-.043,-.132,.058],[.012,.035,.028],m.metal,.004);
  cylinder('pistol barrel crown',pistol,[.015,.002,-.291],[.015,.002,-.302],.021,.021,m.metal,20);
  cylinder('pistol barrel bore',pistol,[.015,.002,-.303],[.015,.002,-.305],.010,.010,m.rubber,20);
  sphere('pistol front sight insert',pistolSlide,[.015,.053,-.255],[.012,.006,.008],m.brass,10);
  for(const x of [-.006,.036])sphere('pistol rear sight insert',pistolSlide,[x,.055,.005],[.006,.005,.006],m.brass,8);
  // Separate textured grip panels and fine stippling make the two-handed hold read clearly.
  for(const side of [-1,1]){
    const x=side<0?-.034:.064;
    roundedBox('pistol grip side panel '+side,pistolGrip,[x,-.18,.075],[.009,.145,.088],m.polymerEdge,.008);
    for(let row=0;row<5;row++)for(let col=0;col<4;col++){
      box('pistol grip stipple '+side+' '+row+' '+col,pistolGrip,[x+side*.005,-.125-row*.022,.043+col*.021],[.003,.004,.004],m.gloveRaised);
    }
    cylinder('pistol grip panel screw '+side,pistolGrip,[x+side*.006,-.125,.075],[x+side*.009,-.125,.075],.006,.006,m.metal,10);
  }
  // A shaped U-guard replaces the old single flat trigger-guard slab.
  cylinder('pistol trigger-guard left rail',pistolFrame,[-.02,-.125,.045],[-.02,-.184,.045],.008,.008,m.metalDark,12);
  cylinder('pistol trigger-guard right rail',pistolFrame,[.05,-.125,.045],[.05,-.184,.045],.008,.008,m.metalDark,12);
  cylinder('pistol trigger-guard lower bow',pistolFrame,[-.02,-.184,.045],[.05,-.184,.045],.008,.008,m.metalDark,12);
  const pistolFlash=sphere('pistol-muzzle-flash',pistol,[.015,.002,-.30],[.10,.09,.16],m.flash,8);
  pistolFlash.isVisible=false;

  // Full-tang tactical knife with guard, textured scales, pommel and faceted point.
  const knife=node('combat-knife');
  knife.rotation.y=Math.PI;
  knife.setEnabled(false);
  const knifeHandle=node('knife-handle',knife);
  box('knife tang',knifeHandle,[.015,-.12,.075],[.035,.045,.20],m.metalDark);
  roundedBox('knife grip scale left',knifeHandle,[-.012,-.12,.075],[.025,.065,.19],m.rubber,.008);
  roundedBox('knife grip scale right',knifeHandle,[.042,-.12,.075],[.025,.065,.19],m.rubber,.008);
  for(let i=0;i<6;i++)box('knife grip grooves '+i,knifeHandle,[-.027,-.12,.0+i*.029],[.006,.052,.008],m.gloveRaised);
  box('knife pommel',knifeHandle,[.015,-.12,.185],[.06,.075,.025],m.metal);
  box('knife crossguard',knifeHandle,[.015,-.085,-.025],[.13,.025,.035],m.metalDark);
  const blade=node('knife-blade',knife);
  box('knife blade spine',blade,[.015,-.075,-.205],[.055,.025,.34],m.metal);
  box('knife blade fuller',blade,[.015,-.059,-.205],[.012,.004,.245],m.metalDark);
  box('knife ricasso',blade,[.015,-.075,-.045],[.062,.03,.055],m.metalDark);
  for(let i=0;i<5;i++){
    const jimp=box('knife spine jimping',blade,[.015,-.057,-.015+i*.012],[.06,.006,.004],m.metalDark);
    jimp.rotation.z=.04;
  }
  box('knife cutting bevel',blade,[.015,-.092,-.205],[.045,.012,.31],m.metalDark);
  box('knife edge highlight',blade,[.015,-.101,-.205],[.012,.006,.28],m.metal);
  const tip=B.MeshBuilder.CreateCylinder('knife-point',{height:.12,diameterTop:0,diameterBottom:.055,tessellation:4},scene);
  tip.parent=blade;tip.position.set(.015,-.075,-.43);tip.rotation.x=Math.PI/2;tip.material=m.metal;tip.isPickable=false;tip.renderingGroupId=1;

  // Replace the block-built rifle with a real CC0 game-ready GLB when the asset CDN is reachable.
  // Keep the local detailed procedural rifle as a safe fallback for offline/blocked-CDN sessions.
  const realRifle=node('CC0 realistic assault-rifle GLB');
  realRifle.setEnabled(false);
  let realisticRifleLoaded=false;
  const realisticRifleReady=(async()=>{
    let modelRoot=null;
    try{
      if(new URLSearchParams(location.search).get('rifle')!=='glb-preview')return 'procedural-css-m4a1';
      if(!B.SceneLoader?.ImportMeshAsync)throw new Error('Babylon glTF loader is unavailable');
      const asset=await B.SceneLoader.ImportMeshAsync(null,'https://tevy.dev/models/assault-rifle/v1/','lod1.glb',scene);
      modelRoot=new B.TransformNode('tevy CC0 assault rifle LOD1 model',scene);
      const importedObjects=[...new Set([...(asset.transformNodes||[]),...(asset.meshes||[])])];
      for(const item of importedObjects.filter(object=>!object.parent))item.parent=modelRoot;
      const parts=(asset.meshes||[]).filter(mesh=>mesh.getTotalVertices?.()>0);
      if(!parts.length)throw new Error('Imported rifle GLB contains no renderable meshes');
      let minX=Infinity,minY=Infinity,minZ=Infinity,maxX=-Infinity,maxY=-Infinity,maxZ=-Infinity;
      for(const mesh of parts){
        mesh.computeWorldMatrix(true);
        const bounds=mesh.getBoundingInfo().boundingBox;
        minX=Math.min(minX,bounds.minimumWorld.x);minY=Math.min(minY,bounds.minimumWorld.y);minZ=Math.min(minZ,bounds.minimumWorld.z);
        maxX=Math.max(maxX,bounds.maximumWorld.x);maxY=Math.max(maxY,bounds.maximumWorld.y);maxZ=Math.max(maxZ,bounds.maximumWorld.z);
        mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.renderingGroupId=1;
      }
      const sizeX=maxX-minX,sizeY=maxY-minY,sizeZ=maxZ-minZ,longest=Math.max(sizeX,sizeY,sizeZ);
      if(!Number.isFinite(longest)||longest<.1)throw new Error('Imported rifle GLB has invalid dimensions');
      let cx=(minX+maxX)/2,cy=(minY+maxY)/2,cz=(minZ+maxZ)/2;
      if(sizeX>=sizeY&&sizeX>=sizeZ){modelRoot.rotation.y=Math.PI/2;const old=cx;cx=cz;cz=-old;}
      else if(sizeY>=sizeX&&sizeY>=sizeZ){modelRoot.rotation.x=Math.PI/2;const old=cy;cy=cz;cz=-old;}
      const modelScale=.92/longest;
      modelRoot.scaling.setAll(modelScale);
      modelRoot.position.set(-cx*modelScale,-cy*modelScale,-cz*modelScale);
      modelRoot.parent=realRifle;
      muzzleFlash.parent=realRifle;muzzleFlash.position.set(0,0,.47);
      rifle.setEnabled(false);
      realisticRifleLoaded=true;
      realRifle.setEnabled(selected==='rifle');
      console.info('Loaded detailed CC0 assault rifle GLB (LOD1, 12,614 triangles).');
      return 'loaded';
    }catch(error){
      modelRoot?.dispose(false,true);
      realRifle.setEnabled(false);
      console.warn('Realistic rifle GLB unavailable; procedural fallback remains active.',error);
      return 'fallback';
    }
  })();

  const initial = { x:.19, y:-.29, z:.76 };
  let recoil = 0, fireT = 0, reloadT = 0, reloadDuration = 1.45, reloadWeapon = null, shotFlash = 0, time = 0, meleeT = 0, switchT = 0;
  let walking = 0, selected = 'rifle', meleeHitPending = false, meleeHitReady = false, sprintT=0, inspectT=0, lastStep=0;
  const customWeapons=new Map();
  let jumpWeight=0,landingPulse=0,wasAirborne=false;
  const clamp01 = v => Math.max(0,Math.min(1,v));
  const smooth = v => {v=clamp01(v);return v*v*(3-2*v)};
  function fire() {
    const custom=customWeapons.get(selected);
    if(custom){recoil=Math.min(1.8,recoil+.68);fireT=1;triggerWeaponAnimation(custom.state,'fire');return true;}
    if (selected === 'knife') {
      if (meleeT > 0) return false;
      // A knife swing is a dedicated melee animation, never a leftover firearm recoil.
      recoil = 0; fireT = 0; shotFlash = 0;
      muzzleFlash.isVisible = false; pistolFlash.isVisible = false;
      meleeT = 1; meleeHitPending = true; meleeHitReady = false;
      return true;
    }
    recoil = Math.min(1.8,recoil + (selected === 'rifle' ? .72 : .58));
    fireT = 1;
    shotFlash = .07;
    bolt.position.z = -.055;
    bolt.position.y = .045;
    muzzleFlash.isVisible = selected === 'rifle';
    pistolFlash.isVisible = selected === 'pistol';
    pistolSlide.position.z = -.035;
    return true;
  }
  function beginReload(duration = 1.45) {
    const custom=customWeapons.get(selected);
    if(custom){reloadT=duration;reloadDuration=duration;reloadWeapon=selected;triggerWeaponAnimation(custom.state,'reload',{duration});return;}
    reloadT = duration;
    reloadDuration = duration;
    reloadWeapon = selected;
    magPivot.setEnabled(true);
    if(selected==='pistol')pistolMag.setEnabled(true);
  }
  function completeReload() {
    const custom=customWeapons.get(reloadWeapon);
    if(custom)triggerWeaponAnimation(custom.state,'cancel');
    reloadT = 0;
    reloadWeapon = null;
    magPivot.position.set(0,-.12,.005);
    magPivot.rotation.set(0,0,0);
    pistolMag.position.set(.015,-.14,.085);
    pistolMag.rotation.set(0,0,0);
    pistolSlide.position.set(0,0,0);
    bolt.position.set(-.02,.045,-.02);
    rightArm.rotation.set(0,0,0);
    leftArm.rotation.set(0,0,0);
  }
  function update(dt, movement = 0, actions = {}) {
    const d=Math.max(0,Math.min(.05,dt||0));
    time+=d;
    const airborne=!!actions.airborne;
    jumpWeight+=( (airborne?1:0)-jumpWeight )*(1-Math.exp(-d*14));
    if(wasAirborne&&!airborne)landingPulse=1;
    else landingPulse=Math.max(0,landingPulse-d*4.5);
    wasAirborne=airborne;
    const speed=clamp01(Math.abs(movement));
    const sprint=clamp01((Math.abs(movement)-.92)*3.2);
    const moving=speed*(1-sprint*.18);
    recoil=Math.max(0,recoil-d*(selected==='pistol'?8.5:7.2));
    fireT=Math.max(0,fireT-d*10);
    shotFlash=Math.max(0,shotFlash-d);
    if(shotFlash===0){muzzleFlash.isVisible=false;pistolFlash.isVisible=false;}
    const prevMelee=meleeT;
    meleeT=Math.max(0,meleeT-d*4.25);
    if(meleeHitPending&&prevMelee>.66&&meleeT<=.66){meleeHitPending=false;meleeHitReady=true;}
    switchT=Math.max(0,switchT-d*5.2);
    sprintT+=(sprint-sprintT)*Math.min(1,d*9);
    walking+=d*(moving>.04?10+ sprintT*4:1.8);
    const reloadElapsed=reloadT>0?reloadDuration-reloadT:reloadDuration;
    if(reloadT>0)reloadT=Math.max(0,reloadT-d);
    const progress=reloadWeapon&&reloadDuration>0?clamp01(reloadElapsed/reloadDuration):0;
    const r=smooth(progress),reloadActive=reloadWeapon!==null&&progress<1;
    const custom=customWeapons.get(selected);
    if(custom){
      const pose=stepWeaponAnimation(custom.state,d,{movement:speed,sprinting:sprint});
      const base=custom.base;
      custom.node.position.set(base.position.x+pose.position.x,base.position.y+pose.position.y,base.position.z+pose.position.z);
      custom.node.rotation.set(base.rotation.x+pose.rotation.x,base.rotation.y+pose.rotation.y,base.rotation.z+pose.rotation.z);
    }
    const reloadDip=Math.sin(r*Math.PI);
    const lift=Math.sin(switchT*Math.PI);
    const gait=Math.sin(walking),crossGait=Math.cos(walking*.5);
    const breathing=Math.sin(time*1.35);
    const weaponBob=(.004+moving*.012+sprintT*.009)*gait;
    const sideSway=(.002+moving*.009+sprintT*.012)*crossGait;

    // High-frequency, low-amplitude hand motion gives the weapon weight without
    // the old slow, mechanical single-axis rocking.
    root.position.x=initial.x+sideSway+Math.sin(time*2.1)*.0015;
    root.position.y=initial.y+weaponBob+breathing*.0025-reloadDip*.09-lift*.065-sprintT*.018-jumpWeight*.025+landingPulse*.008;
    root.position.z=initial.z-recoil*(selected==='pistol'?.15:.105)-sprintT*.025;
    root.rotation.x=recoil*.055+breathing*.002+weaponBob*.45+jumpWeight*.025-landingPulse*.018;
    root.rotation.y=Math.sin(walking*.5)*(.003+moving*.008)+sideSway*.3;
    root.rotation.z=-sideSway*.8-sprintT*.025;

    // Mechanical response: short impulse, overshoot and spring return.
    rifle.rotation.x=selected==='rifle'?recoil*.065+fireT*.012:0;
    rifle.rotation.z=selected==='rifle'?Math.sin(time*23)*recoil*.008:0;
    pistol.rotation.x=selected==='pistol'?recoil*.09+fireT*.018:0;
    pistol.rotation.z=selected==='pistol'?Math.sin(time*27)*recoil*.012:0;
    pistolSlide.position.z=Math.max(-.055,Math.min(0,pistolSlide.position.z+d*.95));
    bolt.position.z=-.02-recoil*.07;
    bolt.position.x=-.02+fireT*.016;

    const magOut=smooth(clamp01(progress/.34)),magIn=smooth(clamp01((progress-.56)/.34));
    if(reloadWeapon==='rifle'){
      magPivot.position.y=-.12-magOut*.19+magIn*.19;
      magPivot.position.z=.005+magOut*.045-magIn*.045;
      magPivot.rotation.x=magOut*.62-magIn*.62;
    }else if(reloadWeapon==='pistol'){
      pistolMag.position.y=-.14-magOut*.16+magIn*.16;
      pistolMag.position.z=.085+magOut*.035-magIn*.035;
      pistolMag.rotation.x=magOut*.42-magIn*.42;
      pistolSlide.position.z=progress>.82?-.035*(1-smooth((progress-.82)/.18)):pistolSlide.position.z;
    }

    // Articulated elbows and wrists: support hand tracks the magazine, trigger
    // hand stays on the grip, and the knife uses a fast diagonal cut/recovery.
    const reloadWave=reloadActive?Math.sin(r*Math.PI):0;
    const slash=Math.sin((1-meleeT)*Math.PI);
    const knifeActive=selected==='knife';
    // Keep both hands locked to the weapon while walking; locomotion affects the weapon root only.
    leftArm.rotation.x=-.025+reloadWave*(reloadWeapon==='pistol'?.20:.12)+(knifeActive?-.12:0)+jumpWeight*.11;
    leftArm.rotation.y=-.025;
    leftArm.rotation.z=-.035;
    rightArm.rotation.x=-.018+reloadWave*.08+(knifeActive?-.18*slash:0)+jumpWeight*.11;
    rightArm.rotation.y=.015+(knifeActive?.12*slash:0);
    rightArm.rotation.z=-.025+(knifeActive?-.24*slash:0);
    leftElbow.rotation.x=(reloadActive?(reloadWeapon==='pistol'?-.62:-.85)*reloadWave:(knifeActive?.48:-.08))+jumpWeight*.14;
    leftElbow.rotation.y=reloadActive?.22*reloadWave:(knifeActive?-.30:.04);
    leftWrist.rotation.x=reloadActive?(reloadWeapon==='pistol'?-.82:-.58)*reloadWave:(knifeActive?-.55*slash:.12);
    leftWrist.rotation.y=reloadActive?-.12*reloadWave:(knifeActive?-.08*slash:-.10);
    leftWrist.rotation.z=reloadActive?.35*reloadWave:(knifeActive?.28*slash:0);
    rightElbow.rotation.x=(reloadActive?-.48*reloadWave:(knifeActive?-.8*slash:-.10))+jumpWeight*.14;
    rightElbow.rotation.y=knifeActive?.18*slash:0;
    rightWrist.rotation.x=knifeActive?-.95*slash:reloadActive?-.38*reloadWave:.10;
    rightWrist.rotation.y=reloadActive?.08*reloadWave:0;
    rightWrist.rotation.z=knifeActive?-.32*slash:-.04;
    for(let i=0;i<4;i++){
      const supportCurl=knifeActive?.22*slash:reloadActive?(reloadWeapon==='pistol'?.42:.28)*reloadWave:.30;
      const triggerCurl=knifeActive?-.12*slash:reloadActive?.16*reloadWave:.62;
      leftFingers[i].rotation.x=supportCurl+(i===3?-.06:0);
      rightFingers[i].rotation.x=triggerCurl+(i===0?-.08:0);
    }
    leftThumb.rotation.x=reloadActive?-.38*reloadWave:knifeActive?-.2*slash:.20;
    leftThumb.rotation.y=reloadActive?-.22*reloadWave:-.10;
    rightThumb.rotation.x=reloadActive?-.24*reloadWave:knifeActive?-.18*slash:.28;
    rightThumb.rotation.y=-.12;

    rifle.position.y=selected==='rifle'?lift*.05+weaponBob*.4:0;
    pistol.position.y=selected==='pistol'?lift*.05+weaponBob*.4:0;
    knife.position.y=selected==='knife'?lift*.05+weaponBob*.4:0;
    knife.rotation.x=knifeActive?-.12-slash*.92:0;
    knife.rotation.y=knifeActive?-.08+slash*.2:0;
    knife.rotation.z=knifeActive?-.08-slash*.32:0;
    stock.rotation.x=recoil*.025;

    if(reloadT===0&&reloadWeapon!==null){
      if(reloadWeapon==='rifle'){magPivot.position.set(0,-.12,.005);magPivot.rotation.set(0,0,0);}
      if(reloadWeapon==='pistol'){pistolMag.position.set(.015,-.14,.085);pistolMag.rotation.set(0,0,0);}
    }
  }
  function consumeMeleeHit() { const ready = meleeHitReady; meleeHitReady = false; return ready; }
  function select(slot) {
    if(!['rifle','pistol','knife'].includes(slot)&&!customWeapons.has(slot))return false;
    selected = slot;
    if(customWeapons.has(slot))triggerWeaponAnimation(customWeapons.get(slot).state,'equip');
    switchT=1;
    meleeT=0;meleeHitPending=false;meleeHitReady=false;
    rifle.setEnabled(slot === 'rifle' && !realisticRifleLoaded);
    realRifle.setEnabled(slot === 'rifle' && realisticRifleLoaded);
    pistol.setEnabled(slot === 'pistol');
    knife.setEnabled(slot === 'knife');
    for(const [name,entry] of customWeapons)entry.node.setEnabled(name===slot);
    if (slot !== 'rifle') muzzleFlash.isVisible = false;
    if (slot !== 'pistol') pistolFlash.isVisible = false;
    if (slot==='knife') {
      recoil=0;fireT=0;shotFlash=0;
      bolt.position.z=-.02;bolt.position.y=.045;
      pistolSlide.position.z=0;
      muzzleFlash.isVisible=false;pistolFlash.isVisible=false;
      rightArm.rotation.z=-.12;leftArm.rotation.z=.08;
    }
    return true;
  }
  function registerWeapon(slot,modelRoot,options={}){
    if(typeof slot!=='string'||!slot.trim()||['rifle','pistol','knife'].includes(slot)||!modelRoot||customWeapons.has(slot))return false;
    const transform=options.transform||{};
    const base={
      position:{x:Number.isFinite(transform.x)?transform.x:modelRoot.position.x,y:Number.isFinite(transform.y)?transform.y:modelRoot.position.y,z:Number.isFinite(transform.z)?transform.z:modelRoot.position.z},
      rotation:{x:Number.isFinite(transform.rx)?transform.rx:modelRoot.rotation.x,y:Number.isFinite(transform.ry)?transform.ry:modelRoot.rotation.y,z:Number.isFinite(transform.rz)?transform.rz:modelRoot.rotation.z}
    };
    modelRoot.parent=root;
    modelRoot.position.set(base.position.x,base.position.y,base.position.z);
    modelRoot.rotation.set(base.rotation.x,base.rotation.y,base.rotation.z);
    if(Number.isFinite(transform.scale)&&transform.scale>0)modelRoot.scaling.setAll(Math.min(4,Math.max(.05,transform.scale)));
    modelRoot.setEnabled(false);
    customWeapons.set(slot,{node:modelRoot,base,state:createWeaponAnimationState(options.animation||options)});
    return true;
  }
  function unregisterWeapon(slot){
    const entry=customWeapons.get(slot);if(!entry)return false;
    if(selected===slot)select('rifle');
    entry.node.dispose(false,true);customWeapons.delete(slot);return true;
  }
  return { root, rifle:realRifle, pistol, knife, muzzleFlash, pistolFlash, fire, beginReload, completeReload, update, select, registerWeapon, unregisterWeapon, consumeMeleeHit, arms, riggedArmsReady, realisticRifleReady, getDiagnostics:()=>({mode:useRiggedArms?'rigged-preview':'procedural-articulated',proceduralArmsEnabled:arms.isEnabled(),riggedArmsEnabled:riggedArmsRoot.isEnabled(),riggedArmsLoaded,customWeapons:[...customWeapons.keys()]}) };
}
