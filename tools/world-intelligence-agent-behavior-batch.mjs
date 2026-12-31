import { TacticalSandbox } from "../engine/v2/world-intelligence-sandbox-core.mjs";

const sites=[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}];
const roster=()=>[
  {id:"T-1",team:"T",role:"entry",position:{x:12,z:7}},
  {id:"T-2",team:"T",role:"support",position:{x:14,z:14}},
  {id:"T-3",team:"T",role:"scout",position:{x:10,z:21}},
  {id:"T-4",team:"T",role:"anchor",position:{x:18,z:24}},
  {id:"CT-1",team:"CT",role:"entry",position:{x:86,z:7}},
  {id:"CT-2",team:"CT",role:"support",position:{x:86,z:56}},
  {id:"CT-3",team:"CT",role:"scout",position:{x:91,z:27}},
  {id:"CT-4",team:"CT",role:"anchor",position:{x:91,z:36}}
];
const pairwiseMean=agents=>{
  const points=agents.filter(a=>a.alive).map(a=>a.position);if(points.length<2)return 0;
  let sum=0,count=0;for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){sum+=Math.hypot(points[i].x-points[j].x,points[i].z-points[j].z);count++;}
  return sum/count;
};
const metrics={seeds:24,agentsMoved:0,brainGeneratedDecisions:0,independentDecisions:0,plannedDecisions:0,attackTaskDiversity:0,meanAttackerSpreadAt8s:0,plantStarted:0,planted:0,defuseStarted:0,defused:0,exploded:0,roundEnded:0,siteA:0,siteB:0};
for(let seed=0;seed<metrics.seeds;seed++){
  const sim=new TacticalSandbox({seed:900+seed,width:100,height:64,autoEvents:true,eventInterval:6,roundMode:"demolition",roundOptions:{plantDuration:2,bombTimer:24,defuseDuration:3},agents:roster(),objectives:sites});
  const initial=new Map([...sim.agents.values()].map(a=>[a.id,{...a.position}]));
  const assignment=sim.roundSnapshot().assignments.filter(a=>a.team==="T");
  const targets=new Set(assignment.map(a=>a.target.x.toFixed(2)+":"+a.target.z.toFixed(2)));
  if(targets.size<3)throw new Error("attacking squad target collapse at seed "+seed);
  metrics.attackTaskDiversity+=new Set(assignment.map(a=>a.task)).size;
  if(sim.roundController.siteId==="A")metrics.siteA++;else if(sim.roundController.siteId==="B")metrics.siteB++;else throw new Error("invalid selected site");
  sim.start();sim.advance(8,{stepSeconds:.25});
  const moved=[...sim.agents.values()].filter(a=>Math.hypot(a.position.x-initial.get(a.id).x,a.position.z-initial.get(a.id).z)>1);
  metrics.agentsMoved+=moved.length;
  metrics.meanAttackerSpreadAt8s+=pairwiseMean([...sim.agents.values()].filter(a=>a.team==="T"));
  const brainDecisions=[...sim.agents.values()].filter(a=>a.alive).map(agent=>sim.runtime.getAgent(agent.id)?.lastDecision).filter(Boolean);
  metrics.brainGeneratedDecisions+=brainDecisions.filter(intent=>intent.reasonCodes?.some(code=>code.startsWith("brain-generated-"))).length;
  metrics.independentDecisions+=brainDecisions.filter(intent=>intent.teamResponse==="independent").length;
  metrics.plannedDecisions+=brainDecisions.filter(intent=>intent.reasonCodes?.includes("brain-generated-plan")&&intent.plan?.steps?.length>0).length;
  sim.advance(36,{stepSeconds:.25});
  const events=sim.events,round=sim.roundController.snapshot();
  const count=type=>events.filter(e=>e.type===type).length;
  const roundHistory=sim.roundController.history,roundCount=type=>roundHistory.filter(event=>event.type===type).length;
  const plantStarts=roundCount("plant-started"),plantCancels=roundCount("plant-cancelled"),defuseStarts=roundCount("defuse-started"),defuseCancels=roundCount("defuse-cancelled"),plantedCount=roundCount("bomb-planted");
  if(plantStarts>plantCancels+1||plantedCount>1||defuseStarts>defuseCancels+1)throw new Error("overlapping or duplicate objective interaction at seed "+seed+": "+JSON.stringify({plantStarts,plantCancels,planted:plantedCount,defuseStarts,defuseCancels}));
  if(round.device&&round.device.siteId!==round.siteId)throw new Error("device site drift at seed "+seed);
  metrics.plantStarted+=count("plant-started");metrics.planted+=count("bomb-planted");
  metrics.defuseStarted+=count("defuse-started");metrics.defused+=count("bomb-defused");
  metrics.exploded+=count("bomb-exploded");metrics.roundEnded+=count("round-ended");
}
metrics.meanAttackerSpreadAt8s=Number((metrics.meanAttackerSpreadAt8s/metrics.seeds).toFixed(2));
metrics.attackTaskDiversity=Number((metrics.attackTaskDiversity/metrics.seeds).toFixed(2));
if(metrics.agentsMoved<metrics.seeds*3)throw new Error("agents failed to disperse/move across seeded rounds: "+JSON.stringify(metrics));
if(metrics.brainGeneratedDecisions<metrics.seeds*6||metrics.independentDecisions<metrics.seeds*6||metrics.plannedDecisions<metrics.seeds*6)throw new Error("agents are not independently generating tactical plans from their own brains: "+JSON.stringify(metrics));
if(Math.abs(metrics.siteA-metrics.siteB)>10)throw new Error("site selection distribution is biased: "+JSON.stringify(metrics));
console.log(JSON.stringify({ok:true,metrics},null,2));
