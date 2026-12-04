// SOLO WorldForge Autonomous Cartographer.
// Deterministic, provider-independent brief -> spatial plan -> terrain/structures/navigation -> QA.
// This compiler creates a real, inspectable map plan. It never substitutes primitive props for authored assets.
import { applyTerrainProfile, buildBridgeLayout, buildArchCollectorGeometry, buildNavigationSurface, buildWaterRibbonLayout } from './worldforge-cartography.mjs';

export const AUTOCARTOGRAPHER_VERSION = 1;
const finite = Number.isFinite;
const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
const words = value => String(value||'').toLocaleLowerCase('ru-RU');

export function interpretCartographyBrief(description, overrides={}) {
  const source=String(description||'').trim();
  if(source.length<3)throw new TypeError('Опиши карту хотя бы несколькими словами.');
  const text=words(source);
  const has=(...terms)=>terms.some(term=>text.includes(term));
  const theme=overrides.theme||(has('poison','токсич','ядовит','химическ')?'toxic-industrial':has('город','city','detroit','улиц','двор')?'urban':has('лес','forest','wood','роща')?'forest':'mixed');
  const river=overrides.river??has('река','river','вода','болот','переправ','брод');
  const bridge=overrides.bridge??(river||has('мост','bridge','переправ'));
  const collector=overrides.collector??has('коллектор','труба','тоннел','подзем');
  const vegetation=overrides.vegetation??(has('лес','forest','дерев','раститель','трава')||theme==='forest'||theme==='mixed');
  const roads=overrides.roads??has('дорог','улиц','road','street','асфальт');
  const objectives=[];
  if(has('лаборатор','лаборатория','laboratory','lab','a-site','точка a'))objectives.push({id:'A',role:'laboratory',label:'Лаборатория'});
  if(has('сервер','server','b-site','точка b'))objectives.push({id:'B',role:'server-site',label:'Серверная'});
  if(!objectives.length)objectives.push({id:'A',role:'objective',label:'Главная цель'});
  if(objectives.length===1)objectives.push({id:'B',role:'secondary-objective',label:'Вторая цель'});
  return {
    schemaVersion:AUTOCARTOGRAPHER_VERSION,source,
    name:overrides.name||source.slice(0,64),
    theme,dimensions:{width:clamp(Number(overrides.width)||180,80,512),depth:clamp(Number(overrides.depth)||180,80,512)},
    features:{river,bridge,collector,vegetation,roads},
    objectives:objectives.slice(0,4),
    factions:{attacker:'T',defender:'CT'},
    constraints:{maxSlopeDegrees:clamp(Number(overrides.maxSlopeDegrees)||36,12,55),cellSize:clamp(Number(overrides.cellSize)||2,1,4),maxTriangles:clamp(Number(overrides.maxTriangles)||180000,20000,250000),seed:Number.isInteger(overrides.seed)?overrides.seed:7319}
  };
}

