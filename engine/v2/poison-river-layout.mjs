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
  'fork-to-cubes':[[636,1569],[599,1519],[604,1420],[639,1370],[711,1331],[732,1287],[705,1232],[643,1193],[570,1182],[534,1149],[526,1110],[522,1062]],
  'fork-to-tunnel':[[636,1569],[701,1522],[810,1495],[877,1448],[896,1365],[894,1243],[874,1155],[856,1077],[846,1050]],
  'b-to-bridge':[[250,1652],[223,1586],[232,1530],[294,1497],[371,1464],[391,1409],[377,1365],[304,1343],[199,1320],[168,1276],[184,1232],[245,1188],[252,1144],[231,1094],[180,1072]],
  'west-to-cubes':[[194,1307],[273,1334],[347,1346],[434,1309],[523,1254],[560,1199],[551,1179]],
  'bridge-to-south-fork':[[180,928],[223,904],[294,877],[325,844],[339,790]],
  'cubes-to-south':[[522,938],[513,896],[525,823],[551,786],[542,760],[533,693],[504,667],[464,669],[419,719],[347,781]],
  'cubes-to-east':[[525,823],[567,776],[635,766],[709,752],[783,742],[840,729]],
  'tunnel-to-residential':[[839,990],[835,906],[836,818],[812,776],[771,766],[709,752]],
  'tunnel-to-a':[[860,990],[858,865],[854,781],[859,719],[840,635],[800,594],[708,573],[649,560],[646,531],[686,500],[735,458],[762,417],[761,389]],
  'south-fork-to-t':[[339,790],[340,729],[318,677],[237,651],[159,615],[120,552],[104,490],[106,396],[101,260],[98,175]],
  't-to-a':[[113,481],[163,529],[254,550],[359,531],[414,488],[435,396],[448,302],[501,240],[584,206],[658,250]]
});
export const CROSSINGS=Object.freeze({
  bridge:{u:180,halfWidthM:1.75,z0:-10,z1:10},
  cubes:{u:522,halfWidthM:4,z0:-9,z1:9},
  tunnel:{u:851,halfWidthM:2.5,z0:-9,z1:16}
});
export const LANDMARKS=Object.freeze({ruins:[397, 1227],residential:[665, 885],ridge:[[635, 1050],[988, 1304]]});
/** Профиль преграды по 04.12: гора справа → снижение к ровному MID → спуск в ущелье слева. Высоты — выбор Claude. */
export const RIVER=Object.freeze({bedHalfWidthM:4.6,rimHalfWidthM:5.6,gorgeRimHalfWidthM:9,bedY:-2.6,waterAboveBedM:1.9,gorgeDepthM:8,endX:40});
export const HEIGHTS=Object.freeze({mountainM:40,mountainFromX:30,mountainFaceM:22});
/** Отметки площадок (прямые уточнения пользователя), MID = 0. */
export const ELEVATIONS=Object.freeze({MID:0,T:-10,CT:10,A:10,B:-10});
export const BOUNDS=Object.freeze({halfX:75,halfZ:150});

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
 
