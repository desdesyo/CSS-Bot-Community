export const WG2_CITY_V3_BUILDINGS = Object.freeze([
  {name:'Eastern Market brick loft',x:-39,z:-23,w:15,d:13,h:13.2,wall:'brick',front:'east',style:'retail',floors:4},
  {name:'West market hall',x:-39,z:8,w:15,d:13,h:9.2,wall:'brickDark',front:'east',style:'industrial',floors:3},
  {name:'East service hall',x:39,z:-10,w:15,d:13,h:15.5,wall:'plaster',front:'west',style:'residential',floors:5},
  {name:'West residential walkup',x:-25,z:-30,w:9,d:12,h:8.2,wall:'brickDark',front:'east',style:'residential',floors:2},
  {name:'West workshop annex',x:-25,z:-10,w:9,d:12,h:7.2,wall:'concrete',front:'east',style:'industrial',floors:2},
  {name:'East corner grocery',x:25,z:-10,w:9,d:12,h:7.8,wall:'plaster',front:'west',style:'retail',floors:2},
  {name:'East apartment block',x:25,z:34,w:9,d:12,h:11.5,wall:'plaster',front:'west',style:'residential',floors:3}
].map(item=>Object.freeze(item)));

/**
 * WG 2.2 — new Detroit-inspired city blockout.
 * This builder is isolated behind ?map=city-v3 until 30-view and Redmi acceptance.
 * No imported GLBs, runtime raycast decoration, dynamic mirrors or perimeter walls.
 */
