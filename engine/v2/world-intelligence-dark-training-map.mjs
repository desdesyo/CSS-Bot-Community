/** One deliberately asymmetric underground research-complex training map.
 * The former urban preset is retired: this is the only Tactical Sandbox world.
 * Geometry is authored as traversable rooms, offset corridors, vertical transitions,
 * occluding machinery and genuinely dark combat spaces for the shared AgentBrain.
 */
export function createDarkTrainingScenario(seed=20270102) {
  const agents=[];
  const roles=["entry","support","anchor","scout","rifle"],weapons=["smg","rifle","rifle","smg","sniper"];
  for(let i=0;i<6;i++){
    const role=roles[i%roles.length],weapon=weapons[i%weapons.length];
    const z=43+(i%4)*8;
    agents.push({id:"T-"+String(i+1).padStart(2,"0"),team:"T",role,weapon,position:{x:31+(i%2)*3,z},sightRadius:22,speed:4.2,ordnance:{he:1,smoke:1,flash:1},flashlight:{equipped:true,enabled:true,range:25,coneAngle:Math.PI/10},facingAngle:0});
    agents.push({id:"CT-"+String(i+1).padStart(2,"0"),team:"CT",role,weapon,position:{x:173-(i%2)*3,z},sightRadius:22,speed:4.2,ordnance:{he:1,smoke:1,flash:1},flashlight:{equipped:true,enabled:true,range:25,coneAngle:Math.PI/10},facingAngle:Math.PI});
  }
  const obstacles=[];
  const add=(kind,x,z,width,depth,id,extra={})=>obstacles.push({id:"bunker-"+id,kind,x,z,width,depth,...extra});
  // Thick outer shell with staggered entry points and no straight spawn-to-site lane.
  add("wall",0,0,180,3,"north-shell"); add("wall",0,107,180,3,"south-shell");
  add("wall",0,0,3,44,"west-shell-upper"); add("wall",0,66,3,44,"west-shell-lower");
  add("wall",177,0,3,44,"east-shell-upper"); add("wall",177,66,3,44,"east-shell-lower");
  // West decontamination wing: offset airlocks, narrow dog-leg and side rooms.
  add("wall",15,30,2,20,"decon-west"); add("wall",15,30,24,2,"decon-north");
  add("wall",15,48,13,2,"decon-south"); add("door",27,32,2,8,"decon-airlock-a",{open:true});
  add("wall",37,30,2,20,"decon-east"); add("wall",29,38,8,2,"decon-inner-baffle");
  add("darkness",5,32,35,17,"decon-blackout");
  add("pillar",8,35,2,2,"decon-pillar-a"); add("pillar",32,43,2,2,"decon-pillar-b");
  add("cover",20,42,7,3,"decon-filter-bank"); add("crate",7,52,5,4,"decon-supply");
  // North power hall: parallel machine rows and alternating cross-aisles.
  add("wall",48,5,2,31,"power-west"); add("wall",48,5,38,2,"power-north");
  add("wall",84,5,2,31,"power-east"); add("door",48,29,2,7,"power-access",{open:true});
  add("darkness",51,8,31,25,"power-blackout");
  add("cover",54,12,22,3,"turbine-row-a"); add("cover",54,21,22,3,"turbine-row-b");
  add("pillar",58,17,2,2,"power-column-a"); add("pillar",72,17,2,2,"power-column-b");
  add("barrier",79,10,2,8,"power-switchboard"); add("crate",76,26,5,4,"power-crate");
  // Central reactor chamber: octagonal impression built from angled-offset rectangular baffles.
  add("wall",91,19,2,18,"reactor-nw"); add("wall",91,19,24,2,"reactor-north");
  add("wall",113,19,2,18,"reactor-ne"); add("wall",91,35,8,2,"reactor-southwest");
  add("wall",105,35,8,2,"reactor-southeast"); add("door",99,35,6,2,"reactor-pressure-door",{open:true});
  add("darkness",94,22,16,12,"reactor-core-dark");
  add("pillar",98,25,2,2,"reactor-pillar-a"); add("pillar",105,29,2,2,"reactor-pillar-b");
  add("cover",96,32,6,2,"reactor-console"); add("cover",106,23,5,2,"reactor-cooling-bank");
  add("elevation",97,24,10,8,"reactor-raised-platform",{elevation:3});
  // East generator wing: wide turbine bay with narrow flank passage.
  add("wall",133,7,2,38,"generator-west"); add("wall",133,7,32,2,"generator-north");
  add("wall",163,7,2,38,"generator-east"); add("door",133,38,2,7,"generator-fire-door",{open:true});
  add("darkness",136,10,26,31,"generator-blackout");
  add("container",139,13,18,4,"generator-transformer-a"); add("container",139,22,18,4,"generator-transformer-b");
  add("vehicle",145,31,10,6,"generator-maintenance-cart");
  add("pillar",137,29,2,2,"generator-column-a"); add("pillar",158,29,2,2,"generator-column-b");
  add("barrier",155,37,5,2,"generator-cable-tray");
  // South flooded service trench, broken bridges and maintenance alcoves.
  add("wall",43,72,2,27,"trench-west"); add("wall",43,97,46,2,"trench-south");
  add("wall",87,72,2,27,"trench-east"); add("darkness",47,75,37,19,"trench-blackout");
  add("water",49,78,32,13,"flooded-service-trench",{movementCost:2.4});
  add("elevation",48,73,34,4,"trench-catwalk",{elevation:2});
  add("barrier",54,83,2,8,"trench-pipe-a"); add("barrier",73,78,2,8,"trench-pipe-b");
  add("cover",60,91,11,2,"trench-pump-cover"); add("crate",77,88,5,4,"trench-toolbox");
  add("door",43,80,2,8,"trench-access",{open:true});
  // South-central server vault: a second objective chamber balanced against the reactor.
  add("wall",91,72,2,25,"vault-west"); add("wall",91,72,27,2,"vault-north");
  add("wall",116,72,2,10,"vault-east-upper"); add("wall",116,89,2,8,"vault-east-lower"); add("wall",91,95,27,2,"vault-south");
  add("darkness",94,76,19,16,"vault-blackout");
  add("container",96,78,4,12,"server-rack-a"); add("container",105,78,4,12,"server-rack-b");
  add("cover",110,87,4,2,"vault-console"); add("door",116,82,2,7,"vault-door",{open:true});
  // East lower maintenance workshop, broken partition maze and scattered cover.
  add("wall",119,62,2,36,"workshop-west"); add("wall",119,62,42,2,"workshop-north");
  add("wall",159,62,2,36,"workshop-east"); add("wall",119,96,17,2,"workshop-southwest");
  add("wall",143,96,18,2,"workshop-southeast"); add("door",136,96,7,2,"workshop-rolling-door",{open:true});
  add("darkness",122,66,34,27,"workshop-blackout");
  add("cover",125,72,14,3,"workbench-a"); add("cover",142,82,12,3,"workbench-b");
  add("rubble",127,87,8,6,"collapsed-ceiling"); add("vehicle",145,68,9,5,"forklift");
  add("pillar",153,72,2,2,"workshop-column-a"); add("crate",151,89,5,4,"workshop-crate");
  // Cross-corridors are deliberately offset; each gives multiple exposed and covered routes.
  add("wall",40,55,25,2,"cross-corridor-upper"); add("wall",40,65,25,2,"cross-corridor-lower");
  add("door",61,55,4,2,"cross-corridor-door-a",{open:true});
  add("wall",89,51,2,13,"cross-corridor-baffle-a"); add("wall",110,44,2,17,"cross-corridor-baffle-b");
  add("cover",70,57,9,3,"cross-corridor-cover-a"); add("barrier",96,60,2,7,"cross-corridor-barrier");
  add("cover",112,52,6,3,"cross-corridor-cover-b");
  add("gate",116,72,2,8,"workshop-security-gate",{open:true});
  // Two objective chambers are physically different: reactor controls vs server core.
  return {seed,width:180,height:110,agents,obstacles,objectives:[
    {id:"A",position:{x:102,z:29},captureRadius:4,captureTime:999},
    {id:"B",position:{x:102,z:85},captureRadius:4,captureTime:999}
  ],eventInterval:12,autoEvents:false,roundMode:"demolition",roundOptions:{bombTimer:45,plantDuration:3.2,defuseDuration:5,spacing:9,refreshSeconds:2.4},scenarioId:"subterranean-blacksite-v2",mapVersion:"subterranean-blacksite/v2"};
}
