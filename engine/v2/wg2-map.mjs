/**
 * WG 2.0 — a clean-sheet rainy blue-hour city quarter.
 * Authored as connected architecture and street geometry, not a texture pass over WG 1.0.
 * Coordinate contract: player approaches run north/south on Z; CT spawn is +Z, T spawn -Z.
 * WG2.1 remediation r7: each of the 30 photo anchors is linked to its exact uploaded JPG; camera poses remain fixed.
 */
import { loadWG2ModelLibrary } from './wg2-model-library.mjs?v=wg2-mobile-lowpoly-props-20261130-r7';
import { applyWG2ViewRemediation, WG2_GARAGE_Z_POSITIONS, WG2_SOURCE_REPORT } from './wg2-view-remediation.mjs?v=wg2-photo-linked-facades-20261129-r10';

export async function buildWG2Map(B, scene, mobile, shadowGen, onProgress = () => {}) {
  const start = scene.meshes.length;
  const C = B.Color3;
  const colliders = [];
  const reflectionSurfaces = [];
  const staticMeshes = [];
  const materialCache = new Map();
  const makeMat = (name, color, roughness, metallic=0, options={}) => {
    const key = [name,color,roughness,metallic].join('|');
    if (materialCache.has(key)) return materialCache.get(key);
    const m = mobile ? new B.StandardMaterial(name, scene) : new B.PBRMaterial(name, scene);
    if (mobile) {
      // Redmi-class GPUs: avoid PBR BRDF/IBL shader cost on hundreds of static props.
      m.diffuseColor = C.FromHexString(color);
      m.specularColor = new C(0,0,0);
      m.disableLighting = false;
    } else {
      m.albedoColor = C.FromHexString(color);
      m.roughness = roughness;
      m.metallic = metallic;
      m.environmentIntensity = 1.0;
      m.directIntensity = 1.05;
    }
    if (!mobile && m.clearCoat && options.coat) {
      m.clearCoat.isEnabled = true;
      m.clearCoat.intensity = options.coat;
      m.clearCoat.roughness = options.coatRoughness ?? .16;
    }
    materialCache.set(key,m);
    return m;
  };
  const plaster = makeMat('WG2 rainwashed blue-grey lime plaster','#465664',.88);
  const stone = makeMat('WG2 cut basalt limestone','#59636b',.82);
  const brick = makeMat('WG2 dark hand-fired brick','#443d3d',.9);
  const clapboard = makeMat('WG2 weathered Detroit clapboard siding','#697b83',.88);
  const porchPaint = makeMat('WG2 muted porch enamel','#8b9188',.76);
  const trim = makeMat('WG2 worn pale limestone trim','#7b8588',.76);
  const iron = makeMat('WG2 blackened wrought iron','#18232c',.36,.72);
  const bronze = makeMat('WG2 aged bronze hardware','#66513a',.32,.68);
  const glass = makeMat('WG2 rain-darkened glazing','#172b3a',.12,.46,{coat:.32});
  glass.backFaceCulling = false;
  const warmGlass = makeMat('WG2 warm occupied interiors','#d69b61',.3,.08);
  warmGlass.emissiveColor = new C(.46,.17,.045);
  const cyanGlass = makeMat('WG2 restrained cyan shop glow','#4cbdc9',.26,.18);
  cyanGlass.emissiveColor = new C(.025,.26,.31);
  const roof = makeMat('WG2 layered slate roof','#263441',.82);
  const asphalt = makeMat('WG2 rain-polished asphalt','#27333d',.42,.025,{coat:.28,coatRoughness:.24});
  const cobble = makeMat('WG2 wet granite setts','#59636b',.36,.08,{coat:.22,coatRoughness:.24});
  const concrete = makeMat('WG2 rain-dark concrete','#343f49',.8);
  const cityApron = makeMat('WG2 rain-dark city apron aggregate','#303b45',.94);
  const puddleMat = makeMat('WG2 standing rain water','#385366',.055,.035,{coat:1,coatRoughness:.025});
  const lampGlow = makeMat('WG2 warm lantern diffuser','#ffd19a',.2);
  lampGlow.emissiveColor = new C(1,.58,.3);
  lampGlow.emissiveIntensity = 1.65;
  const roadPaint = makeMat('WG2 faded road paint','#a7a397',.62);
  const wood = makeMat('WG2 weathered stained timber','#423a34',.78);
  const rubber = makeMat('WG2 tire rubber','#0c1218',.94);
  const chrome = makeMat('WG2 oxidised automotive chrome','#75838b',.28,.82);
  const vegetation = makeMat('WG2 wet evergreen leaves','#263b39',.92);
  const vegetationLight = makeMat('WG2 rain-lit leaf tips','#405447',.88);
  const vegetationDeep = makeMat('WG2 deep canopy shadow','#172b2a',.96);
  const bark = makeMat('WG2 rain-dark tree bark','#292b2b',.94);
  onProgress({phase:'manifest'});
  const importedModels = await loadWG2ModelLibrary(B,scene,mobile,shadowGen,onProgress);
  onProgress({phase:'geometry'});
  let importedTreeCount=0, importedLampCount=0, importedBenchCount=0, proceduralBenchCount=0, importedFacadeCount=0, importedCarCount=0, importedDoorCount=0, importedPoleCount=0, importedWasteBinCount=0, importedCityBuildingCount=0;

  // Pixel-authored material maps: controlled deterministic grain, mortar and runoff.
  const makeTexture = (name, kind, size=mobile?512:1024) => {
    const tex = new B.DynamicTexture(name,{width:size,height:size},scene,false,B.Texture.TRILINEAR_SAMPLINGMODE);
    const ctx = tex.getContext();
    let seed = kind==='brick'?7411:kind==='stone'?19331:kind==='road'?42119:kind==='siding'?55291:kind==='concrete'?31191:90127;
    const rnd = () => ((seed=(seed*1664525+1013904223)>>>0)/4294967296);
    const image = ctx.createImageData(size,size);
    for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
      const i=(y*size+x)*4;
      const n=(rnd()-.5)*(kind==='road'?34:kind==='plaster'?25:kind==='concrete'?22:18);
      let base=kind==='brick'?[91,75,70]:kind==='stone'?[105,117,124]:kind==='road'?[63,73,81]:kind==='plaster'?[119,132,143]:kind==='siding'?[105,119,128]:kind==='concrete'?[75,88,99]:[112,123,132];
      const seam = kind==='brick' ? ((y%(size/24)<3)||((x+(Math.floor(y/(size/24))%2)*(size/20)/2)%(size/20)<3)) : kind==='stone' ? ((y%(size/9)<3)||(x%(size/6)<3)) : kind==='siding' ? (y%(size/18)<3 || (x%(size/32)<1 && y%(size/18)<5)) : kind==='concrete' ? ((y%(size/14)<2)||(x%(size/14)<2)) : false;
      const damp = kind==='plaster' ? (Math.sin(x*.037+Math.sin(y*.014)*2)+Math.sin(x*.009+y*.021))*.5 : 0;
      image.data[i]=Math.max(0,Math.min(255,base[0]+n+damp*8-(seam?38:0)));
      image.data[i+1]=Math.max(0,Math.min(255,base[1]+n+damp*10-(seam?39:0)));
      image.data[i+2]=Math.max(0,Math.min(255,base[2]+n+damp*12-(seam?40:0)));
      image.data[i+3]=255;
    }
    ctx.putImageData(image,0,0);
    // Broad rain runoff streaks and mineral deposits, visible at street scale.
    if(kind==='siding') for(let row=0;row<18;row++){ctx.strokeStyle='rgba(205,216,219,.12)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,row*size/18+4);ctx.lineTo(size,row*size/18+4);ctx.stroke();}
    if(kind==='plaster') for(let k=0;k<46;k++){
      const x=rnd()*size,w=2+rnd()*7,h=size*(.18+rnd()*.62);
      ctx.fillStyle='rgba(10,20,29,'+(.08+rnd()*.12)+')';ctx.fillRect(x,rnd()*size,w,h);
    }
    if(kind==='brick'||kind==='stone'){
      const cols=kind==='brick'?20:6,rows=kind==='brick'?24:9,cw=size/cols,ch=size/rows;
      for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
        const px=x*cw+(kind==='brick'?(y%2)*cw*.5:0),py=y*ch;
        ctx.strokeStyle='rgba(188,197,199,.16)';ctx.lineWidth=1;
        ctx.strokeRect(px+3,py+3,cw-6,ch-6);
      }
    }
    tex.update(false);tex.wrapU=tex.wrapV=B.Texture.WRAP_ADDRESSMODE;
    tex.anisotropicFilteringLevel=mobile?2:8;
    tex.gammaSpace=true;
    return tex;
  };
  for(const [m,k] of [[plaster,'plaster'],[stone,'stone'],[brick,'brick']]) m.albedoTexture=makeTexture('WG2 '+k+' pixel albedo',k);
  clapboard.albedoTexture=makeTexture('WG2 Detroit horizontal clapboard siding albedo','siding');
  asphalt.albedoTexture=makeTexture('WG2 asphalt aggregate pixels','road');
  cityApron.albedoTexture=makeTexture('WG2 Detroit rain-dark concrete city apron','concrete');
  cityApron.albedoTexture.uScale=cityApron.albedoTexture.vScale=12;
  cityApron.albedoTexture.anisotropicFilteringLevel=mobile?2:4;
  cobble.albedoTexture=makeTexture('WG2 granite sett pixels','stone');
  // Clear coat is intentionally desktop-only. Keep the mobile PBR shader variant free of the extra coating BRDF.
  if(!mobile&&asphalt.clearCoat){asphalt.clearCoat.isEnabled=true;asphalt.clearCoat.intensity=.30;asphalt.clearCoat.roughness=.24;}
  if(!mobile&&cobble.clearCoat){cobble.clearCoat.isEnabled=true;cobble.clearCoat.intensity=.34;cobble.clearCoat.roughness=.20;}
  if(!mobile&&puddleMat.clearCoat){puddleMat.clearCoat.isEnabled=true;puddleMat.clearCoat.intensity=1;puddleMat.clearCoat.roughness=.025;}

  const addBox=(name,x,y,z,w,h,d,material,collide=false,cast=true,rotY=0)=>{
    const q=B.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);
    q.position.set(x,y,z);q.rotation.y=rotY;q.material=material;
    q.isPickable=false;q.checkCollisions=false;q.receiveShadows=!mobile;
    staticMeshes.push(q);
    if(collide) colliders.push({name,minX:x-w/2,maxX:x+w/2,minY:y-h/2,maxY:y+h/2,minZ:z-d/2,maxZ:z+d/2});
    return q;
  };
  const addBoundaryCollider=(name,minX,maxX,minY,maxY,minZ,maxZ)=>colliders.push({name,minX,maxX,minY,maxY,minZ,maxZ});
  const addGround=(name,x,z,w,d,material,y=.025)=>{
    const q=B.MeshBuilder.CreateGround(name,{width:w,height:d,subdivisions:1},scene);
    q.position.set(x,y,z);q.material=material;q.receiveShadows=!mobile;q.isPickable=false;q.checkCollisions=false;
    reflectionSurfaces.push(q);
    return q;
  };
  const cylinder=(name,x,y,z,diameter,height,material,tess=12)=>{
    const q=B.MeshBuilder.CreateCylinder(name,{diameter,height,tessellation:tess},scene);
    q.position.set(x,y,z);q.material=material;q.isPickable=false;q.receiveShadows=!mobile;
    staticMeshes.push(q);
    return q;
  };
  const tube=(name,points,radius,material)=>{
    const q=B.MeshBuilder.CreateTube(name,{path:points.map(p=>new B.Vector3(...p)),radius,tessellation:mobile?6:8},scene);
    q.material=material;q.isPickable=false;q.receiveShadows=!mobile;
    // Tubes are static map decoration (wires, arches, trim and wheel details).
    // Batch them on mobile too: leaving every tube as an independent draw call caused severe frame loss.
    staticMeshes.push(q);return q;
  };

  // Port the approved continuous orange/copper sunset from the previous Wet Ground build.
  // The sky is a spherical 2:1 panorama, not a cube or a flat backdrop.
  const skyTex=new B.DynamicTexture('WG2 continuous orange sunset atmosphere',{width:1024,height:512},scene,false);
  const sky=skyTex.getContext(),skyGradient=sky.createLinearGradient(0,0,0,512);
  skyGradient.addColorStop(0,'#101a31');skyGradient.addColorStop(.22,'#26364f');skyGradient.addColorStop(.42,'#4d4b63');
  skyGradient.addColorStop(.54,'#895465');skyGradient.addColorStop(.68,'#bd654f');skyGradient.addColorStop(.82,'#ed824d');skyGradient.addColorStop(.93,'#ffb36d');skyGradient.addColorStop(1,'#f0b47f');
  sky.fillStyle=skyGradient;sky.fillRect(0,0,1024,512);
  let cloudSeed=9137;const skyRandom=()=>((cloudSeed=(cloudSeed*1664525+1013904223)>>>0)/4294967296);
  for(let i=0;i<42;i++){
    const x=skyRandom()*1024,y=145+skyRandom()*220,w=60+skyRandom()*235,h=6+skyRandom()*20,warm=y>265;
    const cloud=sky.createRadialGradient(x,y,1,x,y,w);
    cloud.addColorStop(0,warm?'rgba(255,166,112,'+(.15+skyRandom()*.12)+')':'rgba(137,166,196,'+(.10+skyRandom()*.10)+')');
    cloud.addColorStop(.52,warm?'rgba(190,112,105,.10)':'rgba(104,133,170,.07)');cloud.addColorStop(1,'rgba(90,112,145,0)');
    sky.fillStyle=cloud;sky.save();sky.translate(x,y);sky.scale(1,h/Math.max(1,w));sky.beginPath();sky.arc(0,0,w,0,Math.PI*2);sky.fill();sky.restore();
  }
  const horizonHaze=sky.createLinearGradient(0,205,0,420);
  horizonHaze.addColorStop(0,'rgba(255,154,104,0)');horizonHaze.addColorStop(.58,'rgba(255,135,82,.12)');horizonHaze.addColorStop(1,'rgba(255,174,113,.22)');
  sky.fillStyle=horizonHaze;sky.fillRect(0,205,1024,215);
  const sunCenterX=512,sunCenterY=250,sunGlowRadius=142,sunDiscRadius=11;
  const sunGlow=sky.createRadialGradient(sunCenterX,sunCenterY,1,sunCenterX,sunCenterY,sunGlowRadius);
  sunGlow.addColorStop(0,'rgba(255,226,174,.42)');sunGlow.addColorStop(.22,'rgba(255,174,112,.28)');
  sunGlow.addColorStop(.58,'rgba(255,126,74,.10)');sunGlow.addColorStop(1,'rgba(235,112,76,0)');
  sky.fillStyle=sunGlow;sky.fillRect(sunCenterX-sunGlowRadius,sunCenterY-sunGlowRadius,sunGlowRadius*2,sunGlowRadius*2);
  const sunDisc=sky.createRadialGradient(sunCenterX-2,sunCenterY-2,1,sunCenterX,sunCenterY,sunDiscRadius);
  sunDisc.addColorStop(0,'#fff1d1');sunDisc.addColorStop(.42,'#ffd18a');sunDisc.addColorStop(1,'#f38b4d');
  sky.fillStyle=sunDisc;sky.beginPath();sky.arc(sunCenterX,sunCenterY,sunDiscRadius,0,Math.PI*2);sky.fill();
  for(let i=0;i<42;i++){const x=skyRandom()*1024,y=skyRandom()*92,r=.3+skyRandom()*.7;sky.fillStyle='rgba(218,226,241,'+(.08+skyRandom()*.18)+')';sky.beginPath();sky.arc(x,y,r,0,Math.PI*2);sky.fill();}
  // Continuous illustrated city panorama: varied rooflines, dormers, towers and occupied windows.
  const drawCityLayer=(baseY,seed,shade,alpha,heightMin,heightMax)=>{
    let state=seed;const rand=()=>((state=(state*1664525+1013904223)>>>0)/4294967296);
    sky.save();sky.globalAlpha=alpha;
    for(let x=-28;x<1056;){
      const w=16+rand()*38,h=heightMin+rand()*(heightMax-heightMin),top=baseY-h,style=Math.floor(rand()*5);
      sky.fillStyle=shade;sky.beginPath();sky.moveTo(x,baseY);
      if(style===0){sky.lineTo(x,top+h*.12);sky.lineTo(x+w*.28,top+h*.12);sky.lineTo(x+w*.28,top);sky.lineTo(x+w*.72,top);sky.lineTo(x+w*.72,top+h*.12);sky.lineTo(x+w,top+h*.12);}
      else if(style===1){sky.lineTo(x,top+h*.2);sky.lineTo(x+w*.5,top);sky.lineTo(x+w,top+h*.2);}
      else if(style===2){sky.lineTo(x,top+h*.18);sky.lineTo(x+w*.18,top+h*.18);sky.lineTo(x+w*.18,top);sky.lineTo(x+w*.82,top);sky.lineTo(x+w*.82,top+h*.18);sky.lineTo(x+w,top+h*.18);}
      else {sky.lineTo(x,top+h*.1);sky.lineTo(x+w*.18,top+h*.1);sky.lineTo(x+w*.18,top);sky.lineTo(x+w*.82,top);sky.lineTo(x+w*.82,top+h*.1);sky.lineTo(x+w,top+h*.1);}
      sky.lineTo(x+w,baseY);sky.closePath();sky.fill();
      const cols=Math.max(2,Math.floor(w/8)),rows=Math.max(2,Math.floor(h/12));
      for(let row=0;row<rows;row++)for(let col=0;col<cols;col++)if(rand()>.37){
        sky.fillStyle=rand()>.78?'rgba(255,181,112,.72)':'rgba(167,190,203,.25)';
        sky.fillRect(x+3+col*(w-6)/cols,top+8+row*(h-12)/rows,1.5+rand()*2,2+rand()*3);
      }
      if(rand()>.72){sky.strokeStyle=shade;sky.lineWidth=1.4;sky.beginPath();sky.moveTo(x+w*.5,top);sky.lineTo(x+w*.5,top-5-rand()*14);sky.stroke();}
      x+=w-2;
    }
    sky.restore();
  };
  drawCityLayer(432,9182,'#34404d',.42,36,92);
  drawCityLayer(476,3107,'#1b2937',.84,54,174);

  // Detroit identity layer: riverfront landmarks replace the anonymous skyline.
  const drawDetroitLandmarks=()=>{
    sky.save();const base=474;
    // Renaissance Center-inspired cylindrical glass cluster.
    for(const [cx,h,w] of [[450,68,17],[475,86,19],[500,104,22],[525,91,19],[550,72,17]]){
      const top=base-h;sky.fillStyle='#263746';sky.beginPath();
      sky.moveTo(cx-w/2,base);sky.lineTo(cx-w/2,top+7);
      sky.quadraticCurveTo(cx-w/2,top,cx,top);sky.quadraticCurveTo(cx+w/2,top,cx+w/2,top+7);
      sky.lineTo(cx+w/2,base);sky.closePath();sky.fill();
      sky.strokeStyle='rgba(173,195,207,.22)';sky.lineWidth=1.3;
      for(let y=top+12;y<base-4;y+=8){sky.beginPath();sky.moveTo(cx-w/2+2,y);sky.lineTo(cx+w/2-2,y);sky.stroke();}
    }
    // Penobscot-inspired Art Deco setbacks and mast.
    sky.fillStyle='#1c2a38';sky.beginPath();
    sky.moveTo(655,base);sky.lineTo(655,base-49);sky.lineTo(664,base-49);sky.lineTo(664,base-61);
    sky.lineTo(673,base-61);sky.lineTo(673,base-76);sky.lineTo(684,base-76);sky.lineTo(684,base-91);
    sky.lineTo(695,base-91);sky.lineTo(695,base-76);sky.lineTo(706,base-76);sky.lineTo(706,base-61);
    sky.lineTo(715,base-61);sky.lineTo(715,base-49);sky.lineTo(724,base-49);sky.lineTo(724,base);sky.closePath();sky.fill();
    sky.fillStyle='#c58a61';sky.fillRect(688,base-99,3,9);
    // Guardian-inspired stepped crown with copper accent.
    sky.fillStyle='#253342';sky.beginPath();
    sky.moveTo(268,base);sky.lineTo(268,base-40);sky.lineTo(278,base-40);sky.lineTo(278,base-55);
    sky.lineTo(289,base-55);sky.lineTo(289,base-69);sky.lineTo(300,base-69);sky.lineTo(300,base-81);
    sky.lineTo(311,base-81);sky.lineTo(311,base-69);sky.lineTo(322,base-69);sky.lineTo(322,base-55);
    sky.lineTo(333,base-55);sky.lineTo(333,base-40);sky.lineTo(343,base-40);sky.lineTo(343,base);sky.closePath();sky.fill();
    sky.fillStyle='#b87555';sky.beginPath();sky.moveTo(289,base-69);sky.lineTo(300,base-81);sky.lineTo(311,base-69);sky.closePath();sky.fill();
    // Low industrial riverfront warehouses anchor the skyline.
    sky.fillStyle='#202d39';
    for(const [x,w,h] of [[70,58,26],[142,72,34],[760,66,29],[842,78,38],[932,54,24]]){
      sky.fillRect(x,base-h,w,h);sky.fillRect(x+8,base-h-5,Math.max(12,w-16),5);
    }
    sky.restore();
  };
  drawDetroitLandmarks();
  const cityHaze=sky.createLinearGradient(0,330,0,490);
  cityHaze.addColorStop(0,'rgba(255,151,103,0)');cityHaze.addColorStop(.52,'rgba(196,116,91,.12)');cityHaze.addColorStop(1,'rgba(14,25,36,.56)');
  sky.fillStyle=cityHaze;sky.fillRect(0,330,1024,182);
  skyTex.update(false);skyTex.coordinatesMode=B.Texture.SPHERICAL_MODE;skyTex.wrapU=skyTex.wrapV=B.Texture.WRAP_ADDRESSMODE;
  const skyMat=new B.StandardMaterial('WG2 continuous orange sunset sky material',scene);
  skyMat.backFaceCulling=false;skyMat.disableLighting=true;skyMat.emissiveTexture=skyTex;skyMat.diffuseColor=new C(0,0,0);skyMat.specularColor=new C(0,0,0);
  const skyDome=B.MeshBuilder.CreateSphere('WG2 dusk sky dome',{diameter:260,segments:mobile?20:32},scene);
  skyDome.material=skyMat;skyDome.infiniteDistance=true;skyDome.isPickable=false;skyDome.checkCollisions=false;skyDome.applyFog=false;skyDome.renderingGroupId=0;
  skyDome.computeWorldMatrix(true);skyDome.freezeWorldMatrix();
  // The skyline is a continuous image in the spherical panorama, not detached block meshes.

  // Three-dimensional city continuation beyond the playable quarter.
  // The distant blocks are real scene geometry (not a painted skyline): varied
  // roof heights, parapets, rooftop plant, and inward-facing occupied windows.
  // They sit outside the collision boundary and are merged with the normal
  // static-material batches below, so they cannot obstruct routes or editor picks.
  const cityFar=makeMat('WG2 distant city blue slate masonry','#344554',.94);
  const cityMid=makeMat('WG2 distant city rain-dark brick','#3d4852',.91);
  const cityRoof=makeMat('WG2 distant city rooftop tar','#202d39',.88);
  const cityWindowWarm=makeMat('WG2 distant occupied amber windows','#d69b69',.38,.04);
  cityWindowWarm.emissiveColor=new C(.28,.105,.035);
  const cityWindowCool=makeMat('WG2 distant occupied cool windows','#8299a8',.42,.02);
  cityWindowCool.emissiveColor=new C(.055,.095,.13);
  const cityWindowFrame=makeMat('WG2 distant recessed stone window frames','#65717a',.72,.02);
  let cityFireEscapeCount=0;
  const cityBlocks=[];
  let citySeed=290117;
  const cityRand=()=>((citySeed=(citySeed*1664525+1013904223)>>>0)/4294967296);
  const citySides=[
    {axis:'x',sign:-1,positions:[-43,-29,-14,1,17,32,46]},
    {axis:'x',sign:1,positions:[-46,-31,-16,0,15,30,44]},
    {axis:'z',sign:-1,positions:[-45,-30,-15,0,15,30,45]},
    {axis:'z',sign:1,positions:[-44,-29,-14,1,16,31,46]}
  ];
  for(const side of citySides)for(let i=0;i<side.positions.length;i++){
    const width=8.5+cityRand()*5.5,depth=7.5+cityRand()*4.5;
    const height=15+cityRand()*20;
    const along=side.positions[i]+(cityRand()-.5)*3;
    const distance=69+cityRand()*8;
    const x=side.axis==='x'?side.sign*distance:along;
    const z=side.axis==='z'?side.sign*distance:along;
    const frontX=side.axis==='x'?x-side.sign*(width/2+.045):x;
    const frontZ=side.axis==='z'?z-side.sign*(depth/2+.045):z;
    const wallMat=cityRand()>.48?cityFar:cityMid;
    addBox('WG2 3D surrounding city district building',x,height/2,z,width,height,depth,wallMat,false,false);
    addBox('WG2 distant city roof parapet',x,height+.32,z,width+.35,.64,depth+.35,cityRoof,false,false);
    addBox('WG2 distant city rooftop access core',x+(cityRand()-.5)*width*.32,height+.95,z+(cityRand()-.5)*depth*.28,width*.24,1.25,depth*.24,cityMid,false,false);
    // Three to eight occupied window rows, scaled to each tower height.
    const rows=Math.max(3,Math.floor(height/3.4));
    // An X-side facade runs along Z (depth); a Z-side facade runs along X (width).
    const frontageSpan=side.axis==='x'?depth:width;
    const cols=Math.max(2,Math.floor(frontageSpan/2.7));
    for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
      if(cityRand()<.29)continue;
      // Distant skyline windows are sub-pixel on phones; retain one in three for city texture,
      // while preserving every building silhouette and the nearer photographed architecture.
      if(mobile&&((row+col)%3!==0))continue;
      const wx=(col-(cols-1)/2)*(frontageSpan/(cols+.35));
      const wy=1.9+row*(height-3.4)/Math.max(1,rows-1);
      const ww=Math.min(.72,frontageSpan/(cols+1)*.46),wh=.9+cityRand()*.22;
      const lit=cityRand()>.52,winMat=lit?cityWindowWarm:cityWindowCool;
      if(side.axis==='x'){
        // Recessed reveal and projecting sill give distant windows visible architectural depth.
        addBox('WG2 distant city recessed window reveal',frontX+side.sign*.055,wy,z+wx,.13,wh+.22,ww+.22,cityWindowFrame,false,false);
        addBox('WG2 distant city projecting stone window sill',frontX-side.sign*.055,wy-wh/2-.10,z+wx,.24,.13,ww+.34,cityFar,false,false);
        addBox('WG2 distant city lit window',frontX-side.sign*.012,wy,z+wx,.055,wh,ww,winMat,false,false);
      }else{
        addBox('WG2 distant city recessed window reveal',x+wx,wy,frontZ+side.sign*.055,ww+.22,wh+.22,.13,cityWindowFrame,false,false);
        addBox('WG2 distant city projecting stone window sill',x+wx,wy-wh/2-.10,frontZ-side.sign*.055,ww+.34,.13,.24,cityFar,false,false);
        addBox('WG2 distant city lit window',x+wx,wy,frontZ-side.sign*.012,ww,wh,.055,winMat,false,false);
      }
    }
    // Projecting corner piers and cornices break the flat cuboid silhouette.
    for(const offset of [-frontageSpan*.44,frontageSpan*.44]){
      if(side.axis==='x')addBox('WG2 distant city projecting masonry corner pier',frontX-side.sign*.14,height/2,z+offset,.28,height-.45,.34,cityWindowFrame,false,false);
      else addBox('WG2 distant city projecting masonry corner pier',x+offset,height/2,frontZ-side.sign*.14,.34,height-.45,.28,cityWindowFrame,false,false);
    }
    if(i%2===0){
      if(side.axis==='x')addBox('WG2 distant city projecting limestone cornice',frontX-side.sign*.16,height-.48,z,.32,.24,frontageSpan+.55,cityWindowFrame,false,false);
      else addBox('WG2 distant city projecting limestone cornice',x,height-.48,frontZ-side.sign*.16,frontageSpan+.55,.24,.32,cityWindowFrame,false,false);
    }
    if(i%4===1){
      const upperWidth=width*(.54+cityRand()*.12),upperDepth=depth*(.54+cityRand()*.12);
      addBox('WG2 distant city stepped rooftop penthouse',x,height+1.12,z,upperWidth,2.24,upperDepth,wallMat,false,false);
      addBox('WG2 distant city penthouse coping',x,height+2.29,z,upperWidth+.34,.18,upperDepth+.34,cityRoof,false,false);
    }
    // Selected blocks receive layered steel fire escapes characteristic of older Detroit streets.
    if((mobile?i%6===0:i%3===0)){
      const escapeY=height*.52;
      const escapeAlong=(i%2===0?-.22:.22)*frontageSpan;
      const escapeWidth=2.15;
      for(const level of [escapeY*.58,escapeY]){
        if(side.axis==='x'){
          const ex=frontX-side.sign*.72,ez=z+escapeAlong;
          addBox('WG2 distant city fire escape landing',ex,level,ez,.96,.12,escapeWidth,cityRoof,false,false);
          addBox('WG2 distant city fire escape outer guardrail',frontX-side.sign*1.18,level+.52,ez,.075,1.0,escapeWidth,iron,false,false);
          for(const edge of [-1,1])addBox('WG2 distant city fire escape side rail',ex,level+.52,ez+edge*(escapeWidth/2),.96,1.0,.075,iron,false,false);
        }else{
          const ex=x+escapeAlong,ez=frontZ-side.sign*.72;
          addBox('WG2 distant city fire escape landing',ex,level,ez,escapeWidth,.12,.96,cityRoof,false,false);
          addBox('WG2 distant city fire escape outer guardrail',ex,level+.52,frontZ-side.sign*1.18,escapeWidth,1.0,.075,iron,false,false);
          for(const edge of [-1,1])addBox('WG2 distant city fire escape side rail',ex+edge*(escapeWidth/2),level+.52,ez,.075,1.0,.96,iron,false,false);
        }
      }
      const ladderTop=escapeY+.15;
      for(const edge of [-1,1]){
        if(side.axis==='x')addBox('WG2 distant city fire escape ladder rail',frontX-side.sign*.12,.25+ladderTop/2,z+escapeAlong+edge*.43,.065,ladderTop,.065,iron,false,false);
        else addBox('WG2 distant city fire escape ladder rail',x+escapeAlong+edge*.43,.25+ladderTop/2,frontZ-side.sign*.12,.065,ladderTop,.065,iron,false,false);
      }
      for(let rung=1;rung<=Math.min(10,Math.floor(ladderTop/.42));rung++){
        const y=.25+rung*.42;
        if(side.axis==='x')addBox('WG2 distant city fire escape ladder rung',frontX-side.sign*.12,y,z+escapeAlong,.07,.045,.82,chrome,false,false);
        else addBox('WG2 distant city fire escape ladder rung',x+escapeAlong,y,frontZ-side.sign*.12,.82,.045,.07,chrome,false,false);
      }
      cityFireEscapeCount++;
    }
    // A few water tanks, flues and antenna masts break the repetitive roofline.
    if(cityRand()>.48){
      const rx=x+(cityRand()-.5)*width*.34,rz=z+(cityRand()-.5)*depth*.34;
      cylinder('WG2 distant rooftop water tank',rx,height+1.25,rz,1.05,1.8,cityRoof,10);
      addBox('WG2 distant rooftop vent stack',rx+.9,height+1.0,rz-.65,.42,1.65,.42,cityRoof,false,false);
    }
    cityBlocks.push({x,z,height});
  }
  // A second, lower industrial belt fills gaps between the residential blocks.
  for(let i=0;i<12;i++){
    const angle=(i/12)*Math.PI*2+.13;
    const radius=62+cityRand()*5;
    const x=Math.cos(angle)*radius,z=Math.sin(angle)*radius;
    const width=10+cityRand()*7,depth=8+cityRand()*5,height=8+cityRand()*7;
    addBox('WG2 distant industrial warehouse',x,height/2,z,width,height,depth,cityMid,false,false);
    addBox('WG2 industrial sawtooth roof mass',x,height+.38,z,width+.4,.76,depth+.4,cityRoof,false,false);
    // Three raised sawtooth monitors make the industrial belt read as factories, not plain boxes.
    for(let bay=0;bay<3;bay++){
      const bx=x+(bay-1)*width*.27;
      addBox('WG2 industrial sawtooth roof monitor',bx,height+1.0,z,width*.16,1.25,depth*.78,cityFar,false,false);
      addBox('WG2 industrial clerestory glazing',bx,height+1.02,z-depth*.395,width*.135,.72,.055,cityWindowCool,false,false);
    }
    for(let stack=0;stack<2;stack++){
      const sx=x+(stack?1:-1)*width*.28,sz=z+(cityRand()-.5)*depth*.35;
      cylinder('WG2 distant industrial exhaust flue',sx,height+2.2,sz,.72,3.8,cityRoof,10);
    }
    cityBlocks.push({x,z,height});
  }
  // Detroit riverfront landmarks in real 3D, repeated on both opposing
  // sightlines so either deployment faces the same recognizable city identity.
  const detroitCopper=makeMat('Detroit Guardian copper crown','#805443',.58,.24);
  const detroitGlass=makeMat('Detroit riverfront blue glass','#405a69',.24,.32,{coat:.24});
  const addDetroitLandmarkSet=(direction)=>{
    const z=direction*112;
    // Renaissance Center-inspired cylindrical tower cluster.
    for(const [x,h,d] of [[-12,42,7.2],[-6,51,7.4],[0,59,8],[6,51,7.4],[12,43,7.2]]){
      cylinder('Detroit Renaissance Center-inspired glass tower',x,h/2,z,d,h,detroitGlass,20);
      cylinder('Detroit riverfront tower rooftop crown',x,h+.38,z,d*.88,.76,cityRoof,16);
      for(let floor=4;floor<h-2;floor+=4.2){
        addBox('Detroit tower horizontal illuminated floor band',x,floor,z-direction*(d/2+.035),d*.72,.055,.07,cityWindowCool,false,false);
        addBox('Detroit tower warm office window strip',x,floor+1.35,z-direction*(d/2+.04),d*.54,.9,.065,cityWindowWarm,false,false);
      }
      cityBlocks.push({x,z,height:h});
    }
    const px=-25;
    addBox('Detroit Penobscot-inspired Art Deco tower base',px,14,z,12,28,10,cityMid,false,false);
    addBox('Detroit Penobscot-inspired upper setback',px,34,z,8.5,12,8.2,cityFar,false,false);
    addBox('Detroit Penobscot-inspired crown',px,42,z,5.4,5.2,5.2,detroitCopper,false,false);
    cylinder('Detroit Penobscot-inspired antenna',px,48.5,z,.22,8,detroitCopper,8);
    cityBlocks.push({x:px,z,height:53});
    const gx=26;
    addBox('Detroit Guardian-inspired masonry tower',gx,16,z,12,32,10,cityMid,false,false);
    addBox('Detroit Guardian-inspired stepped crown lower',gx,35,z,9,8,8.5,cityFar,false,false);
    addBox('Detroit Guardian-inspired copper crown',gx,41,z,6.4,5,6.4,detroitCopper,false,false);
    cylinder('Detroit Guardian-inspired roof finial',gx,46,z,.18,5,detroitCopper,8);
    cityBlocks.push({x:gx,z,height:48});
  };
  addDetroitLandmarkSet(-1);
  addDetroitLandmarkSet(1);

  const cityBackdropBuildingCount=cityBlocks.length;
  // Full CC0 city assets replace the distant cuboid skyline silhouettes at four hero positions.
  if(!mobile)for(const side of [-1,1]){
    // High-detail imported skyline heroes are desktop-only; mobile keeps the same procedural
    // silhouettes and panorama without four multi-part GLBs at the far clipping distance.
    if(importedModels.place('apartment_block',{name:'WG2 imported six-storey Detroit apartment block '+side,x:side*90,y:0,z:0,rotationY:side*Math.PI/2,targetHeight:16.5}))importedCityBuildingCount++;
    if(importedModels.place('factory_hall',{name:'WG2 imported industrial factory hall '+side,x:0,y:0,z:side*90,rotationY:0,targetHeight:9.5}))importedCityBuildingCount++;
  }

  // Continuous city apron now reaches beneath the skyline models; the old 112x94
  // foundation ended before the backdrop buildings and exposed a pink/fog-coloured void.
  addGround('WG2 continuous rain-dark foundation',0,0,250,250,cityApron,-.12);
  // Four perimeter connector streets tie the playable quarter into the surrounding city grid.
  for(const side of [-1,1]){
    addGround('WG2 outer city east-west connector '+side,side*57.5,0,6.8,126,asphalt,.006);
    addGround('WG2 outer city north-south connector '+side,0,side*57.5,126,6.8,asphalt,.006);
  }
  addGround('WG2 main wet asphalt avenue',0,0,15.2,88,asphalt,.018);
  addGround('WG2 western cross street',-19,0,48,7.6,asphalt,.022);
  addGround('WG2 eastern cross street',19,0,48,7.6,asphalt,.022);
  addGround('WG2 northern cross street',0,-20,86,7.2,asphalt,.024);
  addGround('WG2 southern cross street',0,20,86,7.2,asphalt,.024);
  for(const side of [-1,1]){
    addGround('WG2 granite sidewalk '+side,side*10.35,0,5.2,88,cobble,.042);
    for(const edge of [-1,1])addGround('WG2 cross-street granite sidewalk '+side+' '+edge,side*22,edge*4.78,23,2.0,cobble,.045);
    // Individually cut curb stones with joints; leave both cross-street mouths open.
    for(let z=-42;z<=42;z+=2.45){
      if(Math.abs(z+20)<4.8||Math.abs(z-20)<4.8)continue;
      addBox('WG2 segmented granite curb '+side,side*7.72,.13,z,.22,.24,2.28,trim,false);
      addBox('WG2 curb dark expansion joint '+side,side*7.72,.13,z+1.18,.225,.245,.035,iron,false);
    }
    for(const z of [-16.35,16.35]){
      for(let k=0;k<10;k++)addBox('WG2 cross-street cut curb '+side,side*(11.5+k*2.4),.13,z,2.25,.24,.22,trim,false);
    }
  }
  // Faded lane markings and hand-laid drainage channels are flush with the asphalt.
  for(const z of [-38,-30,-22,-14,-6,6,14,22,30,38]){
    addBox('WG2 broken centre lane paint',0,.041,z,.11,.018,2.4,roadPaint,false,false);
  }
  for(const side of [-1,1])for(let z=-40;z<=40;z+=5){
    addBox('WG2 granite gutter channel',side*7.48,.046,z,.24,.028,3.6,iron,false,false);
    addBox('WG2 storm drain frame',side*7.15,.06,z,.52,.035,1.05,iron,false,false);
    for(let slat=-3;slat<=3;slat++)addBox('WG2 drain grate slat',side*7.15,.082,z+slat*.12,.43,.018,.025,chrome,false,false);
  }
  // Collision bounds are independent of decorative render meshes; door and arch openings stay open.
  let rearElevationWindowCount=0,sideElevationWindowCount=0,commercialRearWindowCount=0;
  const facade=(label,side,centerZ,length,height,material,variant=0)=>{
    const faceX=side*12.95,backX=side*23.4,t=.28;
    const floors=Math.max(2,Math.round(height/2.9));
    const windowW=1.35,windowH=1.34;
    // The frontage is assembled around actual openings. No full-width invisible wall behind a door.
    for(let level=0;level<floors;level++){
      const bottom=level*2.82,top=Math.min(height,bottom+2.82),floorH=top-bottom;
      if(floorH<1.45)continue;
      const openings=[];
      if(level===0)openings.push({z:centerZ-length*.25,w:1.45,h:2.28,cy:1.14,door:true});
      const windowCount=level===0?2:3;
      for(let n=0;n<windowCount;n++){
        const z=centerZ+(n-(windowCount-1)/2)*Math.min(3.1,length/(windowCount+1));
        if(level===0&&Math.abs(z-(centerZ-length*.25))<1.5)continue;
        openings.push({z,w:windowW,h:windowH,cy:bottom+Math.min(1.58,floorH-.74),door:false});
      }
      openings.sort((a,b)=>a.z-b.z);
      let cursor=centerZ-length/2;
      for(const o of openings){
        const left=o.z-o.w/2,right=o.z+o.w/2;
        if(left>cursor+.12)addBox(label+' masonry pier',faceX,bottom+floorH/2,(cursor+left)/2,t,floorH,left-cursor,material,true);
        const ob=o.cy-o.h/2,ot=o.cy+o.h/2;
        if(ob>bottom+.08)addBox(label+' opening sill',faceX,(bottom+ob)/2,o.z,t,ob-bottom,o.w,material,true);
        if(top>ot+.08)addBox(label+' opening lintel',faceX,(top+ot)/2,o.z,t,top-ot,o.w,material,true);
        const fx=faceX+side*.18;
        if(o.door){
          addBox(label+' recessed timber door',fx,o.cy,o.z,.075,o.h-.08,o.w-.12,wood,true);
          // Raised door stiles and inset panels replace the single flat wooden slab look.
          for(const dz of [-o.w*.34,o.w*.34])addBox(label+' carved door stile',fx+side*.075,o.cy,dz+o.z,.045,o.h-.22,.075,bronze,false);
          for(const dy of [-.55,.12,.72])addBox(label+' raised door panel',fx+side*.085,o.cy+dy,o.z,.035,.43,o.w*.43,wood,false);
          for(const dy of [-.84,-.28,.48,.9])addBox(label+' door cross rail',fx+side*.08,o.cy+dy,o.z,.045,.055,o.w-.18,bronze,false);
          addBox(label+' warm transom',fx+side*.05,o.cy+.79,o.z,.035,.28,o.w*.68,warmGlass,false);
          addBox(label+' door jamb',fx+side*.10,o.cy,o.z-o.w/2,.18,o.h+.12,.14,trim,false);
          addBox(label+' door jamb',fx+side*.10,o.cy,o.z+o.w/2,.18,o.h+.12,.14,trim,false);
          for(const hingeY of [o.cy-.62,o.cy+.58])addBox(label+' visible door hinge',fx+side*.15,hingeY,o.z-o.w*.42,.035,.16,.11,bronze,false);
          addBox(label+' stone threshold',faceX+side*.36,.13,o.z,.72,.16,o.w+.3,trim,false);
          cylinder(label+' brass door pull',fx+side*.16,o.cy-.1,o.z+o.w*.29,.07,.07,bronze,10);
          const knob=B.MeshBuilder.CreateSphere(label+' polished brass door knob',{diameter:.095,segments:12},scene);
          knob.position.set(fx+side*.19,o.cy-.1,o.z+o.w*.29);knob.material=bronze;knob.isPickable=false;staticMeshes.push(knob);
          const doorArch=[];
          for(let archStep=0;archStep<=12;archStep++){const a=Math.PI-archStep*Math.PI/12;doorArch.push([faceX+side*.22,o.cy+o.h/2+.04+Math.sin(a)*.18,o.z+Math.cos(a)*(o.w*.52)]);}
          tube(label+' carved stone door arch',doorArch,.055,trim);
        }else{
          addBox(label+' recessed window shadow',fx,o.cy,o.z,.10,o.h+.18,o.w+.18,iron,false);
          addBox(label+' deep rain glass',fx+side*.055,o.cy,o.z,.035,o.h-.12,o.w-.12,glass,true);
          addBox(label+' window vertical muntin',fx+side*.10,o.cy,o.z,.045,o.h-.12,.045,iron,false);
          addBox(label+' window horizontal muntin',fx+side*.10,o.cy+.12,o.z,.045,.045,o.w-.12,iron,false);
          addBox(label+' limestone window sill',faceX+side*.28,o.cy-o.h/2-.09,o.z,.42,.15,o.w+.32,trim,false);
          addBox(label+' limestone window head',faceX+side*.22,o.cy+o.h/2+.08,o.z,.28,.13,o.w+.22,trim,false);
          const archPath=[];
          for(let archStep=0;archStep<=12;archStep++){
            const a=Math.PI-archStep*Math.PI/12;
            archPath.push([faceX+side*.25,o.cy+o.h/2+.06+Math.sin(a)*.22,o.z+Math.cos(a)*(o.w*.52)]);
          }
          tube(label+' carved arched window drip moulding',archPath,.035,trim);
          addBox(label+' inner glazing bead',faceX+side*.13,o.cy,o.z,.035,o.h-.22,.035,bronze,false);
          if((level+variant)%2===0)for(const shutterSide of [-1,1]){
            addBox(label+' weathered timber shutter',faceX+side*.29,o.cy,o.z+shutterSide*(o.w/2+.16),.12,o.h*.94,.24,wood,false);
            for(let slat=0;slat<5;slat++)addBox(label+' shutter horizontal slat',faceX+side*.36,o.cy-o.h*.36+slat*.2,o.z+shutterSide*(o.w/2+.16),.035,.035,.22,trim,false);
          }
          if(level===0&&(variant%2===0))addBox(label+' window flower trough',faceX+side*.43,o.cy-o.h/2-.24,o.z,.55,.22,o.w+.22,wood,false);
          if((level+variant+Math.round(o.z))%3===0)addBox(label+' warm lived-in window',fx+side*.07,o.cy,o.z,.025,o.h*.56,o.w*.58,warmGlass,false);
          if(level>0&&Math.abs(o.z-centerZ)<.25){
            addBox(label+' balcony slab',faceX+side*.75,bottom+.64,o.z,1.3,.15,2.1,stone,false);
            addBox(label+' balcony handrail',faceX+side*1.38,bottom+1.05,o.z,.07,.72,2.1,iron,false);
            for(let k=-2;k<=2;k++)addBox(label+' balcony baluster',faceX+side*1.38,bottom+1.05,o.z+k*.4,.045,.72,.045,iron,false);
          }
        }
        cursor=Math.max(cursor,right);
      }
      if(cursor<centerZ+length/2-.12)addBox(label+' facade end pier',faceX,bottom+floorH/2,(cursor+centerZ+length/2)/2,t,floorH,centerZ+length/2-cursor,material,true);
    }
    // Real building depth: rear shell, party walls, floor bands and pitched slate roof.
    addBox(label+' rear wall',backX,height/2,centerZ,.28,height,length,material,true);
    // Recessed rear-elevation windows replace the previous unbroken masonry slabs.
    for(const wy of [2.65,Math.min(height-1.0,5.35)])for(const offset of [-3.05,3.05]){
      addBox(label+' rear elevation recessed window',backX-side*.17,wy,centerZ+offset,.10,1.36,1.22,iron,false);
      addBox(label+' rear elevation rain glass',backX-side*.24,wy,centerZ+offset,.035,1.12,.98,glass,false);
      addBox(label+' rear elevation limestone sill',backX-side*.31,wy-.72,centerZ+offset,.28,.12,1.36,trim,false);
      rearElevationWindowCount++;
    }
    for(const end of [-1,1]){
      const sideWallZ=centerZ+end*(length/2);
      addBox(label+' side return',side*18.15,height/2,sideWallZ,10.6,height,.28,material,true);
      const faceZ=sideWallZ-end*.17;
      // Side elevations are visible from the user's approved ground-level views.
      // Give each end wall a real window rhythm instead of a single token opening
      // surrounded by a broad uninterrupted masonry plane.
      const sideWindowYs=[2.55,Math.min(height-1.05,5.35)].filter((wy,index)=>index===0||height>6.1);
      const sideWindowXs=[-3.05,0,3.05];
      for(let row=0;row<sideWindowYs.length;row++)for(let col=0;col<sideWindowXs.length;col++){
        const wx=side*18.15+sideWindowXs[col],wy=sideWindowYs[row];
        const lit=((variant+end+row*2+col*3)%5)===0;
        addBox(label+' side elevation recessed masonry reveal',wx,wy,faceZ,.10,1.52,1.42,trim,false);
        addBox(label+' side elevation deep window shadow',wx,wy,faceZ-end*.065,.045,1.34,1.24,iron,false);
        addBox(label+' side elevation rain glass',wx,wy,faceZ-end*.105,.035,1.13,1.03,lit?warmGlass:glass,false);
        addBox(label+' side elevation vertical mullion',wx,wy,faceZ-end*.14,.045,1.10,.045,bronze,false);
        addBox(label+' side elevation horizontal muntin',wx,wy+.08,faceZ-end*.14,.045,.045,1.03,bronze,false);
        addBox(label+' side elevation projecting limestone sill',wx,wy-.73,faceZ-end*.19,.30,.13,1.56,trim,false);
        addBox(label+' side elevation stone lintel',wx,wy+.78,faceZ-end*.16,.24,.12,1.48,trim,false);
        if((row+col+variant)%3===0){
          addBox(label+' side elevation shutter left',wx-.82,wy,faceZ-end*.11,.12,1.30,.22,wood,false);
          addBox(label+' side elevation shutter right',wx+.82,wy,faceZ-end*.11,.12,1.30,.22,wood,false);
        }
        sideElevationWindowCount++;
      }
      // A restrained service bay, wall lamp and utility hardware break up the
      // remaining end-wall mass without turning every elevation into a storefront.
      if(end===1){
        addBox(label+' side elevation basement service vent',side*18.15,.62,faceZ-end*.08,1.12,.34,.08,iron,false);
        for(let vent=0;vent<5;vent++)addBox(label+' side elevation vent louvre',side*18.15-.42+vent*.21,.62,faceZ-end*.13,.035,.24,.035,chrome,false);
        addBox(label+' side elevation wall lantern housing',side*18.15+4.55,2.35,faceZ-end*.18,.32,.58,.18,iron,false);
        addBox(label+' side elevation warm lantern glass',side*18.15+4.55,2.35,faceZ-end*.30,.20,.40,.035,lampGlow,false);
      }
      addBox(label+' corner pilaster',faceX+side*.18,height/2,centerZ+end*(length/2-.25),.5,height,.5,trim,false);
    }
    for(let y=2.82;y<height-.2;y+=2.82)addBox(label+' continuous stone floor stringcourse',faceX+side*.2,y,centerZ,.36,.13,length+.18,trim,false);
    addBox(label+' heavy cornice',faceX+side*.22,height-.15,centerZ,.52,.25,length+.6,trim,false);
    addBox(label+' rain gutter',side*18.0,height+.08,centerZ,.14,.16,length+.5,iron,false);
    // Flat/low-slope Detroit roofline with parapets, vents and roof access.
    addBox(label+' flat asphalt roof deck',side*18.15,height+.28,centerZ,10.9,.28,length+.55,roof,false);
    addBox(label+' low parapet front',faceX+side*5.25,height+.58,centerZ,.24,.62,length+.55,trim,false);
    addBox(label+' low parapet rear',backX-side*.25,height+.58,centerZ,.24,.62,length+.55,trim,false);
    for(const z of [centerZ-length*.3,centerZ+length*.3]){
      addBox(label+' low brick vent stack',side*18.1,height+.72,z,.5,.62,.5,brick,false);
      addBox(label+' vent cap',side*18.1,height+1.05,z,.68,.1,.68,iron,false);
    }
    // Rainwater downpipes, brackets and small facade service hardware.
    for(const z of [centerZ-length*.43,centerZ+length*.43]){
      addBox(label+' cast iron downpipe',faceX+side*.33,height*.48,z,.13,height*.9,.13,iron,false);
      for(let y=.8;y<height-1;y+=1.7)addBox(label+' downpipe bracket',faceX+side*.42,y,z,.22,.07,.18,bronze,false);
    }
    // Residential stoops, timber porches and balustrades replace repeated shopfronts.
    addBox(label+' shallow concrete stoop',faceX+side*.52,.16,centerZ-length*.25,.9,.22,1.9,concrete,false);
    addBox(label+' porch canopy',faceX+side*.72,2.55,centerZ-length*.25,1.55,.16,2.25,roof,false);
    for(const pz of [-.88,.88]){
      addBox(label+' porch square post',faceX+side*1.25,1.28,centerZ-length*.25+pz,.13,2.5,.13,trim,false);
      addBox(label+' porch post base',faceX+side*1.25,.22,centerZ-length*.25+pz,.25,.34,.25,stone,false);
    }
    addBox(label+' porch rail top',faceX+side*1.25,.9,centerZ-length*.25,.12,.1,1.85,trim,false);
    for(let rail=0;rail<7;rail++)addBox(label+' porch baluster',faceX+side*1.25,.66,centerZ-length*.25-.78+rail*.26,.055,.48,.055,iron,false);
  };
  const zBlocks=[-33,-16,16,33];
  for(const side of [-1,1])for(let i=0;i<zBlocks.length;i++){
    const height=[6.8,7.6,6.4,8.0][i];
    facade((side<0?'West':'East')+' Detroit brick duplex '+(i+1),side,zBlocks[i],12.2,height,[brick,clapboard,brick,plaster][(i+(side>0?1:0))%4],i);
  }
  // Keep the authored facade/opening system as the single street-frontage source.
  // Unverified imported facade overlays were visibly floating and intersecting the blockout shell;
  // do not place them until their local bounds, orientation and attachment anchors are validated.
  // Perpendicular market buildings frame the cross-street; each is built from thin walls and openings.
  const crossShop=(label,x,z,side,material)=>{
    const faceZ=z+side*5.35,backZ=z-side*5.35,t=.26;
    const h=6.6,len=12.8;
    addBox(label+' front wall pier A',x-4.8,h/2,faceZ,3.2,h,t,material,true);
    addBox(label+' front wall pier B',x+4.8,h/2,faceZ,3.2,h,t,material,true);
    addBox(label+' front wall upper header',x,6.02,faceZ,6.4,1.16,t,material,true);
    addBox(label+' rear wall',x,h/2,backZ,len,h,t,material,true);
    for(const wx of [-2.55,2.55]){
      addBox(label+' commercial rear recessed window',x+wx,4.55,backZ+side*.16,1.55,1.65,.10,iron,false);
      addBox(label+' commercial rear rain glass',x+wx,4.55,backZ+side*.23,1.28,1.35,.04,glass,false);
      addBox(label+' commercial rear limestone sill',x+wx,3.68,backZ+side*.30,1.78,.14,.32,trim,false);
      commercialRearWindowCount++;
    }
    for(const end of [-1,1])addBox(label+' side wall',x+end*6.4,h/2,z,.26,h,10.7,material,true);
    // Deep storefront glazing is split from the recessed entrance door.
    addBox(label+' deep shop display glass',x+.78,1.72,faceZ+side*.10,3.55,2.55,.055,glass,true);
    for(const xx of [-.72,.78,2.28])addBox(label+' shop display mullion',x+xx,1.72,faceZ+side*.17,.075,2.6,.09,iron,false);
    addBox(label+' shop display warm interior',x+.78,1.7,faceZ+side*.13,3.05,1.5,.025,warmGlass,false);
    addBox(label+' recessed shop entrance door',x-2.05,1.35,faceZ+side*.12,.92,2.35,.085,wood,false);
    for(const dx of [-.48,.48])addBox(label+' shop door jamb',x-2.05+dx,1.4,faceZ+side*.23,.13,2.55,.22,trim,false);
    addBox(label+' shop door transom',x-2.05,2.67,faceZ+side*.24,1.02,.28,.2,warmGlass,false);
    addBox(label+' shop door lower inset',x-2.05,1.05,faceZ+side*.19,.68,.78,.035,wood,false);
    cylinder(label+' shop brass pull',x-1.78,1.38,faceZ+side*.31,.055,.055,bronze,10);
    addBox(label+' carved stone storefront lintel',x,3.16,faceZ+side*.24,7.0,.24,.48,trim,false);
    addBox(label+' shop sign fascia',x,3.38,faceZ+side*.22,6.2,.46,.16,iron,false);
    addBox(label+' shop sign warm lettering panel',x,3.38,faceZ+side*.32,4.9,.22,.025,bronze,false);
    // Upper-floor openings have separate reveals, sills and glazing instead of a blank wall.
    for(const wx of [-1.72,1.72]){
      addBox(label+' upper window recessed shadow',x+wx,4.55,faceZ+side*.10,1.58,1.62,.10,iron,false);
      addBox(label+' upper window rain glass',x+wx,4.55,faceZ+side*.18,1.28,1.30,.045,glass,false);
      addBox(label+' upper window vertical mullion',x+wx,4.55,faceZ+side*.24,.055,1.28,.06,bronze,false);
      addBox(label+' upper window horizontal mullion',x+wx,4.55,faceZ+side*.24,1.28,.055,.06,bronze,false);
      addBox(label+' upper window projecting sill',x+wx,3.68,faceZ+side*.25,1.78,.14,.34,trim,false);
      addBox(label+' upper window stone head',x+wx,5.42,faceZ+side*.2,1.72,.13,.26,trim,false);
    }
    for(const end of [-1,1])for(const zz of [-2.7,2.7]){
      addBox(label+' side elevation recessed window',x+end*6.56,3.75,z+zz,.10,1.35,1.62,iron,false);
      addBox(label+' side elevation glazing',x+end*6.62,3.75,z+zz,.045,1.12,1.38,glass,false);
      addBox(label+' side elevation stone sill',x+end*6.69,3.0,z+zz,.28,.13,1.8,trim,false);
      addBox(label+' side elevation lintel',x+end*6.67,4.5,z+zz,.24,.12,1.76,trim,false);
    }
    addBox(label+' roof parapet',x,h+.15,z,len,.35,11.4,trim,false);
    addBox(label+' stepped roof cornice',x,h-.12,faceZ+side*.18,len+.5,.28,.42,trim,false);
    for(const xx of [-3.8,0,3.8]){
      addBox(label+' rooftop service plinth',x+xx,h+.48,z,.92,.62,.78,concrete,false);
      addBox(label+' rooftop HVAC housing',x+xx,h+.92,z,.68,.28,.56,iron,false);
      for(let vent=0;vent<4;vent++)addBox(label+' rooftop HVAC grille',x+xx,h+.93,z-.2+vent*.13,.48,.025,.025,trim,false);
    }
    for(const xx of [-4.7,4.7])addBox(label+' corner pilaster',x+xx,3.2,faceZ+side*.18,.36,6.4,.36,trim,false);
  };
  crossShop('WG2 north market hall',-32,-10.7,-1,brick);
  crossShop('WG2 north arcade hall',32,-10.7,-1,stone);
  crossShop('WG2 south market hall',-32,10.7,1,stone);
  crossShop('WG2 south workshop hall',32,10.7,1,brick);

  // Cut-stone arch portals: voussoirs and a continuous intrados, with a clear passage below.
  let archPortalCount=0;
  const archPortal=(label,cx,z,width=6.2,spring=3.0,rise=2.65)=>{
    archPortalCount++;
    for(const side of [-1,1]){
      addBox(label+' square pier',cx+side*width/2,spring/2,z,.72,spring,.78,stone,true);
      for(let course=0;course<3;course++)addBox(label+' pier stone course',cx+side*width/2,.45+course*.82,z+side*.405,.78,.06,.035,trim,false);
    }
    const path=[];
    for(let i=0;i<=24;i++){
      const a=Math.PI-i*Math.PI/24;
      path.push([cx+Math.cos(a)*width/2,spring+Math.sin(a)*rise,z]);
    }
    tube(label+' continuous curved stone intrados',path,.24,trim);
    for(let i=0;i<13;i++){
      const a=Math.PI*(i+.5)/13;
      const x=cx+Math.cos(a)*width/2,y=spring+Math.sin(a)*rise;
      const block=addBox(label+' radial voussoir',x,y,z,.78,.36,.86,stone,false);
      block.rotation.z=Math.PI/2-a;
    }
    addBox(label+' keystone',cx,spring+rise+.08,z,.92,.52,.9,trim,false);
  };
  // Brick service-alley gateways: restrained industrial masonry arches, not decorative medieval gates.
  archPortal('Detroit west service-alley stone arch',-31.2,0,4.35,2.75,1.62);
  archPortal('Detroit east service-alley stone arch',31.2,0,4.35,2.75,1.62);

  // West Village residential district additions: rear service alleys, detached garages,
  // small front yards, picket fences, utility poles and limited corner retail.
  for(const side of [-1,1]){
    addGround('Detroit rear service alley pavement '+side,side*31.2,0,4.6,82,asphalt,.026);
    for(let z=-39;z<=39;z+=4.1){
      addBox('Detroit alley concrete patch '+side,.0+side*31.2,.045,z,3.9,.025,2.8,concrete,false,false);
      addBox('Detroit alley drain channel '+side,side*28.85,.065,z,.16,.04,1.7,iron,false,false);
    }
    for(const z of WG2_GARAGE_Z_POSITIONS){
      const gx=side*36.0;
      addBox('Detroit detached garage masonry shell '+side+' '+z,gx,1.55,z,5.4,3.1,5.2,brick,true);
      addBox('Detroit garage flat roof '+side+' '+z,gx,3.16,z,5.7,.22,roof,false);
      addBox('Detroit sectional garage door '+side+' '+z,gx-side*2.73,1.25,z,.08,2.25,2.9,wood,false);
      for(let k=0;k<5;k++)addBox('Detroit garage door horizontal seam',gx-side*2.79,.42+k*.38,z,.035,.035,2.82,iron,false);
      addBox('Detroit garage lintel',gx-side*2.82,2.48,z,.18,.18,3.2,trim,false);
      addBox('Detroit garage wall lamp',gx-side*2.86,2.1,z-1.9,.08,.28,.2,lampGlow,false);
    }
    for(const z of [-29,-12,12,29]){
      for(let k=0;k<9;k++){
        const zz=z-3.2+k*.8;
        addBox('Detroit weathered picket fence',side*25.9,.72,zz,.09,1.35,.055,wood,false);
      }
      for(const y of [.3,1.05])addBox('Detroit fence rail',side*25.9,y,z,.12,.11,7.1,wood,false);
      addBox('Detroit yard gate',side*25.9,.78,z,.12,1.25,1.1,porchPaint,false);
    }
    for(const z of [-38,-8,22,40]){
      const poleX=side*43;
      // The desktop transformer GLB is ~43k indices per pole. Mobile uses the
      // detailed procedural crossarm/transformer assembly below, merged into spatial batches.
      const importedPole=!mobile?importedModels.place('transformer_utility_pole',{name:'WG2 imported wooden utility pole with transformer '+side+' '+z,x:poleX,y:0,z,rotationY:0,targetHeight:10.2}):null;
      if(importedPole){importedPoleCount++;continue;}
      cylinder('Detroit tapered creosote utility pole',poleX,5.1,z,.34,10.2,wood,14);
      cylinder('Detroit pole ground shoe',poleX,.28,z,.43,.56,iron,12);
      addBox('Detroit primary utility crossarm',poleX,9.15,z,.2,.18,2.15,wood,false);
      addBox('Detroit secondary utility crossarm',poleX,8.18,z,.16,.15,1.55,wood,false);
      for(const armY of [9.15,8.18]){
        for(const dz of [-.82,0,.82])cylinder('Detroit glazed porcelain insulator',poleX,armY+.2,z+dz,.14,.34,trim,10);
        for(const dz of [-.92,.92])addBox('Detroit crossarm diagonal brace',poleX,armY-.18,z+dz*.55,.09,.48,.09,iron,false);
      }
      cylinder('Detroit pole transformer canister',poleX-side*.42,7.38,z,.58,1.18,iron,16).rotation.z=Math.PI/2;
      cylinder('Detroit transformer end cap',poleX-side*.82,7.38,z,.62,.12,bronze,16).rotation.z=Math.PI/2;
      for(const bandY of [6.82,7.9,9.48])addBox('Detroit galvanized pole strap',poleX,bandY,z,.39,.075,.39,iron,false);
      for(const dz of [-.38,.38])addBox('Detroit transformer mounting bracket',poleX-side*.28,7.38,z+dz,.58,.09,.1,iron,false);
      for(let peg=0;peg<5;peg++)addBox('Detroit pole climbing step',poleX+side*.22,1.1+peg*.48,z,.42,.055,.07,iron,false);
      tube('Detroit transformer service drop',[[poleX-side*.72,7.8,z],[poleX-side*1.1,7.0,z+1.1],[poleX-side*1.4,6.65,z+1.8]],.022,iron);
    }
    for(let z=-38;z<40;z+=30)tube('Detroit sagging overhead power line',[[side*43,9.38,z],[side*43,8.65,z+15],[side*43,9.38,z+30]],.018,iron);
  }
  for(const [x,z,material] of [[-32,-10.7,brick],[32,-10.7,stone],[-32,10.7,stone],[32,10.7,brick]]){
    addBox('Detroit corner store steel awning',x,3.0,z,7.2,.13,1.25,iron,false);
    for(let k=-3;k<=3;k++)addBox('Detroit corner store awning support',x+k*.95,2.38,z,.055,1.15,.055,iron,false);
    addBox('Detroit corner store neon sign backing',x,4.15,z,4.2,.58,.13,iron,false);
    addBox('Detroit corner store muted sign glow',x,4.15,z+.01,3.9,.34,.025,cyanGlass,false);
  }


  // Iron balconies, utility cables, rain awnings, service ladders and shop furniture.
  for(const side of [-1,1])for(const z of [-33,-16,16,33]){
    const face=side*12.95;
    tube('WG2 overhead bundled street cable',[[face,7.1,z-5],[side*18,6.7,z],[side*23.2,7.1,z+5]],.025,iron);
    for(const zz of [z-4.8,z+4.8]){
      addBox('WG2 porcelain cable insulator',face+side*.22,7.05,zz,.22,.16,.18,trim,false);
      addBox('WG2 wall junction box',face+side*.28,6.65,zz,.32,.42,.22,iron,false);
    }
    addBox('WG2 wall mounted AC condenser',face+side*.48,5.55,z+3.8,.95,.68,.62,concrete,false);
    cylinder('WG2 condenser fan',face+side*.82,5.55,z+3.8,.42,.04,iron,18).rotation.z=Math.PI/2;
    for(let fin=0;fin<5;fin++)addBox('WG2 condenser grille',face+side*.85,5.55,z+3.8+(fin-2)*.13,.025,.48,.025,trim,false);
    // Fire escape ladder: two rails and regularly spaced rungs.
    for(const dz of [-.34,.34])addBox('WG2 fire escape ladder rail',face+side*.42,3.45,z+dz,.07,4.6,.07,iron,false);
    for(let rung=0;rung<12;rung++)addBox('WG2 fire escape ladder rung',face+side*.42,1.35+rung*.38,z,.09,.045,.72,iron,false);
  }

  // Street lanterns are sculpted from bases, tapered shafts, collars and four glass panes.
  const lantern=(x,z,wallMount=false,side=1)=>{
    const baseY=wallMount?3.3:.24;
    if(wallMount){
      tube('WG2 forged wall-lantern swan neck',[[x,baseY,z],[x+side*.18,baseY+.16,z],[x+side*.3,baseY+.38,z],[x+side*.3,baseY+.52,z]],.045,iron);
      addBox('WG2 wall lantern bronze housing',x+side*.3,baseY+.72,z,.42,.52,.42,bronze,false);
      const wallGlass=B.MeshBuilder.CreateCylinder('WG2 wall lantern hexagonal glass',{diameterTop:.27,diameterBottom:.34,height:.36,tessellation:6},scene);
      wallGlass.position.set(x+side*.3,baseY+.72,z);wallGlass.material=lampGlow;wallGlass.isPickable=false;staticMeshes.push(wallGlass);
      addBox('WG2 wall lantern cap',x+side*.3,baseY+1.0,z,.56,.12,.56,iron,false);
      addBox('WG2 wall lantern lower rim',x+side*.3,baseY+.48,z,.46,.07,.46,bronze,false);
      if(!mobile){const light=new B.PointLight('WG2 wall lantern warm light',new B.Vector3(x+side*.42,baseY+.72,z),scene);light.diffuse=new C(1,.56,.31);light.intensity=.22;light.range=7;}
      return;
    }
    // Desktop keeps the detailed GLB. Mobile uses the authored low-poly lantern
    // below; the GLB contains ~90k indices per instance and is not mobile-safe.
    if(!mobile){
      const lampId=importedModels.has('street_lamp_02') && Math.abs(Math.round(z))%3===0 ? 'street_lamp_02' : 'street_lamp_01';
      const model=importedModels.place(lampId,{name:'WG2 imported Poly Haven street lamp '+z,x,y:0,z,rotationY:x<0?-Math.PI/2:Math.PI/2,targetHeight:5.9});
      if(model){importedLampCount++;const light=new B.PointLight('WG2 imported lamp warm pool',new B.Vector3(x,5.1,z),scene);light.diffuse=new C(1,.58,.34);light.intensity=.32;light.range=11;return;}
    }
    cylinder('WG2 cast iron lamp foot',x,.34,z,.42,.58,iron);
    cylinder('WG2 tapered lamp post',x,2.72,z,.17,4.75,iron,10);
    cylinder('WG2 lamp base collar',x,.78,z,.28,.16,bronze);
    cylinder('WG2 lamp shaft collar',x,4.95,z,.29,.14,bronze);
    tube('WG2 curved lantern swan neck',[[x,4.92,z],[x,5.22,z],[x+.18,5.48,z],[x+.42,5.48,z]],.055,iron);
    const globe=B.MeshBuilder.CreateCylinder('WG2 six-sided lantern glass globe',{diameterTop:.31,diameterBottom:.4,height:.42,tessellation:6},scene);
    globe.position.set(x+.42,5.34,z);globe.material=lampGlow;globe.isPickable=false;staticMeshes.push(globe);
    for(let frame=0;frame<6;frame++){
      const a=frame*Math.PI/3,px=x+.42+Math.cos(a)*.205,pz=z+Math.sin(a)*.205;
      tube('WG2 lantern forged vertical frame',[[px,5.12,pz],[px,5.56,pz]],.018,iron);
    }
    const cap=B.MeshBuilder.CreateCylinder('WG2 cast iron lamp cap',{diameterTop:.08,diameterBottom:.72,height:.22,tessellation:8},scene);
    cap.position.set(x+.42,5.66,z);cap.material=iron;cap.isPickable=false;staticMeshes.push(cap);
    cylinder('WG2 lantern lower collar',x+.42,5.1,z,.48,.08,bronze,6);
    cylinder('WG2 lantern finial',x+.42,5.82,z,.12,.18,bronze,8);
    if(!mobile && (Math.abs(x)<12 || Math.abs(z)<18)){
      const light=new B.PointLight('WG2 warm sodium lantern',new B.Vector3(x+.42,5.32,z),scene);
      light.diffuse=new C(1,.62,.36);light.intensity=.38;light.range=12;
    }
  };
  for(const z of [-36,-25,-12,12,25,36])for(const side of [-1,1])lantern(side*6.95,z);
  for(const side of [-1,1])for(const z of [-31,-16,16,31])lantern(side*12.55,z,true,side);

  // Detroit sidewalk deployment forecourts: raised paving, covered entrance,
  // brick planter screens and warm light provide visible context around every slot.
  for(const [team,side,z] of [['CT',-1,37],['T',1,-37]]){
    addGround('Detroit '+team+' covered deployment forecourt',side*10.35,z,4.45,7.1,cobble,.068);
    addBox('Detroit '+team+' forecourt canopy roof',side*10.35,4.15,z,4.9,.18,7.45,roof,false);
    addBox('Detroit '+team+' forecourt canopy fascia',side*10.35,3.92,z+side*3.58,4.9,.28,.18,iron,false);
    for(const sx of [8.15,12.55])for(const sz of [z-3.05,z+3.05]){
      addBox('Detroit '+team+' canopy support post',side*sx,2.05,sz,.16,4,.16,iron,false);
      addBox('Detroit '+team+' canopy post stone foot',side*sx,.18,sz,.38,.32,.38,stone,false);
    }
    for(const sz of [z-3.1,z+3.1]){
      addBox('Detroit '+team+' brick planter screen',side*8.15,.42,sz,.72,.84,1.25,brick,false);
      addBox('Detroit '+team+' rain-wet planter cap',side*8.15,.88,sz,.84,.1,1.36,trim,false);
    }
    addBox('Detroit '+team+' entrance service sign',side*12.15,2.85,z,.08,.58,1.65,iron,false);
    addBox('Detroit '+team+' warm entrance light',side*12.25,3.55,z,.18,.22,.38,lampGlow,false);
    cylinder('Detroit '+team+' forecourt bollard',side*8.35,.46,z,.24,.92,iron,10);
  }

  // Parked vehicles use rounded shells, sloped glazing, wheel arches and separate trim.
  const car=(label,x,z,rotation,color)=>{
    const root=new B.TransformNode(label,scene);root.position.set(x,0,z);root.rotation.y=rotation;
    const paint=makeMat(label+' deep enamel',color,.25,.48,{coat:.62});
    const part=(n,px,py,pz,w,h,d,m,rx=0,ry=0,rz=0)=>{
      const q=B.MeshBuilder.CreateBox(n,{width:w,height:h,depth:d},scene);q.parent=root;q.position.set(px,py,pz);q.rotation.set(rx,ry,rz);q.material=m;q.isPickable=false;q.receiveShadows=true;return q;
    };
    const shell=B.MeshBuilder.CreateCapsule(label+' smooth rounded body shell',{height:4.1,radius:.91,tessellation:32,subdivisions:10},scene);
    shell.parent=root;shell.rotation.x=Math.PI/2;shell.scaling.set(1.02,1,.48);shell.position.set(0,.68,0);shell.material=paint;shell.isPickable=false;shell.receiveShadows=true;
    const cabin=B.MeshBuilder.CreateCapsule(label+' rounded roof cabin',{height:2.25,radius:.68,tessellation:28,subdivisions:8},scene);
    cabin.parent=root;cabin.rotation.x=Math.PI/2;cabin.scaling.set(.98,1,.38);cabin.position.set(0,1.32,.08);cabin.material=paint;cabin.isPickable=false;cabin.receiveShadows=true;
    part(label+' front windscreen',0,1.36,-.92,1.42,.48,.035,glass,-.42);
    part(label+' rear windscreen',0,1.36,1.08,1.4,.45,.035,glass,.42);
    part(label+' roof glazing',0,1.73,.08,1.05,.025,1.15,glass);
    for(const side of [-1,1]){
      part(label+' front side window',side*.79,1.36,-.38,.035,.44,.78,glass,0,0,side*.08);
      part(label+' rear side window',side*.79,1.36,.53,.035,.42,.72,glass,0,0,-side*.08);
      part(label+' A pillar',side*.79,1.47,-.86,.085,.68,.09,chrome,-.38);
      part(label+' B pillar',side*.79,1.43,.1,.085,.65,.09,iron);
      part(label+' C pillar',side*.79,1.47,.94,.085,.66,.09,chrome,.36);
      part(label+' chrome door strip',side*.96,.72,0,.025,.045,2.35,chrome);
      part(label+' door handle',side*.98,1.02,.3,.045,.06,.28,chrome);
      part(label+' side mirror stem',side*.94,1.55,-.92,.12,.09,.16,iron);
      part(label+' side mirror',side*1.0,1.6,-.94,.17,.12,.24,chrome);
      for(const zz of [-1.34,1.34]){
        const tire=B.MeshBuilder.CreateTorus(label+' rounded tire',{diameter:.74,thickness:.15,tessellation:32},scene);
        tire.parent=root;tire.rotation.z=Math.PI/2;tire.position.set(side*.88,.39,zz);tire.material=rubber;tire.isPickable=false;tire.receiveShadows=true;
        const hub=B.MeshBuilder.CreateCylinder(label+' machined wheel hub',{diameter:.38,height:.12,tessellation:28},scene);
        hub.parent=root;hub.rotation.z=Math.PI/2;hub.position.set(side*.99,.39,zz);hub.material=chrome;hub.isPickable=false;
        const hubCap=B.MeshBuilder.CreateCylinder(label+' dark wheel centre cap',{diameter:.13,height:.13,tessellation:20},scene);
        hubCap.parent=root;hubCap.rotation.z=Math.PI/2;hubCap.position.set(side*1.06,.39,zz);hubCap.material=iron;hubCap.isPickable=false;
      }
      part(label+' headlamp glass',side*.62,.84,-1.98,.34,.17,.045,lampGlow);
      part(label+' tail lamp glass',side*.62,.84,1.98,.32,.2,.045,warmGlass);
      for(const wheelZ of [-1.34,1.34]){
        const arch=[];
        for(let i=0;i<=12;i++){const a=Math.PI*i/12;arch.push([x+side*.98,.39+.405*Math.sin(a),z+wheelZ+.405*Math.cos(a)]);}
        tube(label+' formed metal wheel arch',arch,.038,iron);
      }
    }
    part(label+' sculpted front bumper',0,.42,-2.08,1.82,.16,.16,chrome);
    part(label+' rear bumper',0,.42,2.08,1.82,.16,.16,chrome);
    part(label+' front grille',0,.78,-2.02,.78,.25,.035,iron);
    for(let slat=0;slat<5;slat++)part(label+' grille horizontal slat',0,.69+slat*.045,-2.045,.72,.018,.02,chrome);
    part(label+' lower air intake',0,.48,-2.1,1.05,.09,.035,iron);
    part(label+' rear exhaust',.48,.31,2.13,.12,.08,.22,chrome);
    part(label+' sculpted bonnet',0,.79,-1.55,1.28,.12,.78,paint,-.035);
    part(label+' boot lid',0,.91,1.55,1.26,.10,.66,paint,.025);
    part(label+' front number plate',0,.63,-2.13,.42,.14,.018,trim);
    part(label+' rear number plate',0,.63,2.13,.42,.14,.018,trim);
    part(label+' lower front valance',0,.31,-2.03,1.46,.12,.12,iron);
    part(label+' rear diffuser',0,.29,2.03,1.18,.1,.12,iron);
    for(const side of [-1,1]){
      part(label+' front door shut line',side*.91,.83,-.2,.012,.48,1.0,iron);
      part(label+' rear door shut line',side*.91,.83,.76,.012,.46,.68,iron);
      part(label+' side indicator',side*.985,.91,-1.02,.025,.09,.14,lampGlow);
      part(label+' front mud flap',side*.88,.32,-1.48,.035,.32,.22,rubber);
      part(label+' rear mud flap',side*.88,.32,1.48,.035,.32,.22,rubber);
    }
    for(let wiper=0;wiper<2;wiper++){
      const z=-.94+wiper*.28;
      part(label+' windscreen wiper arm',-.35+wiper*.48,1.12,z,.018,.025,.72,iron,.18);
      part(label+' windscreen wiper blade',-.35+wiper*.48,1.15,z,.025,.018,.72,rubber,.18);
    }
    for(let slat=0;slat<3;slat++)part(label+' rear defroster line',0,1.42,1.095,.012,.012,.95,iron);
    const bounds={name:label+' collision hull',minX:x-1.12,maxX:x+1.12,minY:0,maxY:1.9,minZ:z-2.3,maxZ:z+2.3};
    colliders.push(bounds);
    if(!mobile&&shadowGen)for(const mesh of root.getChildMeshes())shadowGen.addShadowCaster(mesh);
  };
  // Park vehicles in recessed curb bays, not in the middle of the combat lane.
  const importedSedan=importedModels.place('family_sedan',{name:'WG2 imported Tevy Family Sedan',x:-10.35,y:0,z:-27,rotationY:0,targetSpan:4.85});
  if(importedSedan)importedCarCount++;
  else car('WG2 parked dark teal saloon',-10.35,-27,-.04,'#29414a');
  const importedEstate=importedModels.place('estate_car',{name:'WG2 imported Tevy Family Estate Car',x:10.35,y:0,z:24,rotationY:Math.PI,targetSpan:4.7});
  if(importedEstate)importedCarCount++;
  else car('WG2 parked graphite estate',10.35,24,Math.PI+.03,'#3a3d42');

  // Slatted park benches with separate timber boards and cast-iron side frames.
  for(const [x,z] of [[-9.1,-19],[9.1,18]]){
    // The imported modular seating asset reads flattened at the user's mobile view scale.
    // Use the authored slatted bench on mobile; keep the imported asset for desktop only.
    const importedBench=!mobile?importedModels.place('modular_street_seating',{name:'WG2 imported Poly Haven street bench '+z,x,y:0,z,rotationY:x<0?Math.PI/2:-Math.PI/2,targetSpan:1.95}):null;
    if(importedBench){importedBenchCount++;continue;}
    proceduralBenchCount++;
    const roundedTimber=(name,y,zz,radius)=>{const q=B.MeshBuilder.CreateCapsule(name,{height:1.88,radius,tessellation:10,subdivisions:3},scene);q.position.set(x,y,zz);q.rotation.z=Math.PI/2;q.material=wood;q.isPickable=false;q.receiveShadows=!mobile;staticMeshes.push(q);return q;};
    for(let slat=0;slat<5;slat++)roundedTimber('WG2 rounded timber bench seat slat',.53,z-.23+slat*.115,.042);
    for(let slat=0;slat<3;slat++)roundedTimber('WG2 rounded timber bench back slat',.78+slat*.22,z+.27,.045);
    for(const dx of [-.69,.69]){
      cylinder('WG2 cast bench leg',x+dx,.29,z,.12,.52,iron,10);
      addBox('WG2 curved bench side bracket',x+dx,.62,z+.18,.09,.62,.09,bronze,false);
      addBox('WG2 bench arm rest',x+dx,.88,z+.04,.14,.09,.52,iron,false);
    }
    for(let foot=-1;foot<=1;foot+=2)addBox('WG2 bench foot plate',x+foot*.69,.055,z,.36,.08,.68,iron,false);
  }
  for(const [x,z] of [[-9.4,-33],[9.4,32],[-9.2,8],[9.2,-7]]){
    cylinder('WG2 stone bollard',x,.47,z,.36,.94,stone,10);
    addBox('WG2 bollard bronze cap',x,.96,z,.42,.1,.42,bronze,false);
    const importedBin=importedModels.place('waste_bin',{name:'WG2 imported Tevy public waste bin '+x+' '+z,x,y:0,z:z+1.3,rotationY:x<0?0:Math.PI,targetHeight:1.24});
    if(importedBin)importedWasteBinCount++;
    else{
      addBox('WG2 street waste bin',x,.62,z+1.3,.72,1.24,.72,iron,false);
      addBox('WG2 bin rain lid',x,1.27,z+1.3,.82,.12,.82,trim,false);
    }
  }
  for(const [x,z] of [[-24,-24],[24,25]]){
    addBox('WG2 utility cabinet',x,.86,z,1.25,1.72,.78,concrete,false);
    addBox('WG2 utility cabinet door',x,.86,z+.405,.92,1.42,.035,iron,false);
    for(let k=0;k<5;k++)addBox('WG2 cabinet vent',x,.42+k*.18,z+.43,.48,.035,.02,trim,false);
  }

  // Real standing water: dark blue albedo, directional rain streaks and a subtle normal map.
  const waterTex=new B.DynamicTexture('WG2 real water ripple albedo',{width:512,height:512},scene,false,B.Texture.TRILINEAR_SAMPLINGMODE);
  const waterCtx=waterTex.getContext(),waterGrad=waterCtx.createLinearGradient(0,0,512,512);
  waterGrad.addColorStop(0,'#536f80');waterGrad.addColorStop(.5,'#849eac');waterGrad.addColorStop(1,'#4b687a');
  waterCtx.fillStyle=waterGrad;waterCtx.fillRect(0,0,512,512);
  let waterSeed=71731;const waterRand=()=>((waterSeed=(waterSeed*1664525+1013904223)>>>0)/4294967296);
  for(let i=0;i<1100;i++){
    const x=waterRand()*512,y=waterRand()*512,len=5+waterRand()*62;
    waterCtx.strokeStyle='rgba(177,207,220,'+(.025+waterRand()*.11)+')';waterCtx.lineWidth=.35+waterRand()*1.2;
    waterCtx.beginPath();waterCtx.moveTo(x,y);waterCtx.quadraticCurveTo(x+len*.45,y-1-waterRand()*3,x+len,y+waterRand()*2);waterCtx.stroke();
  }
  for(let i=0;i<1800;i++){const x=waterRand()*512,y=waterRand()*512;waterCtx.fillStyle='rgba(5,15,24,'+(.025+waterRand()*.08)+')';waterCtx.fillRect(x,y,1+waterRand()*2,1+waterRand()*2);}
  waterTex.update(false);waterTex.wrapU=waterTex.wrapV=B.Texture.WRAP_ADDRESSMODE;waterTex.anisotropicFilteringLevel=mobile?2:8;
  const waterNormal=new B.DynamicTexture('WG2 water micro-ripple normal',{width:256,height:256},scene,false,B.Texture.TRILINEAR_SAMPLINGMODE);
  const normalCtx=waterNormal.getContext(),normalData=normalCtx.createImageData(256,256);
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const i=(y*256+x)*4,nx=Math.sin(x*.16+Math.sin(y*.052)*1.9)*.17+Math.sin((x+y)*.047)*.045,ny=Math.cos(y*.145+Math.sin(x*.061)*1.6)*.15+Math.cos((x-y)*.039)*.04;
    normalData.data[i]=Math.round(128+nx*127);normalData.data[i+1]=Math.round(128+ny*127);normalData.data[i+2]=252;normalData.data[i+3]=255;
  }
  normalCtx.putImageData(normalData,0,0);waterNormal.update(false);waterNormal.wrapU=waterNormal.wrapV=B.Texture.WRAP_ADDRESSMODE;waterNormal.gammaSpace=false;
  puddleMat.albedoTexture=waterTex;puddleMat.bumpTexture=waterNormal;puddleMat.bumpTexture.level=mobile?.42:.58;
  // Irregular puddles are shallow water meshes with a broken natural shoreline, not decals.
  const puddleSites=[[-4.8,-36,3.1,1.0],[4.2,-29,2.2,.78],[-3.5,-17,3.4,1.05],[4.4,-8,2.4,.82],[-4.5,5,3.0,1.0],[4.5,15,2.6,.86],[-3.8,28,3.4,1.05],[4.2,37,2.2,.78],[-17,-4,2.5,.85],[18,7,2.8,.9]];

  // The panorama remains visible beyond the map. Four overlapping invisible
  // collision slabs seal the playable rectangle, including all four corners.
  const boundaryMinY=-.5,boundaryMaxY=12,wallT=.9;
  addBoundaryCollider('Invisible city boundary west',-54.25-wallT/2,-54.25+wallT/2,boundaryMinY,boundaryMaxY,-47.6,47.6);
  addBoundaryCollider('Invisible city boundary east',54.25-wallT/2,54.25+wallT/2,boundaryMinY,boundaryMaxY,-47.6,47.6);
  addBoundaryCollider('Invisible city boundary north',-55,55,boundaryMinY,boundaryMaxY,-46.25-wallT/2,-46.25+wallT/2);
  addBoundaryCollider('Invisible city boundary south',-55,55,boundaryMinY,boundaryMaxY,46.25-wallT/2,46.25+wallT/2);

  // Detroit street trees prefer imported European Beech and Aspen GLBs; crossed leaf cards remain only as a load-failure fallback.
  const leafTexture=new B.DynamicTexture('WG2 individual rain-wet leaf atlas',{width:256,height:256},scene,false);
  const leafCtx=leafTexture.getContext();leafCtx.clearRect(0,0,256,256);
  let leafSeed=58127;const leafRand=()=>((leafSeed=(leafSeed*1664525+1013904223)>>>0)/4294967296);
  for(let i=0;i<330;i++){
    const x=leafRand()*256,y=leafRand()*256,len=3+leafRand()*9,w=1.2+leafRand()*3.1;
    const hue=leafRand()>.52? 'rgba(82,111,78,.96)':'rgba(42,76,62,.96)';
    leafCtx.save();leafCtx.translate(x,y);leafCtx.rotate((leafRand()-.5)*Math.PI);
    leafCtx.fillStyle=hue;leafCtx.beginPath();leafCtx.ellipse(0,0,len/2,w/2,0,0,Math.PI*2);leafCtx.fill();
    leafCtx.strokeStyle='rgba(177,188,132,.48)';leafCtx.lineWidth=.55;leafCtx.beginPath();leafCtx.moveTo(-len*.38,0);leafCtx.lineTo(len*.38,0);leafCtx.stroke();leafCtx.restore();
  }
  leafTexture.update(false);leafTexture.hasAlpha=true;leafTexture.wrapU=leafTexture.wrapV=B.Texture.CLAMP_ADDRESSMODE;
  const makeLeafMaterial=(name,tint)=>{
    const material=new B.StandardMaterial(name,scene);material.diffuseTexture=leafTexture;
    material.diffuseColor=C.FromHexString(tint);material.useAlphaFromDiffuseTexture=true;
    material.transparencyMode=B.Material.MATERIAL_ALPHATEST;material.alphaCutOff=.36;
    material.backFaceCulling=false;material.specularColor=new C(.07,.09,.07);material.specularPower=20;
    return material;
  };
  const leafMaterials=[
    makeLeafMaterial('WG2 Detroit wet foliage deep shadow','#71816c'),
    makeLeafMaterial('WG2 Detroit wet foliage mid canopy','#a1aa83'),
    makeLeafMaterial('WG2 Detroit wet foliage rain highlights','#c0bd91')
  ];
  const treeSites=[[-47,-34,.9],[47,-33,1.05],[-47,34,1.0],[47,35,.88],[-35,-42,.78],[35,-42,.84],[-35,42,.82],[35,42,.76]];
  for(let treeIndex=0;treeIndex<treeSites.length;treeIndex++){
    const [x,z,s]=treeSites[treeIndex];
    if(!mobile||treeIndex<4){
      const treeId=treeIndex%2===0?'european_beech':'aspen';
      const tree=importedModels.place(treeId,{name:'WG2 imported Tevy mature Detroit street tree '+treeId+' '+treeIndex,x,y:0,z,rotationY:(treeIndex%4)*Math.PI/2,targetHeight:6.4*s});
      if(tree){importedTreeCount++;continue;}
    }
    const trunk=B.MeshBuilder.CreateCylinder('WG2 tapered rain-dark tree trunk',{height:4.15*s,diameterTop:.11*s,diameterBottom:.42*s,tessellation:14},scene);
    trunk.position.set(x,2.075*s,z);trunk.material=bark;trunk.isPickable=false;staticMeshes.push(trunk);
    const branches=[
      [[x,1.8*s,z],[x-.48*s,2.7*s,z+.12*s],[x-.92*s,3.55*s,z+.28*s]],
      [[x,2.0*s,z],[x+.52*s,2.85*s,z-.18*s],[x+.98*s,3.72*s,z-.32*s]],
      [[x,2.15*s,z],[x+.08*s,3.15*s,z+.62*s],[x-.1*s,4.0*s,z+.92*s]],
      [[x,2.1*s,z],[x-.12*s,3.0*s,z-.62*s],[x+.1*s,3.9*s,z-.98*s]],
      [[x,2.55*s,z],[x-.28*s,3.45*s,z+.15*s],[x-.38*s,4.2*s,z+.38*s]]
    ];
    for(const path of branches)tube('WG2 natural forked tree limb',path,.052*s,bark);
    const crowns=[
      [0,3.55,0,1.35,1.0,1.05],[-.72,3.28,.28,1.02,.92,.82],[.74,3.35,-.24,1.08,1.0,.88],
      [-.28,4.18,.62,.92,.9,.84],[.46,4.12,-.62,.98,.9,.82],[-1.0,3.82,-.42,.8,.82,.72],
      [.98,3.78,.42,.82,.86,.76],[0,4.62,.02,.82,.78,.78]
    ];
    const count=mobile?6:crowns.length;
    for(let cluster=0;cluster<count;cluster++){
      const [dx,dy,dz,w,h,depth]=crowns[cluster];
      const cx=x+dx*s,cy=dy*s,cz=z+dz*s;
      for(let card=0;card<3;card++){
        const plane=B.MeshBuilder.CreatePlane('WG2 Detroit cutout foliage leaf card',{size:1,sideOrientation:B.Mesh.DOUBLESIDE},scene);
        plane.position.set(cx+(leafRand()-.5)*.22*s,cy+(leafRand()-.5)*.2*s,cz+(leafRand()-.5)*.22*s);
        plane.rotation.set((leafRand()-.5)*.35,card*Math.PI/3+leafRand()*.22,(leafRand()-.5)*.3);
        plane.scaling.set(w*s*(.88+leafRand()*.22),h*s*(.88+leafRand()*.2),1);
        plane.material=leafMaterials[(cluster+treeIndex+card)%leafMaterials.length];
        plane.isPickable=false;plane.receiveShadows=!mobile;staticMeshes.push(plane);
      }
    }
  }

  // Reflective road and puddles share a planar pass on desktop. Mobile uses
  // the animated normal/albedo water response only; a second scene render is too costly.
  for(let puddleIndex=0;puddleIndex<puddleSites.length;puddleIndex++){
    const [x,z,w,d]=puddleSites[puddleIndex];
    const p=B.MeshBuilder.CreateDisc('WG2 natural broken-shoreline reflective puddle',{radius:1,tessellation:mobile?64:96},scene);
    const positions=p.getVerticesData(B.VertexBuffer.PositionKind);
    if(positions)for(let i=0;i<positions.length;i+=3){
      const px=positions[i],py=positions[i+1],radius=Math.hypot(px,py);
      if(radius>.001){const a=Math.atan2(py,px),phase=puddleIndex*1.731,edge=1+.19*Math.sin(a*2+phase)+.105*Math.sin(a*5-phase*.7)+.065*Math.cos(a*9+phase*1.3)+.035*Math.sin(a*13-phase*1.9);positions[i]*=edge;positions[i+1]*=edge;}
    }
    if(positions)p.updateVerticesData(B.VertexBuffer.PositionKind,positions);
    p.scaling.set(w*(.88+(puddleIndex%3)*.08),d*(.9+((puddleIndex+1)%4)*.055),1);p.position.set(x,.052,z);p.rotation.x=Math.PI/2;p.material=puddleMat;p.isPickable=false;
    reflectionSurfaces.push(p);
  }
  let mirror=null;

  // Light rain and sparse expanding impacts; no heavy particle storm on mobile.
  const rainTex=new B.DynamicTexture('WG2 rain streak sprite',{width:16,height:64},scene,false);
  const rctx=rainTex.getContext();rctx.clearRect(0,0,16,64);
  const rg=rctx.createLinearGradient(0,0,16,64);rg.addColorStop(0,'rgba(180,207,226,0)');rg.addColorStop(.5,'rgba(190,215,230,.36)');rg.addColorStop(1,'rgba(220,235,242,0)');
  rctx.strokeStyle=rg;rctx.lineWidth=1.8;rctx.beginPath();rctx.moveTo(4,2);rctx.lineTo(12,62);rctx.stroke();rainTex.update(false);rainTex.hasAlpha=true;
  if(B.ParticleSystem){
    const rain=new B.ParticleSystem('WG2 fine blue-hour rain',mobile?36:360,scene);
    rain.particleTexture=rainTex;rain.emitter=new B.Vector3(0,10,0);
    rain.minEmitBox=new B.Vector3(-50,0,-43);rain.maxEmitBox=new B.Vector3(50,0,43);
    rain.direction1=new B.Vector3(-.6,-1,.18);rain.direction2=new B.Vector3(.3,-1,.55);
    rain.minEmitPower=10;rain.maxEmitPower=15;rain.minLifeTime=1.6;rain.maxLifeTime=2.4;
    rain.minSize=mobile?.014:.02;rain.maxSize=mobile?.03:.045;rain.emitRate=mobile?65:190;
    rain.gravity=new B.Vector3(0,-.45,0);rain.color1=new C(.55,.67,.78);rain.color2=new C(.78,.84,.91);rain.colorDead=new C(.2,.3,.4,0);
    rain.blendMode=B.ParticleSystem.BLENDMODE_STANDARD;rain.start();
  }
  // Animate the puddle normal map itself. The four free-standing torus
  // rings looked like unexplained half-circles on the road, so those meshes
  // are removed; rain motion remains confined to actual standing-water patches.
  let waterFlow=0;
  scene.onBeforeRenderObservable.add(()=>{
    const dt=Math.min(.06,scene.getEngine().getDeltaTime()/1000);
    waterFlow=(waterFlow+dt*.06)%1;
    waterNormal.uOffset=waterFlow;
    waterNormal.vOffset=waterFlow*.37;
  });

  // All 30 approved camera poses remain fixed; saved user camera slots take precedence when all 30 are present.
  // Sample a 3×3 ray grid per approved view and enrich the visible facade or horizontal surface.
  // Each view gets a local facade or paving detail before spatial batching; camera poses are never changed.
  const viewRemediationAudit=applyWG2ViewRemediation(B,scene,addBox,{trim,iron,stone,glass});

  // Spatially chunk static geometry: global material batches spanned the whole district
  // and defeated frustum culling, forcing mobile GPUs to draw distant blocks every frame.
  // Smaller spatial batches keep distant street blocks out of the active render set.
  // The previous 36 m cells left up to 626 meshes active at the west/north edge.
  // The 18 m split increased active meshes to 729–903 in the Redmi 12 trace.
  // Restore the previously measured 36 m compromise (up to 626 active meshes) to reduce draw-call overhead.
  const staticBatchCellSize=36,grouped=new Map();
  for(const mesh of staticMeshes){
    if(!mesh||mesh.isDisposed?.()||mesh.parent)continue;
    mesh.computeWorldMatrix(true);
    const key=mesh.material?.uniqueId;
    if(key===undefined)continue;
    const center=mesh.getBoundingInfo().boundingBox.centerWorld;
    const cellX=Math.floor(center.x/staticBatchCellSize),cellZ=Math.floor(center.z/staticBatchCellSize);
    const groupKey=key+'|'+cellX+'|'+cellZ;
    if(!grouped.has(groupKey))grouped.set(groupKey,{parts:[],cellX,cellZ});
    grouped.get(groupKey).parts.push(mesh);
  }
  const merged=[];
  for(const group of grouped.values()){
    const parts=group.parts;
    if(parts.length<2){merged.push(...parts);continue;}
    const joined=B.Mesh.MergeMeshes(parts,true,true,undefined,false,true);
    if(joined){joined.name='WG2 static batch '+parts[0].material?.name+' cell '+group.cellX+','+group.cellZ;joined.isPickable=false;joined.checkCollisions=false;joined.receiveShadows=!mobile;merged.push(joined);}
    else merged.push(...parts);
  }
  for(const mesh of merged){mesh.computeWorldMatrix(true);mesh.freezeWorldMatrix();if(!mobile)shadowGen?.addShadowCaster(mesh);}
  // Build the reflection list only after static batching, so it never retains disposed source meshes.
  if(B.MirrorTexture&&!mobile){
    mirror=new B.MirrorTexture('WG2 wet district planar reflections',new B.Vector2(512,512),scene,true);
    mirror.mirrorPlane=new B.Plane(0,1,0,-.035);mirror.level=.56;
    mirror.blurKernel=12;mirror.refreshRate=3;
    mirror.renderList=scene.meshes.slice(start).filter(m=>m!==skyDome&&!m.name.includes('puddle')&&!m.name.includes('rain')&&!m.name.includes('foundation')&&!m.name.includes('asphalt')&&!m.name.includes('sidewalk')&&!m.name.includes('cross street')&&m.getTotalVertices?.()>0);
    asphalt.reflectionTexture=mirror;cobble.reflectionTexture=mirror;puddleMat.reflectionTexture=mirror;
    asphalt.microSurface=.72;cobble.microSurface=.64;puddleMat.microSurface=.94;
  }
  onProgress({phase:'complete'});
  scene.metadata=scene.metadata||{};
  scene.metadata.soloCollisionBoxes=colliders;
  scene.metadata.wg2={version:'2.0',sourceMeshCount:scene.meshes.length-start,mergedMeshCount:merged.length,staticBatchCellSize,collisionCount:colliders.length,buildingFrontages:8,archPortals:archPortalCount,streetResidentialFrontages:8,commercialStreetFrontages:4,reflectionEnabled:!!mirror,mobileReflectionDisabled:mobile&&!mirror,boundaryColliderCount:4,cityPanorama:true,cityBackdrop3D:true,cityApronSize:250,cityApronTexture:true,cityConnectorRoadCount:4,cityBackdropBuildingCount:cityBackdropBuildingCount+importedCityBuildingCount,cityWindowDepth:true,cityFireEscapeCount,rearElevationWindowCount,sideElevationWindowCount,commercialRearWindowCount,detroitSkyline:true,cityBackdropStyle:'detroit-riverfront-industrial',spawnCompounds:2,spawnSurface:'covered-sidewalk-forecourt',roadArcArtifacts:0,puddleRippleMode:'animated-normal-map',waterNormalMap:true,treeCount:treeSites.length,treeFoliageMode:'tevy-european-beech-aspen-glb',utilityPoleDetail:'tevy-transformer-utility-pole-glb',puddleCount:puddleSites.length,viewRemediation:viewRemediationAudit,viewSourceReport:WG2_SOURCE_REPORT,mobileFarCityWindowDensity:'one-third',mobileHighPolyAssetsExcluded:mobile?['street_lamp_01','transformer_utility_pole']:[],mobileStreetLampMode:mobile?'procedural-low-poly':'imported-glb',mobileUtilityPoleMode:mobile?'procedural-low-poly':'imported-glb',mobileImportedHeroBuildings:0,mobileImportedHeroTrees:4,importedModelAssets:importedModels.available,importedModelInstances:importedModels.instanceCount(),importedTrees:importedTreeCount,importedLamps:importedLampCount,importedBenches:importedBenchCount,proceduralBenches:proceduralBenchCount,mobileBenchMode:mobile?'procedural':'imported',importedFacades:importedFacadeCount,importedCars:importedCarCount,importedDoors:importedDoorCount,importedUtilityPoles:importedPoleCount,importedWasteBins:importedWasteBinCount,importedCityBuildings:importedCityBuildingCount};
  window.__SOLO_WG2_AUDIT__=scene.metadata.wg2;
  return {name:'WG 2.0',theme:'rainy-blue-hour',version:'2.1',sourceMeshCount:scene.metadata.wg2.sourceMeshCount,staticMeshCount:merged.length,collisionCount:colliders.length,archPortals:archPortalCount,streetResidentialFrontages:8,commercialStreetFrontages:4,reflectionEnabled:!!mirror,materialTextureCount:materialCache.size};
}
