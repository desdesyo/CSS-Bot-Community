/**
 * Этап 4: здания A (лаборатория) и B (серверный комплекс) с интерьерами.
 * planBuildings() — чистое описание геометрии и коллизий (проверяется тестами),
 * buildBuildings() — создаёт меши Babylon. Всё стоит внутри зон A/B: тропы и AWP-линии не затрагиваются.
 */
import * as L from './poison-river-layout.mjs';

export const WALL_HEIGHT=4.6;
const DOOR=3.2,DOOR_TOP=3.0;
const zoneFrame=name=>{const z=L.ZONES[name],c=L.planToWorld((z.u0+z.u1)/2,(z.v0+z.v1)/2);return{x:c.x,z:c.z,y:L.ELEVATIONS[name],halfX:(z.u1-z.u0)*L.METRES_PER_UNIT/2,halfZ:(z.v1-z.v0)*L.METRES_PER_UNIT/2};};
export const BUILDINGS=Object.freeze({
  A:{...zoneFrame('A'),w:22,d:23,
    doors:{west:[{at:-4.1,w:DOOR}],north:[{at:1,w:DOOR}],east:[{at:5,w:DOOR}],south:[{at:-5,w:DOOR}]},
    windows:{west:[3.5,7.8],north:[-7,-3.6,6,8.8],east:[-7,-2.8,9],south:[1,4.6,8.2]}},
  B:{...zoneFrame('B'),w:22,d:22,
    doors:{east:[{at:-3.3,w:DOOR}],south:[{at:-3.4,w:DOOR}],west:[{at:6,w:DOOR}],north:[{at:4,w:DOOR}]},
    windows:{east:[3,6.2],south:[4,7.4],west:[-7.5,-3],north:[-7,-2]}},
});

/** Накопитель деталей в локальных координатах здания: x — восток, y — от пола, z — север. */
function kit(id){
  const F=BUILDINGS[id],boxes=[],cylinders=[],colliders=[],signs=[],lamps=[];
  const box=(mat,x,y,z,w,h,d,solid=false)=>{boxes.push({id,mat,x:F.x+x,y:F.y+y,z:F.z+z,w,h,d});if(solid)collide(x,y,z,w,h,d);};
  const collide=(x,y,z,w,h,d)=>colliders.push({id,x:F.x+x,y:F.y+y,z:F.z+z,w,h,d});
  const cyl=(mat,x,y,z,r,h,axis='y',solid=false,top=r,seg=16)=>{cylinders.push({id,mat,x:F.x+x,y:F.y+y,z:F.z+z,r,h,axis,top,seg});if(solid)collide(x,y,z,r*1.8,h,r*1.8);};
  const sign=(text,x,y,z,facing,w=4,h=1,bg='#1f3a2a',fg='#f1ead2')=>signs.push({id,text,x:F.x+x,y:F.y+y,z:F.z+z,facing,w,h,bg,fg});
  const lamp=(x,y,z,w,d,warm=false,pool=true)=>{box(warm?'lampWarm':'lamp',x,y,z,w,.08,d);box('frame',x,y+.08,z,w+.16,.08,d+.16);if(pool)lamps.push({id,x:F.x+x,y:F.y+.075,z:F.z+z,r:Math.max(w,d)*1.5,warm});};
  return{F,box,cyl,sign,lamp,collide,out:{boxes,cylinders,colliders,signs,lamps}};
}

