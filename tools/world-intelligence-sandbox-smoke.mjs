import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";

const url=process.env.SOLO_INTELLIGENCE_SANDBOX_URL||"http://127.0.0.1:4173/engine/v2/world-intelligence-sandbox.html";
const out="artifacts/poison-river-visualizer";
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--enable-webgl","--ignore-gpu-blocklist"]});
const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
const errors=[];
page.on("pageerror",error=>errors.push(String(error?.stack||error)));
page.on("console",message=>{if(message.type()==="error")errors.push(message.text());});
page.on("response",response=>{if(response.status()>=400&&!response.url().endsWith("/favicon.ico"))errors.push("HTTP "+response.status()+" "+response.url());});
try{
 await page.goto(url,{waitUntil:"domcontentloaded",timeout:60000});
 await page.waitForFunction(()=>Boolean(window.__SOLO_TACTICAL_SANDBOX__)&&document.querySelectorAll("#agentList .agent").length===10,{},{timeout:60000});
 const initial=await page.evaluate(()=>{const s=window.__SOLO_TACTICAL_SANDBOX__.snapshot(),r=document.querySelector("#map").getBoundingClientRect();return{title:document.title,agents:s.agents.length,alive:s.agents.filter(a=>a.alive).length,teams:{T:s.agents.filter(a=>a.team==="T").length,CT:s.agents.filter(a=>a.team==="CT").length},obstacles:s.world.obstacles.length,roles:[...new Set(s.agents.map(a=>a.role))],loadouts:s.agents.map(a=>({role:a.role,weapon:a.weapon})),canvas:{width:r.width,height:r.height},paused:!s.running,round:s.round,mapVersion:window.__SOLO_POISON_RIVER_SCENARIO__?.map?.version,crossings:Object.keys(window.__SOLO_POISON_RIVER_SCENARIO__?.map?.crossings||{}),scenarioLoaded:document.querySelector("#events")?.textContent.includes("scenario-loaded")};});
 if(initial.agents!==10||initial.alive!==10||initial.teams.T!==5||initial.teams.CT!==5||initial.mapVersion!==41||initial.crossings.length!==3||initial.obstacles<10||!["entry","support","anchor","scout","rifle"].every(role=>initial.roles.includes(role))||!initial.loadouts.some(a=>a.role==="entry"&&a.weapon==="smg")||!initial.loadouts.some(a=>a.role==="anchor"&&a.weapon==="sniper")||initial.canvas.width<500||initial.canvas.height<300||!initial.paused||!initial.round||!["A","B"].includes(initial.round.siteId)||initial.round.assignments.filter(a=>a.task==="bomb-carrier").length!==1||!initial.scenarioLoaded)throw new Error("Sandbox initial state is incomplete: "+JSON.stringify(initial));
 const firstSeed=await page.evaluate(()=>window.__SOLO_TACTICAL_SANDBOX__.seed);
 await page.locator("#reset").click();
 const resetSeed=await page.evaluate(()=>window.__SOLO_TACTICAL_SANDBOX__.seed);
 if(resetSeed!==firstSeed+1)throw new Error("Reset did not advance to a fresh deterministic round seed: "+JSON.stringify({firstSeed,resetSeed}));
 const clickWorld=async(x,z)=>{const p=await page.locator("#map").evaluate((el,point)=>{const r=el.getBoundingClientRect();return{x:r.left+point.x/100*r.width,y:r.top+point.z/64*r.height};},{x,z});await page.mouse.click(p.x,p.y);};
 await page.locator("#editorTool").selectOption("ally");await clickWorld(20,50);
 await page.locator("#editorTool").selectOption("move");await clickWorld(24,50);
 await page.locator("#editorTool").selectOption("cover");await clickWorld(35,40);
 await page.locator("#editorTool").selectOption("objective");await clickWorld(70,50);
 await page.locator("#exportScenario").click();
 const exported=JSON.parse(await page.locator("#scenarioJson").inputValue());
 if(exported.agents.length!==initial.agents+1||exported.obstacles.length!==initial.obstacles+1||exported.objectives.length!==3||!exported.agents.some(a=>a.id==="custom-agent-1"&&Math.abs(a.position.x-24)<.1))throw new Error("Scenario editor export did not preserve edits: "+JSON.stringify({agents:exported.agents.length,obstacles:exported.obstacles.length,objectives:exported.objectives.length,custom:exported.agents.find(a=>a.id==="custom-agent-1")}));
 await page.locator("#importScenario").click();
 const imported=await page.evaluate(()=>{const s=window.__SOLO_TACTICAL_SANDBOX__.snapshot();return{agents:s.agents.length,obstacles:s.world.obstacles.length,objectives:s.world.objectives.length,roundMode:window.__SOLO_TACTICAL_SANDBOX__.roundMode,roundPhase:s.round?.phase,custom:s.agents.find(a=>a.id==="custom-agent-1")?.position};});
 if(imported.agents!==initial.agents+1||imported.obstacles!==initial.obstacles+1||imported.objectives!==3||imported.roundMode!=="demolition"||imported.roundPhase!=="attack"||Math.abs((imported.custom?.x??0)-24)>.1)throw new Error("Scenario editor JSON import failed: "+JSON.stringify(imported));
 await page.locator("#scenario").selectOption("crossfire");await page.locator("#scenario").selectOption("skirmish");await page.locator("#editorTool").selectOption("select");
 const editor={exportedAgents:exported.agents.length,exportedObstacles:exported.obstacles.length,exportedObjectives:exported.objectives.length,imported};
 const navigation=await page.evaluate(()=>{const sim=window.__SOLO_TACTICAL_SANDBOX__,route=sim.findPath({x:20,z:16},{x:50,z:16});return{waypoints:route.length,detours:route.some(p=>p.z<8||p.z>25)};});
 if(navigation.waypoints<2||!navigation.detours)throw new Error("Obstacle-aware navigation did not produce a detour: "+JSON.stringify(navigation));
 const roundAcceptance=await page.evaluate(()=>{
  const base=window.__SOLO_TACTICAL_SANDBOX__;
  let hash=2166136261;for(const ch of "321:round:1")hash=Math.imul(hash^ch.charCodeAt(0),16777619);
  const selected=(hash>>>0)&1?"B":"A",spawn=selected==="A"?{x:50,z:8}:{x:50,z:56};
  const sim=new base.constructor({seed:321,width:100,height:64,roundMode:"demolition",roundOptions:{bombTimer:30,plantDuration:2,defuseDuration:3},autoEvents:false,
   agents:[{id:"T-carrier",team:"T",position:{...spawn}},{id:"T-cover",team:"T",position:{x:spawn.x+5,z:spawn.z}},{id:"CT-defuser",team:"CT",position:{...spawn}}],
   objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
  const site=sim.objectives.find(o=>o.id===sim.snapshot().round.siteId);
  const carrier=sim.snapshot().round.carrierId;
  sim.start();sim.advance(2.5,{stepSeconds:.25});
  const planted=sim.snapshot().round,alert=sim.runtime.getAgent("CT-defuser")?.memory.snapshot(sim.time);
  sim.advance(3.5,{stepSeconds:.25});
  return{site:site.id,planted:planted.phase,remaining:planted.remaining,alert:alert?.some(e=>e.claim==="bomb-planted-at-site")||false,final:sim.snapshot().round.phase,winner:sim.snapshot().round.winner};
 });
 if(!["planted","defusing"].includes(roundAcceptance.planted)||!roundAcceptance.alert||roundAcceptance.final!=="defused"||roundAcceptance.winner!=="CT")throw new Error("Autonomous plant/alert/defuse round failed: "+JSON.stringify(roundAcceptance));
 const fullRounds=await page.evaluate(()=>{
  const Base=window.__SOLO_TACTICAL_SANDBOX__.constructor,create=window.__SOLO_CREATE_POISON_RIVER_SCENARIO__;
  const chosen=[];for(let seed=0;seed<100&&chosen.length<4;seed++){const c=create(seed),probe=new Base({...c,autoEvents:false}),site=probe.snapshot().round.siteId;if(chosen.filter(x=>x.site===site).length<2)chosen.push({seed,site});}
  return chosen.map(({seed,site})=>{const config=create(seed),sim=new Base({...config,autoEvents:false});sim.start();sim.advance(110,{maxSteps:600,stepSeconds:.25});const s=sim.snapshot();return{seed,site,phase:s.round.phase,winner:s.round.winner,time:s.time,running:s.running,planted:s.events.some(e=>e.type==="bomb-planted"),ended:s.events.some(e=>e.type==="round-ended"),stalled:s.agents.filter(a=>a.alive&&a.navStuckTime>6).map(a=>({id:a.id,task:a.teamTask,stuck:a.navStuckTime,failures:a.navFailureCount,target:a.navTarget}))};});
 });
 if(fullRounds.length!==4||new Set(fullRounds.map(r=>r.site)).size!==2||fullRounds.some(r=>!["defused","exploded","eliminated"].includes(r.phase)||r.running||r.stalled.length>0))throw new Error("Full autonomous Poison River rounds did not terminate for both sites: "+JSON.stringify(fullRounds));
 const ordnanceAcceptance=await page.evaluate(()=>{
  const Base=window.__SOLO_TACTICAL_SANDBOX__;
  const sim=new Base.constructor({seed:322,width:50,height:30,autoEvents:false,
   agents:[{id:"T-ord",team:"T",position:{x:2,z:5},speed:0,sightRadius:5},{id:"CT-ord",team:"CT",position:{x:12,z:5},speed:0,sightRadius:5},{id:"T-listener",team:"T",position:{x:30,z:5},speed:0,sightRadius:5}]});
  const thrower=sim.agents.get("T-ord"),enemy=sim.agents.get("CT-ord");
  const thrown=sim.resolveIntent(thrower,{action:"throw-grenade",ordnanceType:"he",target:{x:12,z:5}},.25);
  sim.start();sim.advance(2.5,{stepSeconds:.25});
  const snap=sim.snapshot();
  return{thrown:thrown.success,inventory:thrower.ordnance.he,enemyHealth:enemy.health,detonated:snap.events.some(e=>e.type==="ordnance-detonated"),heard:sim.runtime.getAgent("T-listener").memory.snapshot(sim.time).some(e=>e.kind==="sound-contact"&&String(e.sourceId).startsWith("ordnance:")),effects:snap.ordnance.effects.length};
 });
 if(!ordnanceAcceptance.thrown||ordnanceAcceptance.inventory!==0||ordnanceAcceptance.enemyHealth>=100||!ordnanceAcceptance.detonated||!ordnanceAcceptance.heard)throw new Error("Tactical ordnance browser acceptance failed: "+JSON.stringify(ordnanceAcceptance));
 const before=await page.evaluate(()=>window.__SOLO_TACTICAL_SANDBOX__.snapshot());
 await page.locator("#start").click();
 await page.waitForFunction(()=>window.__SOLO_TACTICAL_SANDBOX__?.snapshot().time>=.65,null,{timeout:15000});
 await page.locator("#pause").click();
 const moved=await page.evaluate(()=>{const s=window.__SOLO_TACTICAL_SANDBOX__.snapshot();return{time:s.time,tick:s.tick,positions:s.agents.map(a=>({id:a.id,x:a.position.x,z:a.position.z})),running:s.running};});
 if(moved.running||moved.tick<3||!moved.positions.some((p,i)=>Math.hypot(p.x-before.agents[i].position.x,p.z-before.agents[i].position.z)>.1))throw new Error("Agents did not move under simulation control: "+JSON.stringify(moved));
 await page.locator("#noise").click();
 await page.waitForFunction(()=>document.querySelector("#events")?.textContent.includes("noise-heard"),null,{timeout:5000});
 await page.locator("#spawn").click();
 const spawned=await page.evaluate(()=>window.__SOLO_TACTICAL_SANDBOX__.snapshot().agents.length);
 if(spawned!==7)throw new Error("Enemy spawn trigger did not add an agent: "+spawned);
 await page.locator("#gateOpen").click();
 const gateOpen=await page.evaluate(()=>window.__SOLO_TACTICAL_SANDBOX__.obstacles.find(o=>o.kind==="gate")?.open===true);
 await page.locator("#gateClose").click();
 const gateClosed=await page.evaluate(()=>window.__SOLO_TACTICAL_SANDBOX__.obstacles.find(o=>o.kind==="gate")?.open===false);
 if(!gateOpen||!gateClosed)throw new Error("Gate open/close triggers failed.");
 await page.locator("#block").click();
 const blocked=await page.evaluate(()=>window.__SOLO_TACTICAL_SANDBOX__.obstacles.find(o=>o.id==="block-a")?.active===true);
 await page.locator("#unblock").click();
 const unblocked=await page.evaluate(()=>window.__SOLO_TACTICAL_SANDBOX__.obstacles.find(o=>o.id==="block-a")?.active===false);
 if(!blocked||!unblocked)throw new Error("Obstacle block/unblock triggers failed.");
 await page.locator("#scenario").selectOption("crossfire");
 const crossfire=await page.evaluate(()=>({agents:window.__SOLO_TACTICAL_SANDBOX__.snapshot().agents.length,cover:window.__SOLO_TACTICAL_SANDBOX__.obstacles.some(o=>o.kind==="cover")}));
 const coverDecision=await page.evaluate(()=>{const sim=window.__SOLO_TACTICAL_SANDBOX__,ally=sim.agents.get("CT-01"),enemy=sim.agents.get("T-01");ally.position={x:20,z:3};enemy.position={x:37,z:3};sim.observe();sim.addObstacle({id:"qa-cover",kind:"cover",x:28,z:0,width:2,depth:6});const visible=sim.observe(),choice=sim.candidates(ally,visible.get(ally.id)).find(c=>c.action==="take-cover");return{role:ally.role,found:Boolean(choice),reasonCodes:choice?.reasonCodes||[]};});
 if(!coverDecision.found)throw new Error("Agent did not choose evidence-backed cover: "+JSON.stringify(coverDecision));
 const combat=await page.evaluate(()=>{const sim=window.__SOLO_TACTICAL_SANDBOX__,ally=sim.agents.get("CT-01"),enemy=sim.agents.get("T-01");for(const a of sim.agents.values())a.alive=false;ally.alive=true;enemy.alive=true;sim.roundController=null;sim.coordinator=null;sim.objectives.length=0;ally.teamTask=null;enemy.teamTask=null;sim.obstacles.forEach(o=>o.active=false);ally.position={x:10,z:10};enemy.position={x:20,z:10};ally.ordnance={he:0,smoke:0,flash:0};ally.sightRadius=50;sim.runtime.getAgent(ally.id).memory.entries=[];sim.runtime.getAgent(ally.id).memory.ids.clear();sim.runtime.getAgent(ally.id).beliefs.clear();enemy.sightRadius=50;ally.ammo=30;ally.reloadRemaining=0;enemy.health=enemy.maxHealth;sim.observe();const visible=sim.observe().get(ally.id),candidateActions=sim.candidates(ally,visible).map(c=>c.action);sim.start();sim.step(.25);sim.pause();return{fired:sim.events.some(e=>e.type==="weapon-fired"),shots:sim.events.filter(e=>e.type==="weapon-fired").length,allyAmmo:ally.ammo,enemyHealth:enemy.health,hit:sim.events.some(e=>e.type==="weapon-hit"),candidateActions};});
 if(!combat.candidateActions.includes("engage")||!combat.fired||combat.shots<1||combat.allyAmmo>=30)throw new Error("Visible agents did not fire in the combat simulation: "+JSON.stringify(combat));
 const objectives=await page.evaluate(()=>{const base=window.__SOLO_TACTICAL_SANDBOX__,sim=new base.constructor({seed:77,width:40,height:30,agents:[{id:"blue",team:"CT",position:{x:20,z:15}},{id:"red",team:"T",position:{x:35,z:28}}],objectives:[{id:"A",position:{x:20,z:15},captureTime:1}],autoEvents:false});sim.start();sim.advance(1,{stepSeconds:.25});return{owner:sim.objectives[0].ownerTeam,captured:sim.events.some(e=>e.type==="objective-captured"),status:sim.snapshot().world.objectives[0]};});
 if(objectives.owner!=="CT"||!objectives.captured)throw new Error("Control-point capture did not complete: "+JSON.stringify(objectives));
 await page.locator("#scenario").selectOption("warehouse");
 const warehouse=await page.evaluate(()=>({agents:window.__SOLO_TACTICAL_SANDBOX__.snapshot().agents.length,buildings:window.__SOLO_TACTICAL_SANDBOX__.obstacles.filter(o=>o.kind==="building").length}));
 if(crossfire.agents!==6||!crossfire.cover||warehouse.agents!==6||warehouse.buildings<2)throw new Error("Scenario switching did not rebuild the expected world: "+JSON.stringify({crossfire,warehouse}));
 await page.setViewportSize({width:390,height:844});
 const mobile=await page.evaluate(()=>{const r=document.querySelector("#map").getBoundingClientRect();return{width:r.width,height:r.height,bodyWidth:document.body.scrollWidth,viewport:innerWidth};});
 if(mobile.width<320||mobile.height<320||mobile.bodyWidth>mobile.viewport+2)throw new Error("Mobile sandbox layout overflow: "+JSON.stringify(mobile));
 if(errors.length)throw new Error("Sandbox browser errors: "+errors.join(" | "));
 await page.screenshot({path:out+"/intelligence-sandbox-mobile.png",fullPage:true});
 const report={ok:true,url,initial,roundAcceptance,fullRounds,ordnanceAcceptance,navigation,coverDecision,combat,objectives,moved,spawned,gateOpen,gateClosed,blocked,unblocked,crossfire,warehouse,mobile,browserErrors:errors};
 await writeFile(out+"/intelligence-sandbox-report.json",JSON.stringify(report,null,2)+"\n");
 console.log("SOLO tactical intelligence sandbox browser acceptance passed: "+JSON.stringify(report));
}catch(error){
 await page.screenshot({path:out+"/intelligence-sandbox-failure.png",fullPage:true}).catch(()=>{});
 console.error(error);
 if(errors.length)console.error("Browser errors:",errors);
 process.exitCode=1;
}finally{await browser.close();}
