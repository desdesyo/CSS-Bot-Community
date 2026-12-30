/** Меши зданий A/B: по одному объединённому мешу на материал, отдельные невидимые коллайдеры. */
import { planBuildings } from './poison-river-buildings.mjs';

// цвет, узор, размер плитки в метрах, блеск, свечение, прозрачность
const MATERIALS={
  labOuter:{c:'#c9ccc0',p:'panels',tile:3}, labInner:{c:'#e3e6df',p:'wainscot',tile:4.6,glow:.14},
  labFloor:{c:'#9fa8a6',p:'tiles',tile:2.4,glow:.06,spec:.25},
  serverOuter:{c:'#8b98a6',p:'ribs',tile:2.4,glow:.1}, serverInner:{c:'#a9b3bd',p:'panels',tile:3,glow:.2},
  raisedFloor:{c:'#77818c',p:'raised',tile:2.4,glow:.18,spec:.2},
  plinth:{c:'#6c6d68',p:'concrete',tile:3}, roof:{c:'#565a58',p:'concrete',tile:4}, frame:{c:'#33393c'},
  accent:{c:'#2f8f63',glow:.12}, accentB:{c:'#2a7fc4',glow:.3}, ceiling:{c:'#b4babd',p:'panels',tile:3,glow:.26}, hazard:{c:'#d9a514',p:'hazard',tile:.5,glow:.08},
  steel:{c:'#9aa3a8',p:'brushed',tile:1,spec:.5,glow:.05}, dark:{c:'#25282c',spec:.15}, cabinet:{c:'#b9bfc0',glow:.08},
  wood:{c:'#8a6a45',p:'wood',tile:1.2,glow:.06}, fabric:{c:'#2b3550'}, cardboard:{c:'#a07c4f',glow:.05},
  rack:{c:'#1d2126',p:'ribs',tile:.4,spec:.3}, cooler:{c:'#c3cbcf',glow:.06},
  vanWhite:{c:'#dfe2e0',spec:.4}, vanBlack:{c:'#252a30',spec:.4}, tyre:{c:'#141414'}, dish:{c:'#cfd4d6',spec:.3},
  generator:{c:'#4f6b3a',spec:.2}, barrelBlue:{c:'#245a96',spec:.3}, barrelYellow:{c:'#d6a21c',spec:.3}, barrelRed:{c:'#a32a20',spec:.3},
  cableBlue:{c:'#2268b0'}, cableYellow:{c:'#cf9d18'},
  liquidGreen:{c:'#38d86a',glow:.55}, liquidBlue:{c:'#2f9df0',glow:.55}, liquidRed:{c:'#e2473a',glow:.45}, liquidAmber:{c:'#eda21f',glow:.5},
  screenGreen:{c:'#2fe39a',p:'screen',tile:.8,glow:1}, screenBlue:{c:'#4fb4ff',p:'screen',tile:.8,glow:1},
  ledGreen:{c:'#4dff7a',glow:1}, ledBlue:{c:'#47b9ff',glow:1}, ledAmber:{c:'#ffb52e',glow:1}, ledRed:{c:'#ff4438',glow:1},
  lamp:{c:'#eef7ff',glow:1}, lampWarm:{c:'#ffe3ae',glow:1},
  glass:{c:'#a9d8e0',alpha:.28,spec:.9,glow:.08},
};

function paint(g,size,spec){
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  g.fillStyle=spec.c;g.fillRect(0,0,size,size);
  const speck=(n,a)=>{for(let i=0;i<n;i++){g.fillStyle=rnd()<.5?`rgba(0,0,0,${a*rnd()})`:`rgba(255,255,255,${a*rnd()*.8})`;const s=1+rnd()*5;g.fillRect(rnd()*size,rnd()*size,s,s);}};
  const line=(x,y,w,h,c='rgba(0,0,0,.34)')=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  speck(1600,.1);
  const p=spec.p,s=size;
  if(p==='panels'){for(const x of [0,s/2]){line(x,0,3,s);line(x+3,0,2,s,'rgba(255,255,255,.2)');}line(0,s*.5,s,3);for(const x of [12,s/2-14,s/2+12,s-14])for(const y of [12,s/2-12,s/2+14,s-12])line(x,y,4,4);}
  if(p==='wainscot'){line(0,s*.74,s,s*.26,'rgba(70,95,90,.28)');line(0,s*.73,s,s*.025,'#2f8f63');for(let x=0;x<s;x+=s/4)line(x,0,2,s,'rgba(0,0,0,.16)');}
  if(p==='tiles'){for(let i=0;i<4;i++)for(let j=0;j<4;j++)if((i+j)%2)line(i*s/4,j*s/4,s/4,s/4,'rgba(0,0,0,.09)');for(let i=0;i<4;i++){line(i*s/4,0,2,s);line(0,i*s/4,s,2);}}
  if(p==='raised'){for(let i=0;i<4;i++){line(i*s/4,0,3,s,'rgba(0,0,0,.5)');line(0,i*s/4,s,3,'rgba(0,0,0,.5)');}for(let i=0;i<4;i++)for(let j=0;j<4;j++)if((i*3+j)%5===0)for(let a=12;a<s/4-8;a+=10)for(let b=12;b<s/4-8;b+=10)line(i*s/4+a,j*s/4+b,4,4,'rgba(0,0,0,.55)');}
  if(p==='ribs'){for(let x=0;x<s;x+=s/16){line(x,0,4,s);line(x+4,0,4,s,'rgba(255,255,255,.13)');}line(0,0,s,4);}
  if(p==='concrete'){speck(2600,.2);line(0,0,s,2);line(0,0,2,s);}
  if(p==='hazard'){g.fillStyle='#17140c';for(let x=-s;x<s*2;x+=s/2){g.beginPath();g.moveTo(x,0);g.lineTo(x+s/4,0);g.lineTo(x+s/4-s,s);g.lineTo(x-s,s);g.fill();}}
  if(p==='brushed')for(let i=0;i<500;i++)line(rnd()*s,rnd()*s,20+rnd()*80,1,`rgba(${rnd()<.5?'0,0,0':'255,255,255'},.1)`);
  if(p==='wood')for(let i=0;i<160;i++)line(0,rnd()*s,s,1+rnd()*3,`rgba(50,25,8,${.08+rnd()*.2})`);
  if(p==='screen'){g.fillStyle='#061019';g.fillRect(0,0,s,s);for(let y=14;y<s-10;y+=14)line(10,y,20+rnd()*(s-60),5,spec.c);g.strokeStyle=spec.c;g.lineWidth=3;g.beginPath();g.moveTo(0,s*.7);for(let x=0;x<=s;x+=16)g.lineTo(x,s*.55+rnd()*s*.3);g.stroke();}
}

