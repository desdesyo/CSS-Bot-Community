/** Stage 1: сетчатый периметр с воротами, лес за оградой, течение воды, тёмный тоннель и фонарь. Только вид. */
import * as L from './poison-river-layout.mjs?v=stage1-mountain-r5';
import { leafTexture, leafMaterial, leafCloud, applySpatialThinInstances } from './poison-river-stage1-forest.mjs?v=stage1-dense-perimeter-r7';

export const FENCE=Object.freeze({halfX:76,halfZ:151.5,height:2.3,post:3,
  gates:Object.freeze([
    Object.freeze({id:'ct-main',side:'north',centre:63,width:9,state:'closed'}),
    Object.freeze({id:'t-breached',side:'south',centre:-62,width:9,state:'breached'}),
    Object.freeze({id:'west-service',side:'west',centre:62,width:9,state:'decorative'}),
  ])});
const random=seed=>{let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};};

/** Пролёты ограды по периметру; проёмы ворот исключены. */
export function planFence(){
  const {halfX,halfZ,post,gates}=FENCE,spans=[];
  const sides=[
    {side:'south',from:-halfX,to:halfX,point:t=>({x:t,z:-halfZ})},
    {side:'north',from:-halfX,to:halfX,point:t=>({x:t,z:halfZ})},
    {side:'west',from:-halfZ,to:halfZ,point:t=>({x:-halfX,z:t})},
    {side:'east',from:-halfZ,to:halfZ,point:t=>({x:halfX,z:t})},
  ];
  for(const s of sides){
    const cuts=gates.filter(g=>g.side===s.side).map(g=>[g.centre-g.width/2,g.centre+g.width/2]).sort((a,b)=>a[0]-b[0]);
    let from=s.from;
    for(const [a,b] of [...cuts,[s.to,s.to]]){
      const n=Math.ceil((a-from)/post);
      for(let i=0;i<n;i++)spans.push({side:s.side,a:s.point(from+(a-from)*i/n),b:s.point(from+(a-from)*(i+1)/n)});
      from=b;
    }
  }
  return{spans,gates};
}

/** Деревья за оградой (запад, юг, север; восток закрыт горным задником). */
export function planOuterForest({mobile=false}={}){
  const R=random(8812),count=mobile?420:900,trees=[];
  while(trees.length<count){
    const x=-135+R()*221,z=-212+R()*424;
    if(x>-78&&Math.abs(z)<153.5)continue;
    if(x<-84&&Math.abs(z-L.riverCentreZ(-84))<L.riverHalfWidth(-84)+5)continue;
    trees.push({x,z,y:outerHeight(x,z),s:.75+R()*.8,a:R()*6.3,kind:Math.floor(R()*4)});
  }
  return trees;
}
export function outerHeight(x,z){
  const cx=Math.max(-86.5,Math.min(86.5,x)),cz=Math.max(-161.5,Math.min(161.5,z)),out=Math.hypot(x-cx,z-cz);
  return L.renderTerrainHeight(cx,cz)+Math.min(1,out/45)*(5+9*L.fbm(x*.25,z*.25));
}

function canvas(B,scene,name,size,paint){
  const t=new B.DynamicTexture(name,{width:size,height:size},scene,true),g=t.getContext();
  g.clearRect(0,0,size,size);paint(g,size);t.update();
  t.wrapU=t.wrapV=B.Texture.WRAP_ADDRESSMODE;t.anisotropicFilteringLevel=8;return t;
}
function flat(B,scene,name,rgb,emissive=0){
  const m=new B.StandardMaterial(name,scene);m.diffuseColor=new B.Color3(...rgb);m.specularColor=new B.Color3(.05,.05,.05);
  m.emissiveColor=m.diffuseColor.scale(emissive);m.backFaceCulling=false;m.twoSidedLighting=true;return m;
}
function custom(B,scene,name,positions,indices,uvs,material){
  const mesh=new B.Mesh(name,scene),data=new B.VertexData(),normals=[];
  B.VertexData.ComputeNormals(positions,indices,normals);
  Object.assign(data,{positions,indices,normals});if(uvs)data.uvs=uvs;data.applyToMesh(mesh);
  mesh.material=material;return mesh;
}
const still=mesh=>{mesh.isPickable=false;mesh.checkCollisions=false;mesh.freezeWorldMatrix();return mesh;};

