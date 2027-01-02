/** Deterministic second training polygon focused on CQB, industrial cover and flashlight combat. */
export function createDarkTrainingScenario(seed=20270102) {
  const agents=[];
  const roles=["entry","support","anchor","scout","rifle"],weapons=["smg","rifle","rifle","smg","sniper"];
  for(let i=0;i<8;i++){
    const role=roles[i%roles.length],weapon=weapons[i%weapons.length];
    agents.push({id:"T-"+String(i+1).padStart(2,"0"),team:"T",role,weapon,position:{x:7+(i%2)*4,z:17+Math.floor(i/2)*19},sightRadius:24,speed:3.5,ordnance:{he:1,smoke:1,flash:1},flashlight:{equipped:true,enabled:true,range:31,coneAngle:Math.PI/2},facingAngle:0});
    agents.push({id:"CT-"+String(i+1).padStart(2,"0"),team:"CT",role,weapon,position:{x:173-(i%2)*4,z:17+Math.floor(i/2)*19},sightRadius:24,speed:3.5,ordnance:{he:1,smoke:1,flash:1},flashlight:{equipped:true,enabled:true,range:31,coneAngle:Math.PI/2},facingAngle:Math.PI});
  }
  const obstacles=[];
  const add=(kind,x,z,width,depth,id,extra={})=>obstacles.push({id:"night-"+id,kind,x,z,width,depth,...extra});
  add("building",3,2,11,10,"west-guard-building");add("building",166,2,11,10,"east-guard-building");
  add("wall",20,9,31,2,"west-north-wall");add("wall",20,34,31,2,"west-south-wall");add("wall",20,9,2,27,"west-west-wall");
  add("wall",49,9,2,9,"west-east-upper");add("wall",49,25,2,11,"west-east-lower");add("door",49,18,2,7,"west-door",{open:true});
  add("darkness",22,11,27,22,"west-dark-zone");
  add("pillar",26,15,2,2,"west-pillar-a");add("pillar",43,15,2,2,"west-pillar-b");add("pillar",26,28,2,2,"west-pillar-c");
  add("crate",31,14,5,4,"west-crate-a");add("crate",38,27,6,4,"west-crate-b");
  add("cover",23,21,3,8,"west-shelf-a");add("cover",43,20,5,3,"west-shelf-b");
  add("wall",69,35,39,2,"factory-north");add("wall",69,73,39,2,"factory-south");add("wall",69,35,2,40,"factory-west");
  add("wall",106,35,2,13,"factory-east-upper");add("wall",106,61,2,14,"factory-east-lower");add("door",106,48,2,13,"factory-loading-door",{open:true});
  add("darkness",72,38,33,34,"factory-dark-floor");
  add("container",76,41,13,4,"factory-container-a");add("container",91,41,12,4,"factory-container-b");
  add("container",76,64,13,4,"factory-container-c");add("container",91,64,12,4,"factory-container-d");
  add("pillar",72,49,2,2,"factory-pillar-a");add("pillar",103,49,2,2,"factory-pillar-b");add("pillar",86,53,2,2,"factory-pillar-c");
  add("vehicle",83,46,12,6,"factory-forklift");add("crate",73,56,5,4,"factory-crate-a");add("crate",98,56,5,4,"factory-crate-b");
  add("cover",88,58,11,3,"factory-machine-cover");add("rubble",78,61,7,5,"factory-rubble");
  add("wall",126,8,34,2,"east-north-wall");add("wall",126,37,34,2,"east-south-wall");add("wall",126,8,2,29,"east-west-wall");
  add("wall",158,8,2,8,"east-east-upper");add("wall",158,26,2,11,"east-east-lower");add("door",158,16,2,10,"east-door",{open:true});
  add("darkness",128,10,29,25,"east-dark-bay");
  add("container",131,13,17,5,"east-container-a");add("container",131,23,17,5,"east-container-b");
  add("vehicle",145,30,9,5,"east-van");add("crate",151,12,4,4,"east-crate-a");
  add("cover",127,31,8,3,"east-cover-a");add("barrier",150,20,2,7,"east-barrier");
  add("container",55,8,15,5,"yard-container-a");add("container",56,19,15,5,"yard-container-b");
  add("container",112,8,12,5,"yard-container-c");add("container",112,20,12,5,"yard-container-d");
  add("container",55,84,15,5,"yard-container-e");add("container",112,84,12,5,"yard-container-f");
  add("barrier",61,31,3,13,"yard-barrier-a");add("barrier",116,34,3,13,"yard-barrier-b");
  add("cover",54,48,11,3,"yard-cover-a");add("cover",115,54,10,3,"yard-cover-b");
  add("vehicle",77,15,12,6,"yard-truck-a");add("vehicle",94,88,12,6,"yard-truck-b");
  add("crate",72,25,5,5,"yard-crate-a");add("crate",99,28,5,5,"yard-crate-b");
  add("crate",74,80,5,5,"yard-crate-c");add("crate",100,78,5,5,"yard-crate-d");
  add("rubble",65,57,9,7,"yard-rubble-a");add("rubble",108,68,9,7,"yard-rubble-b");
  add("water",12,78,17,11,"drainage-pool-a",{movementCost:1.8});add("water",145,47,18,9,"drainage-pool-b",{movementCost:1.8});
  add("wall",124,77,34,2,"annex-north");add("wall",124,104,34,2,"annex-south");add("wall",124,77,2,27,"annex-west");
  add("wall",156,77,2,9,"annex-east-upper");add("wall",156,96,2,8,"annex-east-lower");add("door",156,86,2,10,"annex-door",{open:true});
  add("darkness",126,79,28,23,"annex-dark-zone");
  add("pillar",130,84,2,2,"annex-pillar-a");add("pillar",148,97,2,2,"annex-pillar-b");
  add("crate",135,85,6,4,"annex-crate-a");add("vehicle",143,89,9,5,"annex-generator-cart");
  add("cover",126,93,9,3,"annex-cover-a");add("barrier",149,81,2,8,"annex-barrier");
  add("wall",17,49,17,2,"west-lane-wall");add("wall",34,49,2,13,"west-lane-return");
  add("cover",39,57,10,3,"west-lane-cover");add("elevation",39,72,15,9,"west-ramp",{elevation:2});
  add("gate",116,72,7,2,"yard-gate",{open:true});add("gate",60,73,7,2,"west-yard-gate",{open:true});
  add("barrier",54,66,2,9,"west-barrier");add("cover",109,96,10,3,"south-cover-a");
  return {seed,width:180,height:110,agents,obstacles,objectives:[
    {id:"A",position:{x:90,z:18},captureRadius:5,captureTime:999},
    {id:"B",position:{x:90,z:92},captureRadius:5,captureTime:999}
  ],eventInterval:12,autoEvents:false,roundMode:"demolition",roundOptions:{bombTimer:45,plantDuration:3.2,defuseDuration:5,spacing:10,refreshSeconds:3},scenarioId:"dark-industrial-training-ground",mapVersion:"dark-industrial-training-ground/v1"};
}
