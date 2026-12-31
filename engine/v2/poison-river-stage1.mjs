/** Этап 1: цельный рельеф и русло. Геометрия строится из poison-river-layout.mjs без масштабирования корня. */
import * as L from './poison-river-layout.mjs?v=stage1-mountain-r5';
const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};

function mesh(B,scene,name,positions,indices,colors,material){
  const m=new B.Mesh(name,scene),d=new B.VertexData(),normals=[];
  B.VertexData.ComputeNormals(positions,indices,normals);
  // нормали всегда вверх: порядок обхода не должен давать чёрную поверхность
  if(normals[1]<0){for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];for(let i=0;i<normals.length;i++)normals[i]=-normals[i];}
  Object.assign(d,{positions,indices,normals});if(colors)d.colors=colors;d.applyToMesh(m);
  m.material=material;return m;
}
const noise=(x,z)=>{const n=Math.sin(x*12.9898+z*78.233)*43758.5453;return n-Math.floor(n);};
/** Небо закрытой лесной территории: unlit procedural overcast shader, без текстур и внешних ресурсов. */
/** Голубое горное небо с редкими медленно движущимися облаками; без объёмного рендера. */
/** Голубое горное небо с редкими медленно движущимися облаками; облака запечены в малую текстуру. */
export function buildOvercastSky(B,scene,mobile=false){
  const cloudTexture=new B.DynamicTexture('PR sparse cloud texture',{width:256,height:128},scene,false,B.Texture.BILINEAR_SAMPLINGMODE);
  const cloudContext=cloudTexture.getContext();
  if(cloudContext){
    cloudContext.fillStyle='rgb(0,0,0)';cloudContext.fillRect(0,0,256,128);
    cloudContext.globalCompositeOperation='lighter';
    for(let i=0;i<18;i++){
      const x=(i*61+23)%256,y=27+(i*29)%67,rx=12+(i*7)%22,ry=5+(i*5)%10;
      cloudContext.save();cloudContext.translate(x,y);cloudContext.scale(1,ry/rx);
      const gradient=cloudContext.createRadialGradient(0,0,0,0,0,rx);
      gradient.addColorStop(0,'rgba(255,255,255,0.82)');
      gradient.addColorStop(.48,'rgba(255,255,255,0.56)');
      gradient.addColorStop(1,'rgba(255,255,255,0)');
      cloudContext.fillStyle=gradient;cloudContext.fillRect(-rx,-rx,rx*2,rx*2);cloudContext.restore();
    }
    cloudContext.globalCompositeOperation='source-over';
  }
  cloudTexture.wrapU=B.Texture.WRAP_ADDRESSMODE;cloudTexture.wrapV=B.Texture.CLAMP_ADDRESSMODE;
  cloudTexture.update(false);
  B.Effect.ShadersStore.prOvercastSkyVertexShader=`
    precision highp float;
    attribute vec3 position;
    uniform mat4 worldViewProjection;
    varying vec3 vSkyDirection;
    void main(void){
      vSkyDirection=normalize(position);
      gl_Position=worldViewProjection*vec4(position,1.0);
    }
  `;
  B.Effect.ShadersStore.prOvercastSkyFragmentShader=`
    precision highp float;
    varying vec3 vSkyDirection;
    uniform float time;
    uniform sampler2D cloudTexture;
    void main(void){
      vec3 d=normalize(vSkyDirection);
      float horizon=exp(-pow((d.y-0.015)/0.42,2.0));
      vec3 top=vec3(0.20,0.43,0.68);
      vec3 mid=vec3(0.37,0.61,0.79);
      vec3 horizonLight=vec3(0.67,0.76,0.81);
      vec3 sky=mix(top,mid,smoothstep(0.02,0.72,d.y));
      sky=mix(sky,horizonLight,horizon*0.72);
      vec2 cloudUv=vec2(d.x*0.72+d.z*0.16+time*0.0018,d.y*1.05+0.36);
      float cloudSample=texture2D(cloudTexture,cloudUv).r;
      float cloudMask=smoothstep(0.25,0.68,cloudSample)*smoothstep(-0.03,0.12,d.y)*(1.0-smoothstep(0.62,0.95,d.y));
      vec3 cloudColour=mix(vec3(0.78,0.84,0.87),vec3(0.96,0.97,0.96),clamp(cloudSample,0.0,1.0));
      sky=mix(sky,cloudColour,cloudMask*0.78);
      gl_FragColor=vec4(sky,1.0);
    }
  `;
  const sky=B.MeshBuilder.CreateSphere('PR overcast sky',{diameter:160,segments:48},scene);
  const material=new B.ShaderMaterial('PR overcast sky material',scene,{vertex:'prOvercastSky',fragment:'prOvercastSky'},
    {attributes:['position'],uniforms:['worldViewProjection','time'],samplers:['cloudTexture']});
  material.backFaceCulling=false;material.disableDepthWrite=true;
  material.setFloat('time',0);material.setTexture('cloudTexture',cloudTexture);
  sky.material=material;sky.infiniteDistance=true;sky.isPickable=false;sky.renderingGroupId=0;
  sky.checkCollisions=false;sky.applyFog=false;sky.alwaysSelectAsActiveMesh=true;
  const follow=()=>{
    const camera=scene.activeCamera;if(camera)sky.position.copyFrom(camera.position);
    material.setFloat('time',(typeof performance!=='undefined'?performance.now():Date.now())*.001);
  };
  scene.onBeforeRenderObservable.add(follow);follow();
  scene.clearColor=B.Color4.FromHexString('#b4c9d8ff');scene.fogMode=B.Scene.FOGMODE_EXP2;
  scene.fogDensity=mobile?.010:.0085;scene.fogColor=B.Color3.FromHexString('#82969b');scene.fogEnabled=true;
  return {mesh:sky,style:'procedural-blue-sky-sparse-moving-clouds',cloudTexture};
}
/** Цвет склона горы и ущелья: выходы скалы, осыпи, земля с мхом. */
export function slopeColour(x,y,z){
  const n=L.fbm(x*2.1+y*1.7,z*2.1+y*1.3),strata=.5+.5*Math.sin(y*2.4+n*5);
  return n>.6?[.23,.27,.15]:n<.36?[.36,.29,.20]:[.29+.08*strata,.28+.07*strata,.25+.06*strata];
}
export const linearColour=(c,grain)=>[...c.map(v=>Math.pow(v*grain,1.8)),1]; // PBR ждёт линейный цвет
const linearColourAlpha=(c,grain,alpha)=>[...c.map(v=>Math.pow(v*grain,1.8)),alpha];
export function buildTerrain(B,scene,{step=.75,margin=12}={}){
  const w=150+margin*2,len=300+margin*2,nz0=Math.ceil(len/step)+1;
  const t=L.CROSSINGS.tunnel,zs=[...Array.from({length:nz0},(_,j)=>-len/2+len*j/(nz0-1)),t.z0-.05,t.z0,t.z1,t.z1+.05,
    ...Array.from({length:32},(_,k)=>t.z0-10+.3*k+.11),...Array.from({length:32},(_,k)=>t.z1+.3*k+.11)].sort((a,b)=>a-b),nz=zs.length;
  // Сетка по X получает линии точно по краям выемки тоннеля, иначе склоны «зубцами» лезут внутрь.
  const tx=L.planToWorld(L.CROSSINGS.tunnel.u,1000).x,edges=[-2.68,-2.64,2.64,2.68].map(d=>tx+d);
  const count=Math.ceil(w/step)+1,xs=[...Array.from({length:count},(_,i)=>-w/2+w*i/(count-1)).filter(x=>Math.abs(x-tx)>3),...edges,...[-2,-1,0,1,2].map(d=>tx+d)].sort((a,b)=>a-b),nx=xs.length;
  const positions=[],colors=[],indices=[];
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const x=xs[i],z=zs[j],y=L.renderTerrainHeight(x,z);
    positions.push(x,y,z);
    const grain=.86+.22*noise(Math.round(x*1.7),Math.round(z*1.7))+.08*Math.sin(x*.31)*Math.cos(z*.23);
    let c=[.17,.25,.11];                                   // лесная подстилка
    if(L.trailDistance(x,z)<2.4)c=[.40,.30,.18];           // грунтовая тропа
    if(Object.keys(L.ZONES).some(n=>L.zoneDistance(n,x,z)<.5))c=[.38,.36,.31]; // площадка объекта
    if(y<-.25&&Math.abs(z-L.riverCentreZ(x))<L.riverHalfWidth(x)+1)c=[.24,.21,.12];                             // мокрое русло
    const inGorge=Math.abs(z-L.riverCentreZ(x))<L.riverHalfWidth(x)&&x<L.RIVER.endX;
    if(L.mountainHeight(x,z)>1.2||(inGorge&&y<-1.2&&y>L.bedHeight(x)+.2)){
      c=slopeColour(x,y,z);
    }
    if(x>=L.SOURCE_STREAM.endX-1&&L.sourceStreamDistance(x,z)<2.8)c=L.sourceStreamDistance(x,z)<.85?[.16,.22,.13]:[.25,.25,.19];
    const lin=v=>Math.pow(v*grain,1.8); // PBR ждёт линейный цвет
    colors.push(lin(c[0]),lin(c[1]),lin(c[2]),1);
  }
  const rockIndices=[];
  for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){
    const a=j*nx+i,mx=(xs[i]+xs[i+1])*.5,mz=(zs[j]+zs[j+1])*.5,my=L.renderTerrainHeight(mx,mz);
    const inGorge=Math.abs(mz-L.riverCentreZ(mx))<L.riverHalfWidth(mx)&&mx<L.RIVER.endX;
    const exposedRock=L.mountainHeight(mx,mz)>1.2||(inGorge&&my<-1.2&&my>L.bedHeight(mx)+.2);
    const target=exposedRock?rockIndices:indices;
    target.push(a,a+nx,a+1,a+1,a+nx,a+nx+1);
  }
  const material=new B.PBRMaterial('PR forest floor',scene);material.roughness=.93;material.metallic=0;material.useVertexColors=true;
  const terrain=mesh(B,scene,'PR terrain',positions,indices,colors,material);
  const compactRock={positions:[],indices:[],colors:[]},vertexMap=new Map();
  for(const sourceIndex of rockIndices){
    let targetIndex=vertexMap.get(sourceIndex);
    if(targetIndex===undefined){
      targetIndex=compactRock.positions.length/3;vertexMap.set(sourceIndex,targetIndex);
      compactRock.positions.push(positions[sourceIndex*3],positions[sourceIndex*3+1],positions[sourceIndex*3+2]);
      compactRock.colors.push(...colors.slice(sourceIndex*4,sourceIndex*4+4));
    }
    compactRock.indices.push(targetIndex);
  }
  const rockMaterial=new B.PBRMaterial('PR wet mountain rock',scene);
  rockMaterial.roughness=.72;rockMaterial.metallic=0;rockMaterial.useVertexColors=true;
  rockMaterial.albedoColor=new B.Color3(.88,.90,.92);
  const exposedRock=mesh(B,scene,'PR wet mountain rock surface',compactRock.positions,compactRock.indices,compactRock.colors,rockMaterial);
  exposedRock.metadata={...(exposedRock.metadata||{}),poisonRiverWetSurface:true,terrainPartition:'exposed-rock'};
  return terrain;
}

