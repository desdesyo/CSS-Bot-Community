/**
 * Натуральная поверхность Poison River: лесная подстилка, грунт, гравий и камень,
 * смешанные по координатам мира, плюс трава и камешки. Всё генерируется в браузере.
 */
import { insideBuilding } from './poison-river-buildings.mjs';
import * as L from './poison-river-layout.mjs';

const clamp=v=>Math.max(0,Math.min(1,v));
/** Доли слоёв [грунт, гравий, камень, мокрое дно]; остаток — лесная подстилка. */
export function surfaceWeights(x,z,y){
  const wobble=(L.fbm(x*2.3,z*2.3)-.5)*1.1;
  let dirt=clamp((3.0+wobble-L.trailDistance(x,z))/1.6),gravel=0,rock=0,wet=0;
  for(const name of Object.keys(L.ZONES))gravel=Math.max(gravel,clamp((1.6+wobble-L.zoneDistance(name,x,z))/1.8));
  const bank=Math.abs(z-L.riverCentreZ(x))-L.riverHalfWidth(x);
  if(bank<1.4){dirt=Math.max(dirt,clamp((1.4+wobble-bank)/1.2));if(y<-.25&&bank<1)wet=1;}
  // вытоптанные пятна вдоль троп и лужи после дождя
  const trail=L.trailDistance(x,z);
  if(trail<11)dirt=Math.max(dirt,clamp((L.fbm(x*.9+17,z*.9+5)-.56)*5)*clamp((11-trail)/4)*.85);
  if(y>-.25&&trail<2.6&&bank>1.4)wet=clamp((L.fbm(x*1.7+3,z*1.7+11)-.6)*7)*.75;
  const gorge=bank<0&&x<L.RIVER.endX;
  rock=Math.max(clamp((L.mountainHeight(x,z)-.6)/1.4),gorge&&y<-1.2&&y>L.bedHeight(x)+.2?1:0);
  gravel*=1-rock;dirt*=(1-rock)*(1-gravel);
  return[dirt,gravel,rock,wet];
}

