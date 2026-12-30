import { POISON_RIVER_SPEC } from "./poison-river-worldforge.mjs";

const WIDTH=100, HEIGHT=64, LOCAL_MIN=-88, LOCAL_SPAN=176;
const toMap=({x,z})=>Object.freeze({
  x:(x-LOCAL_MIN)/LOCAL_SPAN*WIDTH,
  z:(z-LOCAL_MIN)/LOCAL_SPAN*HEIGHT
});
const rect=(id,kind,x,z,width,depth,extra={})=>{
  const a=toMap({x,z}),b=toMap({x:x+width,z:z+depth});
  return {id,kind,x:a.x,z:a.z,width:b.x-a.x,depth:b.z-a.z,...extra};
};
const agent=(id,team,role,weapon,local,index)=>({
  id,team,role,weapon,position:toMap(local),sightRadius:18,speed:3.8,
  ordnance:{he:1,smoke:1,flash:1,incendiary:0},
  health:100,maxHealth:100
});

export function createPoisonRiverScenario(seed=20261230){
  const spec=POISON_RIVER_SPEC;
  const t=spec.spawnAnchors.T,ct=spec.spawnAnchors.CT;
  const offsets=[[-3,-2],[0,-4],[3,-2],[-3,2],[3,2]];
  const roles=["entry","support","anchor","scout","rifle"];
  const weapons=["smg","rifle","sniper","smg","rifle"];
  const agents=[];
  for(let i=0;i<5;i++){
    const [dx,dz]=offsets[i];
    agents.push(agent("T-"+String(i+1).padStart(2,"0"),"T",roles[i],weapons[i],{x:t.x+dx,z:t.z+dz},i));
    agents.push(agent("CT-"+String(i+1).padStart(2,"0"),"CT",roles[i],weapons[i],{x:ct.x-dx,z:ct.z-dz},i));
  }

  // The river is a real tactical barrier in the sandbox. Crossing is possible
  // only at the authored bridge, container-jump and tunnel corridors.
  const river=spec.river;
  const water=rect("poison-river-water","water",-82,-3.1,164,6.2,{movementCost:2.4});
  const crossingById=Object.fromEntries(spec.crossings.map(c=>[c.id,c]));
  const bridgeX=crossingById["left-bridge"].x;
  const containerX=crossingById["mid-container-jump"].x;
  const tunnelX=crossingById["right-mountain-tunnel"].x;
  const gaps=[bridgeX,containerX,tunnelX].map(x=>(x-LOCAL_MIN)/LOCAL_SPAN*WIDTH).sort((a,b)=>a-b);
  const gapHalf=3.15;
  const wallSegments=[];
  let cursor=0;
  for(let i=0;i<gaps.length;i++){
    const left=Math.max(cursor,gaps[i]-gapHalf),right=Math.min(WIDTH,gaps[i]+gapHalf);
    if(left>cursor)wallSegments.push({id:"river-bank-barrier-"+i,kind:"wall",x:cursor,z:29.25,width:left-cursor,depth:5.5});
    cursor=Math.max(cursor,right);
  }
  if(cursor<WIDTH)wallSegments.push({id:"river-bank-barrier-east",kind:"wall",x:cursor,z:29.25,width:WIDTH-cursor,depth:5.5});
  const crossings=[
    rect("left-bridge-deck","elevation",bridgeX-4,-4.2,8,8,{elevation:.2}),
    rect("mid-container-crossing","elevation",containerX-4,-4.2,8,8,{elevation:.2}),
    rect("right-tunnel-crossing","elevation",tunnelX-4,-4.2,8,8,{elevation:.2})
  ];
  const cover=[
    rect("northwest-forest-cover","cover",-76,-48,7,5),
    rect("north-lab-outer-wall","wall",24,-53,18,2),
    rect("northeast-rock-cover","cover",67,-27,7,5),
    rect("southwest-rock-cover","cover",-68,25,7,5),
    rect("south-server-outer-wall","wall",-44,49,18,2),
    rect("southeast-forest-cover","cover",69,48,7,5)
  ];
  const objectives=[
    {id:"A",kind:"bomb-site",position:toMap(spec.objectives.A),captureRadius:4,captureTime:999},
    {id:"B",kind:"bomb-site",position:toMap(spec.objectives.B),captureRadius:4,captureTime:999}
  ];
  return {
    id:"poison-river",title:"Poison River · Demolition 5×5",
    seed,width:WIDTH,height:HEIGHT,agents,
    obstacles:[water,...wallSegments,...crossings,...cover],
    objectives,
    eventInterval:9,autoEvents:true,roundMode:"demolition",
    roundOptions:{bombTimer:45,plantDuration:3.2,defuseDuration:5,plantRadius:4.5,defuseRadius:3.5,spacing:4.5,refreshSeconds:2.5},
    map:{source:"POISON_RIVER_SPEC",version:spec.version,localBounds:{min:LOCAL_MIN,max:LOCAL_MIN+LOCAL_SPAN},
      spawnAnchors:{T:toMap(spec.spawnAnchors.T),CT:toMap(spec.spawnAnchors.CT)},
      objectives:{A:toMap(spec.objectives.A),B:toMap(spec.objectives.B)},
      crossings:{bridge:toMap({x:bridgeX,z:0}),containers:toMap({x:containerX,z:0}),tunnel:toMap({x:tunnelX,z:0})},
      river:{axis:river.axis,width:river.width,length:river.length}}
  };
}

export const POISON_RIVER_SCENARIO_BOUNDS=Object.freeze({width:WIDTH,height:HEIGHT});