/** Стена вдоль оси с проёмами: наружная и внутренняя обшивка плюс общий коллайдер. */
function wall(k,side,doors,windows,outMat,inMat){
  const {F}=k,accent=outMat==='serverOuter'?'accentB':'accent',alongX=side==='north'||side==='south',half=(alongX?F.w:F.d)/2,sign=side==='north'||side==='east'?1:-1,off=sign*(alongX?F.d:F.w)/2;
  const holes=[...doors.map(o=>({a:o.at-o.w/2,b:o.at+o.w/2,y0:0,y1:DOOR_TOP,door:true})),...windows.map(at=>({a:at-.95,b:at+.95,y0:1.15,y1:2.85}))].sort((p,q)=>p.a-q.a);
  const put=(a,b,y0,y1,solid=true)=>{
    if(b-a<.01||y1-y0<.01)return;
    const mid=(a+b)/2,len=b-a,y=(y0+y1)/2,h=y1-y0;
    for(const [shift,mat] of [[.09,outMat],[-.09,inMat]]){
      const o=off+sign*shift;alongX?k.box(mat,mid,y,o,len,h,.18):k.box(mat,o,y,mid,.18,h,len);
    }
    if(solid)alongX?k.collide(mid,y,off,len,h,.36):k.collide(off,y,mid,.36,h,len);
  };
  let cursor=-half-.18;
  for(const hole of holes){put(cursor,hole.a,0,WALL_HEIGHT);put(hole.a,hole.b,0,hole.y0);put(hole.a,hole.b,hole.y1,WALL_HEIGHT);cursor=hole.b;}
  put(cursor,half+.18,0,WALL_HEIGHT);
  const trim=(mat,at,y,len,h,out,depth)=>{const o=off+sign*out;alongX?k.box(mat,at,y,o,len,h,depth):k.box(mat,o,y,at,depth,h,len);};
  for(const hole of holes){
    const mid=(hole.a+hole.b)/2,len=hole.b-hole.a;
    for(const edge of [hole.a,hole.b])trim('frame',edge,(hole.y0+hole.y1)/2,.14,hole.y1-hole.y0,0,.5);
    trim('frame',mid,hole.y1+.06,len+.28,.14,0,.5);
    if(hole.door){ // козырёк, светильник над входом и отбойники
      trim('roof',mid,3.35,len+1.2,.14,.75,1.25);trim('lampWarm',mid,3.22,.9,.1,.34,.16);
      for(const edge of [hole.a-.3,hole.b+.3])trim('hazard',edge,.55,.16,1.1,.32,.14);
    }else{
      trim('frame',mid,hole.y0-.04,len+.3,.12,.04,.56);trim('frame',mid,(hole.y0+hole.y1)/2,.07,hole.y1-hole.y0,0,.12);
      trim('glass',mid,hole.y1-.3,len,.55,0,.04);
    }
  }
  // цоколь, цветной пояс и пилястры снаружи
  let from=-half-.3;
  for(const d of holes.filter(h=>h.door).concat({a:half+.3,b:half+.3})){
    if(d.a-from>.05){trim('plinth',(from+d.a)/2,.28,d.a-from,.56,.2,.12);}
    from=d.b;
  }
  trim(accent,0,3.72,half*2+.5,.34,.2,.08);
  for(let at=-half;at<=half+.01;at+=(half*2)/4){
    if(holes.some(h=>at>h.a-.45&&at<h.b+.45))continue;
    trim('plinth',at,WALL_HEIGHT/2,.55,WALL_HEIGHT,.26,.22);
  }
}

function shell(k,outMat,inMat,floorMat){
  const {F}=k,hw=F.w/2,hd=F.d/2;
  for(const side of ['north','south','east','west'])wall(k,side,F.doors[side],F.windows[side],outMat,inMat);
  k.box(floorMat,0,-.06,0,F.w,.2,F.d);
  // кровля с фонарём 6×6 в центре, парапет и балки
  const y=WALL_HEIGHT+.14,s=3;
  for(const [x,z,w,d] of [[0,(hd+s)/2,F.w-.4,hd-s-.2],[0,-(hd+s)/2,F.w-.4,hd-s-.2],[(hw+s)/2,0,hw-s-.2,2*s],[-(hw+s)/2,0,hw-s-.2,2*s]])k.box('ceiling',x,WALL_HEIGHT-.03,z,w,.06,d);
  k.box('roof',0,y,(hd+s)/2,F.w+.4,.28,hd-s+.4,true);k.box('roof',0,y,-(hd+s)/2,F.w+.4,.28,hd-s+.4,true);
  k.box('roof',(hw+s)/2,y,0,hw-s+.4,.28,2*s,true);k.box('roof',-(hw+s)/2,y,0,hw-s+.4,.28,2*s,true);
  for(const [x,z,w,d] of [[0,hd+.12,F.w+.6,.24],[0,-hd-.12,F.w+.6,.24],[hw+.12,0,.24,F.d+.6],[-hw-.12,0,.24,F.d+.6]])k.box('plinth',x,WALL_HEIGHT+.55,z,w,.6,d);
  for(const x of [-s,0,s])k.box('frame',x,y+.3,0,.12,.12,2*s);
  for(const z of [-s,0,s])k.box('frame',0,y+.3,z,2*s,.12,.12);
  k.box('glass',0,y+.38,0,2*s,.03,2*s);
  for(const x of [-7.5,-3.2,3.2,7.5])k.box('frame',x,WALL_HEIGHT-.14,0,.22,.28,F.d-.5);
}