function buildFence(B,scene){
  const {spans}=planFence(),h=FENCE.height;
  const link=canvas(B,scene,'PR chain link',128,(g,S)=>{
    g.strokeStyle='#aeb6b4';g.lineWidth=3;
    for(let k=-S;k<=S*2;k+=16){g.beginPath();g.moveTo(k,0);g.lineTo(k+S,S);g.stroke();g.beginPath();g.moveTo(k,S);g.lineTo(k+S,0);g.stroke();}
  });
  link.hasAlpha=true;
  const mesh=flat(B,scene,'PR fence mesh',[.55,.58,.56],.1);mesh.diffuseTexture=link;mesh.transparencyMode=B.Material.MATERIAL_ALPHATEST;
  const metal=flat(B,scene,'PR fence steel',[.23,.26,.27],.08),wire=flat(B,scene,'PR barbed wire',[.36,.33,.29],.12);
  const y=p=>L.renderTerrainHeight(p.x,p.z);
  const positions=[],indices=[],uvs=[],posts=[],lines=[];
  const panel=(a,b,ay,by,height)=>{
    const o=positions.length/3,len=Math.hypot(b.x-a.x,b.z-a.z);
    positions.push(a.x,ay+.08,a.z,b.x,by+.08,b.z,b.x,by+height,b.z,a.x,ay+height,a.z);
    uvs.push(0,0,len/.7,0,len/.7,height/.7,0,height/.7);indices.push(o,o+1,o+2,o,o+2,o+3);
  };
  for(const s of spans){
    // склоны делят пролёт, чтобы сетка не висела над рельефом
    const parts=Math.max(1,Math.ceil(Math.abs(y(s.b)-y(s.a))/.8));
    for(let i=0;i<parts;i++){
      const at=t=>({x:s.a.x+(s.b.x-s.a.x)*t,z:s.a.z+(s.b.z-s.a.z)*t}),a=at(i/parts),b=at((i+1)/parts),ay=y(a),by=y(b);
      panel(a,b,ay,by,h);
      posts.push({x:a.x,y:ay,z:a.z});
      for(const [lift,out] of [[h+.04,0],[h+.22,.1],[h+.4,.2]]){
        const inward=p=>new B.Vector3(p.x-Math.sign(p.x)*(s.side==='east'||s.side==='west'?out:0),(p===a?ay:by)+lift,p.z-Math.sign(p.z)*(s.side==='north'||s.side==='south'?out:0));
        const from=inward(a),to=inward(b),line=[from];
        for(let k=1;k<12;k++){const p=B.Vector3.Lerp(from,to,k/12),j=k%2?.055:-.055;line.push(new B.Vector3(p.x+j*.6,p.y+j,p.z+j*.6));}
        line.push(to);lines.push(line);
      }
    }
  }
  still(custom(B,scene,'PR perimeter chain-link mesh',positions,indices,uvs,mesh));
  const barbs=B.MeshBuilder.CreateLineSystem('PR perimeter barbed wire',{lines},scene);barbs.color=new B.Color3(.3,.27,.23);still(barbs);
  const post=B.MeshBuilder.CreateBox('PR perimeter posts',{width:.11,depth:.11,height:h+.45},scene);post.material=metal;
  post.thinInstanceSetBuffer('matrix',new Float32Array(posts.flatMap(p=>[1,0,0,0,0,1,0,0,0,0,1,0,p.x,p.y+(h+.45)/2,p.z,1])),16,true);
  post.thinInstanceRefreshBoundingInfo(false);post.isPickable=false;
  const rust=flat(B,scene,'PR gate paint',[.34,.2,.14],.1),sign=flat(B,scene,'PR gate sign',[.92,.74,.16],.35);
  const box=(name,size,x,yy,z,material,ry=0,rz=0)=>{const m=B.MeshBuilder.CreateBox(name,{width:size[0],height:size[1],depth:size[2]},scene);m.position.set(x,yy,z);m.rotation.set(0,ry,rz);m.material=material;return still(m);};
  for(const g of FENCE.gates){
    const alongX=g.side==='north'||g.side==='south',fixed=alongX?(g.side==='north'?1:-1)*FENCE.halfZ:(g.side==='east'?1:-1)*FENCE.halfX;
    const at=t=>alongX?{x:t,z:fixed}:{x:fixed,z:t},turn=alongX?0:Math.PI/2;
    for(const end of [-1,1]){
      const hinge=at(g.centre+end*g.width/2),base=y(hinge);
      box('PR gate pillar '+g.id+end,[.45,3.4,.45],hinge.x,base+1.7,hinge.z,metal);
      // сорванная створка отогнута внутрь и накренена
      const broken=g.state==='breached'&&end===1,open=broken?1.15:0,half=g.width/2-.25;
      const c=at(g.centre+end*(g.width/2-half/2*Math.cos(open))),inset=-Math.sign(fixed)*half/2*Math.sin(open);
      const cx=c.x+(alongX?0:inset),cz=c.z+(alongX?inset:0),ry=turn+(alongX?end*open:-end*open),tilt=broken?-.16:0;
      for(const lift of [.25,1.35,2.45])box('PR gate rail '+g.id+end+lift,[half,.13,.1],cx,base+lift,cz,rust,ry,tilt);
      for(let k=0;k<=6;k++){const d=(k/6-.5)*half;box('PR gate bar '+g.id+end+k,[.07,2.35,.07],cx+Math.cos(ry)*d,base+1.32+Math.sin(tilt)*d,cz-Math.sin(ry)*d,rust,ry,tilt);}
      if(end===-1){const s=at(g.centre-g.width/2-1.1);box('PR gate warning sign '+g.id,alongX?[1.1,.7,.08]:[.08,.7,1.1],s.x,y(s)+1.6,s.z,sign);}
    }
  }
  return{spans:spans.length,posts:posts.length,wires:lines.length,gates:FENCE.gates.length};
}