function random(seed){let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
// Рисует фигуру с переносом через края, чтобы плитка стыковалась без швов.
function wrapped(g,size,x,y,r,draw){
  for(const dx of [-size,0,size])for(const dy of [-size,0,size]){
    if(x+dx+r<0||x+dx-r>size||y+dy+r<0||y+dy-r>size)continue;
    g.save();g.translate(x+dx,y+dy);draw();g.restore();
  }
}
const hsl=(h,s,l,a=1)=>`hsla(${h},${s}%,${l}%,${a})`;
const PAINTERS={
  forest(g,S,R){
    g.fillStyle=hsl(42,30,17);g.fillRect(0,0,S,S);
    blotches(g,S,R,260,()=>hsl(30+R()*55,25+R()*20,11+R()*14,.35),60);
    for(let i=0;i<5200;i++){const w=5+R()*11,a=R()*6.3,c=hsl(22+R()*40,28+R()*30,16+R()*26);
      wrapped(g,S,R()*S,R()*S,w*2,()=>{g.rotate(a);g.fillStyle='rgba(0,0,0,.35)';g.beginPath();g.ellipse(2,3,w,w*.45,0,0,7);g.fill();g.fillStyle=c;g.beginPath();g.ellipse(0,0,w,w*.45,0,0,7);g.fill();g.strokeStyle='rgba(30,20,8,.5)';g.lineWidth=1;g.beginPath();g.moveTo(-w,0);g.lineTo(w,0);g.stroke();});}
    strokes(g,S,R,2600,()=>hsl(28+R()*16,30,22+R()*22),10,26,1.4);
    for(let i=0;i<420;i++){const x=R()*S,y=R()*S;for(let k=0;k<9;k++){const a=R()*6.3,l=8+R()*16,c=hsl(70+R()*40,32+R()*24,18+R()*20);
      wrapped(g,S,x,y,l+4,()=>{g.strokeStyle=c;g.lineWidth=1.6;g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(Math.cos(a)*l*.6,Math.sin(a)*l*.6-4,Math.cos(a)*l,Math.sin(a)*l);g.stroke();});}}
  },
  dirt(g,S,R){
    g.fillStyle=hsl(31,31,33);g.fillRect(0,0,S,S);
    blotches(g,S,R,320,()=>hsl(24+R()*16,24+R()*18,22+R()*22,.3),70);
    speckles(g,S,R,26000,()=>hsl(28+R()*14,18+R()*24,18+R()*40),1,2.4);
    stones(g,S,R,760,()=>hsl(26+R()*18,8+R()*18,30+R()*28),2,9);
    strokes(g,S,R,300,()=>hsl(28,28,20+R()*18),8,24,1.3);
  },
  gravel(g,S,R){
    g.fillStyle=hsl(36,9,28);g.fillRect(0,0,S,S);
    speckles(g,S,R,16000,()=>hsl(30+R()*30,6+R()*10,20+R()*35),1,2.5);
    stones(g,S,R,3600,()=>hsl(24+R()*40,4+R()*12,28+R()*34),4,14);
    blotches(g,S,R,90,()=>hsl(34,22,20,.22),90);
  },
  rock(g,S,R){
    g.fillStyle=hsl(38,8,36);g.fillRect(0,0,S,S);
    stones(g,S,R,230,()=>hsl(28+R()*30,5+R()*9,28+R()*22),30,95);
    speckles(g,S,R,22000,()=>hsl(30+R()*30,5+R()*10,22+R()*42,.55),1,2.6);
    strokes(g,S,R,520,()=>'rgba(22,18,14,.55)',14,60,1.6);
    blotches(g,S,R,210,()=>hsl(72+R()*30,24,26+R()*14,.38),34);
  },
};
function blotches(g,S,R,n,colour,max){
  for(let i=0;i<n;i++){const r=max*(.3+R()*.7),c=colour();wrapped(g,S,R()*S,R()*S,r,()=>{const grad=g.createRadialGradient(0,0,0,0,0,r);grad.addColorStop(0,c);grad.addColorStop(1,c.replace(/,[\d.]+\)$/,',0)'));g.fillStyle=grad;g.fillRect(-r,-r,r*2,r*2);});}
}
function speckles(g,S,R,n,colour,min,max){
  for(let i=0;i<n;i++){const r=min+R()*(max-min);g.fillStyle=colour();g.fillRect(R()*(S-r),R()*(S-r),r,r);}
}
function strokes(g,S,R,n,colour,min,max,width){
  for(let i=0;i<n;i++){const l=min+R()*(max-min),a=R()*6.3,c=colour(),bend=(R()-.5)*l*.5;
    wrapped(g,S,R()*S,R()*S,l,()=>{g.rotate(a);g.strokeStyle=c;g.lineWidth=width;g.beginPath();g.moveTo(-l/2,0);g.quadraticCurveTo(0,bend,l/2,0);g.stroke();});}
}
function stones(g,S,R,n,colour,min,max){
  for(let i=0;i<n;i++){
    const r=min+R()*R()*(max-min),c=colour(),a=R()*6.3,points=Array.from({length:8},(_,k)=>{const q=k*Math.PI/4,d=r*(.7+R()*.45);return[Math.cos(q)*d,Math.sin(q)*d*.78];});
    const path=(dx,dy,k)=>{g.beginPath();points.forEach(([px,py],j)=>g[j?'lineTo':'moveTo'](px*k+dx,py*k+dy));g.closePath();};
    wrapped(g,S,R()*S,R()*S,r*1.6,()=>{g.rotate(a);
      g.fillStyle='rgba(0,0,0,.42)';path(r*.18,r*.26,1.05);g.fill();
      g.fillStyle=c;path(0,0,1);g.fill();
      g.fillStyle='rgba(255,246,225,.14)';path(-r*.16,-r*.2,.55);g.fill();});
  }
}