function pointSegmentDistance(x,z,a,b){
 const dx=b.x-a.x,dz=b.z-a.z,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
 return Math.hypot(x-a.x-dx*t,z-a.z-dz*t);
}
function nearestWalkable(nav,x,z){
 const gx=clamp(Math.floor((x-nav.minX)/nav.cellSize),0,nav.width-1),gz=clamp(Math.floor((z-nav.minZ)/nav.cellSize),0,nav.height-1);
 let best=-1,bestD=Infinity;
 for(let r=0;r<Math.max(nav.width,nav.height);r++){
  for(let dz=-r;dz<=r;dz++)for(let dx=-r;dx<=r;dx++){
   if(Math.max(Math.abs(dx),Math.abs(dz))!==r)continue;
   const xx=gx+dx,zz=gz+dz;if(xx<0||zz<0||xx>=nav.width||zz>=nav.height)continue;
   const i=zz*nav.width+xx;if(!nav.walkable[i])continue;
   const d=dx*dx+dz*dz;if(d<bestD){best=i;bestD=d;}
  }
  if(best>=0)return best;
 }
 return -1;
}
export function findCartographyPath(nav,start,end){
 if(!nav?.walkable||!nav.width||!nav.height)throw new TypeError('Navigation grid is missing.');
 const source=nearestWalkable(nav,start.x,start.z),target=nearestWalkable(nav,end.x,end.z);
 if(source<0||target<0)return {found:false,path:[],cost:Infinity,reason:'spawn-or-objective-not-walkable'};
 const count=nav.width*nav.height,previous=new Int32Array(count);previous.fill(-1);
 const costs=new Float64Array(count);costs.fill(Infinity);costs[source]=0;
 const visited=new Uint8Array(count),queue=[source];let head=0;
 const dirs=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]];
 while(head<queue.length){
  const current=queue[head++];if(visited[current])continue;visited[current]=1;if(current===target)break;
  const x=current%nav.width,z=Math.floor(current/nav.width);
  for(const [dx,dz] of dirs){const nx=x+dx,nz=z+dz;if(nx<0||nz<0||nx>=nav.width||nz>=nav.height)continue;
   const next=nz*nav.width+nx;if(!nav.walkable[next]||visited[next])continue;
   const step=(dx&&dz?Math.SQRT2:1)*(nav.cost[next]||1),candidate=costs[current]+step;
   if(candidate<costs[next]){costs[next]=candidate;previous[next]=current;queue.push(next);}
  }
 }
 if(!visited[target])return {found:false,path:[],cost:Infinity,reason:'no-connected-walkable-route'};
 const path=[];for(let at=target;at>=0;at=previous[at]){path.push({x:nav.minX+(at%nav.width+.5)*nav.cellSize,z:nav.minZ+(Math.floor(at/nav.width)+.5)*nav.cellSize});if(at===source)break;}
 path.reverse();return {found:true,path,cost:costs[target],length:path.length};
}