function buildSurroundings(B,scene,mobile){
  const ground=flat(B,scene,'PR outer forest floor',[.2,.17,.09],.05),step=6;
  const positions=[],indices=[];
  const xs=[],zs=[];for(let x=-150;x<-87;x+=step)xs.push(x);for(let x=-87;x<87;x+=step)xs.push(x);xs.push(87);
  for(let z=-228;z<-162;z+=step)zs.push(z);for(let z=-162;z<162;z+=step)zs.push(z);for(let z=162;z<=228;z+=step)zs.push(z);
  for(const z of zs)for(const x of xs)positions.push(x,outerHeight(x,z)-.12,z);
  for(let j=0;j<zs.length-1;j++)for(let i=0;i<xs.length-1;i++){
    if(xs[i]>=-87&&zs[j]>=-162&&zs[j+1]<=162)continue;
    const a=j*xs.length+i,w=xs.length;indices.push(a,a+w,a+1,a+1,a+w,a+w+1);
  }
  still(custom(B,scene,'PR outer forest ground',positions,indices,null,ground));
  const plan=planOuterForest({mobile});
  const texture=leafTexture(B,scene);
  ['#14301f','#b06a18','#9a3014','#bd961c'].forEach((hex,kind)=>{
    let crown;
    if(kind===0){
      crown=B.MeshBuilder.CreateCylinder('PR outer spruce',{height:8,diameterTop:0,diameterBottom:3.6,tessellation:7},scene);
      crown.position.y=4.6;crown.bakeCurrentTransformIntoVertices();crown.material=flat(B,scene,'PR outer spruce needles',[.08,.17,.11],.12);
    }else crown=leafCloud(B,scene,'PR outer broadleaf '+kind,{cards:52,size:1.8,cy:4.4,rx:2.3,ry:2.8,seed:501+kind},leafMaterial(B,scene,'PR outer foliage '+kind,hex,texture));
    const list=plan.filter(p=>p.kind===kind);
    applySpatialThinInstances(crown,list,group=>{
      const matrices=new Float32Array(group.length*16);
      group.forEach((p,i)=>matrices.set([Math.cos(p.a)*p.s,0,-Math.sin(p.a)*p.s,0,0,p.s,0,0,Math.sin(p.a)*p.s,0,Math.cos(p.a)*p.s,0,p.x,p.y-.5,p.z,1],i*16));
      return matrices;
    },'outer-forest-'+kind,mobile?72:48);
  });
  return{trees:plan.length};
}