/** Перегородка со своими дверными проёмами; верх — стеклянная полоса. */
function partition(k,axis,fixed,from,to,doors,mat,height=3.1){
  const put=(a,b)=>{
    if(b-a<.05)return;const mid=(a+b)/2,len=b-a;
    const part=(m,y,h,t=.16)=>axis==='x'?k.box(m,mid,y,fixed,len,h,t):k.box(m,fixed,y,mid,t,h,len);
    part(mat,.55,1.1);part('glass',1.75,1.3,.05);part(mat,(2.4+height)/2,height-2.4);part('frame',1.13,.08,.2);part('frame',2.4,.08,.2);part('frame',height+.03,.08,.2);
    const n=Math.max(1,Math.round(len/1.6));
    for(let i=0;i<=n;i++){const at=a+len*i/n;axis==='x'?k.box('frame',at,1.75,fixed,.07,1.3,.18):k.box('frame',fixed,1.75,at,.18,1.3,.07);}
    axis==='x'?k.collide(mid,height/2,fixed,len,height,.2):k.collide(fixed,height/2,mid,.2,height,len);
  };
  let cursor=from;
  for(const [at,w] of doors.slice().sort((p,q)=>p[0]-q[0])){put(cursor,at-w/2);cursor=at+w/2;}
  put(cursor,to);
}

/** Высокий портал главного входа: два пилона и перемычка над козырьком. */
function portal(k,side,at,accent,body){
  const {F}=k,north=side==='north',off=(north?F.d:F.w)/2+.55;
  const put=(mat,a,y,len,h,depth,solid)=>north?k.box(mat,a,y,off,len,h,depth,solid):k.box(mat,off,y,a,depth,h,len,solid);
  for(const s of [-3.1,3.1]){put(body,at+s,3,.7,6,1.1,true);put(accent,at+s,6.08,.84,.18,1.24);put('lampWarm',at+s,4.3,.16,1.4,1.14);}
  put(body,at,5.55,5.5,.7,.9);put(accent,at,5.98,5.6,.14,1);
}