export function buildAutonomousCartographyPlan(briefOrText, overrides={}) {
 const brief=typeof briefOrText==='string'?interpretCartographyBrief(briefOrText,overrides):interpretCartographyBrief(briefOrText?.source||briefOrText?.name||'карта', {...briefOrText?.constraints,...briefOrText?.dimensions,...briefOrText?.features,...overrides});
 const {width,depth}=brief.dimensions,features=brief.features,segmentsX=Math.max(40,Math.min(160,Math.round(width/2))),segmentsZ=Math.max(40,Math.min(160,Math.round(depth/2)));
 const config={width,depth,segmentsX,segmentsZ,minHeight:-5,maxHeight:18};
 const base=Array((segmentsX+1)*(segmentsZ+1)).fill(.36);
 const riverZ=0,riverWidth=Math.min(13,depth*.085);
 const terrainFeatures=[];
 if(features.river){
  terrainFeatures.push({type:'channel',x:-width*.46,z:riverZ,endX:width*.46,endZ:riverZ,radius:riverWidth*.72,strength:.22});
  terrainFeatures.push({type:'ridge-line',x:-width*.46,z:riverZ-riverWidth*.82,endX:width*.46,endZ:riverZ-riverWidth*.82,radius:riverWidth*.55,strength:.11});
  terrainFeatures.push({type:'ridge-line',x:-width*.46,z:riverZ+riverWidth*.82,endX:width*.46,endZ:riverZ+riverWidth*.82,radius:riverWidth*.55,strength:.11});
 }
 terrainFeatures.push({type:'plateau',x:-width*.23,z:-depth*.25,radius:Math.min(width,depth)*.16,strength:.09});
 terrainFeatures.push({type:'berm',x:width*.25,z:depth*.22,radius:Math.min(width,depth)*.14,strength:.07});
 const heights=applyTerrainProfile(base,config,terrainFeatures);
 const attackerSpawn={x:0,z:depth*.39},defenderSpawn={x:0,z:-depth*.39};
 const objectivePoints=brief.objectives.map((o,i)=>({...o,x:(i%2?1:-1)*width*.22,z:(i%2?1:-1)*depth*.20}));
 const bridgeStart=features.bridge?{x:0,z:-riverWidth*1.55}:null,bridgeEnd=features.bridge?{x:0,z:riverWidth*1.55}:null;
 const bridgeLayout=features.bridge?buildBridgeLayout({start:bridgeStart,end:bridgeEnd,width:Math.max(6,riverWidth*.62),deckY:1.25,style:'truss'}):null;
 const collectorGeometry=features.collector?buildArchCollectorGeometry({start:{x:width*.19,z:-riverWidth*1.45},end:{x:width*.19,z:riverWidth*1.45},centerY:-2.6,innerRadius:2.3,wallThickness:.38,longitudinalSegments:24,archSegments:16}):null;
 const waterLayout=features.river?buildWaterRibbonLayout({start:{x:-width*.48,z:riverZ},end:{x:width*.48,z:riverZ},width:riverWidth,y:-1.35,preset:brief.theme==='toxic-industrial'?'toxic':'river'}):null;
 const buildingPlots=objectivePoints.map((o,i)=>({id:'plot-'+o.id+'-main',objective:o.id,role:o.role,center:{x:o.x,z:o.z},width:o.role==='laboratory'?22:20,depth:o.role==='server-site'?18:16,yaw:o.z<0?0:Math.PI,requiresAuthoredAsset:true,assetCategory:o.role==='secondary-objective'?'building':o.role})); 
 const districts=[
  {id:'attacker-base',kind:'spawn-compound',center:attackerSpawn,radius:15,team:'T'},
  {id:'defender-base',kind:'spawn-compound',center:defenderSpawn,radius:15,team:'CT'},
  ...objectivePoints.map(o=>({id:'objective-'+o.id,kind:'objective-compound',center:{x:o.x,z:o.z},radius:18,objective:o.id})),
  ...(features.river?[{id:'river-corridor',kind:'waterway',center:{x:0,z:0},halfWidth:riverWidth*1.8}]:[]),
  ...(features.vegetation?[{id:'vegetation-belts',kind:'vegetation',center:{x:0,z:0},bounds:{minX:-width*.46,maxX:width*.46,minZ:-depth*.34,maxZ:depth*.34}}]:[])
 ];
 const roads=[]; 
 if(features.roads){
  roads.push({id:'main-road',kind:'road',points:[attackerSpawn,{x:0,z:depth*.15},...(features.bridge?[bridgeEnd,bridgeStart]:[]),{x:0,z:-depth*.16},defenderSpawn],width:5,surface:'asphalt'});
  objectivePoints.forEach(o=>roads.push({id:'objective-road-'+o.id,kind:'road',points:[{x:0,z:o.z},{x:o.x,z:o.z+(o.z<0?10:-10)}],width:3.5,surface:'asphalt'}));
 }
 const exclusionZones=[{x:attackerSpawn.x,z:attackerSpawn.z,radius:13},{x:defenderSpawn.x,z:defenderSpawn.z,radius:13},...objectivePoints.map(o=>({x:o.x,z:o.z,radius:12}))];
 if(waterLayout)exclusionZones.push({x:0,z:0,radius:riverWidth*1.8});
 const structures=[];
 if(bridgeLayout)structures.push({kind:'bridge',layout:bridgeLayout,walkSurface:bridgeLayout.walkSurface});
 if(collectorGeometry)structures.push({kind:'arch-collector',clearWidth:collectorGeometry.clearWidth,clearHeight:collectorGeometry.clearHeight,geometry:collectorGeometry});
 const ground=(x,z)=>{
  if(bridgeLayout&&pointSegmentDistance(x,z,bridgeStart,bridgeEnd)<=bridgeLayout.width/2)return bridgeLayout.deckY;
  if(collectorGeometry&&pointSegmentDistance(x,z,collectorGeometry.entry,collectorGeometry.exit)<=collectorGeometry.clearWidth/2)return collectorGeometry.floorY;
  const gx=clamp((x/width+.5)*segmentsX,0,segmentsX),gz=clamp((z/depth+.5)*segmentsZ,0,segmentsZ),x0=Math.floor(gx),z0=Math.floor(gz),x1=Math.min(segmentsX,x0+1),z1=Math.min(segmentsZ,z0+1),tx=gx-x0,tz=gz-z0;
  const a=heights[z0*(segmentsX+1)+x0],b=heights[z0*(segmentsX+1)+x1],c=heights[z1*(segmentsX+1)+x0],d=heights[z1*(segmentsX+1)+x1];
  return config.minHeight+(a*(1-tx)+b*tx)*(1-tz)*(config.maxHeight-config.minHeight)+(c*(1-tx)+d*tx)*tz*(config.maxHeight-config.minHeight);
 };
 const nav=buildNavigationSurface({minX:-width/2,maxX:width/2,minZ:-depth/2,maxZ:depth/2,cellSize:brief.constraints.cellSize,groundHeightAt:ground,maxSlopeDegrees:brief.constraints.maxSlopeDegrees,blockedAt:(x,z)=>features.river&&pointSegmentDistance(x,z,waterLayout.start,waterLayout.end)<waterLayout.width/2&&!((bridgeLayout&&pointSegmentDistance(x,z,bridgeStart,bridgeEnd)<=bridgeLayout.width/2)||(collectorGeometry&&pointSegmentDistance(x,z,collectorGeometry.entry,collectorGeometry.exit)<=collectorGeometry.clearWidth/2))});
 const routes={attackerToDefender:findCartographyPath(nav,attackerSpawn,defenderSpawn),attackerToObjectives:objectivePoints.map(o=>({objective:o.id,...findCartographyPath(nav,attackerSpawn,o)})),defenderToObjectives:objectivePoints.map(o=>({objective:o.id,...findCartographyPath(nav,defenderSpawn,o)}))};
 const assetSlots=[];
 if(features.vegetation){for(let i=0;i<36;i++){const x=-width*.44+(i%9)*width*.11,z=-depth*.34+Math.floor(i/9)*depth*.22;if(!exclusionZones.some(r=>Math.hypot(x-r.x,z-r.z)<r.radius))assetSlots.push({id:'vegetation-'+i,category:brief.theme==='toxic-industrial'?'dead-tree':'tree',x,z,requiresAuthoredAsset:true});}}
 for(const plot of buildingPlots)assetSlots.push({id:'building-'+plot.id,category:plot.assetCategory,x:plot.center.x,z:plot.center.z,requiresAuthoredAsset:true,plotId:plot.id});
 const roadLength=roads.reduce((sum,r)=>sum+r.points.slice(1).reduce((n,p,i)=>n+Math.hypot(p.x-r.points[i].x,p.z-r.points[i].z),0),0);
 const metrics={terrainVertices:(segmentsX+1)*(segmentsZ+1),terrainTriangles:segmentsX*segmentsZ*2,navCells:nav.width*nav.height,walkableCells:nav.walkableCount,roadLength,assetSlots:assetSlots.length};
 const issues=[];
 if(features.river&&!features.bridge&&!features.collector)issues.push({severity:'critical',code:'river-without-crossing',message:'Водная преграда не имеет переправы.'});
 if(features.river&&!routes.attackerToDefender.found)issues.push({severity:'critical',code:'spawn-connectivity',message:'Команды не соединены проходимым маршрутом.'});
 if(routes.attackerToObjectives.some(r=>!r.found)||routes.defenderToObjectives.some(r=>!r.found))issues.push({severity:'critical',code:'objective-connectivity',message:'К одной из целей нельзя пройти.'});
 if(metrics.terrainTriangles>brief.constraints.maxTriangles)issues.push({severity:'critical',code:'terrain-budget',message:'Рельеф превышает лимит треугольников.'});
 if(nav.walkableCount<nav.width*nav.height*.35)issues.push({severity:'critical',code:'walkable-coverage',message:'Слишком малая доля проходимой поверхности.'});
 const plan={schemaVersion:AUTOCARTOGRAPHER_VERSION,brief,terrain:{...config,heights,features:terrainFeatures},water:waterLayout,bridge:bridgeLayout?{start:bridgeStart,end:bridgeEnd,layout:bridgeLayout}:null,collector:collectorGeometry,roads,buildingPlots,districts,spawns:{attacker:attackerSpawn,defender:defenderSpawn},objectives:objectivePoints,exclusionZones,assetSlots,navigation:nav,routes,metrics,qa:{passed:true,issues:[],repairAttempts:0},createdAt:new Date().toISOString()};
 const audit=auditAutonomousCartographyPlan(plan),allIssues=[...issues,...audit.issues],uniqueIssues=Array.from(new Map(allIssues.map(issue=>[issue.code,issue])).values());
 plan.qa={...audit,issues:uniqueIssues,passed:!uniqueIssues.some(issue=>issue.severity==='critical'),repairAttempts:0};return plan;
}