// Narrow, traversable access cuts follow the two authored approaches to the right-hand tunnel.
// They lower only the walking corridor on the mountain flank; the summit and mountain mass remain.
const TUNNEL_ACCESS_SEGMENTS=['fork-to-tunnel','tunnel-to-residential'].flatMap(name=>{
  const points=TRAILS[name].map(p=>planToWorld(...p));
  return points.slice(1).map((p,i)=>[points[i],p]);
});
const TUNNEL_TO_A_ACCESS_SEGMENTS=TRAILS['tunnel-to-a'].slice(1).map((p,i)=>[planToWorld(...TRAILS['tunnel-to-a'][i]),planToWorld(...p)]);
export function tunnelAccessDistance(x,z){
  let best=Infinity;
  for(const [a,b] of TUNNEL_ACCESS_SEGMENTS)best=Math.min(best,segmentDistance(x,z,a.x,a.z,b.x,b.z).distance);
  // Only the southern flank segment is an approach path; do not cut into the summit near the spring.
  if(z<-10)for(const [a,b] of TUNNEL_TO_A_ACCESS_SEGMENTS)best=Math.min(best,segmentDistance(x,z,a.x,a.z,b.x,b.z).distance);
  return best;
}
export function zoneDistance(name,x,z){
  const r=ZONES[name],a=planToWorld(r.u0,r.v0),b=planToWorld(r.u1,r.v1);
  return Math.hypot(Math.max(a.x-x,0,x-b.x),Math.max(a.z-z,0,z-b.z));
}
const crossingX=c=>planToWorld(c.u,1000).x;
const nearestCrossing=x=>Math.min(...Object.values(CROSSINGS).map(c=>Math.abs(x-crossingX(c))));
const hash=(i,j)=>{const n=Math.sin(i*127.1+j*311.7)*43758.5453;return n-Math.floor(n);};
function valueNoise(x,z){
  const i=Math.floor(x),j=Math.floor(z),a=smooth(x-i),b=smooth(z-j);
  return lerp(lerp(hash(i,j),hash(i+1,j),a),lerp(hash(i,j+1),hash(i+1,j+1),a),b);
}
/** Многомасштабный шум 0…1: крупные плечи, средние уступы, мелкая скальная неровность. */
export const fbm=(x,z)=>.55*valueNoise(x/13,z/13)+.3*valueNoise(x/5.5,z/5.5)+.15*valueNoise(x/2.3,z/2.3);
/** Общий подъём местности: у переправ 0, влево к T и B −10 м, вправо к A и CT +10 м. */
export function baseHeight(x,z){
  // ровный уклон (без S-образного перегиба), чтобы AWP-линии не перекрывались горбом
  const side=-10+20*clamp((x+(z<0?45:15))/(z<0?72:70),0,1);
  return side*smooth((Math.abs(z)-18)/72);
}
const zoneCentre=n=>{const r=ZONES[n];return planToWorld((r.u0+r.u1)/2,(r.v0+r.v1)/2);};
const edgeToward=(n,m)=>{const a=zoneCentre(n),b=zoneCentre(m),d=Math.hypot(b.x-a.x,b.z-a.z);return{x:a.x+(b.x-a.x)/d*18,z:a.z+(b.z-a.z)/d*18};};
/** Только две заданные AWP-линии; рельеф под ними ровный, без горба. */
export const AWP_LINES=Object.freeze({'T-A':[edgeToward('T','A'),edgeToward('A','T')],'CT-B':[edgeToward('CT','B'),edgeToward('B','CT')]});
/** Осевая линия реки: лёгкий изгиб, у переправ — строго на MID. */
export const riverCentreZ=x=>1.4*Math.sin(x/11)*smooth((nearestCrossing(x)-4)/8);
/** 0 на MID и правее, 1 на полной глубине ущелья слева. */
export const gorgeFactor=x=>smooth((-6-x)/36);
export const riverHalfWidth=x=>lerp(RIVER.rimHalfWidthM,RIVER.gorgeRimHalfWidthM,gorgeFactor(x));
export const bedHeight=x=>RIVER.bedY-RIVER.gorgeDepthM*gorgeFactor(x);
export const waterHeight=x=>bedHeight(x)+RIVER.waterAboveBedM;
const tunnelX=()=>crossingX(CROSSINGS.tunnel);
/** Продольный профиль массива: от подножия у тоннеля до вершины за ним; восточнее гряда уходит за карту. */
export const mountainCrest=x=>HEIGHTS.mountainM*smooth((x-HEIGHTS.mountainFromX)/(tunnelX()-HEIGHTS.mountainFromX))*(1-.2*smooth((x-tunnelX())/25));
/** Высота массива горы без выемки тоннеля (нужна и для «крышки» над сводом). */
export function mountainHeight(x,z){
  const crest=mountainCrest(x);
  // уступ, из-под которого река вырывается водопадом
  const bench=14*smooth((x-39.4)/1.3)*Math.exp(-(((z-riverCentreZ(x))/11)**2));
  if(crest<=0&&bench<=.01)return 0;
  // широкий купол с отрогами: радиус меняется от места к месту, поверх — гребни и скальные ступени
  const spine=3.2+3*Math.sin(x/13),radius=34*(.82+.36*valueNoise(x/9,z>spine?7.3:2.1));
  const q=(z-spine)/radius;
  if(Math.abs(q)>=1)return 0;
  const dome=(1-q*q)**1.7;
  const ridges=1+.2*(fbm(x*1.3+40,z*1.3+11)-.5)+.12*Math.sin(x*.34+3*valueNoise(x/11,z/11))*Math.sin(z*.21+1.7);
  // ложбина у устья реки: склон расступается, а не стоит стенами над водой
  const mouth=1-.6*Math.exp(-(((z-riverCentreZ(x))/10)**2))*(1-smooth((x-40)/12));
  let height=Math.max(crest*dome*ridges*mouth,bench*Math.min(1,dome*1.5));
  const step=4.5,k=Math.floor(height/step),ledged=step*(k+smooth((height/step-k-.3)/.45));
  height=lerp(height,ledged,.55*smooth((height-4)/6));
  return Math.min(height,approachCeiling(x,z));
}
/**
 * Потолок склона у тоннеля и троп. Над тоннелем гора остаётся целой: у порталов — оголовок
 * 6,5 м, дальше склон растёт. Снаружи тропы идут по V-образным долинам, а не в щелях.
 */