// ── оборудование ─────────────────────────────────────────────────────────────
function bench(k,x,z,len,alongX){
  const w=alongX?len:1,d=alongX?1:len;
  k.box('steel',x,.93,z,w,.08,d);k.box('cabinet',x,.46,z,w-.12,.86,d-.16);k.collide(x,.5,z,w,1,d);
  for(let i=0;i<Math.floor(len/.55);i++){
    const t=-len/2+.35+i*.55,px=alongX?x+t:x+(i%2?.18:-.15),pz=alongX?z+(i%2?.18:-.15):z+t,kind=i%5;
    if(kind<3){const liquid=['liquidGreen','liquidBlue','liquidRed','liquidAmber'][i%4];k.cyl(liquid,px,1.07,pz,.08,.2,'y',false,.055,10);k.cyl('glass',px,1.23,pz,.035,.14,'y',false,.035,8);}
    else if(kind===3){k.box('dark',px,1.12,pz,.34,.3,.3);k.box('screenGreen',px,1.14,pz+.155,.24,.16,.01);}
    else{k.cyl('steel',px,1.0,pz,.13,.07);k.cyl('dark',px,1.14,pz,.025,.26);k.box('dark',px,1.28,pz,.1,.07,.18);}
  }
}
function shelf(k,x,z,len,alongX){
  const w=alongX?len:.6,d=alongX?.6:len;
  for(const y of [.15,.85,1.55,2.25])k.box('steel',x,y,z,w,.05,d);
  for(const s of [-1,1])for(const t of [-1,1])k.box('dark',x+s*(w/2-.04),1.2,z+t*(d/2-.04),.06,2.4,.06);
  k.collide(x,1.2,z,w,2.4,d);
  for(let i=0;i<Math.floor(len/.5);i++)for(const [j,y] of [.39,1.09,1.79].entries()){
    if((i*7+j*3)%4===0)continue;const t=-len/2+.3+i*.5,px=alongX?x+t:x,pz=alongX?z:z+t;
    if((i+j)%3===0)k.cyl(['liquidBlue','barrelYellow','steel'][j],px,y,pz,.17,.42,'y',false,.17,10);else k.box((i+j)%2?'cardboard':'cabinet',px,y,pz,.4,.42,.4);
  }
}
function barrel(k,x,z,mat='barrelBlue',y=0){
  k.cyl(mat,x,y+.48,z,.34,.96);for(const h of [.1,.5,.9])k.cyl('steel',x,y+h,z,.355,.045);
  k.cyl('dark',x+.12,y+.975,z,.07,.03);k.collide(x,y+.5,z,.62,1,.62);
}
function tank(k,x,z,liquid){
  k.cyl('steel',x,.18,z,1.15,.36);k.cyl('steel',x,.75,z,.95,.8);k.cyl(liquid,x,1.75,z,.9,1.2,'y',false,.9,24);k.cyl('steel',x,2.75,z,.95,.8);
  k.cyl('steel',x,3.4,z,.95,.5,'y',false,.3,24);k.cyl('dark',x,4.1,z,.18,1.1);
  for(const a of [0,1,2,3]){const c=Math.cos(a*Math.PI/2+.78),s=Math.sin(a*Math.PI/2+.78);k.cyl('frame',x+c*.97,1.75,z+s*.97,.045,1.3);}
  k.cyl('hazard',x,1.12,z,.98,.1);k.cyl('dark',x+.98,.9,z,.06,.7,'x');k.cyl('barrelRed',x+1.32,.9,z,.14,.05,'x');
  k.collide(x,1.5,z,2,3,2);
}
function desk(k,x,z,facing){ // facing: 1 — оператор смотрит на север, -1 — на юг
  k.box('wood',x,.76,z,1.8,.07,.85);k.box('dark',x-.82,.38,z,.07,.76,.78);k.box('dark',x+.82,.38,z,.07,.76,.78);
  for(const s of [-.42,.42]){k.box('dark',x+s,1.13,z+facing*.18,.72,.46,.05);k.box(s<0?'screenGreen':'screenBlue',x+s,1.13,z+facing*.148,.66,.4,.01);k.box('dark',x+s,.86,z+facing*.2,.06,.14,.06);}
  k.box('dark',x-.1,.81,z-facing*.18,.56,.03,.2);k.cyl('barrelRed',x+.7,.86,z-facing*.15,.05,.12);
  k.box('fabric',x,.48,z-facing*.95,.52,.09,.5);k.box('fabric',x,.86,z-facing*1.18,.52,.62,.09);k.cyl('dark',x,.24,z-facing*.95,.05,.42);k.box('dark',x,.05,z-facing*.95,.55,.05,.55);
  k.collide(x,.6,z,1.9,1.2,.9);
}
function rack(k,x,z,seed){
  k.box('rack',x,1.2,z,.8,2.4,1.1);k.box('dark',x,2.44,z,.86,.1,1.16);k.collide(x,1.2,z,.82,2.4,1.12);
  for(const s of [-1,1])for(let i=0;i<9;i++){
    const y=.24+i*.245;k.box('steel',x,y,z+s*.556,.68,.2,.012);k.box('dark',x+.08,y,z+s*.566,.4,.13,.008);
    const v=(seed*13+i*7+(s>0?3:0))%11;
    k.box(v<6?'ledGreen':v<8?'ledBlue':v<10?'ledAmber':'ledRed',x-.26+(v%3)*.05,y,z+s*.573,.035,.035,.008);
    k.box((v+2)%3?'ledGreen':'ledBlue',x-.2,y-.05,z+s*.573,.025,.025,.008);
  }
}
function van(k,x,z,alongX,body,name){
  const p=(a,y,b,la,h,lb,mat)=>alongX?k.box(mat,x+a,y,z+b,la,h,lb):k.box(mat,x+b,y,z+a,lb,h,la);
  p(-.7,1.45,0,3.4,1.75,2.1,body);p(1.75,1.15,0,1.5,1.15,2.05,body);p(1.55,1.92,0,1.1,.4,1.95,body);p(2.58,.86,0,.2,.55,2.0,body);
  p(2.13,1.78,0,.06,.52,1.8,'glass');for(const s of [-1,1]){p(1.6,1.72,s*1.03,.8,.48,.04,'glass');p(2.7,.9,s*.72,.04,.18,.3,'lampWarm');p(-2.42,.95,s*.85,.04,.22,.2,'ledRed');p(-.7,2.05,s*1.06,3.3,.16,.02,'accent');}
  p(.1,.6,0,5.1,.28,1.9,'dark');p(2.72,.58,0,.16,.28,2.1,'dark');p(-2.46,.58,0,.16,.28,2.1,'dark');p(-2.42,1.45,0,.03,1.6,.04,'dark');
  for(const a of [-1.65,1.75])for(const s of [-1,1]){
    const wx=alongX?x+a:x+s*1.0,wz=alongX?z+s*1.0:z+a,axis=alongX?'z':'x';
    k.cyl('tyre',wx,.46,wz,.46,.34,axis);k.cyl('steel',wx+(alongX?0:s*.18),.46,wz+(alongX?s*.18:0),.22,.03,axis);
  }
  k.collide(x,1.2,z,alongX?5.4:2.3,2.4,alongX?2.3:5.4);
  if(name==='barrels')for(const a of [-1.8,-1,-.2,.6])for(const s of [-.5,.5]){const bx=alongX?x+a:x+s,bz=alongX?z+s:z+a;k.cyl('barrelBlue',bx,2.62,bz,.3,.55);k.cyl('steel',bx,2.91,bz,.31,.04);}
  else{p(-1,2.55,0,1.4,.3,1.3,'steel');k.cyl('dark',x,3.1,z,.04,1.6);k.cyl('dish',x,3.05,z,.12,.35,'y',false,.62);k.cyl('dark',x+(alongX?-2:.6),2.95,z+(alongX?.6:-2),.02,1.3);}
}
function sinks(k,x,z){k.box('cabinet',x,.45,z,.7,.9,2.4);k.box('steel',x,.93,z,.76,.06,2.46);for(const s of [-.6,.6]){k.box('dark',x,.97,z+s,.45,.03,.6);k.cyl('steel',x-.24,1.14,z+s,.025,.34);}k.collide(x,.5,z,.76,1,2.46);}

