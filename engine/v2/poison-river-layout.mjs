/**
 * Poison River — единый источник координат (этапы 0–1).
 * План: 1000 (ширина, u) × 2000 (длина, v) единиц; v=0 у базы T, v=1000 — MID.
 * Мир Babylon: метры, X=(u-500)*S, Y=высота, Z=(v-1000)*S. Один масштаб по обеим осям.
 * S=0.15 м/ед. → площадка 150×300 м: тропы ≈5 м, здания A/B ≈30×33 м, базы ≈25 м.
 * Трассировка: logs/IMG_20261206_133022.jpg (плоский вид), сверена с основным 05.12.
 */
export const PLAN=Object.freeze({width:1000,length:2000});
export const METRES_PER_UNIT=0.15;
export const planToWorld=(u,v,y=0)=>({x:(u-500)*METRES_PER_UNIT,y,z:(v-1000)*METRES_PER_UNIT});
export const worldToPlan=(x,z)=>({u:x/METRES_PER_UNIT+500,v:z/METRES_PER_UNIT+1000});

export const ZONES=Object.freeze({
  B:{u0:170,v0:1652,u1:375,v1:1862},
  CT:{u0:841,v0:1838,u1:999,v1:2000},
  T:{u0:1,v0:0,u1:174,v1:175},
  A:{u0:651,v0:167,u1:859,v1:388}
});
export const TRAILS=Object.freeze({
  'ct-fork':[[842,1917],[770,1873],[736,1796],[744,1696],[726,1619],[666,1580],[636,1569]],
  'b-fork':[[372,1735],[428,1751],[485,1707],[517,1630],[563,1588],[636,1569]],
  'fork-to-cubes':[[636,1569],[599,1519],[604,1420],[639,1370],[711,1331],[732,1287],[705,1232],[643,1193],[570,1182],[534,1149],[526,1110],[529,1064]],
  'fork-to-tunnel':[[636,1569],[701,1522],[810,1495],[877,1448],[896,1365],[894,1243],[874,1155],[856,1077],[846,1050]],
  'b-to-bridge':[[250,1652],[223,1586],[232,1530],[294,1497],[371,1464],[391,1409],[377,1365],[304,1343],[199,1320],[168,1276],[184,1232],[245,1188],[252,1144],[231,1094],[201,1064]],
  'west-to-cubes':[[194,1307],[273,1334],[347,1346],[434,1309],[523,1254],[560,1199],[551,1179]],
  'bridge-to-south-fork':[[155,979],[162,953],[223,904],[294,877],[325,844],[339,790]],
  'cubes-to-south':[[515,971],[513,896],[525,823],[551,786],[542,760],[533,693],[504,667],[464,669],[419,719],[347,781]],
  'cubes-to-east':[[525,823],[567,776],[635,766],[709,752],[783,742],[840,729]],
  'tunnel-to-residential':[[839,990],[835,906],[836,818],[812,776],[771,766],[709,752]],
  'tunnel-to-a':[[860,990],[858,865],[854,781],[859,719],[840,635],[800,594],[708,573],[649,560],[646,531],[686,500],[735,458],[762,417],[761,389]],
  'south-fork-to-t':[[339,790],[340,729],[318,677],[237,651],[159,615],[120,552],[104,490],[106,396],[101,260],[98,175]],
  't-to-a':[[113,481],[163,529],[254,550],[359,531],[414,488],[435,396],[448,302],[501,240],[584,206],[658,250]]
});
export const CROSSINGS=Object.freeze({
  bridge:{u:180,halfWidthM:1.75,z0:-9,z1:9},
  cubes:{u:522,halfWidthM:4,z0:-9,z1:9},
  tunnel:{u:851,halfWidthM:2.5,z0:-9,z1:16}
});
export const LANDMARKS=Object.freeze({ruins:[397, 1227],residential:[665, 885],ridge:[[635, 1050],[988, 1304]]});
export const RIVER=Object.freeze({waterHalfWidthM:5.5,bankHalfWidthM:8,bedY:-1.6,waterY:-0.7});
export const HEIGHTS=Object.freeze({laboratoryRiseM:2.5,laboratoryRampM:12,tunnelHillM:4.5});

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const lerp=(a,b,t)=>a+(b-a)*t;
export function segmentDistance(px,pz,ax,az,bx,bz){
  const dx=bx-ax,dz=bz-az,l=dx*dx+dz*dz,t=l?clamp(((px-ax)*dx+(pz-az)*dz)/l,0,1):0;
  return {distance:Math.hypot(px-ax-dx*t,pz-az-dz*t),t};
}
const TRAIL_SEGMENTS=Object.values(TRAILS).flatMap(points=>points.slice(1).map((p,i)=>[planToWorld(...points[i]),planToWorld(...p)]));
export function trailDistance(x,z){
  let best=Infinity;
  for(const [a,b] of TRAIL_SEGMENTS)best=Math.min(best,segmentDistance(x,z,a.x,a.z,b.x,b.z).distance);
  return best;
}
export function zoneDistance(name,x,z){
  const r=ZONES[name],a=planToWorld(r.u0,r.v0),b=planToWorld(r.u1,r.v1);
  return Math.hypot(Math.max(a.x-x,0,x-b.x),Math.max(a.z-z,0,z-b.z));
}
const crossingX=c=>planToWorld(c.u,1000).x;
const nearestCrossing=x=>Math.min(...Object.values(CROSSINGS).map(c=>Math.abs(x-crossingX(c))));
/** Осевая линия реки: лёгкий изгиб, у переправ — строго на MID. */
export const riverCentreZ=x=>1.4*Math.sin(x/11)*smooth((nearestCrossing(x)-4)/8);