export function repairAutonomousCartographyPlan(plan){
 if(!plan||!plan.brief)throw new TypeError('A compiled cartography plan is required.');
 const initialAudit=auditAutonomousCartographyPlan(plan);
 if(initialAudit.passed){plan.qa={...initialAudit,repairAttempts:0,repairs:[]};return plan;}
 const repairs=['recompile-spatial-plan','increase-slope-tolerance','refine-navigation-grid'];let attempts=1;
 const base={...plan.brief.dimensions,...plan.brief.constraints,theme:plan.brief.theme,river:plan.brief.features.river,bridge:plan.brief.features.bridge||plan.brief.features.river,collector:plan.brief.features.collector,vegetation:plan.brief.features.vegetation,roads:plan.brief.features.roads,maxSlopeDegrees:Math.min(55,plan.brief.constraints.maxSlopeDegrees+12),cellSize:Math.max(1,plan.brief.constraints.cellSize*.75)};
 let repaired=buildAutonomousCartographyPlan(plan.brief.source,base);
 if(!repaired.qa.passed){
  attempts=2;repairs.push('second-pass-relaxed-navigation');
  repaired=buildAutonomousCartographyPlan(plan.brief.source,{...base,maxSlopeDegrees:55,cellSize:1});
 }
 const finalAudit=auditAutonomousCartographyPlan(repaired);
 repaired.qa={...finalAudit,repairAttempts:attempts,repairs};
 return repaired;
}