/** Мелкая рябь: карта нормалей сдвигается по течению реки и водопада. */
function animateWater(B,scene){
  const ripple=canvas(B,scene,'PR water ripples',256,(g,S)=>{
    const img=g.createImageData(S,S),k=Math.PI*2/S;
    const h=(x,y)=>Math.sin(k*(3*x+y))+.6*Math.sin(k*(5*y-2*x)+1.7)+.4*Math.sin(k*(9*x+7*y)+.6)+.25*Math.sin(k*(13*y-11*x));
    for(let y=0;y<S;y++)for(let x=0;x<S;x++){
      const nx=(h(x-1,y)-h(x+1,y))*2.2,ny=(h(x,y-1)-h(x,y+1))*2.2,l=Math.hypot(nx,ny,1),i=(y*S+x)*4;
      img.data.set([128+nx/l*127,128+ny/l*127,128+127/l,255],i);
    }
    g.putImageData(img,0,0);
  });
  const moving=[];
  for(const name of ['PR toxic river','PR mountain source stream','PR mountain source waterfall','PR mountain source spring pool']){
    const mesh=scene.getMeshByName(name);if(!mesh?.material)continue;
    const p=mesh.getVerticesData(B.VertexBuffer.PositionKind),uv=new Float32Array(p.length/3*2);
    for(let i=0,j=0;i<p.length;i+=3,j+=2){uv[j]=(p[i]+(name.endsWith('waterfall')?p[i+1]:0))/11;uv[j+1]=p[i+2]/11;}
    mesh.setVerticesData(B.VertexBuffer.UVKind,uv);
    if(!moving.includes(mesh.material)){mesh.material.bumpTexture=ripple;moving.push(mesh.material);}
  }
  ripple.level=.28;
  scene.onBeforeRenderObservable.add(()=>{const t=performance.now()/1000;ripple.uOffset=(t*.11)%1;ripple.vOffset=(t*.023)%1;});
  return{animatedMaterials:moving.length};
}