export async function buildWG2CityV3(B, scene, mobile, shadowGen, onProgress=()=>{}) {
  const start=scene.meshes.length, C=B.Color3, V=B.Vector3;
  const colliders=[], staticMeshes=[], materialCache=new Map();
  const material=(name,color,roughness=.86,emissive=null)=>{
    if(materialCache.has(name))return materialCache.get(name);
    const m=new B.StandardMaterial(name,scene);
    m.diffuseColor=C.FromHexString(color);m.specularColor=new C(.12,.13,.15);m.specularPower=24;
    if(emissive)m.emissiveColor=C.FromHexString(emissive);
    materialCache.set(name,m);return m;
  };
  const asphalt=material('V3 asphalt','#252f35'),sidewalk=material('V3 granite sidewalk','#747d80'),
    curb=material('V3 curb limestone','#9b9c91'),brick=material('V3 warm Detroit brick','#79594b'),
    brickDark=material('V3 dark brick','#4f4140'),plaster=material('V3 cool plaster','#8c9ba0'),
    concrete=material('V3 precast concrete','#626e72'),metal=material('V3 dark painted steel','#29383e'),
    glass=material('V3 deep blue glazing','#294653'),glassLit=material('V3 warm occupied glazing','#b88a5a','#000000','#38200d'),
    trim=material('V3 pale stone trim','#b5ad9b'),roof=material('V3 roof membrane','#39454a'),
    warm=material('V3 warm lamp emissive','#ffc17a','#000000','#c57a36'),
    foliage=material('V3 tree foliage','#405b4d'),foliageLight=material('V3 leaf tips','#61745a'),
    bark=material('V3 tree bark','#493b31'),water=material('V3 puddle water','#344e60','#000000','#152b3c'),
    white=material('V3 road paint','#d0d1c6'),yellow=material('V3 safety paint','#c89b54');
  asphalt.specularColor=new C(.24,.29,.36);asphalt.specularPower=58;asphalt.emissiveColor=new C(.012,.018,.026);
  water.specularColor=new C(.72,.82,.9);water.specularPower=96;water.emissiveColor=new C(.025,.045,.065);
  const box=(name,x,y,z,w,h,d,mat,options={})=>{
    const m=B.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);
    m.position.set(x,y,z);m.material=mat;m.isPickable=!!options.pickable;m.checkCollisions=false;
    if(options.static!==false)staticMeshes.push(m);
    if(options.collider)colliders.push({name,minX:x-w/2,maxX:x+w/2,minY:y-h/2,maxY:y+h/2,minZ:z-d/2,maxZ:z+d/2});
    return m;
  };
  const ground=(name,x,z,w,d,mat,y=.02)=>{
    const m=B.MeshBuilder.CreateGround(name,{width:w,height:d,subdivisions:1},scene);
    m.position.set(x,y,z);m.material=mat;m.isPickable=true;m.checkCollisions=false;staticMeshes.push(m);return m;
  };
  const cylinder=(name,x,y,z,diameter,height,mat,segments=10)=>{
    const m=B.MeshBuilder.CreateCylinder(name,{diameter,height,tessellation:segments},scene);
    m.position.set(x,y,z);m.material=mat;m.isPickable=false;staticMeshes.push(m);return m;
  };
  const sphere=(name,x,y,z,diameter,mat,segments=8)=>{
    const m=B.MeshBuilder.CreateSphere(name,{diameter,segments},scene);
    m.position.set(x,y,z);m.material=mat;m.isPickable=false;staticMeshes.push(m);return m;
  };
  onProgress(10);
  // Street network: a continuous north/south commercial spine, two cross streets,
  // and smaller service lanes that connect the four urban blocks.
  ground('V3 continuous district ground',0,0,112,94,concrete,-.08);
  ground('V3 main avenue',0,0,14,94,asphalt,.015);
  ground('V3 west connector',-16,0,6,94,asphalt,.018);
  ground('V3 east connector',16,0,6,94,asphalt,.018);
  ground('V3 north cross street',0,-20,112,6,asphalt,.021);
  ground('V3 south cross street',0,22,112,8,asphalt,.021);
  for(const x of [-9,9]){
    ground('V3 avenue sidewalk '+x,x,0,2.0,94,sidewalk,.045);
    box('V3 continuous narrow avenue curb',x+Math.sign(x)*1.02,.13,0,.22,.18,94,curb);
  }
  for(const x of [-20,20]){
    ground('V3 block frontage sidewalk '+x,x,0,1.0,94,sidewalk,.05);
    box('V3 continuous narrow frontage curb',x+Math.sign(x)*.58,.13,0,.18,.16,94,curb);
  }
  for(const z of [-28,-12,12,28]){
    for(const x of [-52,52])ground('V3 side pavement',x,z,8,2.4,sidewalk,.05);
  }
  // Raised crosswalks and drainage make the street section legible at player height.
  for(const z of [-20,22])for(let i=-5;i<=5;i++)box('V3 crosswalk stripe',i*1.05,.045,z,.62,.025,4.8,white);
  for(const z of [-39,-28,-10,0,18,39])for(const x of [-7.0,7.0]){
    box('V3 linear storm drain',x,.035,z,.16,.035,2.8,metal);
    for(let k=0;k<8;k++)box('V3 drain slot',x,.057,z-1.15+k*.33,.17,.012,.055,roof);
  }
  onProgress(22);
  // A facade is assembled from a readable plinth, ground-floor frontage,
  // recessed-looking window bays, lintels, sills, cornice and roof equipment.
  const addBuilding=(cfg)=>{
    const {name,x,z,w,d,h,wall= 'brick',front='south',style='residential',floors=3}=cfg;
    const wallMat=({brick,brickDark,plaster,concrete})[wall]||brick;
    const y=h/2;
    box(name+' structural mass',x,y,z,w,h,d,wallMat,{collider:true});
    box(name+' plinth',x,.42,z,w+.12,.84,d+.12,brickDark);
    box(name+' roof parapet',x,h+.24,z,w+.42,.48,d+.42,trim);
    box(name+' cornice band',x,h-.42,z,w+.24,.18,d+.24,trim);
    const faceZ=front==='south'?z+d/2+.035:z-d/2-.035;
    const faceX=front==='east'?x+w/2+.035:x-w/2-.035;
    const horizontal=front==='north'||front==='south';
    const span=horizontal?w:d;
    const bays=Math.max(2,Math.floor(span/2.7));
    for(let floor=0;floor<floors;floor++){
      const floorY=1.35+floor*2.35;
      for(let bay=0;bay<bays;bay++){
        const offset=-span/2+(bay+.5)*span/bays;
        const wx=horizontal?x+offset:faceX;
        const wz=horizontal?faceZ:z+offset;
        const ww=horizontal?Math.min(1.45,span/bays*.58):.08;
        const wd=horizontal?.08:Math.min(1.45,span/bays*.58);
        const pane=(bay+floor+(name.length%3))%5===0?glassLit:glass;
        box(name+' recessed window bay',wx,floorY,wz,ww+ .22,1.42,wd+.22,trim);
        box(name+' window glass',wx,floorY,wz+(horizontal?-.045:0),ww,1.12,wd,pane);
        box(name+' window sill',wx,floorY-.68,wz,ww+.38,.12,wd+.22,trim);
        box(name+' window lintel',wx,floorY+.68,wz,ww+.3,.12,wd+.2,brickDark);
        if(style==='residential'&&bay%2===0&&floor>0){
          box(name+' shallow balcony slab',wx,floorY-.38,wz+(horizontal?.42:0),ww+.45,.12,wd+.45,concrete);
          box(name+' balcony rail',wx,floorY+.12,wz+(horizontal?.62:0),ww+.38,.42,.055,metal);
        }
      }
    }
    // Secondary street-facing elevation: corner buildings are composed on two sides,
    // so the player never sees a fully blank box when turning around a block.
    const sideHorizontal=!horizontal,sideFaceZ=z+d/2+.035,sideFaceX=x+w/2+.035;
    const sideSpan=sideHorizontal?w:d,sideBays=Math.max(2,Math.floor(sideSpan/2.9));
    for(let floor=0;floor<floors;floor++){
      const floorY=1.35+floor*2.35;
      for(let bay=0;bay<sideBays;bay++){
        const offset=-sideSpan/2+(bay+.5)*sideSpan/sideBays;
        const wx=sideHorizontal?x+offset:sideFaceX,wz=sideHorizontal?sideFaceZ:z+offset;
        const ww=sideHorizontal?Math.min(1.35,sideSpan/sideBays*.56):.08;
        const wd=sideHorizontal?.08:Math.min(1.35,sideSpan/sideBays*.56);
        const pane=(bay+floor+name.length)%4===0?glassLit:glass;
        box(name+' return facade window surround',wx,floorY,wz,ww+.2,1.32,wd+.2,trim);
        box(name+' return facade glazing',wx,floorY,wz-(sideHorizontal?.045:0),ww,1.04,wd,pane);
        box(name+' return facade sill',wx,floorY-.64,wz,ww+.32,.11,wd+.2,trim);
        box(name+' return facade lintel',wx,floorY+.64,wz,ww+.26,.11,wd+.18,brickDark);
      }
    }
    // Ground-floor use is distinct from the upper residential facade.
    const entryX=horizontal?x:faceX,entryZ=horizontal?faceZ:z;
    const doorW=style==='retail'?2.3:1.25,doorH=2.35;
    box(name+' entrance recess',entryX,1.22,entryZ,doorW+.55,doorH+.4,horizontal?.22:.22,brickDark);
    box(name+' glazed entrance door',entryX,1.15,entryZ+(horizontal?-.13:0),doorW,doorH,.08,glass);
    const doorFaceZ=entryZ+(horizontal?-.19:0),doorFaceX=entryX+(horizontal?0:(front==='east'?.19:-.19));
    box(name+' door vertical stile',entryX-doorW*.34,1.15,doorFaceZ,.075,doorH-.12,.035,metal);
    box(name+' door lower kick panel',entryX,.52,doorFaceZ+(horizontal?0:.02),doorW*.78,.62,.045,brickDark);
    box(name+' door handle plate',doorFaceX,1.15,doorFaceZ,.10,.34,.045,trim);
    cylinder(name+' brass door handle',doorFaceX+(horizontal?.08:0),1.17,doorFaceZ+(horizontal?0:.08),.055,.18,warm,8);
    for(const hingeY of [.55,1.72])box(name+' door hinge',doorFaceX,hingeY,doorFaceZ,.045,.12,.07,metal);
    box(name+' entrance transom',entryX,2.52,entryZ,doorW+.2,.24,.16,trim);
    box(name+' entrance canopy',entryX,2.75,entryZ+(horizontal?.72:0),doorW+1.1,.14,.9,metal);
    if(style==='retail'){
      for(const signSide of [-1,1]){
        const sx=horizontal?x+signSide*w*.28:faceX,sz=horizontal?faceZ:z+signSide*d*.28;
        box(name+' shopfront glass',sx,1.55,sz, horizontal?2.4:.08,1.55,horizontal?.08:2.4,glass);
        box(name+' shopfront mullion',sx,1.55,sz,.09,1.7,.09,metal);
      }
      box(name+' shop sign fascia',entryX,3.05,entryZ,span*.72,.42,.18,metal);
    }
    // Roof plant and vertical service details break the skyline without clutter.
    for(let unit=0;unit<2;unit++){
      const ux=x+(unit?1:-1)*w*.28,uz=z+(unit?1:-1)*d*.25;
      box(name+' rooftop HVAC',ux,h+.55,uz,1.2,.55,.9,metal);
      cylinder(name+' roof vent',ux+1.0,h+.7,uz,.24,.8,concrete,8);
    }
    box(name+' downpipe',x+w/2-.28,h/2,z+d/2+.08,.11,h-.3,.11,metal);
  };
  // Four character districts; each block edge frames a street instead of forming a wall.
  WG2_CITY_V3_BUILDINGS.forEach(addBuilding);
  onProgress(46);
  // Authored street subzones replace the old scattered placeholder props.
  // The retained facades, wet road, distant Detroit blocks and sunset sky remain untouched.
  const addFence=(name,x,z,length,axis='x',gateCenter=0,gateWidth=0)=>{
    const horizontal=axis==='x',half=length/2;
    const segments=gateWidth>0?[[-half,gateCenter-gateWidth/2],[gateCenter+gateWidth/2,half]]:[[-half,half]];
    for(const [a,b] of segments){
      if(b-a<.5)continue;
      const center=(a+b)/2,span=b-a,rx=horizontal?x+center:x,rz=horizontal?z:z+center;
      box(name+' top rail',rx,1.72,rz,horizontal?span:.12,.12,horizontal?.12:span,metal);
      box(name+' lower rail',rx,.42,rz,horizontal?span:.1,.1,horizontal?.1:span,metal);
      for(let offset=a;offset<=b+.01;offset+=1.15){
        const px=horizontal?x+offset:x,pz=horizontal?z:z+offset;
        box(name+' square post',px,.96,pz,.16,1.92,.16,brickDark);
        box(name+' vertical steel bar',px,.98,pz,.055,1.38,.055,metal);
      }
      if(horizontal)colliders.push({name,minX:x+a,maxX:x+b,minY:0,maxY:1.8,minZ:z-.16,maxZ:z+.16});
      else colliders.push({name,minX:x-.16,maxX:x+.16,minY:0,maxY:1.8,minZ:z+a,maxZ:z+b});
    }
  };
  const addDumpster=(name,x,z,rotation=0)=>{
    const root=new B.TransformNode(name+' root',scene);root.position.set(x,0,z);root.rotation.y=rotation;
    const part=(n,px,py,pz,w,h,d,mat)=>{
      const m=box(name+' '+n,x+px,py,z+pz,w,h,d,mat,{static:false});m.parent=root;m.position.set(px,py,pz);return m;
    };
    part('reinforced steel body',0,.72,0,2.18,1.18,1.25,metal);
    part('upper rolled rim',0,1.36,0,2.28,.12,1.34,trim);
    part('hinged lid',0,1.48,-.04,2.25,.12,1.38,roof);
    part('front access panel',0,.76,.64,1.5,.72,.045,concrete);
    for(let i=0;i<7;i++)part('front reinforcement rib',-.84+i*.28,.76,.68,.055,.8,.055,trim);
    for(const side of [-1,1]){
      part('side reinforcement rib',side*1.1,.76,0,.055,.8,1.05,trim);
      const wheel=cylinder(name+' rubber caster',x+side*.78,.22,z+.42,.34,.18,roof,12);wheel.parent=root;wheel.position.set(side*.78,.22,.42);
    }
    part('lifting handle',0,1.52,.7,.42,.08,.06,warm);
    colliders.push({name,minX:x-1.18,maxX:x+1.18,minY:0,maxY:1.55,minZ:z-.72,maxZ:z+.72});
  };
  const addTransformer=(x,z)=>{
    box('V3 service transformer concrete plinth',x,.22,z,3.8,.44,2.4,concrete,{collider:true});
    box('V3 service transformer steel enclosure',x,1.45,z,3.1,2.1,1.8,metal,{collider:true});
    box('V3 transformer front door',x,1.42,z+.94,2.45,1.65,.08,roof);
    for(let i=0;i<11;i++)box('V3 transformer cooling fin',x-1.15+i*.23,1.42,z+1.02,.065,1.35,.1,trim);
    for(const side of [-1,1])for(let i=0;i<3;i++){
      cylinder('V3 ceramic transformer insulator',x+side*.92,2.7,z-.42+i*.38,.22,.42,trim,8);
      cylinder('V3 insulator cap',x+side*.92,2.94,z-.42+i*.38,.3,.08,warm,8);
    }
    box('V3 transformer warning plate',x,1.75,z+1.09,.55,.28,.035,yellow);
    for(const side of [-1,1])box('V3 armored cable conduit',x+side*1.7,.8,z-.72,.12,.16,1.15,roof);
  };
  const addPalletStack=(x,z)=>{
    for(let layer=0;layer<2;layer++){
      for(let i=0;i<5;i++)box('V3 hardwood pallet deck slat',x-.95+i*.47,.16+layer*1.12,z,.39,.12,1.35,brick);
      for(const side of [-1,1])box('V3 pallet bearer',x,.07+layer*1.12,z+side*.48,2.1,.14,.18,roof);
      for(let crate=0;crate<2;crate++){
        const cx=x+(crate?-.48:.48),cy=.72+layer*1.12;
        box('V3 freight crate body',cx,cy,z,.82,.88,.92,concrete,{collider:true});
        for(let k=0;k<4;k++)box('V3 freight crate vertical batten',cx-.34+k*.22,cy,z+.48,.055,.92,.055,brick);
        box('V3 freight crate lid',cx,cy+.47,z,.9,.08,1.0,trim);
        box('V3 freight crate stencil plate',cx,cy,z+.535,.32,.22,.025,yellow);
      }
    }
  };
  const addStreetLamp=(x,z)=>{
    cylinder('V3 tapered street lamp base',x,.42,z,.48,.84,metal,10);
    cylinder('V3 cast iron lamp post',x,3.2,z,.16,5.5,roof,10);
    cylinder('V3 lamp collar',x,5.7,z,.25,.18,trim,10);
    box('V3 curved lamp outreach',x+.58,5.82,z,.95,.09,.1,metal);
    box('V3 lantern frame',x+1.02,5.62,z,.48,.38,.42,metal);
    box('V3 lantern frosted lens',x+1.02,5.62,z+.22,.34,.23,.035,warm);
    box('V3 lantern top cap',x+1.02,5.84,z,.55,.08,.48,roof);
  };
  const addStreetTree=(x,z,scale=1)=>{
    cylinder('V3 mature street tree trunk',x,1.65*scale,z,.32*scale,3.3*scale,bark,10);
    for(const side of [-1,1]){
      const branch=cylinder('V3 branching tree limb',x+side*.42*scale,2.55*scale,z+side*.16*scale,.12*scale,1.55*scale,bark,8);
      branch.rotation.z=side*.42;
    }
    for(const [dx,dy,dz,size] of [[0,3.65,0,2.25],[-.72,3.35,.28,1.55],[.68,3.42,-.24,1.62]]){
      const crown=sphere('V3 layered leaf canopy',x+dx*scale,dy*scale,z+dz*scale,size*scale,foliage,9);crown.scaling.set(1.0,.78,.92);
    }
    cylinder('V3 tree pit stone rim',x,.11,z,1.75,.14,curb,16);
  };
  const addCar=(x,z,rotation=0)=>{
    const root=new B.TransformNode('V3 parked vehicle root',scene);root.position.set(x,0,z);root.rotation.y=rotation;
    const part=(name,px,py,pz,w,h,d,mat)=>{
      const m=B.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);m.parent=root;m.position.set(px,py,pz);m.material=mat;m.isPickable=false;staticMeshes.push(m);return m;
    };
    part('V3 vehicle lower body',0,.72,0,4.1,.78,1.82,metal);
    part('V3 vehicle cabin',-.18,1.34,0,2.35,.78,1.58,glass);
    part('V3 vehicle hood',1.25,1.02,0,1.25,.22,1.78,concrete);
    part('V3 vehicle trunk',-1.58,1.0,0,.78,.24,1.78,brickDark);
    part('V3 vehicle front bumper',2.12,.48,0,.16,.18,1.95,metal);
    part('V3 vehicle rear bumper',-2.12,.48,0,.16,.18,1.95,metal);
    part('V3 vehicle grille',2.09,.76,0,.055,.34,.62,roof);
    part('V3 vehicle windshield',.55,1.47,0,.075,.58,1.42,glass);
    part('V3 vehicle rear glass',-1.0,1.47,0,.075,.56,1.38,glass);
    for(const side of [-1,1]){
      part('V3 vehicle side mirror',.72,1.43,side*.91,.28,.12,.22,metal);
      part('V3 vehicle side window',-.18,1.55,side*.80,1.12,.42,.035,glass);
      part('V3 vehicle rear side window',-1.12,1.52,side*.80,.62,.38,.035,glass);
    }
    for(const side of [-1,1])for(const axle of [-1.25,1.25]){
      const wheel=cylinder('V3 vehicle tire',axle,.48,side*.91,.68,.3,roof,12);wheel.parent=root;wheel.rotation.z=Math.PI/2;
      const hub=cylinder('V3 vehicle alloy wheel hub',axle,.48,side*1.075,.34,.035,trim,12);hub.parent=root;hub.rotation.z=Math.PI/2;
    }
    part('V3 vehicle front lamp',2.08,.83,-.58,.08,.22,.25,warm);
    part('V3 vehicle rear lamp',-2.08,.83,.58,.08,.22,.25,yellow);
    colliders.push({name:'V3 parked vehicle',minX:x-2.2,maxX:x+2.2,minY:0,maxY:2.0,minZ:z-1.1,maxZ:z+1.1});
  };
  // West market loading court: shutter, canopy, dock bumpers, freight and a serviced bin.
  ground('V3 west market loading court',-27,8,12,16,concrete,.07);
  box('V3 loading dock raised platform',-30.2,.28,8,2.6,.56,7.4,concrete,{collider:true});
  box('V3 loading dock shutter frame',-31.1,2.05,8,.18,3.55,3.8,brickDark);
  for(let i=0;i<13;i++)box('V3 loading shutter horizontal slat',-30.98,.52+i*.25,8,.055,.055,3.45,trim);
  box('V3 loading canopy',-29.4,3.98,8,3.8,.18,5.3,metal);
  for(const z of [5.8,10.2])box('V3 loading canopy support',-27.65,2.0,z,.14,4.0,.14,roof,{collider:true});
  for(const z of [6.0,10.0])box('V3 loading dock rubber bumper',-28.75,.72,z,.18,.95,.38,roof);
  addPalletStack(-24.2,5.6);addDumpster('V3 market refuse container',-24.2,12.6,.04);
  // East corner grocery: coherent storefront apron, striped awning and produce crates.
  ground('V3 corner grocery forecourt',18.8,-10,10,16,sidewalk,.07);
  box('V3 grocery awning canopy',19.7,3.12,-10,.28,.18,8.4,brickDark);
  for(let i=0;i<8;i++)box('V3 grocery awning fabric panel',19.5,3.0,-13.5+i,.62,.12,.86,i%2?yellow:brick);
  for(const z of [-13.2,-10,-6.8]){
    box('V3 grocery awning post',19.1,1.62,z,.1,3.1,.1,metal);
    box('V3 storefront protective bollard',18.1,.58,z,.28,1.16,.28,yellow,{collider:true});
  }
  for(const z of [-13,-10.8,-8.6])for(let layer=0;layer<2;layer++){
    box('V3 produce crate body',21.2,.36+layer*.68,z,1.1,.62,1.0,brick,{collider:true});
    for(let slat=0;slat<4;slat++)box('V3 produce crate slat',21.2,.24+layer*.68+slat*.14,z+.53,1.0,.055,.06,trim);
  }
  // East service subzone: fenced transformer yard, pipe manifold and clear gate.
  ground('V3 east service yard paving',37,-1,15,16,concrete,.065);
  addFence('V3 service yard north fence',37,-9,15,'x',0,3.0);
  addFence('V3 service yard east fence',44.5,-1,16,'z',0,3.0);
  addFence('V3 service yard south fence',37,7,15,'x',0,3.0);
  addTransformer(35.2,-1.8);
  for(let i=0;i<4;i++){
    cylinder('V3 service pipe vertical riser',41.8,.9,-4.4+i*1.4,.16,1.8,roof,10);
    cylinder('V3 service pipe elbow',41.8,1.82,-4.4+i*1.4,.24,.36,metal,10);
  }
  box('V3 cable tray main run',39,3.1,1,5.6,.18,.32,metal);
  for(let i=0;i<8;i++)box('V3 cable tray bracket',36.4+i*.72,2.8,1,.09,.55,.1,trim);
  addDumpster('V3 service refuse container',31.3,-6.3,-.12);
  // Residential entry court: stoop, handrails, mailboxes and bicycle rack.
  ground('V3 apartment entry court',18.6,34,10,16,sidewalk,.07);
  for(let step=0;step<4;step++)box('V3 apartment entrance stone step',19.6-step*.28,.12+step*.12,34,2.6-step*.56,.24,2.0-step*.42,trim);
  for(const side of [-1,1]){
    box('V3 apartment stair handrail post',19.6+side*1.1,.85,34,.08,1.7,.08,metal);
    box('V3 apartment stair handrail',19.6+side*1.1,1.42,34,.08,.08,2.1,metal);
  }
  box('V3 apartment mailbox bank',22.2,1.55,38,1.5,1.7,.45,metal,{collider:true});
  for(let row=0;row<3;row++)for(let col=0;col<3;col++)box('V3 apartment mailbox door',21.72+col*.32,1.08+row*.43,38.24,.26,.32,.025,trim);
  for(const z of [31.5,33.2])cylinder('V3 bicycle rack hoop',18.1,.55,z,.11,1.1,metal,10);
  // Central tactical market square: defined cover, open sight lines and visible objective paint.
  ground('V3 civic square paving',0,22,24,17,sidewalk,.065);
  box('V3 bombsite floor marker',0,.085,22,7,.035,.18,yellow);
  for(const x of [-11,11])box('V3 bombsite edge paint',x,.08,22,.12,.025,13,yellow);
  for(const [x,z,rotation] of [[-9,17,0],[9,27,Math.PI/2]]){
    const barrier=box('V3 market square low concrete barrier',x,.56,z,4.2,1.12,.55,concrete,{collider:true});barrier.rotation.y=rotation;
    for(let stripe=0;stripe<5;stripe++)box('V3 market barrier safety stripe',x-1.55+stripe*.78,1.14,z,.32,.045,.58,yellow);
  }
  // Spawn courts remain readable and furnished without blocking the first combat route.
  ground('V3 T deployment apron',0,-41,19,7,concrete,.07);
  ground('V3 CT deployment apron',0,41,19,7,concrete,.07);
  for(const z of [-41,41]){
    for(const x of [-9,9])box('V3 spawn boundary paint',x,.09,z,.14,.025,6,yellow);
    for(const x of [-7,7])box('V3 spawn low equipment case',x,.48,z,2.2,.96,1.25,metal,{collider:true});
    box('V3 spawn information board',0,1.45,z-3.1,3.2,2.6,.16,roof,{collider:true});
    for(let row=0;row<3;row++)box('V3 spawn board illuminated panel',-.9+row*.9,1.7,z-3.0,.62,.18,.035,warm);
  }
  const treeSites=[[-47,-29],[47,-28],[-47,28],[47,29]];
  for(const [x,z] of treeSites)addStreetTree(x,z,.9);
  for(const [x,z] of [[-12,-30],[12,-30],[-12,0],[12,0],[-12,30],[12,30]])addStreetLamp(x,z);
  addCar(-8,-29,Math.PI/2);addCar(8,4,-Math.PI/2);
  for(let i=0;i<5;i++)box('V3 bench seat timber slat',0,.52,29.2+i*.16,1.9,.075,.075,brick);
  for(const side of [-.72,.72]){
    box('V3 bench metal leg',side,.27,29.52,.12,.54,.14,metal);
    box('V3 bench back timber slat',side,.88,29.9,1.9,.075,.075,brick);
  }
  onProgress(72);
  // Puddles are localized shallow reflective shapes; road remains comparatively matte.
  const puddleSites=[[-4,-35,2.8,1.05],[4,-24,2.1,.75],[-4,-8,2.5,.9],[4,5,2.8,.95],[-4,17,2.4,.85],[4,34,2.6,1.0],[-17,2,2.0,.7],[17,-2,2.2,.8]];
  for(const [x,z,w,d] of puddleSites){
    const p=B.MeshBuilder.CreateDisc('V3 irregular rain puddle',{radius:1,tessellation:32},scene);
    const positions=p.getVerticesData(B.VertexBuffer.PositionKind),indices=p.getIndices(),normals=[];
    for(let vertex=0;vertex<positions.length/3;vertex++){
      const px=positions[vertex*3],py=positions[vertex*3+1],radius=Math.hypot(px,py);
      if(radius>.001){
        const angle=Math.atan2(py,px);
        const wobble=1+.105*Math.sin(angle*3+x*.17)+.055*Math.cos(angle*5+z*.11)+.025*Math.sin(angle*9);
        positions[vertex*3]=px*wobble;positions[vertex*3+1]=py*wobble;
      }
    }
    B.VertexData.ComputeNormals(positions,indices,normals);
    p.updateVerticesData(B.VertexBuffer.PositionKind,positions);p.updateVerticesData(B.VertexBuffer.NormalKind,normals);
    p.scaling.set(w,d,1);p.position.set(x,.052,z);p.rotation.x=Math.PI/2;p.material=water;p.isPickable=false;staticMeshes.push(p);
  }
  onProgress(72);
  // Layered city skyline beyond the playable blocks: no enclosing wall, no dead horizon.
  let backdropCount=0;
  for(let row=0;row<2;row++)for(let i=0;i<12;i++){
    const side=i%2===0?-1:1,depth=row?88:72;
    const x=side*(62+(i%6)*5.8),z=-54+Math.floor(i/2)*18+(row?6:0);
    const h=12+(i*7%29),w=8+(i%3)*2.4,d=7+(i%4)*1.6;
    const mass=box('V3 distant skyline building',x,h/2,z,w,h,d,i%3===0?brickDark:concrete);
    mass.isPickable=false;backdropCount++;
    const skylineFaceZ=z+d/2+.045,windowRows=Math.max(2,Math.floor(h/5));
    for(let row=0;row<windowRows;row++)for(let col=0;col<4;col++){
      const wx=x-w*.34+col*w*.22,wy=2.2+row*3.4;
      const pane=(i+row*3+col)%7===0?glassLit:glass;
      box('V3 skyline illuminated window',wx,wy,skylineFaceZ,1.05,.85,.07,pane);
    }
    box('V3 skyline roof cap',x,h+.12,z,w+.4,.24,d+.4,roof);
    if(!mobile&&i%3===0)box('V3 skyline crown setback',x,h+.9,z,w*.72,1.4,d*.72,plaster);
  }
  // Invisible collision boundary only: the horizon remains open and city continues visually.
  colliders.push({name:'V3 invisible west limit',minX:-55.2,maxX:-54.4,minY:-1,maxY:16,minZ:-47,maxZ:47});
  colliders.push({name:'V3 invisible east limit',minX:54.4,maxX:55.2,minY:-1,maxY:16,minZ:-47,maxZ:47});
  colliders.push({name:'V3 invisible north limit',minX:-55,maxX:55,minY:-1,maxY:16,minZ:-47.2,maxZ:-46.4});
  colliders.push({name:'V3 invisible south limit',minX:-55,maxX:55,minY:-1,maxY:16,minZ:46.4,maxZ:47.2});
  onProgress(82);
  // One equirectangular sunset texture on a camera-following dome gives a consistent sky on desktop and mobile GPUs.
  const sky=B.MeshBuilder.CreateSphere('V3 sunset sky atmosphere',{diameter:420,segments:32},scene);
  const skyTexture=new B.DynamicTexture('V3 sunset equirectangular atmosphere',{width:1024,height:512},scene,false);
  const skyContext=skyTexture.getContext();
  const skyGradient=skyContext.createLinearGradient(0,0,0,512);
  [[0,'#111b34'],[.18,'#222b49'],[.34,'#51405a'],[.44,'#9b5654'],[.50,'#e18c5e'],[.56,'#a45a55'],[.68,'#59405a'],[.82,'#2b304d'],[1,'#111b34']].forEach(([stop,color])=>skyGradient.addColorStop(stop,color));
  skyContext.fillStyle=skyGradient;skyContext.fillRect(0,0,1024,512);
  const sunsetHalo=skyContext.createRadialGradient(512,258,8,512,258,172);
  sunsetHalo.addColorStop(0,'rgba(255,205,145,.96)');sunsetHalo.addColorStop(.16,'rgba(255,157,103,.72)');
  sunsetHalo.addColorStop(.48,'rgba(239,117,91,.22)');sunsetHalo.addColorStop(1,'rgba(239,117,91,0)');
  skyContext.fillStyle=sunsetHalo;skyContext.fillRect(330,76,364,364);
  const sunGlow=skyContext.createRadialGradient(512,258,2,512,258,38);
  sunGlow.addColorStop(0,'rgba(255,232,190,.98)');sunGlow.addColorStop(.62,'rgba(255,187,133,.88)');
  sunGlow.addColorStop(1,'rgba(255,151,105,0)');
  skyContext.fillStyle=sunGlow;skyContext.beginPath();skyContext.arc(512,258,40,0,Math.PI*2);skyContext.fill();
  skyTexture.update(false);
  skyTexture.wrapU=B.Texture.CLAMP_ADDRESSMODE;skyTexture.wrapV=B.Texture.CLAMP_ADDRESSMODE;skyTexture.gammaSpace=true;
  const skyMaterial=new B.StandardMaterial('V3 sunset sky gradient material',scene);
  skyMaterial.diffuseColor=new C(1,1,1);skyMaterial.emissiveColor=new C(1,1,1);
  skyMaterial.diffuseTexture=skyTexture;skyMaterial.emissiveTexture=skyTexture;skyMaterial.disableLighting=true;skyMaterial.backFaceCulling=false;skyMaterial.fogEnabled=false;skyMaterial.disableDepthWrite=true;skyMaterial.useAlphaFromDiffuseTexture=false;
  skyMaterial.useVertexColors=false;skyMaterial.specularColor=new C(0,0,0);
  sky.material=skyMaterial;sky.infiniteDistance=true;sky.isPickable=false;sky.renderingGroupId=0;
  sky.checkCollisions=false;sky.applyFog=false;sky.alwaysSelectAsActiveMesh=true;
  const followCamera=()=>{const active=scene.activeCamera;if(active)sky.position.copyFrom(active.position);};
  scene.onBeforeRenderObservable.add(followCamera);followCamera();
  // Sky is intentionally excluded from static city batching and collision data.
  // Batch static architecture by shared material. Dynamic/interactive objects remain separate. Dynamic/interactive objects remain separate.
  const groups=new Map();
  for(const mesh of staticMeshes){
    if(!mesh||mesh.isDisposed?.()||mesh.parent)continue;
    const key=mesh.material?.uniqueId;if(key===undefined)continue;
    if(!groups.has(key))groups.set(key,[]);groups.get(key).push(mesh);
  }
  const merged=[];
  for(const meshes of groups.values()){
    if(meshes.length<2){merged.push(...meshes);continue;}
    const joined=B.Mesh.MergeMeshes(meshes,true,true,undefined,false,true);
    if(joined){joined.name='V3 static city batch '+(meshes[0].material?.name||'material');joined.isPickable=false;merged.push(joined);}
    else merged.push(...meshes);
  }
  for(const mesh of merged){mesh.computeWorldMatrix(true);mesh.freezeWorldMatrix?.();if(!mobile)shadowGen?.addShadowCaster(mesh);}
  for(const mat of materialCache.values())mat.freeze?.();
  scene.metadata=scene.metadata||{};scene.metadata.soloCollisionBoxes=colliders;
  scene.metadata.wg2={version:'2.4-city-v3-authored-blocks',theme:'detroit-blue-hour-after-rain',sourceMeshCount:scene.meshes.length-start,curbProfile:'continuous-narrow',puddleGeometry:'irregular-perturbed-disc',vehicleDetail:'glass-bumpers-grille-alloy-hubs',propSystem:'market-service-residential-subzones-v4',wetRoadMaterial:'high-specular-asphalt',vehicleCount:2,sunsetHalo:true,
    staticMeshCount:merged.length,collisionCount:colliders.length,buildingCount:WG2_CITY_V3_BUILDINGS.length,
    cityBackdrop3D:true,cityBackdropBuildingCount:backdropCount,treeCount:treeSites.length,
    puddleCount:puddleSites.length,archPortals:0,approvedViewCount:30,cameraCoverageMode:'qa-only',reflectionEnabled:false,
    minimapMarkers:true,minimapFeatures:[
      {kind:'road',x:0,z:0,w:14,d:94},{kind:'road',x:-16,z:0,w:6,d:94},{kind:'road',x:16,z:0,w:6,d:94},
      {kind:'road',x:0,z:-20,w:112,d:6},{kind:'road',x:0,z:22,w:112,d:8},
      {kind:'sidewalk',x:-9,z:0,w:2,d:94},{kind:'sidewalk',x:9,z:0,w:2,d:94},
      {kind:'sidewalk',x:-20,z:0,w:1,d:94},{kind:'sidewalk',x:20,z:0,w:1,d:94},
      ...WG2_CITY_V3_BUILDINGS.map(({x,z,w,d})=>({kind:'building',x,z,w,d}))
    ],perimeterWalls:false,skyDome:true,skyFollowsCamera:true,skyTexture:'equirectangular-gradient'};
  window.__SOLO_WG2_AUDIT__=scene.metadata.wg2;
  onProgress(100);
  return {name:'WG 2.4 City Rebuild',theme:'detroit-blue-hour-after-rain',version:'2.4-city-v3-authored-blocks',
    sourceMeshCount:scene.metadata.wg2.sourceMeshCount,staticMeshCount:merged.length,
    collisionCount:colliders.length,buildingCount:WG2_CITY_V3_BUILDINGS.length,cityBackdropBuildingCount:backdropCount,
    archPortals:2,reflectionEnabled:false,approvedViewCount:30};
}