export function buildRiver(B,scene){
  const positions=[],indices=[],uvs=[],n=400,x0=-87,x1=L.RIVER.endX+1;
  for(let i=0;i<=n;i++){
    const x=x0+(x1-x0)*i/n,zc=L.riverCentreZ(x),half=L.riverHalfWidth(x)-.15;
    for(let k=0;k<=6;k++){
      const across=k/6,z=zc-half+2*half*across;
      positions.push(x,L.waterHeight(x)+.025*Math.sin(x*1.3+z*2),z);
      uvs.push(i/n*18,across*2.2);
    }
  }
  for(let i=0;i<n;i++)for(let k=0;k<6;k++){const a=i*7+k;indices.push(a,a+1,a+7,a+1,a+8,a+7);}
  B.Effect.ShadersStore.prRiverWaterVertexShader=`
    precision highp float;
    attribute vec3 position;
    attribute vec3 normal;
    attribute vec2 uv;
    uniform mat4 world;
    uniform mat4 worldViewProjection;
    varying vec3 vWorldPosition;
    varying vec3 vWorldNormal;
    varying vec2 vUV;
    void main(void){
      vec4 wp=world*vec4(position,1.0);
      vWorldPosition=wp.xyz;
      vWorldNormal=normalize(mat3(world)*normal);
      vUV=uv;
      gl_Position=worldViewProjection*vec4(position,1.0);
    }
  `;
  B.Effect.ShadersStore.prRiverWaterFragmentShader=`
    precision highp float;
    varying vec3 vWorldPosition;
    varying vec3 vWorldNormal;
    varying vec2 vUV;
    uniform vec3 cameraPosition;
    uniform float time;
    uniform samplerCube reflectionSampler;
    void main(void){
      float phaseA=vWorldPosition.x*0.62+vWorldPosition.z*0.31+time*1.15;
      float phaseB=vWorldPosition.z*0.91-vWorldPosition.x*0.22-time*0.82;
      vec3 n=normalize(vWorldNormal+vec3(cos(phaseA)*0.12+sin(phaseB)*0.07,0.0,sin(phaseA)*0.10+cos(phaseB)*0.08));
      vec3 viewDir=normalize(cameraPosition-vWorldPosition);
      vec3 reflected=textureCube(reflectionSampler,reflect(-viewDir,n)).rgb;
      vec3 refracted=textureCube(reflectionSampler,refract(-viewDir,n,0.78)).rgb;
      float fresnel=pow(1.0-max(dot(viewDir,n),0.0),3.0);
      float depthTint=1.0-abs(vUV.y-0.5)*1.25;
      vec3 deepWater=vec3(0.035,0.20,0.23);
      vec3 shallowWater=vec3(0.10,0.34,0.37);
      vec3 base=mix(deepWater,shallowWater,clamp(depthTint,0.0,1.0));
      float ripple=0.5+0.5*sin(phaseA*2.2+sin(phaseB));
      base+=vec3(0.012,0.028,0.030)*ripple;
      vec3 colour=mix(base,refracted,0.12);
      colour=mix(colour,reflected,0.18+0.38*fresnel);
      gl_FragColor=vec4(colour,1.0);
    }
  `;
  const water=new B.Mesh('PR toxic river',scene),data=new B.VertexData(),normals=[];
  B.VertexData.ComputeNormals(positions,indices,normals);
  Object.assign(data,{positions,indices,normals,uvs});data.applyToMesh(water);
  const material=new B.ShaderMaterial('PR natural river water material',scene,{vertex:'prRiverWater',fragment:'prRiverWater'},
    {attributes:['position','normal','uv'],uniforms:['world','worldViewProjection','cameraPosition','time'],samplers:['reflectionSampler']});
  material.backFaceCulling=false;material.needAlphaBlending=false;material.disableDepthWrite=false;
  material.setFloat('time',0);
  if(scene.environmentTexture)material.setTexture('reflectionSampler',scene.environmentTexture);
  water.material=material;water.isPickable=false;water.checkCollisions=false;
  scene.onBeforeRenderObservable.add(()=>{
    material.setFloat('time',(typeof performance!=='undefined'?performance.now():Date.now())*.001);
    const camera=scene.activeCamera;if(camera)material.setVector3('cameraPosition',camera.globalPosition||camera.position);
  });
  water.metadata={...(water.metadata||{}),poisonRiverNaturalWater:true,animatedShader:true,reflectionReady:false};
  return water;
}