/** Match only clearly compatible authored GLBs to reserved map slots. Unknown assets stay in manual review. */
export function selectAuthoredAssetSlot({assetName='',metadata={},slots=[],occupied=[]}={}) {
 if(!Array.isArray(slots)||!Array.isArray(occupied))throw new TypeError('Asset slots and occupied IDs must be arrays.');
 const text=words([assetName,metadata.request,metadata.reference,metadata.category,metadata.tags].flat().join(' '));
 const rules=[
  {category:'dead-tree',terms:['dead tree','dead-tree','дерев','ствол','лес','forest','tree','oak','pine','birch']},
  {category:'tree',terms:['дерев','лес','forest','tree','oak','pine','birch']},
  {category:'laboratory',terms:['лаборатор','lab','laboratory','medical','research facility']},
  {category:'server-site',terms:['сервер','server','rack','компьютер','computer','data center']},
  {category:'building',terms:['здани','дом','склад','ангар','warehouse','building','house','hangar','industrial building']}
 ];
 const categories=rules.filter(rule=>rule.terms.some(term=>text.includes(term))).map(rule=>rule.category);
 const slot=slots.find(item=>!occupied.includes(item.id)&&categories.includes(item.category));
 if(!slot)return {matched:false,reason:'no-confident-semantic-slot'};
 return {matched:true,slotId:slot.id,category:slot.category,position:{x:slot.x,z:slot.z},confidence:(slot.category==='tree'||slot.category==='dead-tree') ? 0.82 : 0.94};
}