export function createGroundTextures(B,scene,size=1024){
  return Object.fromEntries(Object.entries(PAINTERS).map(([name,paint],i)=>{
    const texture=new B.DynamicTexture('PR ground '+name,{width:size,height:size},scene,true);
    const g=texture.getContext();g.save();g.scale(size/1024,size/1024);paint(g,1024,random(71+i*97));g.restore();
    texture.update(false);texture.wrapU=texture.wrapV=B.Texture?.WRAP_ADDRESSMODE??1;texture.anisotropicFilteringLevel=8;
    return[name,texture];
  }));
}

const VERTEX={
  CUSTOM_VERTEX_DEFINITIONS:`attribute vec4 splat;varying vec4 vSplat;varying vec3 vPrPos;`,
  CUSTOM_VERTEX_MAIN_END:`vSplat=splat;vPrPos=(finalWorld*vec4(positionUpdated,1.0)).xyz;`,
};
const FRAGMENT={
  CUSTOM_FRAGMENT_DEFINITIONS:`
    varying vec4 vSplat;varying vec3 vPrPos;
    uniform sampler2D prForest;uniform sampler2D prDirt;uniform sampler2D prGravel;uniform sampler2D prRock;
    float prHeight=0.0;
    // Слой читается из текстуры, только если он виден в этом пикселе или соседнем
    // (fwidth удерживает весь блок 2×2 в одной ветке, поэтому выбор мипа не меняется).
    #define PR_USED(w) ((w)+fwidth(w)>0.005)
    vec3 prLayer(sampler2D map,vec2 p,float tile){
      vec2 q=mat2(0.80,0.60,-0.60,0.80)*p/(tile*3.7)+vec2(0.37,0.11);
      return mix(texture2D(map,p/tile).rgb,texture2D(map,q).rgb,0.28);
    }`,
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`{
    vec2 prXZ=vPrPos.xz;
    vec3 face=abs(normalize(cross(dFdx(vPrPos),dFdy(vPrPos))));
    vec3 forest=prLayer(prForest,prXZ,4.0),dirt=vec3(0.0),gravel=vec3(0.0),rock=vec3(0.0);
    if(PR_USED(vSplat.x))dirt=prLayer(prDirt,prXZ,3.2);
    if(PR_USED(vSplat.y))gravel=prLayer(prGravel,prXZ,2.6);
    if(PR_USED(vSplat.z)){
      float top=smoothstep(0.45,0.8,face.y);
      vec3 prSide=vec3(0.0);
      if(face.y<0.82)prSide=prLayer(prRock,vec2(vPrPos.x+vPrPos.z,vPrPos.y*1.6),6.0);
      if(face.y>0.43)rock=prLayer(prRock,prXZ,6.0);
      rock=mix(prSide,rock,top);
    }
    float grain=dot(forest,vec3(0.6,0.9,0.3))-0.3;
    vec3 c=forest;
    c=mix(c,dirt,smoothstep(0.32,0.68,vSplat.x+grain*0.7*step(0.01,vSplat.x)));
    c=mix(c,gravel,smoothstep(0.30,0.70,vSplat.y+grain*0.6*step(0.01,vSplat.y)));
    c=mix(c,rock,smoothstep(0.30,0.70,vSplat.z+grain*0.5*step(0.01,vSplat.z)));
    float big=texture2D(prDirt,prXZ/47.0).g*0.55+texture2D(prRock,prXZ/131.0).g*0.45;
    c*=0.62+big*1.05;
    c*=mix(1.0,0.5,vSplat.w);
    prHeight=dot(c,vec3(0.33));
    surfaceAlbedo=pow(max(c,vec3(0.0)),vec3(2.2))*1.15;
  }`,
  CUSTOM_FRAGMENT_BEFORE_LIGHTS:`{
    vec3 dpx=dFdx(vPrPos),dpy=dFdy(vPrPos);
    vec3 r1=cross(dpy,normalW),r2=cross(normalW,dpx);
    float det=dot(dpx,r1);
    float fade=1.0-smoothstep(12.0,40.0,distance(vPrPos,vEyePosition.xyz));
    vec3 bumped=abs(det)*normalW-sign(det)*(dFdx(prHeight)*r1+dFdy(prHeight)*r2)*0.11*fade;
    if(dot(bumped,bumped)>1e-12)normalW=normalize(bumped);
  }`,
};

