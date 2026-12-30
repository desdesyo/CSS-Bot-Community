import { TeamTacticalCoordinator, BombRoundController } from "../engine/v2/world-intelligence-tactical-round.mjs";

const sites=[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}];
const roster=()=>[
 {id:"T-1",team:"T",alive:true,position:{x:18,z:8}},
 {id:"T-2",team:"T",alive:true,position:{x:20,z:12}},
 {id:"T-3",team:"T",alive:true,position:{x:16,z:18}},
 {id:"T-4",team:"T",alive:true,position:{x:22,z:20}},
 {id:"CT-1",team:"CT",alive:true,position:{x:82,z:8}},
 {id:"CT-2",team:"CT",alive:true,position:{x:82,z:56}},
 {id:"CT-3",team:"CT",alive:true,position:{x:88,z:28}},
 {id:"CT-4",team:"CT",alive:true,position:{x:88,z:36}}
];
const metrics={rounds:128,siteA:0,siteB:0,plantCompleted:0,defuseWins:0,explosionWins:0,carrierSuccession:0,plantInterruptions:0,singleDefuser:0,singleCarrier:0,oneDevice:0};
for(let seed=0;seed<metrics.rounds;seed++){
 const agents=roster(),coordinator=new TeamTacticalCoordinator({seed,width:100,height:64,spacing:7});
 const plan=coordinator.beginRound(agents,sites,0),site=sites.find(s=>s.id===plan.siteId);
 if(site.id==="A")metrics.siteA++;else metrics.siteB++;
 const attackers=plan.assignments.filter(a=>a.team==="T");
 if(new Set(attackers.map(a=>a.siteId)).size!==1)throw new Error("attacking squad split across sites at seed "+seed);
 if(attackers.filter(a=>a.task==="bomb-carrier").length!==1)throw new Error("carrier invariant failed at seed "+seed);
 metrics.singleCarrier++;
 const carrierId=attackers.find(a=>a.task==="bomb-carrier").agentId;
 const afterDeath=coordinator.onDeath(carrierId,agents.filter(a=>a.id!==carrierId),sites,.5);
 if(afterDeath.assignments.filter(a=>a.task==="bomb-carrier").length!==1||afterDeath.assignments.some(a=>a.agentId===carrierId))throw new Error("carrier succession failed at seed "+seed);
 metrics.carrierSuccession++;
 const post=coordinator.assignPostPlant(agents,site,1),defenders=post.assignments.filter(a=>a.team==="CT");
 if(defenders.filter(a=>a.task==="defuser").length!==1||new Set(defenders.map(a=>a.target.x+":"+a.target.z)).size<3)throw new Error("post-plant role separation failed at seed "+seed);
 metrics.singleDefuser++;
 const carrier={id:carrierId,team:"T",alive:true,position:{...site.position}};
 const bomb=new BombRoundController({bombTimer:12,plantDuration:1,defuseDuration:2});
 bomb.begin({siteId:site.id,carrierId,now:0});
 if(!bomb.startPlant(carrier,site,0).success)throw new Error("plant start failed at seed "+seed);
 if(seed%8===0){if(!bomb.cancelPlant("batch-interruption")||bomb.snapshot().phase!=="attack")throw new Error("plant interruption failed at seed "+seed);metrics.plantInterruptions++;if(!bomb.startPlant(carrier,site,0).success)throw new Error("plant retry failed at seed "+seed);}
 const planted=bomb.tick(1,1);
 if(planted.phase!=="planted"||!planted.device||planted.device.siteId!==site.id)throw new Error("plant completion failed at seed "+seed);
 metrics.plantCompleted++;
 if(bomb.startPlant(carrier,site,1).success)throw new Error("duplicate device/plant accepted at seed "+seed);
 if(bomb.snapshot().device?.siteId!==site.id)throw new Error("device site invariant failed at seed "+seed);
 metrics.oneDevice++;
 if(seed%2===0){
   const defuser={id:"CT-1",team:"CT",alive:true,position:{...site.position}};
   if(!bomb.startDefuse(defuser,site.position,1).success)throw new Error("defuse start failed at seed "+seed);
   const result=bomb.tick(2,3);
   if(result.phase!=="defused"||result.winner!=="CT")throw new Error("defuse outcome failed at seed "+seed);
   metrics.defuseWins++;
 }else{
   const result=bomb.tick(12,13);
   if(result.phase!=="exploded"||result.winner!=="T")throw new Error("explosion outcome failed at seed "+seed);
   metrics.explosionWins++;
 }
}
if(Math.abs(metrics.siteA-metrics.siteB)>24)throw new Error("site distribution drift exceeds batch tolerance: "+JSON.stringify(metrics));
console.log(JSON.stringify({ok:true,metrics},null,2));