function laboratory(){
  const k=kit('A'),{F}=k;
  shell(k,'labOuter','labInner','labFloor');
  // чистая комната (северо-запад)
  partition(k,'x',3.4,-10.8,-3.6,[[-7.2,2.6]],'labInner');partition(k,'z',-3.6,3.4,11.3,[[6.6,2.6]],'labInner');
  bench(k,-10.1,8,4.4,false);bench(k,-6.8,10.7,4.2,true);bench(k,-6.8,7,2.8,true);sinks(k,-10.35,4.9);
  k.cyl('steel',-4.6,1.35,10.4,.55,2.3);k.cyl('glass',-4.6,1.7,10.4,.57,.8);k.collide(-4.6,1.3,10.4,1.1,2.6,1.1);
  // реакторный зал (восток)
  partition(k,'z',4.6,-4,2.4,[[-.8,2.8]],'labInner');
  tank(k,8.6,-7.6,'liquidGreen');tank(k,8.6,-3.6,'liquidBlue');tank(k,8.6,.6,'liquidRed');tank(k,7.4,9.3,'liquidAmber');
  for(const z of [-7.6,-3.6,.6]){k.cyl('steel',9.9,3.75,z,.13,1.9,'x');k.cyl('steel',8.6,4.02,z,.13,.55);}
  k.cyl('steel',10.55,3.75,-2.5,.16,13,'z');k.cyl('barrelYellow',10.55,3.35,-2.5,.08,13,'z');
  for(const z of [-9.5,-5.6,-1.6,2.6])k.box('hazard',6.9,.052,z,.14,.012,2.2);
  k.box('cabinet',10.45,1.1,8,.5,2.2,2.2,true);k.box('screenGreen',10.19,1.5,8,.02,.6,1.2);
  // склад реагентов (юг) и рабочий кабинет (юго-запад)
  partition(k,'x',-6.6,-10.8,-7,[],'labInner');
  shelf(k,-10.4,-8.8,3.6,false);shelf(k,-10.4,6-6.2,2.2,false);
  desk(k,-8.6,-10.2,-1);desk(k,-2.2,-10.2,-1);shelf(k,1.4,-10.8,3,true);shelf(k,6,-10.8,3.4,true);
  for(const [x,z] of [[3.4,-8.2],[4.1,-8.7],[3.3,-9.1]])barrel(k,x,z,'barrelYellow');
  // центральные столы по краям площадки закладки (сам центр свободен)
  bench(k,-3.6,-3.6,3,true);bench(k,1.8,4.6,3,true);bench(k,-4.4,1.2,2.4,false);
  k.cyl('accent',0,.045,0,2.4,.01,'y',false,2.4,32);k.cyl('labFloor',0,.047,0,2.15,.012,'y',false,2.15,32);k.box('accent',0,.058,0,.5,.008,1.7);k.box('accent',0,.06,0,1.3,.008,.35);
  for(const x of [-7.2,0,7.2])for(const z of [-8,-1,7]){if(x===0&&z===-1)continue;k.lamp(x,4.34,z,.5,2.2);}
  k.sign('ЛАБОРАТОРИЯ  A',1,5.55,F.d/2+1.03,'north',5.2,.62);k.sign('A',-F.w/2-.36,3.62,-4.1,'west',1.4,1.0,'#b01f16');
  k.sign('ЧИСТАЯ ЗОНА',-7.2,2.75,3.29,'south',2.6,.42,'#e8ecea','#135d4a');k.sign('ОПАСНО · ХИМИЯ',4.49,2.75,-.8,'west',2.8,.42,'#e6b800','#141414');
  // крыша: вентиляция и трубы
  for(const [x,z] of [[-7,-7],[-7,6],[7,-6.5]]){k.box('steel',x,5.35,z,2.4,1.1,2);k.cyl('dark',x-.5,5.95,z,.55,.14);k.cyl('dark',x+.6,5.95,z,.4,.14);}
  k.box('steel',-7,5.1,-.5,.7,.6,11);k.cyl('steel',8.4,6.4,7.4,.42,3.4);k.cyl('dark',8.4,8.2,7.4,.5,.22);k.cyl('steel',9.6,5.9,7.4,.28,2.4);
  // входной портал, технологическая надстройка реакторного зала и силосы реагентов
  portal(k,'north',1,'accent','labOuter');
  k.box('labOuter',7.4,6.25,-1.5,5.6,2.7,10,true);k.box('roof',7.4,7.72,-1.5,6,.24,10.4);k.box('accent',7.4,7.25,-1.5,5.66,.3,10.06);
  for(const z of [-5,-2.7,-.4,1.9])for(const x of [4.57,10.23])k.box('glass',x,6.2,z,.04,1.1,1.6),k.box('frame',x,6.2,z+.84,.08,1.2,.1);
  for(const z of [-4,1]){k.cyl('steel',7.4,8.7,z,.55,1.8);k.cyl('hazard',7.4,9.2,z,.57,.2);k.cyl('dark',7.4,9.7,z,.66,.2);}
  for(const [z,m] of [[-2.4,'liquidGreen'],[.6,'liquidAmber']]){
    const x=13.4;k.cyl('dark',x,.3,z,1.15,.6);k.cyl('steel',x,4,z,1.1,6.8,'y',false,1.1,24);k.cyl('steel',x,7.75,z,1.1,.7,'y',false,.25,24);
    for(const h of [1.4,3.6,5.8])k.cyl('frame',x,h,z,1.14,.14,'y',false,1.14,24);
    k.box(m,x+1.1,3.6,z,.08,4,.22);k.cyl('steel',x-1.7,5.6,z,.14,1.6,'x');k.collide(x,3.7,z,2.1,7.4,2.1);
  }
  // химический двор: фургон для бочек, кубы реагентов и бочки
  van(k,-1.5,-14,true,'vanWhite','barrels');
  for(const [x,z,mat] of [[13,-9,'liquidGreen'],[13,-7.2,'liquidBlue'],[13,-5.4,'liquidRed'],[13.4,11.4,'liquidAmber']]){
    k.box(mat,x,.62,z,1.2,1,1.2);for(const s of [-.62,.62]){k.box('frame',x+s,.62,z,.05,1.1,1.26);k.box('frame',x,.62,z+s,1.26,1.1,.05);}k.box('dark',x,.06,z,1.3,.12,1.3);k.collide(x,.6,z,1.3,1.2,1.3);
  }
  for(const [x,z,m] of [[-13,9,'barrelBlue'],[-13.2,9.9,'barrelBlue'],[-12.4,9.6,'barrelRed'],[8,-14.2,'barrelYellow'],[8.8,-13.8,'barrelBlue'],[13.6,9,'barrelRed']])barrel(k,x,z,m);
  return k.out;
}