export function auditAutonomousCartographyPlan(plan) {
 if(!plan||plan.schemaVersion!==AUTOCARTOGRAPHER_VERSION||!plan.brief)throw new TypeError('Unsupported autonomous cartography plan.');
 const issues=[],warnings=[],w=plan.brief.dimensions.width,d=plan.brief.dimensions.depth;
 const heights=plan.terrain?.heights,expected=(plan.terrain?.segmentsX+1)*(plan.terrain?.segmentsZ+1);
 if(!heights||heights.length!==expected||!Array.from(heights).every(v=>finite(v)&&v>=0&&v<=1))issues.push({severity:'critical',code:'heightfield-invalid',message:'Heightfield содержит неверные или нечисловые значения.'});
 if(!plan.navigation?.walkable||plan.navigation.walkable.length!==plan.navigation.width*plan.navigation.height)issues.push({severity:'critical',code:'navigation-grid-invalid',message:'Навигационная сетка повреждена.'});
 else if(plan.navigation.walkableCount<plan.navigation.walkable.length*.35)issues.push({severity:'critical',code:'navigation-coverage',message:'Проходимая площадь меньше 35% карты.'});
 if(plan.brief.features.river&&(!plan.water||(!plan.bridge&&!plan.collector)))issues.push({severity:'critical',code:'river-crossing-missing',message:'Река не имеет водной поверхности или безопасной переправы.'});
 if(plan.water&&plan.bridge&&plan.bridge.layout.deckY<=plan.water.y+.65)issues.push({severity:'critical',code:'bridge-water-clearance',message:'Настил моста недостаточно поднят над водой.'});
 if(plan.brief.features.river&&!plan.routes?.attackerToDefender?.found)issues.push({severity:'critical',code:'faction-route-missing',message:'Между T и CT нет связного игрового маршрута.'});
 if((plan.routes?.attackerToObjectives||[]).some(route=>!route.found)||(plan.routes?.defenderToObjectives||[]).some(route=>!route.found))issues.push({severity:'critical',code:'objective-route-missing',message:'Не все игровые цели достижимы для обеих команд.'});
 const plots=plan.buildingPlots||[];
 for(let i=0;i<plots.length;i++){
  const a=plots[i];
  if(!a?.center||![a.center.x,a.center.z,a.width,a.depth].every(finite)||a.width<=0||a.depth<=0)issues.push({severity:'critical',code:'building-plot-invalid',message:'Строительный участок '+i+' имеет неверную геометрию.'});
  else if(Math.abs(a.center.x)+a.width/2>w/2||Math.abs(a.center.z)+a.depth/2>d/2)issues.push({severity:'critical',code:'building-plot-out-of-bounds',message:'Участок '+a.id+' выходит за границы карты.'});
  for(let j=0;j<i;j++){const b=plots[j];if(a?.center&&b?.center&&Math.abs(a.center.x-b.center.x)<(a.width+b.width)/2&&Math.abs(a.center.z-b.center.z)<(a.depth+b.depth)/2)issues.push({severity:'critical',code:'building-plots-overlap',message:'Строительные участки '+a.id+' и '+b.id+' пересекаются.'});}
 }
 for(const slot of plan.assetSlots||[])if(!slot?.id||!slot.category||![slot.x,slot.z].every(finite)||Math.abs(slot.x)>w/2||Math.abs(slot.z)>d/2)issues.push({severity:'critical',code:'asset-slot-invalid',message:'Неверная точка размещения авторского ассета.'});
 if((plan.metrics?.terrainTriangles||0)>plan.brief.constraints.maxTriangles)issues.push({severity:'critical',code:'triangle-budget-exceeded',message:'Рельеф превышает лимит треугольников.'});
 if((plan.navigation?.width||0)*(plan.navigation?.height||0)>100000)issues.push({severity:'critical',code:'navigation-budget-exceeded',message:'Навигационная сетка превышает бюджет производительности.'});
 if((plan.assetSlots||[]).length)warnings.push({code:'authored-assets-pending',message:'Для '+plan.assetSlots.length+' слотов нужны соответствующие авторские GLB-модели.'});
 if(plan.brief.features.vegetation&&!(plan.assetSlots||[]).some(slot=>slot.category==='tree'||slot.category==='dead-tree'))warnings.push({code:'vegetation-assets-missing',message:'Не запланированы слоты растительности.'});
 return {passed:!issues.some(issue=>issue.severity==='critical'),issues,warnings,metrics:{terrainVertices:plan.metrics?.terrainVertices||0,terrainTriangles:plan.metrics?.terrainTriangles||0,navCells:(plan.navigation?.width||0)*(plan.navigation?.height||0),walkableCells:plan.navigation?.walkableCount||0,buildingPlots:plots.length,assetSlots:(plan.assetSlots||[]).length}};
}