export function terrainHeight(x,z){
  const flat=Math.min(...Object.keys(ZONES).map(n=>zoneDistance(n,x,z)));
  let h=(.16*Math.sin(x*.11+z*.047)+.12*Math.cos(z*.093-x*.061))*smooth(flat/8);
  h=lerp(HEIGHTS.laboratoryRiseM,h,smooth((zoneDistance('A',x,z)-1)/HEIGHTS.laboratoryRampM));
  const d=Math.abs(z-riverCentreZ(x));
  if(d<RIVER.bankHalfWidthM)h=lerp(RIVER.bedY,h,smooth((d-4)/(RIVER.bankHalfWidthM-4)));
  // Холм над тоннелем и гряда «гора» от середины к правому краю.
  const tunnel=CROSSINGS.tunnel,tx=crossingX(tunnel),corridor=Math.abs(x-tx)<=tunnel.halfWidthM&&z>=tunnel.z0&&z<=tunnel.z1;
  if(corridor)return 0;
  const hill=HEIGHTS.tunnelHillM*(1-smooth((Math.hypot((x-tx)*.8,z-4)-5)/7));
  const [r0,r1]=LANDMARKS.ridge.map(p=>planToWorld(...p)),ridge=segmentDistance(x,z,r0.x,r0.z,r1.x,r1.z);
  const crest=2.4*smooth(ridge.t/.35)*(1-smooth((ridge.distance-2)/7))*smooth((trailDistance(x,z)-2.5)/4);
  const raised=Math.max(hill,crest);
  return raised>.001?Math.max(h,raised):h;
}
/** Подложка рельефа под тоннельным полом опущена ниже плиты, чтобы не было z-fighting. */
export function renderTerrainHeight(x,z){
  const t=CROSSINGS.tunnel,tx=crossingX(t);
  // обрыв выемки (2,64…2,68 м) прячется внутри стен тоннеля (2,49…2,83 м)
  if(Math.abs(x-tx)<=t.halfWidthM+.16&&z>=t.z0&&z<=t.z1)return -.26;
  return terrainHeight(x,z);
}
/** Высота пола для игрока: настил моста, пол тоннеля и крышки кубов лежат на Z=0. */
export function walkHeight(x,z){
  const b=CROSSINGS.bridge,bx=crossingX(b);
  if(Math.abs(x-bx)<=b.halfWidthM){
    if(z>=b.z0&&z<=b.z1)return 0;
    // Short mapped approach ramps join the level deck to the existing bank without a step.
    const approach=1.5;
    if(z>=b.z0-approach&&z<b.z0){
      const t=(z-(b.z0-approach))/approach;
      return lerp(terrainHeight(x,b.z0-approach),0,t);
    }
    if(z>b.z1&&z<=b.z1+approach){
      const t=(z-b.z1)/approach;
      return lerp(0,terrainHeight(x,b.z1+approach),t);
    }
  }
  if(CUBES.some(c=>Math.abs(x-c.x)<=c.size/2&&Math.abs(z-c.z)<=c.size/2))return 0;
  return terrainHeight(x,z);
}
/** Четыре куба зигзагом: пять прыжков с берега на берег. */
export const CUBES=Object.freeze([-3.6,-1.2,1.2,3.6].map((z,i)=>Object.freeze({x:planToWorld(CROSSINGS.cubes.u,1000).x+(i%2?.55:-.55),z,size:1.3,top:0})));
export const isToxicWater=(x,z,footY)=>footY<-.2&&Math.abs(z-riverCentreZ(x))<RIVER.waterHalfWidthM&&terrainHeight(x,z)<RIVER.waterY;