export function createGroundMaterial(B,scene,textures){
  const material=new B.PBRMaterial('PR natural ground',scene);
  material.roughness=.78;material.metallic=0;material.environmentIntensity=.75;material.specularIntensity=.45;
  class GroundPlugin extends B.MaterialPluginBase{
    constructor(){super(material,'PRGround',200,{PRGROUND:false});this._enable(true);}
    getClassName(){return'PRGroundPlugin';}
    prepareDefines(defines){defines.PRGROUND=true;}
    getAttributes(attributes){attributes.push('splat');}
    getSamplers(samplers){samplers.push('prForest','prDirt','prGravel','prRock');}
    isReadyForSubMesh(){return Object.values(textures).every(t=>t.isReady());}
    bindForSubMesh(uniforms){for(const [name,texture] of Object.entries(textures))uniforms.setTexture('pr'+name[0].toUpperCase()+name.slice(1),texture);}
    getCustomCode(type){return type==='vertex'?VERTEX:FRAGMENT;}
  }
  new GroundPlugin();
  return material;
}

// Телефонный вариант того же грунта. Полный PBR-проход на весь экран был самой дорогой
// частью кадра при взгляде вниз, поэтому свет считается короткой формулой (те же солнце,
// подсветки, небо окружения и фонарь), а тонмаппинг и туман остаются штатными.
const FAST_VERTEX={
  CUSTOM_VERTEX_DEFINITIONS:`attribute vec4 splat;attribute vec3 prNormal;varying vec4 vSplat;varying vec3 vPrPos;varying vec3 vPrNormal;`,
  CUSTOM_VERTEX_MAIN_END:`vSplat=splat;vPrPos=(finalWorld*vec4(positionUpdated,1.0)).xyz;vPrNormal=mat3(finalWorld)*prNormal;`,
};
// Вспомогательные выборки (второй поворот слоя и крупные пятна) — плавные и слабые:
// им хватает обычной выборки по уровню, без анизотропии в 8 проб.
const PR_SOFT=`
    vec3 prSoft(sampler2D map,vec2 q){
      vec2 dx=dFdx(q)*512.0,dy=dFdy(q)*512.0;
      return textureLod(map,q,0.25*log2(max(dot(dx,dx)*dot(dy,dy),1.0))).rgb;
    }`;
const PR_ROUGH=`
    float prFon(float mu){float m=1.0-mu;
      float g=dot(mat2(0.0571085289,-0.332181442,0.491881867,0.0714429953)*vec2(m,m*m),vec2(1.0,m*m));
      return (1.0+0.78*g)/(1.0+0.287793*0.78);}
    vec3 prRough(vec3 rho,vec3 n,vec3 v,float nv,vec3 l){
      float nl=max(0.0,dot(n,l));if(nl<=0.0)return vec3(0.0);
      float s=dot(l,v)-nl*nv,t=s>0.0?s/max(max(nl,nv),0.0001):s;
      float af=1.0/(1.0+0.287793*0.78),avg=af*(1.0+0.072488*0.78);
      vec3 single=vec3(af*(1.0+0.78*t));
      vec3 multi=rho*avg/(vec3(1.0)-rho*(1.0-avg))*max(0.0000001,1.0-prFon(nv))*max(0.0000001,1.0-prFon(nl))/max(0.0000001,1.0-avg);
      // 1/PI — как в PBR-шейдере движка: прямой свет солнца делится, небо — нет.
      return (single+multi)*nl*0.3183099;
    }
    // Блик солнца под скользящим углом (GGX, те же F0 и шероховатость, что у PBR-грунта).
    float prGloss(vec3 n,vec3 v,float nv,vec3 l){
      float nl=max(0.0,dot(n,l));if(nl<=0.0)return 0.0;
      vec3 h=normalize(l+v);float nh=max(0.0,dot(n,h)),vh=max(0.0,dot(v,h)),a2=0.370151;
      float d=nh*nh*(a2-1.0)+1.0,ggx=a2*0.3183099/(d*d);
      float seen=0.5/max(0.0001,nl*sqrt(nv*nv*(1.0-a2)+a2)+nv*sqrt(nl*nl*(1.0-a2)+a2));
      return ggx*seen*(0.018+0.982*pow(1.0-vh,5.0))*nl;
    }`;