/** Тоннель не получает небесный свет; фонарь включается клавишей F или кнопкой. */
export function setupTunnelAndFlashlight(B,scene){
  const inner=new Set(['PR tunnel aged concrete','PR tunnel worn floor']);
  const dark=scene.meshes.filter(m=>inner.has(m.material?.name)&&m.visibility>0);
  for(const m of new Set(dark.map(mesh=>mesh.material))){m.emissiveColor=new B.Color3(.002,.0025,.004);if('maxSimultaneousLights' in m)m.maxSimultaneousLights=Math.min(8,scene.lights.length);}
  const beam=new B.SpotLight('PR flashlight',B.Vector3.Zero(),new B.Vector3(0,0,1),.72,18,scene);
  beam.diffuse=new B.Color3(.92,.96,1);beam.specular=new B.Color3(.5,.47,.4);beam.intensity=0;beam.range=34;
  // Restrict the light to the authored world meshes explicitly; viewmodel remains excluded.
  beam.includedOnlyMeshes=scene.meshes.filter(m=>m.isVisible&&m.visibility>0&&m.renderingGroupId!==1);
  const flashlightAudit=()=>({name:beam.name,intensity:beam.intensity,position:{x:beam.position.x,y:beam.position.y,z:beam.position.z},direction:{x:beam.direction.x,y:beam.direction.y,z:beam.direction.z},includedMeshCount:beam.includedOnlyMeshes?.length||0,tunnelMeshes:(beam.includedOnlyMeshes||[]).filter(m=>['PR tunnel aged concrete','PR tunnel worn floor'].includes(m.material?.name)).map(m=>m.name),enabled:beam.intensity>0});
  if(typeof window!=='undefined')window.__SOLO_FLASHLIGHT_AUDIT__=flashlightAudit;
  const requiredLights=Math.min(8,scene.lights.length);
  for(const material of scene.materials)if('maxSimultaneousLights' in material)material.maxSimultaneousLights=Math.max(material.maxSimultaneousLights||4,requiredLights);
  let manual=null;
  const onKey=e=>{if(e.code==='KeyF'&&!e.repeat)manual=!(beam.intensity>0);};
  const button=typeof document==='undefined'?null:document.body.appendChild(document.createElement('button'));
  if(button){
    button.id='flashlightButton';button.type='button';button.textContent='ФОНАРЬ · F';
    button.style.cssText='position:fixed;right:12px;top:104px;z-index:41;padding:8px 10px;font-size:10px;background:#101a20d9;border-color:#64736d;touch-action:manipulation';
    button.addEventListener('click',()=>{manual=!(beam.intensity>0);});
    window.addEventListener('keydown',onKey);
  }
  let wasInside=false,viewmodelExcluded=false;
  const observer=scene.onBeforeRenderObservable.add(()=>{
    const camera=scene.activeCamera;if(!camera)return;
    // фонарь стоит у глаз: без исключения он выжигает добела оружие и руки перед камерой
    if(!viewmodelExcluded){const own=scene.meshes.filter(m=>m.renderingGroupId===1);if(own.length){beam.excludedMeshes=own;viewmodelExcluded=true;}}
    const eye=camera.globalPosition,ahead=camera.getForwardRay(1).direction,inside=L.inTunnelCut(eye.x,eye.z);
    if(inside!==wasInside){manual=null;wasInside=inside;}
    beam.position.copyFrom(eye);beam.direction.copyFrom(ahead);
    beam.intensity=(manual??inside)?(inside?34:3):0;
    // Выключенный прожектор всё равно считался бы в каждом пикселе карты: отключаем его целиком.
    const lit=beam.intensity>0;
    if(lit!==beam.isEnabled?.()&&beam.setEnabled){
      const frozen=scene.materials.filter(m=>m.isFrozen);
      for(const m of frozen)m.unfreeze();
      beam.setEnabled(lit);
      scene.executeWhenReady?.(()=>{for(const m of frozen)m.freeze();});
    }
    button?.setAttribute('aria-pressed',String(beam.intensity>0));
  });
  scene.onDisposeObservable?.addOnce?.(()=>{scene.onBeforeRenderObservable.remove(observer);window.removeEventListener('keydown',onKey);button?.remove();if(typeof window!=='undefined'&&window.__SOLO_FLASHLIGHT_AUDIT__===flashlightAudit)delete window.__SOLO_FLASHLIGHT_AUDIT__;beam.dispose();});
  return{darkMeshes:dark.length,flashlight:beam.name};
}

export function buildStage1Environment(B,scene,mobile=false){
  if(!B?.DynamicTexture||!B?.VertexData||!B?.SpotLight||typeof document==='undefined')return null;
  const fence=buildFence(B,scene),surroundings=buildSurroundings(B,scene,mobile),water=animateWater(B,scene);
  // The flashlight is installed once by the runtime, after every world mesh exists.
  return{fence,surroundings,water};
}