export function approachCeiling(x,z){
  const t=CROSSINGS.tunnel,dx=Math.abs(x-tunnelX()),depth=Math.min(z-t.z0,t.z1-z);
  const headwall=6.5+1.8*depth+1.1*Math.max(0,dx-3.2);
  if(depth>=0&&dx<16)return headwall;
  const valley=Math.max(.2,(tunnelAccessDistance(x,z)-3.5)*.95);
  if(depth>-6&&dx<16)return dx<3.2?.2:Math.max(valley,headwall);
  return valley;
}
const SOURCE_STREAM_START_X=tunnelX()-3.8;
const SOURCE_STREAM_END_X=RIVER.endX+.35;
const SOURCE_STREAM_START_Z=3+5*Math.sin(SOURCE_STREAM_START_X/17);
const SOURCE_STREAM_END_Z=riverCentreZ(SOURCE_STREAM_END_X);
export const SOURCE_STREAM=Object.freeze({
  width:2.3,channelHalfWidth:2.55,channelDepth:.52,waterfallWidth:3.8,
  startX:SOURCE_STREAM_START_X,endX:SOURCE_STREAM_END_X,
  startZ:SOURCE_STREAM_START_Z,endZ:SOURCE_STREAM_END_Z,
  riverJoinX:RIVER.endX-.22
});
export function sourceStreamPointAt(t){
  const q=clamp(Number(t)||0,0,1);
  return {x:lerp(SOURCE_STREAM.startX,SOURCE_STREAM.endX,q),
    z:lerp(SOURCE_STREAM.startZ,SOURCE_STREAM.endZ,smooth(q))+0.3*Math.sin(2*Math.PI*q)*Math.sin(Math.PI*q)**2};
}
/** Дно русла: каскад уступов строго вниз от родника к кромке водопада. */
export function sourceStreamBed(x){
  const a=sourceStreamPointAt(0),b=sourceStreamPointAt(1),top=mountainHeight(a.x,a.z)-.8,low=mountainHeight(b.x,b.z)-.6;
  const steps=4,t=clamp((x-b.x)/(a.x-b.x),0,1)*steps,i=Math.min(steps-1,Math.floor(t));
  return lerp(low,top,(i+.7*smooth((t-i-.45)/.55)+.3*(t-i))/steps);
}
export function sourceStreamProjection(x,z){
  let best={distance:Infinity,t:0,x:SOURCE_STREAM.startX,z:SOURCE_STREAM.startZ};
  const segments=12;
  for(let i=0;i<segments;i++){
    const a=sourceStreamPointAt(i/segments),b=sourceStreamPointAt((i+1)/segments),hit=segmentDistance(x,z,a.x,a.z,b.x,b.z);
    if(hit.distance<best.distance)best={distance:hit.distance,t:(i+hit.t)/segments,
      x:lerp(a.x,b.x,hit.t),z:lerp(a.z,b.z,hit.t)};
  }
  return best;
}
export const sourceStreamDistance=(x,z)=>sourceStreamProjection(x,z).distance;
export const sourceStreamWaterHeightAt=(x,z)=>terrainHeight(x,z)+SOURCE_STREAM.channelDepth*(1-smooth(sourceStreamDistance(x,z)/SOURCE_STREAM.channelHalfWidth))+.06;
export const inTunnelCut=(x,z,extra=0)=>Math.abs(x-tunnelX())<=CROSSINGS.tunnel.halfWidthM+extra&&z>=CROSSINGS.tunnel.z0-4&&z<=CROSSINGS.tunnel.z1+4;