const FAST_FRAGMENT={
  CUSTOM_FRAGMENT_DEFINITIONS:FRAGMENT.CUSTOM_FRAGMENT_DEFINITIONS.replace('vec3 prLayer(',PR_SOFT+`
    vec3 prLayer(`).replace('texture2D(map,q).rgb','prSoft(map,q)')+`
    varying vec3 vPrNormal;`+PR_ROUGH,
  CUSTOM_FRAGMENT_UPDATE_DIFFUSE:`{
    vec3 surfaceAlbedo=vec3(0.0);
    ${FRAGMENT.CUSTOM_FRAGMENT_UPDATE_ALBEDO.replace('texture2D(prDirt,prXZ/47.0)','prSoft(prDirt,prXZ/47.0)').replace('texture2D(prRock,prXZ/131.0)','prSoft(prRock,prXZ/131.0)')}
    vec3 n=normalize(vPrNormal);
    ${FRAGMENT.CUSTOM_FRAGMENT_BEFORE_LIGHTS.replaceAll('normalW','n')}
    // Шероховатый грунт отражает не по Ламберту: та же диффузная модель (EON), что в PBR.
    vec3 v=normalize(vEyePosition.xyz-vPrPos);float nv=max(0.0,dot(n,v));
    vec3 rho=clamp(surfaceAlbedo,vec3(0.1),vec3(1.0));
    vec3 light=mix(prHemiGround,prHemiSky,n.y*0.5+0.5)
      +prRough(rho,n,v,nv,prSunDirection)*prSunColor+prRough(rho,n,v,nv,prFillDirection)*prFillColor
      +(n.y>0.0?mix(prEnvSide,prEnvUp,n.y):mix(prEnvSide,prEnvDown,-n.y));
    if(prFlash.w>0.0){
      vec3 toLight=prFlash.xyz-vPrPos;float d2=max(dot(toLight,toLight),0.25);vec3 l=toLight*inversesqrt(d2);
      float cone=max(0.0,dot(-l,prFlashDirection.xyz));
      if(cone>prFlashDirection.w)light+=vec3(0.92,0.96,1.0)*(prFlash.w/d2)*pow(cone,18.0)*max(0.0,dot(n,l));
    }
    // Слабый отблеск неба под скользящим углом (зеркальная часть PBR).
    float gloss=0.018+0.05*pow(1.0-nv,4.0);
    baseColor.rgb=pow(surfaceAlbedo*light+prEnvSide*gloss+prGloss(n,v,nv,prSunDirection)*prSunColor+prGloss(n,v,nv,prFillDirection)*prFillColor,vec3(1.0/2.2));
  }`,
};
const FAST_UNIFORMS=['prHemiGround','prHemiSky','prSunColor','prSunDirection','prFillColor','prFillDirection','prEnvUp','prEnvSide','prEnvDown'];

/** Облучённость от неба окружения вдоль направления (как у PBR). */
export function environmentIrradiance(polynomial,x,y,z){
  const p=polynomial;if(!p)return[0,0,0];
  return['x','y','z'].map(c=>Math.max(0,p.x[c]*x+p.y[c]*y+p.z[c]*z+p.xx[c]*x*x+p.yy[c]*y*y+p.zz[c]*z*z+p.yz[c]*y*z+p.zx[c]*z*x+p.xy[c]*x*y));
}