function texture(B,scene,name,size,draw){
  const t=new B.DynamicTexture(name,{width:size[0],height:size[1]},scene,true);draw(t.getContext(),size[0],size[1]);t.update();return t;
}
function material(B,scene,key){
  const spec=MATERIALS[key],m=new B.StandardMaterial('PR building '+key,scene),color=B.Color3.FromHexString(spec.c);
  if(spec.p){
    const t=texture(B,scene,'PR building tex '+key,[256,256],(g,w)=>paint(g,w,spec));t.anisotropicFilteringLevel=8;
    m.diffuseTexture=t;m.diffuseColor=new B.Color3(1,1,1);
    if(spec.glow){m.emissiveTexture=t;m.emissiveColor=new B.Color3(spec.glow,spec.glow,spec.glow);}
  }else{m.diffuseColor=color;if(spec.glow)m.emissiveColor=color.scale(spec.glow);}
  if(spec.glow===1){m.disableLighting=true;m.emissiveColor=spec.p?new B.Color3(1,1,1):color;}
  m.specularColor=new B.Color3(1,1,1).scale((spec.spec||.04)*.5);
  if(spec.alpha){m.alpha=spec.alpha;m.backFaceCulling=false;}
  return m;
}

/** Треугольники с внешней нормалью n; порядок обхода выбирается под левостороннюю систему Babylon. */
function pushTriangle(data,i,j,k,n){
  const p=data.positions,ax=p[j*3]-p[i*3],ay=p[j*3+1]-p[i*3+1],az=p[j*3+2]-p[i*3+2],bx=p[k*3]-p[i*3],by=p[k*3+1]-p[i*3+1],bz=p[k*3+2]-p[i*3+2];
  const dot=(ay*bz-az*by)*n[0]+(az*bx-ax*bz)*n[1]+(ax*by-ay*bx)*n[2];
  if(dot>0)data.indices.push(i,k,j);else data.indices.push(i,j,k);
}
function vertex(data,pos,n,uv,shade){
  data.positions.push(...pos);data.normals.push(...n);data.uvs.push(...uv);data.colors.push(shade,shade,shade,1);return data.positions.length/3-1;
}
/** Простое запечённое затемнение у пола. */
const shadeAt=(y,floor,n)=>n[1]<-.5?.72:n[1]>.5?1:.7+.3*Math.min(1,Math.max(0,(y-floor)/1.3));

