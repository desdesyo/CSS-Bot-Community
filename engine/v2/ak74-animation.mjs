// Чистая математика анимаций АК-74 (без Babylon), чтобы проверять её тестами.
const clamp=v=>Math.max(0,Math.min(1,v));
const smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
const span=(t,a,b)=>smooth((t-a)/(b-a));
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
// Ключи в координатах модели АК: -X к дулу, +Y вверх, +Z вправо от стрелка.
export const HAND_HOME=Object.freeze([0,0,0]);
const HAND_MAG=Object.freeze([.105,-.085,0]);
const HAND_AWAY=Object.freeze([.22,-.40,-.10]);
const HAND_CHARGE=Object.freeze([.12,.085,.075]);
export const RELOAD_SECONDS=Object.freeze({tactical:2.2,empty:2.8});

export function reloadPose(t,empty){
  t=clamp(t);
  const end=empty?.90:.78;
  const tilt=span(t,0,.12)*(1-span(t,end,1));
  let hand=HAND_HOME,magOffset=[0,0,0],magAngle=0,magVisible=true,charge=0;
  if(t<.22)hand=mix(HAND_HOME,HAND_MAG,span(t,.08,.22));
  else if(t<.34){ // старый магазин откидывается вперёд и вынимается
    const k=span(t,.22,.34);magAngle=-.55*k;magOffset=[-.03*k,-.035*k,0];hand=mix(HAND_MAG,[.075,-.12,0],k);
  }else if(t<.46){
    const k=span(t,.34,.46);magAngle=-.55;magOffset=mix([-.03,-.035,0],[.04,-.38,-.10],k);hand=mix([.075,-.12,0],HAND_AWAY,k);
  }else if(t<.52){magVisible=false;hand=HAND_AWAY;}
  else if(t<.66){ // новый магазин подаётся снизу
    const k=span(t,.52,.66);magAngle=-.55;magOffset=mix([.04,-.38,-.10],[-.03,-.035,0],k);hand=mix(HAND_AWAY,[.075,-.12,0],k);
  }else if(t<.74){
    const k=span(t,.66,.74);magAngle=-.55*(1-k);magOffset=mix([-.03,-.035,0],[0,0,0],k);hand=mix([.075,-.12,0],HAND_MAG,k);
  }else if(!empty){hand=mix(HAND_MAG,HAND_HOME,span(t,.74,.90));}
  else{ // пустой магазин: передёрнуть затвор
    if(t<.80)hand=mix(HAND_MAG,HAND_CHARGE,span(t,.74,.80));
    else if(t<.86){charge=span(t,.80,.86);hand=mix(HAND_CHARGE,[.18,.085,.075],charge);}
    else{charge=1-span(t,.86,.885);hand=mix([.18,.085,.075],HAND_HOME,span(t,.875,.99));}
  }
  // толчок кистью при защёлкивании магазина
  const slap=Math.sin(clamp((t-.71)/.08)*Math.PI);
  return{hand,magOffset,magAngle,magVisible,charge,
    gun:[-.015*tilt,.045*tilt+.014*slap,-.025*tilt],
    rotation:[-.16*tilt-.035*slap,-.20*tilt,.48*tilt]};
}

// Отдача: затухающая пружина по четырём осям.
export function createRecoil(random=Math.random){
  const s={back:0,pitch:0,yaw:0,roll:0,vb:0,vp:0,vy:0,vr:0};
  return{state:s,
    kick(){s.vb+=1.15;s.vp+=2.3;s.vy+=(random()-.5)*.9;s.vr+=(random()-.5)*2.2;},
    step(dt){
      let left=Math.min(.1,Math.max(0,dt));
      while(left>1e-6){
        const h=Math.min(left,1/240);left-=h;
        for(const [x,v] of [['back','vb'],['pitch','vp'],['yaw','vy'],['roll','vr']]){s[v]+=(-420*s[x]-30*s[v])*h;s[x]+=s[v]*h;}
      }
      return s;
    }
  };
}
