import test from "node:test";
import assert from "node:assert/strict";
import {WORLDFORGE_SPATIAL_SCHEMA,validateAnchor,validateJoint,evaluateAnchorJoint,evaluateSpatialAssembly,trianglesIntersect3D,evaluateTriangleMeshIntersection} from "../../engine/v2/worldforge-spatial-system.mjs";
const anchor=(id,componentId,x,nx)=>({id,componentId,position:{x,y:0,z:0},normal:{x:nx,y:0,z:0},worldPosition:{x,y:0,z:0},worldNormal:{x:nx,y:0,z:0}});
test("validates normalized anchor frame and perpendicular tangent",()=>{
 assert.equal(validateAnchor({...anchor("a","body",0,1),tangent:{x:0,y:1,z:0}}).id,"a");
 assert.throws(()=>validateAnchor({...anchor("a","body",0,1),tangent:{x:1,y:0,z:0}}),/perpendicular/);
 assert.throws(()=>validateAnchor({...anchor("a","body",0,0),normal:{x:0,y:0,z:0}}),/zero/);
});
test("accepts flush opposing contact anchors and rejects a gap",()=>{
 const a=anchor("socket","housing",0,1),b=anchor("flange","cap",.001,-1);
 const j={id:"housing-cap",anchorA:"socket",anchorB:"flange",type:"contact",maxGap:.002,angleToleranceDeg:2};
 assert.equal(evaluateAnchorJoint(j,a,b).passed,true);
 b.worldPosition.x=.02;assert.equal(evaluateAnchorJoint(j,a,b).issues[0].code,"JOINT_GAP_TOO_LARGE");
});
test("detects normals facing the wrong direction",()=>{
 const a=anchor("a","one",0,1),b=anchor("b","two",.001,1);
 assert.ok(evaluateAnchorJoint({id:"j",anchorA:"a",anchorB:"b",type:"weld"},a,b).issues.some(x=>x.code==="JOINT_NORMAL_MISALIGNMENT"));
});
test("requires both named anchors and evaluates exact contact callback",()=>{
 const a=anchor("a","one",0,1),b=anchor("b","two",.001,-1);
 const r=evaluateSpatialAssembly([{id:"one",groupId:"g",bounds:{min:{x:0,y:0,z:0},max:{x:1,y:1,z:1}}},{id:"two",groupId:"g",bounds:{min:{x:1,y:0,z:0},max:{x:2,y:1,z:1}}}],{anchors:[a,b],joints:[{id:"j",anchorA:"a",anchorB:"b",type:"clearance",maxGap:.002}],exactContact:()=>true});
 assert.equal(r.passed,false);assert.ok(r.issues.some(x=>x.code==="JOINT_CLEARANCE_VIOLATION"));
});
test("exports stable v2 schema",()=>assert.equal(WORLDFORGE_SPATIAL_SCHEMA,"solo.worldforge.spatial/v2"));

test("detects intersecting and separated non-coplanar triangles",()=>{
 const a=[{x:0,y:0,z:0},{x:2,y:0,z:0},{x:0,y:2,z:0}];
 const crossing=[{x:.5,y:.5,z:-1},{x:.5,y:.5,z:1},{x:1.5,y:.5,z:0}];
 const separated=[{x:3,y:3,z:1},{x:4,y:3,z:1},{x:3,y:4,z:1}];
 assert.equal(trianglesIntersect3D(a,crossing),true);
 assert.equal(trianglesIntersect3D(a,separated),false);
});
test("detects coplanar triangle overlap and disjoint coplanar triangles",()=>{
 const a=[{x:0,y:0,z:0},{x:2,y:0,z:0},{x:0,y:2,z:0}];
 const b=[{x:.2,y:.2,z:0},{x:1,y:.2,z:0},{x:.2,y:1,z:0}];
 const c=[{x:3,y:3,z:0},{x:4,y:3,z:0},{x:3,y:4,z:0}];
 assert.equal(trianglesIntersect3D(a,b),true);
 assert.equal(trianglesIntersect3D(a,c),false);
});
test("evaluates full indexed triangle meshes with pair budget",()=>{
 const a={positions:[0,0,0,2,0,0,0,2,0],indices:[0,1,2]};
 const b={positions:[.5,.5,-1,.5,.5,1,1.5,.5,0],indices:[0,1,2]};
 assert.equal(evaluateTriangleMeshIntersection(a,b).intersects,true);
 assert.equal(evaluateTriangleMeshIntersection(a,b,{maxTrianglePairs:0}).exact,false);
});

test("treats triangle intersection at a mating contact as review, not automatic rejection",()=>{
 const a=anchor("a","one",0,1),b=anchor("b","two",.001,-1);
 const r=evaluateSpatialAssembly([{id:"one",groupId:"g",bounds:{min:{x:0,y:0,z:0},max:{x:1,y:1,z:1}}},{id:"two",groupId:"g",bounds:{min:{x:1,y:0,z:0},max:{x:2,y:1,z:1}}}],{anchors:[a,b],joints:[{id:"j",anchorA:"a",anchorB:"b",type:"contact",maxGap:.002}],exactContact:()=>true});
 assert.equal(r.passed,true);
 assert.ok(r.issues.some(x=>x.code==="JOINT_SURFACE_INTERSECTION_REVIEW"&&x.severity==="warning"));
});
