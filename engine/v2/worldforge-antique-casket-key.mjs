// Authored, dimensioned antique casket key. All measurements are design estimates, not claimed archival specifications.
export const ANTIQUE_CASKET_KEY_REQUEST='Старый антикварный ключ от небольшой шкатулки: латунный, с круглой ажурной головкой, точёным стержнем, декоративными каннелюрами и ступенчатой бородкой.';
const roundPath=(cx,cy,r,count=64)=>Array.from({length:count+1},(_,i)=>{const a=i/count*Math.PI*2;return [cx+Math.cos(a)*r,cy+Math.sin(a)*r,0]});
const rect=(w,h)=>[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]];
const brass='aged-metal-brass',dark='dark-bronze-inlay',bright='polished-brass';
export function createAntiqueCasketKeyPlan(){
 const components=[
  {id:'bow-rim',role:'forged circular bow outer rim',material:brass,geometry:{type:'sweep',path:roundPath(0,.026,.0092,64),radius:.00082,radialSegments:12}},
  {id:'bow-inner-ridge',role:'inner concentric decorative ridge',material:bright,geometry:{type:'sweep',path:roundPath(0,.026,.00735,56),radius:.00028,radialSegments:8}},
  {id:'bow-neck-left',role:'left curved shoulder filigree',material:bright,geometry:{type:'sweep',path:[[-.004,.016,0],[-.0048,.018,0],[-.0046,.020,0],[-.0032,.0218,0],[-.0015,.0225,0]],radius:.00034,radialSegments:8}},
  {id:'bow-neck-right',role:'right curved shoulder filigree',material:bright,geometry:{type:'sweep',path:[[.004,.016,0],[.0048,.018,0],[.0046,.020,0],[.0032,.0218,0],[.0015,.0225,0]],radius:.00034,radialSegments:8}},
  {id:'stem-core',role:'turned tapered key stem',material:brass,geometry:{type:'lathe',radialSegments:32,profile:[[.00075,-.028],[.00095,-.0275],[.00105,-.025],[.0009,-.021],[.0009,.012],[.00115,.014],[.00135,.0155],[.0011,.0175],[.0009,.0185]]}},
  {id:'stem-neck-ring',role:'raised neck ferrule',material:bright,transform:{position:[0,.014,0]},geometry:{type:'lathe',radialSegments:32,profile:[[.0009,-.0011],[.00135,-.0008],[.00145,0],[.00125,.0008],[.0009,.0011]]}},
  {id:'stem-flute-a',role:'helical shaft engraving ridge one',material:dark,geometry:{type:'sweep',path:Array.from({length:33},(_,i)=>{const t=i/32,a=t*Math.PI*5;return [Math.cos(a)*.00113,-.023+t*.035,Math.sin(a)*.00113]}),radius:.000105,radialSegments:7}},
  {id:'stem-flute-b',role:'helical shaft engraving ridge two',material:dark,geometry:{type:'sweep',path:Array.from({length:33},(_,i)=>{const t=i/32,a=t*Math.PI*5+Math.PI;return [Math.cos(a)*.00113,-.023+t*.035,Math.sin(a)*.00113]}),radius:.000105,radialSegments:7}},
  {id:'bow-center-medallion',role:'small repoussé bow medallion',material:bright,transform:{position:[0,.026,0],rotation:[Math.PI/2,0,0]},geometry:{type:'lathe',radialSegments:32,profile:[[.0001,-.00045],[.0024,-.00045],[.0031,-.0002],[.0031,.0002],[.0024,.00045],[.0001,.00045]]}},
  {id:'bit-blade',role:'forged polygonal key bit',material:brass,transform:{position:[0,-.031,0]},geometry:{type:'beveled-profile',contour:[[-.0038,-.0048],[.0038,-.0048],[.0045,-.0015],[.0034,.0038],[-.0034,.0038],[-.0045,-.0015]],depth:.0028,bevelSize:.00024,bevelDepth:.00042}},
  {id:'bit-ward-left',role:'left stepped ward tooth',material:bright,transform:{position:[-.0042,-.0328,0]},geometry:{type:'beveled-profile',contour:rect(.0024,.0022),depth:.0032,bevelSize:.00018,bevelDepth:.0004}},
  {id:'bit-ward-right',role:'right stepped ward tooth',material:brass,transform:{position:[.0041,-.0342,0]},geometry:{type:'beveled-profile',contour:rect(.0023,.0021),depth:.0032,bevelSize:.00016,bevelDepth:.0004}},
  {id:'bit-tip',role:'reinforced terminal bit lug',material:dark,transform:{position:[0,-.0361,.00005]},geometry:{type:'beveled-profile',contour:rect(.0024,.0011),depth:.0031,bevelSize:.00012,bevelDepth:.00025}}
 ];
 return {schema:'worldforge.semantic-plan.v1',name:'Старинный ключ от шкатулки',category:'manufactured',variant:'антикварная латунь, круглая ажурная головка',style:'realistic antique brass',use:'game-asset and prop',dimensions:{x:.020,y:.075,z:.004,unit:'metre',confidence:.72,source:'authored design estimate; not measured from an original'},components,uncertainties:['Габариты оценочные: оригинальный ключ или чертёж не предоставлен.','Патина и мелкие следы ручной ковки представлены материалами и геометрическими канавками; фототекстура не использована.']};
}