export function appendBox(data,b,tile,floor){
  const half=[b.w/2,b.h/2,b.d/2],centre=[b.x,b.y,b.z];
  for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
    const n=[0,0,0];n[axis]=sign;const [u,v]=axis===0?[2,1]:axis===1?[0,2]:[0,1];
    const ids=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([su,sv])=>{
      const p=centre.slice();p[axis]+=sign*half[axis];p[u]+=su*half[u];p[v]+=sv*half[v];
      return vertex(data,p,n,[p[u]/tile,(p[v]-(v===1?floor:0))/tile],shadeAt(p[1],floor,n));
    });
    pushTriangle(data,ids[0],ids[1],ids[2],n);pushTriangle(data,ids[0],ids[2],ids[3],n);
  }
}
export function appendCylinder(data,c,tile,floor){
  const axis={x:0,y:1,z:2}[c.axis],u=(axis+1)%3,v=(axis+2)%3,centre=[c.x,c.y,c.z];
  const ring=(end,a)=>{const r=end<0?c.r:c.top,p=centre.slice();p[axis]+=end*c.h/2;p[u]+=Math.cos(a)*r;p[v]+=Math.sin(a)*r;return p;};
  for(let s=0;s<c.seg;s++){
    const a0=s/c.seg*Math.PI*2,a1=(s+1)/c.seg*Math.PI*2;
    const side=[[-1,a0,s],[-1,a1,s+1],[1,a1,s+1],[1,a0,s]].map(([end,a,k])=>{
      const n=[0,0,0];n[u]=Math.cos(a);n[v]=Math.sin(a);const p=ring(end,a);
      return vertex(data,p,n,[k/c.seg*Math.PI*2*c.r/tile,(end+1)/2*c.h/tile],shadeAt(p[1],floor,n));
    });
    const mid=[0,0,0];mid[u]=Math.cos((a0+a1)/2);mid[v]=Math.sin((a0+a1)/2);
    pushTriangle(data,side[0],side[1],side[2],mid);pushTriangle(data,side[0],side[2],side[3],mid);
    for(const end of [-1,1]){
      const n=[0,0,0];n[axis]=end;const c0=centre.slice();c0[axis]+=end*c.h/2;
      const ids=[c0,ring(end,a0),ring(end,a1)].map(p=>vertex(data,p,n,[p[u]/tile,p[v]/tile],shadeAt(p[1],floor,n)));
      pushTriangle(data,ids[0],ids[1],ids[2],n);
    }
  }
}

export function buildBuildings(B,scene,floors){
  if(!B?.VertexData||!B?.Mesh||!B?.DynamicTexture||typeof document==='undefined')return buildColliders(B,scene);
  const plan=planBuildings(),groups=new Map();
  const group=key=>groups.get(key)||groups.set(key,{positions:[],normals:[],uvs:[],colors:[],indices:[]}).get(key);
  for(const b of plan.boxes)appendBox(group(b.mat),b,MATERIALS[b.mat].tile||1,floors[b.id]);
  for(const c of plan.cylinders)appendCylinder(group(c.mat),c,MATERIALS[c.mat].tile||1,floors[c.id]);
  for(const [key,data] of groups){
    const mesh=new B.Mesh('PR building '+key,scene),vd=new B.VertexData();
    Object.assign(vd,data);vd.applyToMesh(mesh);mesh.material=material(B,scene,key);mesh.isPickable=false;
    if(!MATERIALS[key].glow||MATERIALS[key].glow<1)mesh.useVertexColors=true;else mesh.useVertexColors=false;
  }
  plan.signs.forEach((s,i)=>{
    const px=Math.round(128*s.w/s.h);
    const t=texture(B,scene,'PR building sign tex '+i,[px,128],(g,w,h)=>{
      g.fillStyle=s.bg;g.fillRect(0,0,w,h);g.strokeStyle=s.fg;g.lineWidth=5;g.strokeRect(8,8,w-16,h-16);
      g.fillStyle=s.fg;g.textAlign='center';g.textBaseline='middle';let size=72;
      do{g.font=`bold ${size}px Arial, sans-serif`;size-=4;}while(g.measureText(s.text).width>w-40&&size>20);
      g.fillText(s.text,w/2,h/2+3);
    });
    const plane=B.MeshBuilder.CreatePlane('PR building sign '+i,{width:s.w,height:s.h},scene),m=new B.StandardMaterial('PR building sign mat '+i,scene);
    // плоскость Babylon смотрит на -z; разворачиваем к зрителю
    plane.position.set(s.x,s.y,s.z);plane.rotation.y={south:0,west:Math.PI/2,north:Math.PI,east:-Math.PI/2}[s.facing];
    m.emissiveTexture=t;m.disableLighting=true;plane.material=m;plane.isPickable=false;
  });
  const pool=warm=>{
    const t=texture(B,scene,'PR building light pool '+warm,[128,128],(g,w)=>{
      const r=g.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);r.addColorStop(0,warm?'#4a361c':'#26333d');r.addColorStop(1,'#000000');g.fillStyle=r;g.fillRect(0,0,w,w);
    });
    const m=new B.StandardMaterial('PR building light pool mat '+warm,scene);
    m.emissiveTexture=t;m.disableLighting=true;m.alpha=.99;m.alphaMode=B.Engine?.ALPHA_ADD??1;m.disableDepthWrite=true;return m;
  };
  const pools=[pool(false),pool(true)];
  plan.lamps.forEach((l,i)=>{
    const disc=B.MeshBuilder.CreatePlane('PR building glow '+i,{size:l.r*2},scene);
    disc.position.set(l.x,floors[l.id]+.075,l.z);disc.rotation.x=Math.PI/2;disc.material=pools[l.warm?1:0];disc.isPickable=false;
  });
  return buildColliders(B,scene,plan);
}
function buildColliders(B,scene,plan=planBuildings()){
  plan.colliders.forEach((c,i)=>{
    const mesh=B.MeshBuilder.CreateBox('PR building collider '+c.id+' '+i,{width:c.w,height:c.h,depth:c.d},scene);
    mesh.position.set(c.x,c.y,c.z);mesh.visibility=0;
  });
  return plan;
}
