/**
 * WG 2.0 — a clean-sheet rainy blue-hour city quarter.
 * Authored as connected architecture and street geometry, not a texture pass over WG 1.0.
 * Coordinate contract: player approaches run north/south on Z; CT spawn is +Z, T spawn -Z.
 */
export async function buildWG2Map(B, scene, mobile, shadowGen) {
  const start = scene.meshes.length;
  const C = B.Color3;
  const colliders = [];
  const reflectionSurfaces = [];
  const staticMeshes = [];
  const materialCache = new Map();
  const makeMat = (name, color, roughness, metallic=0, options={}) => {
    const key = [name,color,roughness,metallic].join('|');
    if (materialCache.has(key)) return materialCache.get(key);
    const m = new B.PBRMaterial(name, scene);
    m.albedoColor = C.FromHexString(color);
    m.roughness = roughness;
    m.metallic = metallic;
    m.environmentIntensity = mobile ? .72 : 1.0;
    m.directIntensity = 1.05;
    if (m.clearCoat && options.coat) {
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
  const asphalt = makeMat('WG2 rain-polished asphalt','#202a33',.2,.12,{coat:.72,coatRoughness:.075});
  const cobble = makeMat('WG2 wet granite setts','#59636b',.24,.08,{coat:.64,coatRoughness:.09});
  const concrete = makeMat('WG2 rain-dark concrete','#343f49',.8);
  const puddleMat = makeMat('WG2 standing rain water','#172b3c',.055,.28,{coat:.92,coatRoughness:.025});
  const lampGlow = makeMat('WG2 warm lantern diffuser','#ffd19a',.2);
  lampGlow.emissiveColor = new C(1,.48,.16);
  const roadPaint = makeMat('WG2 faded road paint','#a7a397',.62);
  const wood = makeMat('WG2 weathered stained timber','#423a34',.78);
  const rubber = makeMat('WG2 tire rubber','#0c1218',.94);
  const chrome = makeMat('WG2 oxidised automotive chrome','#75838b',.28,.82);
  const vegetation = makeMat('WG2 wet evergreen leaves','#263b39',.92);
  const bark = makeMat('WG2 rain-dark tree bark','#292b2b',.94);

  // Pixel-authored material maps: controlled deterministic grain, mortar and runoff.
  const makeTexture = (name, kind, size=mobile?512:1024) => {
    const tex = new B.DynamicTexture(name,{width:size,height:size},scene,false,B.Texture.TRILINEAR_SAMPLINGMODE);
    const ctx = tex.getContext();
    let seed = kind==='brick'?7411:kind==='stone'?19331:kind==='road'?42119:90127;
    const rnd = () => ((seed=(seed*1664525+1013904223)>>>0)/4294967296);
    const image = ctx.createImageData(size,size);
    for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
      const i=(y*size+x)*4;
      const n=(rnd()-.5)*(kind==='road'?34:kind==='plaster'?25:18);
      let base=kind==='brick'?[91,75,70]:kind==='stone'?[105,117,124]:kind==='road'?[63,73,81]:kind==='plaster'?[119,132,143]:[112,123,132];
      const seam = kind==='brick' ? ((y%(size/24)<3)||((x+(Math.floor(y/(size/24))%2)*(size/20)/2)%(size/20)<3)) : kind==='stone' ? ((y%(size/9)<3)||(x%(size/6)<3)) : false;
      const damp = kind==='plaster' ? (Math.sin(x*.037+Math.sin(y*.014)*2)+Math.sin(x*.009+y*.021))*.5 : 0;
      image.data[i]=Math.max(0,Math.min(255,base[0]+n+damp*8-(seam?38:0)));
      image.data[i+1]=Math.max(0,Math.min(255,base[1]+n+damp*10-(seam?39:0)));
      image.data[i+2]=Math.max(0,Math.min(255,base[2]+n+damp*12-(seam?40:0)));
      image.data[i+3]=255;
    }
    ctx.putImageData(image,0,0);
    // Broad rain runoff streaks and mineral deposits, visible at street scale.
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
  asphalt.albedoTexture=makeTexture('WG2 asphalt aggregate pixels','road');
  cobble.albedoTexture=makeTexture('WG2 granite sett pixels','stone');
  for(const m of [asphalt,cobble,puddleMat]) {
    if(m.clearCoat){m.clearCoat.isEnabled=true;m.clearCoat.intensity=mobile?.5:.78;m.clearCoat.roughness=mobile?.11:.065;}
  }

  const addBox=(name,x,y,z,w,h,d,material,collide=false,cast=true,rotY=0)=>{
    const q=B.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);
    q.position.set(x,y,z);q.rotation.y=rotY;q.material=material;
    q.isPickable=false;q.checkCollisions=false;q.receiveShadows=true;
    staticMeshes.push(q);
    if(collide) colliders.push({name,minX:x-w/2,maxX:x+w/2,minY:y-h/2,maxY:y+h/2,minZ:z-d/2,maxZ:z+d/2});
    return q;
  };
  const addGround=(name,x,z,w,d,material,y=.025)=>{
    const q=B.MeshBuilder.CreateGround(name,{width:w,height:d,subdivisions:1},scene);
    q.position.set(x,y,z);q.material=material;q.receiveShadows=true;q.isPickable=false;q.checkCollisions=false;
    reflectionSurfaces.push(q);
    return q;
  };
  const cylinder=(name,x,y,z,diameter,height,material,tess=12)=>{
    const q=B.MeshBuilder.CreateCylinder(name,{diameter,height,tessellation:tess},scene);
    q.position.set(x,y,z);q.material=material;q.isPickable=false;q.receiveShadows=true;
    staticMeshes.push(q);
    return q;
  };
  const tube=(name,points,radius,material)=>{
    const q=B.MeshBuilder.CreateTube(name,{path:points.map(p=>new B.Vector3(...p)),radius,tessellation:8},scene);
    q.material=material;q.isPickable=false;q.receiveShadows=true;if(!mobile)staticMeshes.push(q);return q;
  };

  // Dusk panorama: a restrained sun disk and soft amber bloom, no giant horizon ring.
  const skyTex=new B.DynamicTexture('WG2 dusk sky pixel panorama',{width:1024,height:512},scene,false);
  const sky=skyTex.getContext(),grad=sky.createLinearGradient(0,0,0,512);
  grad.addColorStop(0,'#101b32');grad.addColorStop(.38,'#27364c');grad.addColorStop(.68,'#725363');grad.addColorStop(.88,'#d17b57');grad.addColorStop(1,'#354052');
  sky.fillStyle=grad;sky.fillRect(0,0,1024,512);
  for(let i=0;i<34;i++){
    const x=(i*173+67)%1024,y=90+(i*47)%210;
    sky.fillStyle='rgba(210,203,205,'+(i%4===0?.12:.045)+')';
    sky.beginPath();sky.ellipse(x,y,42+(i%5)*13,5+(i%4)*3,(i%7)*.08,0,Math.PI*2);sky.fill();
  }
  const sunX=512,sunY=355;
  const halo=sky.createRadialGradient(sunX,sunY,4,sunX,sunY,78);
  halo.addColorStop(0,'rgba(255,195,145,.42)');halo.addColorStop(.36,'rgba(246,145,110,.18)');halo.addColorStop(1,'rgba(246,145,110,0)');
  sky.fillStyle=halo;sky.fillRect(sunX-80,sunY-80,160,160);
  sky.fillStyle='#ffd0a0';sky.beginPath();sky.arc(sunX,sunY,8,0,Math.PI*2);sky.fill();
  skyTex.update(false);skyTex.hasAlpha=false;
  const skyMat=new B.StandardMaterial('WG2 dusk sky dome material',scene);
  skyMat.emissiveTexture=skyTex;skyMat.diffuseTexture=skyTex;skyMat.disableLighting=true;skyMat.backFaceCulling=false;
  const skyDome=B.MeshBuilder.CreateSphere('WG2 open blue-hour sky',{diameter:240,segments:32},scene);
  skyDome.material=skyMat;skyDome.infiniteDistance=true;skyDome.isPickable=false;skyDome.applyFog=false;

  // Ground plane, asphalt carriageways, stone pavements and deliberately raised kerbs.
  addGround('WG2 continuous rain-dark foundation',0,0,112,94,concrete,-.12);
  addGround('WG2 main wet asphalt avenue',0,0,15.2,88,asphalt,.018);
  addGround('WG2 western cross street',-19,0,48,7.6,asphalt,.022);
  addGround('WG2 eastern cross street',19,0,48,7.6,asphalt,.022);
  addGround('WG2 northern cross street',0,-20,86,7.2,asphalt,.024);
  addGround('WG2 southern cross street',0,20,86,7.2,asphalt,.024);
  for(const side of [-1,1]){
    addGround('WG2 granite sidewalk '+side,side*10.35,0,5.2,88,cobble,.042);
    for(const edge of [-1,1])addGround('WG2 cross-street granite sidewalk '+side+' '+edge,side*22,edge*4.78,23,2.0,cobble,.045);
    addBox('WG2 continuous granite curb '+side,side*7.72,.13,0,.22,.24,87,trim,false);
    addBox('WG2 cross-street curb north '+side,side*22,.13,-16.35,23,.24,.22,trim,false);
    addBox('WG2 cross-street curb south '+side,side*22,.13,16.35,23,.24,.22,trim,false);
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
          addBox(label+' warm transom',fx+side*.05,o.cy+.79,o.z,.035,.28,o.w*.68,warmGlass,false);
          addBox(label+' door jamb',fx+side*.10,o.cy,o.z-o.w/2,.18,o.h+.12,.14,trim,false);
          addBox(label+' door jamb',fx+side*.10,o.cy,o.z+o.w/2,.18,o.h+.12,.14,trim,false);
          addBox(label+' stone threshold',faceX+side*.36,.13,o.z,.72,.16,o.w+.3,trim,false);
          cylinder(label+' brass door pull',fx+side*.16,o.cy-.1,o.z+o.w*.29,.07,.07,bronze,10);
        }else{
          addBox(label+' recessed window shadow',fx,o.cy,o.z,.10,o.h+.18,o.w+.18,iron,false);
          addBox(label+' deep rain glass',fx+side*.055,o.cy,o.z,.035,o.h-.12,o.w-.12,glass,true);
          addBox(label+' window vertical muntin',fx+side*.10,o.cy,o.z,.045,o.h-.12,.045,iron,false);
          addBox(label+' window horizontal muntin',fx+side*.10,o.cy+.12,o.z,.045,.045,o.w-.12,iron,false);
          addBox(label+' limestone window sill',faceX+side*.28,o.cy-o.h/2-.09,o.z,.42,.15,o.w+.32,trim,false);
          addBox(label+' limestone window head',faceX+side*.22,o.cy+o.h/2+.08,o.z,.28,.13,o.w+.22,trim,false);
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
    for(const end of [-1,1]){
      addBox(label+' side return',side*18.15,height/2,centerZ+end*(length/2),10.6,height,.28,material,true);
      addBox(label+' corner pilaster',faceX+side*.18,height/2,centerZ+end*(length/2-.25),.5,height,.5,trim,false);
    }
    for(let y=2.82;y<height-.2;y+=2.82)addBox(label+' continuous stone floor stringcourse',faceX+side*.2,y,centerZ,.36,.13,length+.18,trim,false);
    addBox(label+' heavy cornice',faceX+side*.22,height-.15,centerZ,.52,.25,length+.6,trim,false);
    addBox(label+' rain gutter',side*18.0,height+.08,centerZ,.14,.16,length+.5,iron,false);
    // Two roof pitches, individually layered slate strips and chimney stacks.
    for(const roofSide of [-1,1]){
      const plane=addBox(label+' pitched roof plane',side*18.15+roofSide*2.65,height+.35,centerZ,5.55,.2,length+.55,roof,false);
      plane.rotation.z=-roofSide*.22;
      for(let row=0;row<Math.ceil(length/1.5);row++){
        const z=centerZ-length*.46+row*1.5;
        const tile=addBox(label+' overlapping slate roof course',side*18.15+roofSide*2.65,height+.49,z,5.42,.045,1.38,roof,false);
        tile.rotation.z=-roofSide*.22;
      }
    }
    addBox(label+' roof ridge cap',side*18.15,height+.57,centerZ,.24,.18,length+.72,iron,false);
    for(const z of [centerZ-length*.28,centerZ+length*.28]){
      addBox(label+' chimney stack',side*18.1,height+.95,z,.72,1.2,.72,brick,false);
      addBox(label+' chimney cap',side*18.1,height+1.58,z,.92,.12,.92,trim,false);
      addBox(label+' chimney flue',side*18.1,height+1.9,z,.22,.58,.22,iron,false);
    }
    // Rainwater downpipes, brackets and small facade service hardware.
    for(const z of [centerZ-length*.43,centerZ+length*.43]){
      addBox(label+' cast iron downpipe',faceX+side*.33,height*.48,z,.13,height*.9,.13,iron,false);
      for(let y=.8;y<height-1;y+=1.7)addBox(label+' downpipe bracket',faceX+side*.42,y,z,.22,.07,.18,bronze,false);
    }
    // Shop fascia and projecting striped awning at street level.
    addBox(label+' shop sign backing',faceX+side*.25,3.05,centerZ-length*.25,.16,.62,3.3,iron,false);
    addBox(label+' shop sign illuminated face',faceX+side*.345,3.05,centerZ-length*.25,.035,.42,3.05,variant%2?cyanGlass:warmGlass,false);
    addBox(label+' shop awning',faceX+side*.78,2.58,centerZ-length*.25,1.12,.14,3.65,variant%2?brick:wood,false);
    for(let stripe=-3;stripe<=3;stripe++)addBox(label+' awning seam',faceX+side*.78,2.665,centerZ-length*.25+stripe*.48,.018,.018,.035,trim,false,false);
  };
  const zBlocks=[-33,-16,16,33];
  for(const side of [-1,1])for(let i=0;i<zBlocks.length;i++){
    const height= i%2===0 ? 8.35 : 7.35;
    facade((side<0?'West':'East')+' WG2 tenement '+(i+1),side,zBlocks[i],12.2,height,[plaster,brick,stone,plaster][(i+(side>0?1:0))%4],i);
  }
  // Perpendicular market buildings frame the cross-street; each is built from thin walls and openings.
  const crossShop=(label,x,z,side,material)=>{
    const faceZ=z+side*5.35,backZ=z-side*5.35,t=.26;
    const h=6.6,len=12.8;
    addBox(label+' front wall pier A',x-4.8,h/2,faceZ,3.2,h,t,material,true);
    addBox(label+' front wall pier B',x+4.8,h/2,faceZ,3.2,h,t,material,true);
    addBox(label+' front wall header',x,h-1.05,faceZ,6.4,2.1,t,material,true);
    addBox(label+' rear wall',x,h/2,backZ,len,h,t,material,true);
    for(const end of [-1,1])addBox(label+' side wall',x+end*6.4,h/2,z,.26,h,10.7,material,true);
    addBox(label+' deep shop glass',x,1.72,faceZ+side*.07,5.8,2.55,.045,glass,true);
    for(const xx of [-2.8,0,2.8])addBox(label+' shop mullion',x+xx,1.72,faceZ+side*.13,.08,2.6,.08,iron,false);
    addBox(label+' shop display warm light',x,1.7,faceZ+side*.12,4.9,1.5,.025,warmGlass,false);
    addBox(label+' carved stone lintel',x,3.15,faceZ+side*.22,7.0,.28,.48,trim,false);
    addBox(label+' shop fascia',x,4.0,faceZ+side*.2,6.2,.7,.12,iron,false);
    addBox(label+' roof parapet',x,h+.15,z,len,.35,11.4,trim,false);
    for(const xx of [-4.7,4.7])addBox(label+' corner pilaster',x+xx,3.2,faceZ+side*.18,.36,6.4,.36,trim,false);
  };
  crossShop('WG2 north market hall',-32,-10.7,-1,brick);
  crossShop('WG2 north arcade hall',32,-10.7,-1,stone);
  crossShop('WG2 south market hall',-32,10.7,1,stone);
  crossShop('WG2 south workshop hall',32,10.7,1,brick);

  // Cut-stone arch portals: voussoirs and a continuous intrados, with a clear passage below.
  const archPortal=(label,cx,z,width=6.2,spring=3.0,rise=2.65)=>{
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
  archPortal('WG2 west lane arched gateway',-29,0,6.4,3.0,2.55);
  archPortal('WG2 east lane arched gateway',29,0,6.4,3.0,2.55);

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
      addBox('WG2 wall lantern bracket',x,baseY,z,.62,.11,.12,iron,false);
      addBox('WG2 wall lantern bronze housing',x,baseY+.32,z,.42,.62,.42,bronze,false);
      addBox('WG2 wall lantern warm pane',x+side*.225,baseY+.32,z,.045,.42,.24,lampGlow,false);
      return;
    }
    cylinder('WG2 cast iron lamp foot',x,.34,z,.42,.58,iron);
    cylinder('WG2 tapered lamp post',x,2.85,z,.17,4.9,iron,10);
    cylinder('WG2 lamp collar',x,5.1,z,.31,.18,bronze);
    addBox('WG2 lantern cross arm',x,5.32,z,.92,.1,.12,iron,false);
    addBox('WG2 lantern roof',x,5.68,z,.78,.16,.72,iron,false);
    addBox('WG2 lantern luminous glass',x,5.42,z,.48,.42,.48,lampGlow,false);
    for(const dx of [-.27,.27])for(const dz of [-.27,.27])addBox('WG2 lantern mullion',x+dx,5.42,z+dz,.035,.48,.035,iron,false);
    if(!mobile && (Math.abs(x)<12 || Math.abs(z)<18)){
      const light=new B.PointLight('WG2 warm sodium lantern',new B.Vector3(x,5.25,z),scene);
      light.diffuse=new C(1,.62,.36);light.intensity=.52;light.range=11;
    }
  };
  for(const z of [-36,-25,-12,12,25,36])for(const side of [-1,1])lantern(side*6.95,z);
  for(const side of [-1,1])for(const z of [-31,-16,16,31])lantern(side*12.55,z,true,side);

  // Parked cars with real body/cabin separation, glass, wheel arches, hubs and lamps.
  const car=(label,x,z,rotation,color)=>{
    const root=new B.TransformNode(label,scene);root.position.set(x,0,z);root.rotation.y=rotation;
    const part=(n,px,py,pz,w,h,d,m)=>{const q=B.MeshBuilder.CreateBox(n,{width:w,height:h,depth:d},scene);q.parent=root;q.position.set(px,py,pz);q.material=m;q.isPickable=false;q.receiveShadows=true;return q;};
    part(label+' pressed lower body',0,.68,0,1.92,.88,4.15,makeMat(label+' enamel',color,.28,.52,{coat:.48}));
    part(label+' roof and cabin',0,1.38,.02,1.7,.72,2.28,makeMat(label+' cabin paint',color,.3,.42));
    part(label+' windscreen',0,1.42,-1.16,1.53,.52,.045,glass);
    part(label+' rear glass',0,1.42,1.16,1.52,.5,.045,glass);
    for(const side of [-1,1]){
      part(label+' side glazing',side*.86,1.42,0,.035,.48,1.86,glass);
      part(label+' chrome door strip',side*.97,.72,0,.025,.045,2.35,chrome);
      part(label+' mirror',side*.94,1.55,-.95,.17,.13,.25,chrome);
      for(const zz of [-1.34,1.34]){
        const tire=B.MeshBuilder.CreateCylinder(label+' tire',{diameter:.68,height:.2,tessellation:18},scene);
        tire.parent=root;tire.rotation.z=Math.PI/2;tire.position.set(side*.9,.37,zz);tire.material=rubber;tire.isPickable=false;
        const hub=B.MeshBuilder.CreateCylinder(label+' wheel hub',{diameter:.32,height:.22,tessellation:16},scene);
        hub.parent=root;hub.rotation.z=Math.PI/2;hub.position.set(side*1.01,.37,zz);hub.material=chrome;hub.isPickable=false;
      }
      part(label+' headlamp',side*.62,.83,-2.09,.32,.18,.035,lampGlow);
      part(label+' tail lamp',side*.62,.83,2.09,.3,.18,.035,warmGlass);
    }
    part(label+' front bumper',0,.39,-2.14,1.85,.13,.15,chrome);
    part(label+' rear bumper',0,.39,2.14,1.85,.13,.15,chrome);
    const bounds={name:label+' collision hull',minX:x-1.12,maxX:x+1.12,minY:0,maxY:1.9,minZ:z-2.3,maxZ:z+2.3};
    colliders.push(bounds);
    if(!mobile&&shadowGen)for(const mesh of root.getChildMeshes())shadowGen.addShadowCaster(mesh);
  };
  car('WG2 parked dark teal saloon',-6.0,-27,-.04,'#29414a');
  car('WG2 parked graphite estate',6.0,24,Math.PI+.03,'#3a3d42');

  // Benches, bins, bollards, utility cabinets, bicycles and small street clutter.
  for(const [x,z] of [[-9.1,-19],[9.1,18]]){
    addBox('WG2 timber bench seat',x,.52,z,1.85,.13,.58,wood,false);
    addBox('WG2 timber bench back',x,.94,z+.25,1.85,.72,.12,wood,false);
    for(const dx of [-.68,.68])addBox('WG2 cast bench leg',x+dx,.28,z,.12,.5,.52,iron,false);
  }
  for(const [x,z] of [[-9.4,-33],[9.4,32],[-9.2,8],[9.2,-7]]){
    cylinder('WG2 stone bollard',x,.47,z,.36,.94,stone,10);
    addBox('WG2 bollard bronze cap',x,.96,z,.42,.1,.42,bronze,false);
    addBox('WG2 street waste bin',x,.62,z+1.3,.72,1.24,.72,iron,false);
    addBox('WG2 bin rain lid',x,1.27,z+1.3,.82,.12,.82,trim,false);
  }
  for(const [x,z] of [[-24,-24],[24,25]]){
    addBox('WG2 utility cabinet',x,.86,z,1.25,1.72,.78,concrete,false);
    addBox('WG2 utility cabinet door',x,.86,z+.405,.92,1.42,.035,iron,false);
    for(let k=0;k<5;k++)addBox('WG2 cabinet vent',x,.42+k*.18,z+.43,.48,.035,.02,trim,false);
  }

  // Irregular puddles are actual shallow discs, not flat black decals.
  const puddleSites=[[-4.8,-36,3.1,1.0],[4.2,-29,2.2,.78],[-3.5,-17,3.4,1.05],[4.4,-8,2.4,.82],[-4.5,5,3.0,1.0],[4.5,15,2.6,.86],[-3.8,28,3.4,1.05],[4.2,37,2.2,.78],[-17,-4,2.5,.85],[18,7,2.8,.9]];

  // Perimeter street edges and a distant low skyline frame the playable quarter.
  for(const side of [-1,1]){
    addBox('WG2 distant perimeter masonry',side*54,3.2,0,.7,6.4,94,stone,false);
    for(const z of [-42,-21,0,21,42]){
      addBox('WG2 perimeter buttress',side*53.55,3.8,z,.95,7.6,.95,trim,false);
    }
  }
  for(const z of [-47,47])addBox('WG2 far perimeter masonry',0,3.2,z,108,6.4,.7,stone,false);

  // Sparse wet trees and roof silhouettes break the skyline without cluttering lanes.
  for(const [x,z,s] of [[-47,-34,.9],[47,-33,1.05],[-47,34,1.0],[47,35,.88]]){
    cylinder('WG2 rain-dark tree trunk',x,1.55*s,z,.32*s,3.1*s,bark,8);
    for(const [dx,dy,dz,r] of [[0,3.5,0,1.1],[-.55,3.15,.1,.82],[.55,3.28,-.1,.86]]){
      const crown=B.MeshBuilder.CreateSphere('WG2 wet evergreen canopy',{diameter:2*s,segments:mobile?5:8},scene);
      crown.position.set(x+dx*s,dy*s,z+dz*s);crown.scaling.y=r;crown.material=vegetation;crown.isPickable=false;staticMeshes.push(crown);
    }
  }

  // Reflective road and puddles share a single inexpensive planar pass.
  for(const [x,z,w,d] of puddleSites){
    const p=B.MeshBuilder.CreateDisc('WG2 irregular reflective puddle',{radius:1,tessellation:32},scene);
    p.scaling.set(w,d,1);p.position.set(x,.052,z);p.rotation.x=Math.PI/2;p.material=puddleMat;p.isPickable=false;
    reflectionSurfaces.push(p);
  }
  let mirror=null;

  // Light rain and sparse expanding impacts; no heavy particle storm on mobile.
  const rainTex=new B.DynamicTexture('WG2 rain streak sprite',{width:16,height:64},scene,false);
  const rctx=rainTex.getContext();rctx.clearRect(0,0,16,64);
  const rg=rctx.createLinearGradient(0,0,16,64);rg.addColorStop(0,'rgba(180,207,226,0)');rg.addColorStop(.5,'rgba(190,215,230,.36)');rg.addColorStop(1,'rgba(220,235,242,0)');
  rctx.strokeStyle=rg;rctx.lineWidth=1.8;rctx.beginPath();rctx.moveTo(4,2);rctx.lineTo(12,62);rctx.stroke();rainTex.update(false);rainTex.hasAlpha=true;
  if(B.ParticleSystem){
    const rain=new B.ParticleSystem('WG2 fine blue-hour rain',mobile?100:360,scene);
    rain.particleTexture=rainTex;rain.emitter=new B.Vector3(0,10,0);
    rain.minEmitBox=new B.Vector3(-50,0,-43);rain.maxEmitBox=new B.Vector3(50,0,43);
    rain.direction1=new B.Vector3(-.6,-1,.18);rain.direction2=new B.Vector3(.3,-1,.55);
    rain.minEmitPower=10;rain.maxEmitPower=15;rain.minLifeTime=1.6;rain.maxLifeTime=2.4;
    rain.minSize=mobile?.014:.02;rain.maxSize=mobile?.03:.045;rain.emitRate=mobile?65:190;
    rain.gravity=new B.Vector3(0,-.45,0);rain.color1=new C(.55,.67,.78);rain.color2=new C(.78,.84,.91);rain.colorDead=new C(.2,.3,.4,0);
    rain.blendMode=B.ParticleSystem.BLENDMODE_STANDARD;rain.start();
  }
  const rippleSites=[[-4,-29],[3,-8],[-3,15],[4,36]];
  const ripples=rippleSites.map(([x,z],i)=>{
    const material=new B.StandardMaterial('WG2 rain ripple material '+i,scene);
    material.diffuseColor=new C(.45,.58,.68);material.emissiveColor=new C(.04,.07,.09);material.alpha=.13;material.disableLighting=true;
    const ring=B.MeshBuilder.CreateTorus('WG2 rain impact ripple '+i,{diameter:.5,thickness:.012,tessellation:24},scene);
    ring.position.set(x,.07,z);ring.rotation.x=Math.PI/2;ring.material=material;ring.isPickable=false;
    return {ring,material,phase:i*.23};
  });
  scene.onBeforeRenderObservable.add(()=>{
    const dt=Math.min(.06,scene.getEngine().getDeltaTime()/1000);
    for(const r of ripples){r.phase=(r.phase+dt*.32)%1;const s=.25+r.phase*1.4;r.ring.scaling.set(s,s,1);r.material.alpha=.12*(1-r.phase);}
  });

  // Batch static decorative meshes by material after their world transforms are baked.
  const grouped=new Map();
  for(const mesh of staticMeshes){
    if(!mesh||mesh.isDisposed?.()||mesh.parent)continue;
    mesh.computeWorldMatrix(true);
    const key=mesh.material?.uniqueId;
    if(key===undefined)continue;
    if(!grouped.has(key))grouped.set(key,[]);
    grouped.get(key).push(mesh);
  }
  const merged=[];
  for(const parts of grouped.values()){
    if(parts.length<2){merged.push(...parts);continue;}
    const joined=B.Mesh.MergeMeshes(parts,true,true,undefined,false,true);
    if(joined){joined.name='WG2 static architecture batch '+parts[0].material?.name;joined.isPickable=false;joined.receiveShadows=true;merged.push(joined);}
    else merged.push(...parts);
  }
  for(const mesh of merged){mesh.computeWorldMatrix(true);if(!mobile)shadowGen?.addShadowCaster(mesh);}
  // Build the reflection list only after static batching, so it never retains disposed source meshes.
  if(B.MirrorTexture){
    mirror=new B.MirrorTexture('WG2 wet district planar reflections',new B.Vector2(mobile?256:512,mobile?256:512),scene,true);
    mirror.mirrorPlane=new B.Plane(0,1,0,-.035);mirror.level=mobile?.34:.56;
    mirror.blurKernel=mobile?8:12;mirror.refreshRate=mobile?48:3;
    mirror.renderList=scene.meshes.slice(start).filter(m=>m!==skyDome&&!m.name.includes('puddle')&&!m.name.includes('rain')&&!m.name.includes('foundation')&&!m.name.includes('asphalt')&&!m.name.includes('sidewalk')&&!m.name.includes('cross street')&&m.getTotalVertices?.()>0);
    asphalt.reflectionTexture=mirror;cobble.reflectionTexture=mirror;puddleMat.reflectionTexture=mirror;
    asphalt.microSurface=mobile?.58:.72;cobble.microSurface=.64;puddleMat.microSurface=.94;
  }
  scene.metadata=scene.metadata||{};
  scene.metadata.soloCollisionBoxes=colliders;
  scene.metadata.wg2={version:'2.0',sourceMeshCount:scene.meshes.length-start,mergedMeshCount:merged.length,collisionCount:colliders.length,buildingFrontages:8,archPortals:2,reflectionEnabled:!!mirror};
  window.__SOLO_WG2_AUDIT__=scene.metadata.wg2;
  return {name:'WG 2.0',theme:'rainy-blue-hour',version:'2.0',sourceMeshCount:scene.metadata.wg2.sourceMeshCount,staticMeshCount:merged.length,collisionCount:colliders.length,archPortals:2,reflectionEnabled:!!mirror,materialTextureCount:materialCache.size};
}