export function createFastGroundMaterial(B,scene,textures){
  const material=new B.StandardMaterial('PR natural ground',scene);
  // Освещение выключено у стандартного шейдера: цвет уже посчитан плагином.
  material.disableLighting=true;material.emissiveColor=new B.Color3(1,1,1);material.specularColor=B.Color3.Black();material.diffuseColor=new B.Color3(1,1,1);
  const rgb=(color,scale)=>[color.r*scale,color.g*scale,color.b*scale];
  const directional=light=>{const d=light.direction,length=Math.hypot(d.x,d.y,d.z)||1;return{color:rgb(light.diffuse,light.intensity),direction:[-d.x/length,-d.y/length,-d.z/length]};};
  let cached=null,cachedFor;
  const staticLight=()=>{
    const environment=scene.environmentTexture,polynomial=environment?.sphericalPolynomial||null;
    if(cached&&cachedFor===polynomial)return cached;
    const lights=scene.lights,hemi=lights.find(l=>l.getClassName()==='HemisphericLight'),[sun,fill]=lights.filter(l=>l.getClassName()==='DirectionalLight');
    const level=(environment?.level??1)*(scene.environmentIntensity??1)*.75;
    const env=(x,y,z)=>environmentIrradiance(polynomial,x,y,z).map(v=>v*level);
    const sides=[env(1,0,0),env(-1,0,0),env(0,0,1),env(0,0,-1)];
    const a=sun?directional(sun):{color:[0,0,0],direction:[0,1,0]},b=fill?directional(fill):{color:[0,0,0],direction:[0,1,0]};
    cached={prHemiGround:hemi?rgb(hemi.groundColor,hemi.intensity):[0,0,0],prHemiSky:hemi?rgb(hemi.diffuse,hemi.intensity):[0,0,0],
      prSunColor:a.color,prSunDirection:a.direction,prFillColor:b.color,prFillDirection:b.direction,
      prEnvUp:env(0,1,0),prEnvSide:[0,1,2].map(i=>sides.reduce((sum,side)=>sum+side[i],0)/4),prEnvDown:env(0,-1,0)};
    cachedFor=polynomial;return cached;
  };
  class FastGroundPlugin extends B.MaterialPluginBase{
    constructor(){super(material,'PRGroundFast',200,{PRGROUNDFAST:false});this._enable(true);}
    getClassName(){return'PRGroundFastPlugin';}
    prepareDefines(defines){defines.PRGROUNDFAST=true;}
    getAttributes(attributes){attributes.push('splat','prNormal');}
    getSamplers(samplers){samplers.push('prForest','prDirt','prGravel','prRock');}
    getUniforms(){
      const ubo=[...FAST_UNIFORMS.map(name=>({name,size:3,type:'vec3'})),{name:'prFlash',size:4,type:'vec4'},{name:'prFlashDirection',size:4,type:'vec4'}];
      return{ubo,fragment:ubo.map(u=>`uniform ${u.type} ${u.name};`).join('')};
    }
    isReadyForSubMesh(){return Object.values(textures).every(t=>t.isReady());}
    bindForSubMesh(uniforms){
      for(const [name,texture] of Object.entries(textures))uniforms.setTexture('pr'+name[0].toUpperCase()+name.slice(1),texture);
      const light=staticLight();
      for(const name of FAST_UNIFORMS)uniforms.updateFloat3(name,...light[name]);
      const beam=scene.getLightByName?.('PR flashlight');
      if(beam&&beam.intensity>0){
        const p=beam.position,d=beam.direction,length=Math.hypot(d.x,d.y,d.z)||1;
        uniforms.updateFloat4('prFlash',p.x,p.y,p.z,beam.intensity);
        uniforms.updateFloat4('prFlashDirection',d.x/length,d.y/length,d.z/length,Math.cos(beam.angle/2));
      }else{uniforms.updateFloat4('prFlash',0,0,0,0);uniforms.updateFloat4('prFlashDirection',0,0,1,1);}
    }
    getCustomCode(type){return type==='vertex'?FAST_VERTEX:FAST_FRAGMENT;}
  }
  new FastGroundPlugin();
  return material;
}

