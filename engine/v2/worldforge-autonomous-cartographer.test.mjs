import test from 'node:test';
import assert from 'node:assert/strict';
import { interpretCartographyBrief, buildAutonomousCartographyPlan, findCartographyPath, repairAutonomousCartographyPlan, selectAuthoredAssetSlot, auditAutonomousCartographyPlan } from './worldforge-autonomous-cartographer.mjs';

test('brief interpretation extracts tactical map requirements without a remote AI provider',()=>{
 const brief=interpretCartographyBrief('Poison River: токсичная река, лес, мост, лаборатория A и серверная B, бетонный коллектор, дороги');
 assert.equal(brief.theme,'toxic-industrial');
 assert.deepEqual(brief.features,{river:true,bridge:true,collector:true,vegetation:true,roads:true});
 assert.deepEqual(brief.objectives.map(x=>x.id),['A','B']);
});

test('autonomous compiler builds terrain, water, bridge, collector, roads and asset slots from one brief',()=>{
 const plan=buildAutonomousCartographyPlan('Poison River: токсичная река, лес, мост, лаборатория A и серверная B, бетонный коллектор, дороги');
 assert.equal(plan.qa.passed,true,JSON.stringify(plan.qa.issues));
 assert.equal(plan.terrain.heights.length,(plan.terrain.segmentsX+1)*(plan.terrain.segmentsZ+1));
 assert.equal(plan.water.preset,'toxic');
 assert.ok(plan.bridge.layout.walkSurface);
 assert.ok(plan.collector.clearWidth>=4.6);
 assert.ok(plan.roads.length>=3);\n assert.equal(plan.buildingPlots.length,2);\n assert.ok(plan.districts.some(x=>x.kind==='objective-compound'));\n assert.ok(plan.buildingPlots.every(x=>x.width>=18&&x.depth>=14&&x.requiresAuthoredAsset));
 assert.ok(plan.assetSlots.some(x=>x.category==='dead-tree'&&x.requiresAuthoredAsset));
 assert.equal(plan.navigation.walkable.length,plan.navigation.width*plan.navigation.height);
});

test('tactical spawns and both objectives have connected routes across a river',()=>{
 const plan=buildAutonomousCartographyPlan('River map with bridge, forest, roads, laboratory A and server B');
 assert.equal(plan.routes.attackerToDefender.found,true,JSON.stringify(plan.qa.issues));
 assert.ok(plan.routes.attackerToObjectives.every(x=>x.found));
 assert.ok(plan.routes.defenderToObjectives.every(x=>x.found));
 const route=findCartographyPath(plan.navigation,plan.spawns.attacker,plan.spawns.defender);
 assert.equal(route.found,true);assert.ok(route.path.length>10);
});

test('planner remains deterministic for the same brief and seed',()=>{
 const a=buildAutonomousCartographyPlan('River bridge forest map',{seed:42});
 const b=buildAutonomousCartographyPlan('River bridge forest map',{seed:42});
 assert.deepEqual(Array.from(a.terrain.heights),Array.from(b.terrain.heights));
 assert.deepEqual(a.routes.attackerToDefender.path,b.routes.attackerToDefender.path);
 assert.deepEqual(a.metrics,b.metrics);
});

test('plain urban brief does not invent a river crossing or a water body',()=>{
 const plan=buildAutonomousCartographyPlan('Urban Detroit neighborhood with roads and buildings');
 assert.equal(plan.water,null);assert.equal(plan.bridge,null);assert.equal(plan.qa.passed,true);
 assert.equal(plan.brief.features.roads,true);
});

test('repair pass records its decision and preserves a passing map',()=>{
 const plan=buildAutonomousCartographyPlan('River with bridge and two objectives');
 const repaired=repairAutonomousCartographyPlan(plan);
 assert.equal(repaired.qa.passed,true);assert.equal(repaired.qa.repairAttempts,0);
 assert.ok(Array.isArray(repaired.qa.repairs));
});

test('invalid and underspecified briefs are rejected instead of silently generating a map',()=>{
 assert.throws(()=>interpretCartographyBrief(''),/хотя бы несколькими словами/);
 assert.throws(()=>buildAutonomousCartographyPlan(null),/хотя бы несколькими словами/);
});


test('authored GLBs are matched to reserved slots by semantic intent and never forced into an unrelated slot',()=>{
 const slots=[{id:'tree-1',category:'dead-tree',x:-20,z:12},{id:'lab-1',category:'laboratory',x:-30,z:-25},{id:'server-1',category:'server-site',x:30,z:25},{id:'building-1',category:'building',x:15,z:-20}];
 const tree=selectAuthoredAssetSlot({assetName:'Dead oak tree',slots});
 assert.equal(tree.matched,true);assert.equal(tree.slotId,'tree-1');
 const lab=selectAuthoredAssetSlot({assetName:'Research laboratory',metadata:{request:'create a laboratory'},slots});
 assert.equal(lab.slotId,'lab-1');
 const building=selectAuthoredAssetSlot({assetName:'Warehouse building',slots});\n assert.equal(building.slotId,'building-1');\n const unknown=selectAuthoredAssetSlot({assetName:'Glass soda bottle',slots});
 assert.equal(unknown.matched,false);
 const occupied=selectAuthoredAssetSlot({assetName:'Oak tree',slots,occupied:['tree-1']});
 assert.equal(occupied.matched,false);
});


test('independent map QA catches damaged heightfields, invalid plots and disconnected objectives',()=>{
 const plan=buildAutonomousCartographyPlan('Poison River toxic river bridge laboratory A server B roads');
 assert.equal(auditAutonomousCartographyPlan(plan).passed,true);
 const broken={...plan,buildingPlots:plan.buildingPlots.map((p,i)=>i? p:{...p,center:{x:500,z:500}})};
 const audit=auditAutonomousCartographyPlan(broken);
 assert.equal(audit.passed,false);
 assert.ok(audit.issues.some(x=>x.code==='building-plot-out-of-bounds'));
});

test('autonomous repair recompiles a damaged spatial plan and restores valid building plots',()=>{
 const plan=buildAutonomousCartographyPlan('River bridge forest laboratory A server B roads');
 plan.buildingPlots[0].center.x=999;
 const repaired=repairAutonomousCartographyPlan(plan);
 assert.equal(repaired.qa.passed,true,JSON.stringify(repaired.qa.issues));
 assert.ok(repaired.qa.repairAttempts>=1);
 assert.ok(repaired.qa.repairs.includes('recompile-spatial-plan'));
});
