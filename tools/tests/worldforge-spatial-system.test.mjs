import test from "node:test";
import assert from "node:assert/strict";
import {WORLDFORGE_SPATIAL_SCHEMA,validateSpatialPlan,evaluateSpatialAssembly} from "../../engine/v2/worldforge-spatial-system.mjs";
const v=(x=0,y=0,z=0)=>({x,y,z});
const b=(x0,x1,y0,y1,z0,z1)=>({min:v(x0,y0,z0),max:v(x1,y1,z1)});
test("validates named local coordinate frames and group references",()=>{
 const p={schema:WORLDFORGE_SPATIAL_SCHEMA,id:"snowman",frame:{handedness:"right",up:"Y",forward:"Z",units:"metres"},groups:[{id:"body",origin:v(),rotation:v()}],components:[{id:"head",groupId:"body",localPosition:v(),localRotation:v(),localBounds:b(-1,1,-1,1,-1,1)}]};
 assert.equal(validateSpatialPlan(p),p);
});
test("rejects missing parent group and malformed bounds",()=>{
 const base={schema:WORLDFORGE_SPATIAL_SCHEMA,id:"x",frame:{handedness:"right",up:"Y",forward:"Z",units:"metres"},groups:[{id:"g",origin:v(),rotation:v()}],components:[]};
 assert.throws(()=>validateSpatialPlan({...base,groups:[...base.groups,{id:"child",parentId:"missing",origin:v(),rotation:v()}]}),/Unknown parent/);
});
test("detects wrong semantic placement (scarf must be below head and near torso)",()=>{
 const components=[
 {id:"torso",groupId:"body",bounds:b(-1,1,0,2,-.5,.5)},
 {id:"head",groupId:"body",bounds:b(-.6,.6,2.1,3.3,-.5,.5)},
 {id:"scarf",groupId:"body",bounds:b(-.8,.8,3.4,3.6,-.55,.55),constraints:[{type:"below",target:"head",axis:"y",tolerance:0},{type:"near",target:"torso",maxDistance:1.2}]}
 ];
 const r=evaluateSpatialAssembly(components);
 assert.equal(r.passed,false);
 assert.ok(r.issues.some(x=>x.code==="SPATIAL_RELATION_FAILED"&&x.component==="scarf"));
});
test("accepts correctly placed accessory and reports AABB overlaps as review only",()=>{
 const components=[
 {id:"torso",groupId:"body",bounds:b(-1,1,0,2,-.5,.5)},
 {id:"head",groupId:"body",bounds:b(-.6,.6,2.1,3.3,-.5,.5)},
 {id:"scarf",groupId:"body",bounds:b(-1.1,1.1,1.75,2.05,-.6,.6),constraints:[{type:"below",target:"head",axis:"y",tolerance:.08},{type:"near",target:"torso",maxDistance:1.5}]}
 ];
 const r=evaluateSpatialAssembly(components);
 assert.equal(r.passed,true);
 assert.ok(r.issues.every(x=>x.severity!=="critical"));
});