/** Переводит меш на натуральный грунт; rockOnly — целиком камень (шапка холма). */
export function paintGround(B,mesh,material,rockOnly=false){
  const p=mesh.getVerticesData(B.VertexBuffer.PositionKind),splat=new Float32Array(p.length/3*4);
  for(let i=0,k=0;i<p.length;i+=3,k+=4)splat.set(rockOnly?[0,0,1,0]:surfaceWeights(p[i],p[i+2],p[i+1]),k);
  mesh.setVerticesData('splat',splat,false,4);mesh.useVertexColors=false;mesh.material=material;
  const normals=mesh.getVerticesData(B.VertexBuffer.NormalKind);
  if(normals)mesh.setVerticesData('prNormal',new Float32Array(normals),false,3);
}

/** Трава и камешки: один меш на участок, чтобы невидимые участки не рисовались. */
export function scatterGroundDetail(B,scene,mobile){
  const R=random(4021),tuft=[],pebble=[];
  const total=mobile?7000:18000;
  for(let tries=0;tries<total*3&&tuft.length+pebble.length<total;tries++){
    const x=-74+R()*148,z=-148+R()*296,y=L.terrainHeight(x,z),[dirt,gravel,rock,wet]=surfaceWeights(x,z,y);
    if(wet||rock>.3||insideBuilding(x,z,.25)||L.inTunnelCut(x,z)||Math.abs(z-L.riverCentreZ(x))<L.riverHalfWidth(x)+.4)continue;
    if(dirt<.15&&gravel<.15&&L.fbm(x*1.3,z*1.3)>.42)tuft.push({x,y,z,s:.6+R()*.9,a:R()*6.3});
    else if((dirt>.2||gravel>.2||R()<.06)&&R()<.45)pebble.push({x,y,z,s:.4+R()*R()*1.5,a:R()*6.3});
  }
  const blade=()=>{
    const positions=[],indices=[],colors=[];
    for(let i=0;i<11;i++){
      const a=i*2.4,lean=.04+(i%4)*.035,h=.13+(i%5)*.032,w=.008,bx=Math.cos(a)*.05,bz=Math.sin(a)*.05,o=positions.length/3;
      const sx=-Math.sin(a)*w,sz=Math.cos(a)*w,tx=bx+Math.cos(a)*lean,tz=bz+Math.sin(a)*lean;
      positions.push(bx-sx,0,bz-sz,bx+sx,0,bz+sz,(bx+tx)/2+sx*.7,h*.65,(bz+tz)/2+sz*.7,(bx+tx)/2-sx*.7,h*.65,(bz+tz)/2-sz*.7,tx+Math.cos(a)*.02,h,tz+Math.sin(a)*.02);
      indices.push(o,o+1,o+2,o,o+2,o+3,o+3,o+2,o+4);
      const low=[.045,.05,.014,1],high=i%3?[.19,.18,.045,1]:[.31,.19,.045,1];
      colors.push(...low,...low,...high,...high,...high);
    }
    return{positions,indices,colors};
  };
  const stone=()=>{
    const positions=[0,.045,0],indices=[],colors=[.2,.17,.13,1];
    for(let i=0;i<6;i++){const a=i*Math.PI/3,r=.06+(i%3)*.016;positions.push(Math.cos(a)*r,-.008,Math.sin(a)*r*.8);colors.push(.1,.085,.065,1);indices.push(0,1+i,1+(i+1)%6);}
    return{positions,indices,colors};
  };
  const material=new B.StandardMaterial('PR ground detail',scene);
  material.diffuseColor=new B.Color3(1,1,1);material.specularColor=B.Color3.Black();material.emissiveColor=new B.Color3(.025,.03,.012);material.backFaceCulling=false;material.twoSidedLighting=true;
  const build=(name,shape,items,size=30)=>{
    const cells=new Map();
    for(const item of items){const key=Math.floor(item.x/size)+':'+Math.floor(item.z/size);(cells.get(key)||cells.set(key,[]).get(key)).push(item);}
    for(const [key,list] of cells){
      const mesh=new B.Mesh(`PR ground ${name} ${key}`,scene),data=new B.VertexData(),{positions,indices,colors}=shape(),normals=[];
      for(let i=0;i<positions.length;i+=3)normals.push(0,1,0);
      Object.assign(data,{positions,indices,colors,normals});data.applyToMesh(mesh);
      const matrices=new Float32Array(list.length*16);
      list.forEach((it,i)=>{const c=Math.cos(it.a)*it.s,s=Math.sin(it.a)*it.s;matrices.set([c,0,-s,0,0,it.s,0,0,s,0,c,0,it.x,it.y-.01,it.z,1],i*16);});
      mesh.material=material;mesh.isPickable=false;mesh.checkCollisions=false;
      mesh.thinInstanceSetBuffer('matrix',matrices,16,true);mesh.thinInstanceRefreshBoundingInfo(false);
    }
  };
  build('grass',blade,tuft);build('pebbles',stone,pebble,60); // камешки дешёвые: крупнее участки, меньше вызовов
  return{tufts:tuft.length,pebbles:pebble.length};
}