function serverComplex(){
  const k=kit('B'),{F}=k;
  shell(k,'serverOuter','serverInner','raisedFloor');
  // два ряда стоек с проходами по обе стороны зала
  let seed=0;
  for(const z of [3.6,7.2])for(const x of [-8.9,-8,-7.1,-6.2,-5.3,-2.6,-1.7,-.8,.1])rack(k,x,z,seed++);
  for(const x of [-8.9,-8,-7.1,-6.2,-5.3])rack(k,x,-.4,seed++);
  for(const z of [3.6,7.2,-.4]){k.box('steel',-4.4,3.05,z,10,.05,.5);for(const s of [-.26,.26])k.box('steel',-4.4,3.14,z+s,10,.14,.03);for(const [i,m] of ['cableBlue','dark','cableYellow'].entries())k.cyl(m,-4.4,3.1,z-.14+i*.14,.035,10,'x',false,.035,6);for(const x of [-8,-3,0])k.box('frame',x,3.8,z,.05,1.45,.05);}
  // центр управления (северо-восток) за стеклянной перегородкой
  partition(k,'z',2.2,1.2,10.8,[[7.6,2.6]],'serverInner');partition(k,'x',1.2,2.2,10.8,[[6,2.8]],'serverInner');
  for(const x of [4.6,8.6]){desk(k,x,8.1,1);desk(k,x,3.9,1);}
  k.box('dark',7,2.1,10.82,5.4,1.9,.08);for(let i=0;i<3;i++)k.box(['screenBlue','screenGreen','screenBlue'][i],5.3+i*1.7,2.1,10.76,1.55,1.65,.02);
  k.box('cabinet',10.5,1,4,.55,2,2.6,true);
  // холод, питание и склад (юг)
  for(const x of [3.6,6.4,9.2]){k.box('cooler',x,1.1,-10.25,2.3,2.2,.95,true);for(let i=0;i<7;i++)k.box('dark',x,.4+i*.2,-9.76,1.9,.08,.03);k.box('ledBlue',x-.8,2,-9.76,.3,.1,.02);k.cyl('steel',x,3.3,-10.3,.28,2.2);}
  k.box('cabinet',-10.45,1.15,-5,.55,2.3,4.4,true);for(const z of [-6.6,-5.5,-4.4,-3.3]){k.box('steel',-10.16,1.3,z,.03,1.8,.92);k.box('hazard',-10.13,1.75,z,.02,.22,.3);k.box('ledGreen',-10.13,2.05,z-.3,.02,.05,.05);}
  shelf(k,-8.2,-10.4,4,true);desk(k,9.4,-7,1);
  for(const [x,z,h] of [[-10,-9.4,.8],[-9.4,-8.6,.6],[9.9,-4.4,.9]])k.box('wood',x,h/2,z,h,h,h,true);
  // площадка закладки в центре
  k.cyl('accent',0,.045,-3,2.4,.01,'y',false,2.4,32);k.cyl('raisedFloor',0,.047,-3,2.15,.012,'y',false,2.15,32);k.box('accent',-.3,.058,-3,.35,.008,1.7);for(const z of [-3.85,-3,-2.15])k.box('accent',.05,.06,z,.8,.008,.3);k.box('accent',.45,.059,-3,.3,.008,1.5);
  // цветные дорожки кабелей и подсветка проходов
  for(const z of [1.9,5.4,9])k.box('ledBlue',-4.4,.052,z,9.6,.008,.07);
  for(const x of [-7,0,7])for(const z of [-7,-1.5,5.4])k.lamp(x,4.34,z,1.8,.36);
  k.sign('СЕРВЕРНАЯ  B',F.w/2+1.03,5.55,-3.3,'east',5,.62,'#20242b');k.sign('B',-3.4,3.62,-F.d/2-.36,'south',1.4,1.0,'#b01f16');
  k.sign('NOC · ПОСТ УПРАВЛЕНИЯ',6,2.75,1.09,'south',3.6,.42,'#20242b','#7fd4ff');k.sign('◄ МАШИННЫЙ ЗАЛ',2.09,2.75,7.6,'west',3,.42,'#20242b');
  // крыша: мачта, тарелки, чиллеры
  for(const s of [-.45,.45])for(const t of [-.45,.45])k.cyl('steel',-7+s,7.6,6+t,.05,5.6,'y',false,.05,6);
  for(const y of [5.6,6.8,8,9.2,10.3])for(const [dx,dz,w,d] of [[0,.45,.95,.05],[0,-.45,.95,.05],[.45,0,.05,.95],[-.45,0,.05,.95]])k.box('steel',-7+dx,y,6+dz,w,.05,d);
  k.cyl('dark',-7,11.2,6,.04,1.8);k.box('ledRed',-7,12.15,6,.16,.16,.16);
  for(const [x,z,r] of [[6,7,1.3],[8.2,4.4,.8]]){k.cyl('steel',x,5.3,z,.1,1);k.cyl('dish',x,6,z,.25,.5,'y',false,r,24);k.cyl('dark',x,6.55,z,.03,.6);}
  for(const x of [-6.5,-2.5]){k.box('cooler',x,5.3,-6.5,3,1.0,2.4);for(const s of [-.7,.7])k.cyl('dark',x+s,5.85,-6.5,.55,.1);}
  // входной портал и надстройка машинного зала с жалюзи
  portal(k,'east',-3.3,'accentB','serverOuter');
  k.box('serverOuter',-6,6.0,5.2,8,2.2,9,true);k.box('roof',-6,7.22,5.2,8.4,.24,9.4);k.box('accentB',-6,6.85,5.2,8.06,.22,9.06);
  for(let i=0;i<5;i++){const y=5.2+i*.27;k.box('dark',-6,y,.66,6.6,.12,.08);k.box('dark',-6,y,9.74,6.6,.12,.08);k.box('dark',-10.04,y,5.2,.08,.12,7.6);k.box('dark',-1.96,y,5.2,.08,.12,7.6);}
  for(const [x,z] of [[10.95,10.95],[10.95,-10.95],[-10.95,10.95],[-10.95,-10.95]]){k.box('serverOuter',x,2.9,z,.9,5.8,.9,true);k.box('ledBlue',x+Math.sign(x)*.47,3,z,.03,4.4,.14);k.box('ledBlue',x,3,z+Math.sign(z)*.47,.14,4.4,.03);k.box('accentB',x,5.9,z,1,.2,1);}
  // снаружи: хакерский фургон, генератор, кабельная трасса
  van(k,-13.6,-2.5,false,'vanBlack','hacker');
  k.box('generator',7,.95,-13.3,3,1.6,1.7,true);for(let i=0;i<8;i++)k.box('dark',5.9+i*.3,1,-14.17,.12,.9,.03);k.cyl('dark',8,2.2,-13.3,.12,.9);k.box('hazard',7,1.82,-13.3,3.05,.08,1.75);
  for(const [x,z] of [[-12.6,-2.5],[-11.9,-2.5]])k.box('dark',x,.05,z,.8,.08,.12);
  k.cyl('dark',7,.12,-12,.09,1.9,'z',false,.09,8);
  return k.out;
}

export function planBuildings(){
  const a=laboratory(),b=serverComplex(),join=key=>[...a[key],...b[key]];
  return{boxes:join('boxes'),cylinders:join('cylinders'),colliders:join('colliders'),signs:join('signs'),lamps:join('lamps')};
}
export function insideBuilding(x,z,margin=0){
  return Object.values(BUILDINGS).some(b=>Math.abs(x-b.x)<b.w/2+margin&&Math.abs(z-b.z)<b.d/2+margin);
}
