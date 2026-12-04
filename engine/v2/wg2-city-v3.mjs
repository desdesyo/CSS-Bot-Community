import { WG2_APPROVED_VIEWS } from './wg2-photo-cameras.mjs?v=wg2-30-approved-views-20261130';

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
  asphalt.specularColor=new C(.055,.065,.075);asphalt.specularPower=12;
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
    const overlappingView=WG2_APPROVED_VIEWS.find(view=>Math.abs(view.x-x)<=w/2+1.5&&Math.abs(view.z-z)<=d/2+1.5);
    if(overlappingView)throw new Error('WG2 city building overlaps approved camera '+overlappingView.id+': '+name);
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
  // Civic node and bombsite: open approaches, clear exits, cover placed as street furniture
  // and low service structures rather than opaque perimeter barricades.
  ground('V3 civic square paving',0,22,24,17,sidewalk,.065);
  for(const [x,z] of [[-9,16],[9,16],[-9,29],[9,29]])box('V3 square low planter',x,.48,z,3.2,.9,1.5,concrete,{collider:true});
  for(const [x,z] of [[-8,20],[8,26]])box('V3 square utility cover',x,.68,z,2.8,1.35,1.5,metal,{collider:true});
  box('V3 bombsite floor marker',0,.085,22,7,.035,.18,yellow);
  for(const x of [-11,11])box('V3 bombsite edge paint',x,.08,22,.12,.025,13,yellow);
  // Spawn courts are open, separated and connected to the public street network.
  ground('V3 T deployment apron',0,-41,19,7,concrete,.07);
  ground('V3 CT deployment apron',0,41,19,7,concrete,.07);
  for(const z of [-41,41])for(const x of [-9,9])box('V3 spawn boundary paint',x,.09,z,.14,.025,6,yellow);
  // Service alley arch portals: clear openings with thick piers and a curved lintel silhouette.
  for(const [x,z,axis] of [[-29,0,'x'],[29,0,'x']]){
    const alongX=axis==='x';
    for(const side of [-1,1])box('V3 stone arch pier',x+side*2.8,2.1,z,1.0,4.2,1.2,trim,{collider:true});
    const lintel=box('V3 arch crown',x,4.0,z,6.6,.55,1.35,brickDark);
    lintel.scaling.y=.9;
    box('V3 arch intrados trim',x,3.65,z,5.7,.18,1.4,trim);
  }
  onProgress(60);
  // Park edge, tree pits, varied branching silhouettes; keep central combat lanes open.
  const treeSites=[[-47,-29],[47,-28],[-47,28],[47,29],[-31,-4],[31,4],[-14,43],[14,-43]];
  for(let i=0;i<treeSites.length;i++){
    const [x,z]=treeSites[i],scale=.82+(i%3)*.12;
    cylinder('V3 tapered street tree trunk',x,1.65*scale,z,.28*scale,3.3*scale,bark,9);
    for(const side of [-1,1]){
      const branch=cylinder('V3 forked tree limb',x+side*.48*scale,2.65*scale,z+side*.12*scale,.11*scale,1.65*scale,bark,7);
      branch.rotation.z=side*.48;
    }
    for(let leaf=0;leaf<7;leaf++){
      const angle=leaf*Math.PI*2/7+(i%2)*.19,rx=Math.cos(angle)*.72*scale,rz=Math.sin(angle)*.58*scale;
      const crown=sphere('V3 irregular tree canopy',x+rx,3.45*scale+(leaf%3)*.18,z+rz,1.02*scale,leaf%3===0?foliageLight:foliage,7);
      crown.scaling.set(.92+(leaf%2)*.14,.72+(leaf%3)*.08,.88+(leaf%2)*.12);
    }
    cylinder('V3 tree pit ring',x,.11,z,1.6,.12,curb,12);
  }
  // Lamps with warm light geometry only; no mobile point lights or glow postprocess.
  for(const [x,z] of [[-12,-30],[12,-30],[-12,0],[12,0],[-12,30],[12,30]]){
    cylinder('V3 street lamp pole',x,3.1,z,.13,6.2,metal,8);
    box('V3 street lamp arm',x+.48,5.8,z,.95,.09,.11,metal);
    box('V3 warm lantern',x+.9,5.55,z,.52,.18,.36,warm);
  }
  // Grounded parked cars: low-poly silhouettes with integrated cabin and wheels.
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
    const aabb={name:'V3 parked vehicle',minX:x-2.2,maxX:x+2.2,minY:0,maxY:2.0,minZ:z-1.1,maxZ:z+1.1};colliders.push(aabb);
  };
  addCar(-8,-29,Math.PI/2);addCar(8,4,-Math.PI/2);addCar(-8,31,Math.PI/2);
  // Benches are separate slats on visible legs, not single primitive slabs.
  for(const [x,z] of [[-8,18],[8,27]]){
    for(let i=0;i<5;i++)box('V3 bench seat timber slat',x,.52,z-.32+i*.16,1.9,.075,.075,brick);
    for(let i=0;i<3;i++)box('V3 bench back timber slat',x,.88+i*.19,z+.36,1.9,.075,.075,brick);
    for(const side of [-.72,.72]){
      box('V3 bench metal leg',x+side,.27,z,.12,.54,.14,metal);
      box('V3 bench back support',x+side,.78,z+.32,.09,.82,.09,metal);
      box('V3 bench arm rest',x+side,.94,z+.08,.1,.08,.5,metal);
    }
  }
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
  scene.metadata.wg2={version:'2.3-city-v3-map-refine',theme:'detroit-blue-hour-after-rain',sourceMeshCount:scene.meshes.length-start,curbProfile:'continuous-narrow',puddleGeometry:'irregular-perturbed-disc',vehicleDetail:'glass-bumpers-grille-alloy-hubs',sunsetHalo:true,
    staticMeshCount:merged.length,collisionCount:colliders.length,buildingCount:WG2_CITY_V3_BUILDINGS.length,
    cityBackdrop3D:true,cityBackdropBuildingCount:backdropCount,treeCount:treeSites.length,
    puddleCount:puddleSites.length,archPortals:2,approvedViewCount:30,reflectionEnabled:false,
    minimapMarkers:true,minimapFeatures:[
      {kind:'road',x:0,z:0,w:14,d:94},{kind:'road',x:-16,z:0,w:6,d:94},{kind:'road',x:16,z:0,w:6,d:94},
      {kind:'road',x:0,z:-20,w:112,d:6},{kind:'road',x:0,z:22,w:112,d:8},
      {kind:'sidewalk',x:-9,z:0,w:2,d:94},{kind:'sidewalk',x:9,z:0,w:2,d:94},
      {kind:'sidewalk',x:-20,z:0,w:1,d:94},{kind:'sidewalk',x:20,z:0,w:1,d:94},
      ...WG2_CITY_V3_BUILDINGS.map(({x,z,w,d})=>({kind:'building',x,z,w,d}))
    ],perimeterWalls:false,skyDome:true,skyFollowsCamera:true,skyTexture:'equirectangular-gradient'};
  window.__SOLO_WG2_AUDIT__=scene.metadata.wg2;
  onProgress(100);
  return {name:'WG 2.3 City Rebuild',theme:'detroit-blue-hour-after-rain',version:'2.3-city-v3-map-refine',
    sourceMeshCount:scene.metadata.wg2.sourceMeshCount,staticMeshCount:merged.length,
    collisionCount:colliders.length,buildingCount:WG2_CITY_V3_BUILDINGS.length,cityBackdropBuildingCount:backdropCount,
    archPortals:2,reflectionEnabled:false,approvedViewCount:30};
}