export function terrainHeight(x,z){
  if(inTunnelCut(x,z))return 0;
  const flat=Math.min(...Object.keys(ZONES).map(n=>zoneDistance(n,x,z)));
  let h=baseHeight(x,z)+(.16*Math.sin(x*.11+z*.047)+.12*Math.cos(z*.093-x*.061))*smooth(flat/8);
  // Гряда «гора» с листа 06.12: от середины к правому краю.
  const [r0,r1]=LANDMARKS.ridge.map(p=>planToWorld(...p)),ridge=segmentDistance(x,z,r0.x,r0.z,r1.x,r1.z);
  h+=2.4*smooth(ridge.t/.35)*(1-smooth((ridge.distance-2)/7))*smooth((trailDistance(x,z)-2.5)/4)*(.6+.8*fbm(x,z));
  // Площадки спавнов и целей лежат точно на заданных отметках.
  for(const name of Object.keys(ZONES)){
    const dz=zoneDistance(name,x,z);if(dz<12)h=lerp(ELEVATIONS[name],h,smooth((dz-.5)/11.5));
  }
  for(const [name,[a,b]] of Object.entries(AWP_LINES)){
    const hit=segmentDistance(x,z,a.x,a.z,b.x,b.z),[from,to]=name.split('-');
    if(hit.distance<10)h=lerp(lerp(ELEVATIONS[from],ELEVATIONS[to],hit.t),h,smooth((hit.distance-1.5)/8.5));
  }
  const d=Math.abs(z-riverCentreZ(x)),half=riverHalfWidth(x);
  // Правее endX река уходит под гору.
  if(x<RIVER.endX&&d<half){
    // неровный борт: уступы и осыпи только внутрь русла, у моста — ровно
    const wild=gorgeFactor(x)*smooth((Math.abs(x-crossingX(CROSSINGS.bridge))-3)/5);
    let q=clamp((d+1.4*wild*fbm(x*1.7,z*1.7)-RIVER.bedHalfWidthM)/(half-RIVER.bedHalfWidthM),0,1);
    q=smooth(q)+.07*wild*Math.sin(q*Math.PI*4);
    h=lerp(bedHeight(x),h,clamp(q,0,1));
  }
  const m=mountainHeight(x,z);
  if(x>=RIVER.endX){if(m>.001)h=Math.max(h,m);}
  else if(m>.001&&d>=half)h=Math.max(h,m);
  // Неглубокое русло прорезает поверхность горы и ведёт воду к уступу над главной рекой.
  if(x>=SOURCE_STREAM.endX&&x<=SOURCE_STREAM.startX+1){
    const distance=sourceStreamDistance(x,z),half=SOURCE_STREAM.channelHalfWidth;
    if(distance<half)h=lerp(sourceStreamBed(x),h,smooth((distance-.9)/(half-.9)));
  }
  return h;
}
/** Подложка под тоннельным полом опущена; обрыв выемки прячется внутри стен (2,49…2,83 м). */
export function renderTerrainHeight(x,z){return inTunnelCut(x,z,.16)?-.26:terrainHeight(x,z);}
/** Высота пола для игрока: настил моста, пол тоннеля и крышки кубов лежат на Z=0. */
export function walkHeight(x,z){
  const b=CROSSINGS.bridge,bx=crossingX(b);
  if(Math.abs(x-bx)<=b.halfWidthM){
    if(z>=b.z0&&z<=b.z1)return 0;
    const approach=1.5;
    if(z>=b.z0-approach&&z<b.z0)return lerp(terrainHeight(x,b.z0-approach),0,(z-(b.z0-approach))/approach);
    if(z>b.z1&&z<=b.z1+approach)return lerp(0,terrainHeight(x,b.z1+approach),(z-b.z1)/approach);
  }
  if(CUBES.some(c=>Math.abs(x-c.x)<=c.size/2&&Math.abs(z-c.z)<=c.size/2))return 0;
  return terrainHeight(x,z);
}
/** Где можно стоять. Река, склоны ущелья и гора закрыты; пройти можно только по трём переправам. */
export function isWalkableAt(x,z,allow=['bridge','cubes','tunnel']){
  if(Math.abs(x)>BOUNDS.halfX||Math.abs(z)>BOUNDS.halfZ)return false;
  const b=CROSSINGS.bridge,t=CROSSINGS.tunnel;
  if(allow.includes('bridge')&&Math.abs(x-crossingX(b))<=b.halfWidthM&&z>=b.z0-1.5&&z<=b.z1+1.5)return true;
  if(allow.includes('tunnel')&&inTunnelCut(x,z,-.1))return true;
  if(allow.includes('cubes')&&CUBES.some(c=>Math.abs(x-c.x)<=c.size/2&&Math.abs(z-c.z)<=c.size/2))return true;
  if(x<RIVER.endX&&Math.abs(z-riverCentreZ(x))<riverHalfWidth(x))return false;
  if(inTunnelCut(x,z,.5)&&tunnelAccessDistance(x,z)>=3.5)return false;
  return mountainHeight(x,z)<=1.2;
}
/** Четыре куба зигзагом: пять прыжков с берега на берег. */
export const CUBES=Object.freeze([-3.6,-1.2,1.2,3.6].map((z,i)=>Object.freeze({x:planToWorld(CROSSINGS.cubes.u,1000).x+(i%2?.55:-.55),z,size:1.3,top:0})));
export const isToxicWater=(x,z,footY)=>x<RIVER.endX&&footY<waterHeight(x)+.5&&Math.abs(z-riverCentreZ(x))<riverHalfWidth(x)&&terrainHeight(x,z)<waterHeight(x);