/** Исток на поверхности горы: узкое русло по склону и водопад в существующую реку. */
export function buildSourceStream(B,scene){
  const material=new B.PBRMaterial('PR mountain source stream water',scene);
  material.albedoColor=new B.Color3(.20,.39,.43);material.emissiveColor=new B.Color3(.004,.012,.016);
  material.roughness=.34;material.metallic=0;material.alpha=.82;
  material.transparencyMode=B.PBRMaterial.PBRMATERIAL_ALPHABLEND;material.backFaceCulling=false;material.useVertexColors=true;
  const positions=[],indices=[],colors=[],segments=112,across=6;
  for(let i=0;i<=segments;i++){
    const t=i/segments,p=L.sourceStreamPointAt(t),a=L.sourceStreamPointAt(Math.max(0,t-.004)),b=L.sourceStreamPointAt(Math.min(1,t+.004));
    const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||1,nx=-dz/len,nz=dx/len;
    const half=L.SOURCE_STREAM.width*.5*(.9+.1*Math.sin(Math.PI*t));
    for(let k=0;k<=across;k++){
      const side=-1+2*k/across,x=p.x+nx*side*half,z=p.z+nz*side*half;
      const ripple=.018*Math.sin(t*82+k*1.7)+.012*Math.sin(t*31-k*2.1);
      positions.push(x,L.sourceStreamWaterHeightAt(x,z)+ripple,z);
      const foam=Math.max(0,1-Math.abs(side))*.12,flow=.9+.1*Math.sin(t*45+k);
      colors.push(...linearColourAlpha([.12+foam*.16,.34+foam*.12,.39+foam*.10],flow,.66+foam*.22));
    }
  }
  for(let i=0;i<segments;i++)for(let k=0;k<across;k++){
    const a=i*(across+1)+k;indices.push(a,a+1,a+across+1,a+1,a+across+2,a+across+1);
  }
  const stream=mesh(B,scene,'PR mountain source stream',positions,indices,colors,material);
  const start=L.sourceStreamPointAt(0),poolPositions=[start.x,L.sourceStreamWaterHeightAt(start.x,start.z)+.025,start.z],poolIndices=[],poolColors=[];
  const poolSegments=24,poolRadiusX=1.1,poolRadiusZ=1.5;
  for(let i=0;i<poolSegments;i++){
    const a=i*Math.PI*2/poolSegments,x=start.x+Math.cos(a)*poolRadiusX,z=start.z+Math.sin(a)*poolRadiusZ;
    poolPositions.push(x,L.sourceStreamWaterHeightAt(x,z)+.025,z);
    poolColors.push(...linearColourAlpha([.16,.39,.44],.92,.68));
    poolIndices.push(0,1+i,1+(i+1)%poolSegments);
  }
  poolColors.unshift(...linearColourAlpha([.18,.42,.46],.95,.72));
  const springPool=mesh(B,scene,'PR mountain source spring pool',poolPositions,poolIndices,poolColors,material);
  const end=L.sourceStreamPointAt(1),joinX=L.RIVER.endX-1.25,joinZ=L.riverCentreZ(joinX);
  const topY=L.sourceStreamWaterHeightAt(end.x,end.z),bottomY=L.waterHeight(joinX)+.055;
  const fallPositions=[],fallIndices=[],fallColors=[],rows=36,cols=10;
  for(let j=0;j<=rows;j++){
    const v=j/rows,wobble=Math.sin(v*Math.PI*2)*Math.sin(v*Math.PI)**2,x=end.x+(joinX-end.x)*v+.18*wobble;
    const zCenter=end.z+(joinZ-end.z)*ease(v)+.28*wobble;
    const streamHalf=L.SOURCE_STREAM.width*.5*(.9+.1*Math.sin(Math.PI*v)),flare=ease(v/.28),half=streamHalf+(L.SOURCE_STREAM.waterfallWidth*.5-streamHalf)*flare;
    for(let k=0;k<=cols;k++){
      const side=-1+2*k/cols;
      const lateral=.11*Math.sin(v*27+side*8)+.055*Math.sin(v*61-side*15);
      const z=zCenter+side*half+lateral*Math.abs(side);
      const xRipple=.07*Math.sin(v*19+side*11)+.035*Math.sin(v*47-side*6);
      const turbulence=.12*Math.sin(v*38+k*1.7)+.055*Math.sin(v*79-k*2.4);
      fallPositions.push(x+xRipple,bottomY+(topY-bottomY)*(1-v)+turbulence,z);
      const foam=Math.max(0,1-Math.abs(side))*.2,fade=.78+.22*Math.sin(v*Math.PI);
      const streak=Math.max(Math.exp(-Math.pow((side+.58)/.13,2)),Math.exp(-Math.pow(side/.17,2)),Math.exp(-Math.pow((side-.58)/.13,2)));
      const alpha=.13+.43*streak+.08*foam;
      fallColors.push(...linearColourAlpha([.12+foam*.14,.35+foam*.12,.41+foam*.10],fade,alpha));
    }
  }
  for(let j=0;j<rows;j++)for(let k=0;k<cols;k++){
    const a=j*(cols+1)+k;fallIndices.push(a,a+cols+1,a+1,a+1,a+cols+1,a+cols+2);
  }
  const waterfall=mesh(B,scene,'PR mountain source waterfall',fallPositions,fallIndices,fallColors,material);
  const samples=Array.from({length:33},(_,i)=>L.sourceStreamPointAt(i/32));
  const length=samples.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p.x-samples[i].x,p.z-samples[i].z),0);
  const audit=m=>{const b=m.getBoundingInfo().boundingBox;return{name:m.name,visible:m.isVisible,visibility:m.visibility,vertices:m.getTotalVertices(),min:{x:+b.minimumWorld.x.toFixed(2),y:+b.minimumWorld.y.toFixed(2),z:+b.minimumWorld.z.toFixed(2)},max:{x:+b.maximumWorld.x.toFixed(2),y:+b.maximumWorld.y.toFixed(2),z:+b.maximumWorld.z.toFixed(2)}};};
  return {
    source:{x:samples[0].x,y:L.sourceStreamWaterHeightAt(samples[0].x,samples[0].z),z:samples[0].z},
    outlet:{x:end.x,y:topY,z:end.z},riverJoin:{x:joinX,y:bottomY,z:joinZ},
    length:+length.toFixed(2),drop:+(topY-bottomY).toFixed(2),
    meshes:[springPool.name,stream.name,waterfall.name],renderAudit:[audit(springPool),audit(stream),audit(waterfall)]
  };
}