/**
 * Рельеф был одним мешем на всю карту: стоило увидеть любой его кусок, и видеокарта
 * обрабатывала все вершины. Те же треугольники разложены по участкам, чтобы участки
 * вне кадра отсекались. Первый участок остаётся в исходном меше и сохраняет имя.
 */
export export function splitIntoTiles(B,scene,mesh,size=48){
  const indices=mesh.getIndices?.(),kinds=mesh.getVerticesDataKinds?.();
  if(!indices?.length||!kinds?.length)return[mesh];
  const data=kinds.map(kind=>({kind,values:mesh.getVerticesData(kind),stride:mesh.getVertexBuffer(kind).getSize()}));
  const positions=data.find(d=>d.kind===B.VertexBuffer.PositionKind).values,tiles=new Map();
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
    const key=Math.floor((positions[a]+positions[b]+positions[c])/3/size)+':'+Math.floor((positions[a+2]+positions[b+2]+positions[c+2])/3/size);
    (tiles.get(key)||tiles.set(key,[]).get(key)).push(indices[i],indices[i+1],indices[i+2]);
  }
  return[...tiles.values()].map((list,tile)=>{
    const remap=new Map(),order=[];
    const local=list.map(index=>{let next=remap.get(index);if(next===undefined){next=order.length;remap.set(index,next);order.push(index);}return next;});
    const target=tile?new B.Mesh(mesh.name+' tile '+tile,scene):mesh;
    for(const {kind,values,stride} of data){
      const part=new Float32Array(order.length*stride);
      order.forEach((from,to)=>{for(let k=0;k<stride;k++)part[to*stride+k]=values[from*stride+k];});
      target.setVerticesData(kind,part,false,stride);
    }
    target.setIndices(local,order.length);
    if(tile){target.material=mesh.material;target.useVertexColors=mesh.useVertexColors;target.receiveShadows=mesh.receiveShadows;target.isPickable=mesh.isPickable;}
    target.refreshBoundingInfo?.();
    return target;
  });
}

/** Подключает натуральную поверхность; без настоящего Babylon (тесты) оставляет прежние цвета. */
export function applyNaturalGround(B,scene,terrain,mobile){
  if(!B.MaterialPluginBase||!B.DynamicTexture||typeof document==='undefined')return null;
  const webglVersion=scene.getEngine?.()?.webGLVersion??1;
  // textureLod in the fast shader requires WebGL 2; use the supported PBR path otherwise.
  const pbr=!mobile||!B.StandardMaterial||webglVersion<2||new URLSearchParams(globalThis.location?.search||'').get('ground')==='pbr';
  const material=(pbr?createGroundMaterial:createFastGroundMaterial)(B,scene,createGroundTextures(B,scene,mobile?512:1024));
  paintGround(B,terrain,material);
  splitIntoTiles(B,scene,terrain);
  const cap=scene.getMeshByName('PR tunnel mountain cap');
  if(cap)paintGround(B,cap,material,true);
  return scatterGroundDetail(B,scene,mobile);
}
