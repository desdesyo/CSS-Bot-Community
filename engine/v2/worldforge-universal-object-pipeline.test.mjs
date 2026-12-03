import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeObjectBrief,validateObjectPlan,buildComponentGeometry,buildObjectAssembly} from './worldforge-universal-object-pipeline.mjs';

const plan={
  name:'desk lamp',category:'furniture-lighting',dimensions:{x:.2,y:.5,z:.2},
  components:[
    {id:'base',role:'weighted base',material:'painted-metal',geometry:{type:'lathe',profile:[[0,0],[.08,0],[.1,.02],[.09,.04],[0,.04]],radialSegments:16}},
    {id:'stem',role:'support stem',parent:'base',material:'brushed-steel',geometry:{type:'sweep',path:[[0,.04,0],[0,.25,0],[.02,.34,0]],radius:.012,radialSegments:8}},
    {id:'shade',role:'lamp shade',parent:'stem',material:'painted-metal',geometry:{type:'section-loft',sections:[
      {center:[0,.34,0],contour:[[.03,0],[0,.03],[-.03,0],[0,-.03]]},
      {center:[0,.46,0],contour:[[.08,0],[0,.08],[-.08,0],[0,-.08]]}
    ]}}
  ]
};

test('normalizes a generic text request into a stable object brief',()=>{
 const brief=normalizeObjectBrief('Create a realistic desk lamp',plan);
 assert.equal(brief.schema,'worldforge.object.v1');assert.equal(brief.category,'furniture-lighting');
 assert.ok(brief.requiredViews.includes('oblique'));assert.ok(brief.qualityGates.includes('topology'));
});

test('rejects empty plans and placeholder geometry',()=>{
 const brief=normalizeObjectBrief('Create an object',{components:[]});
 assert.throws(()=>validateObjectPlan(brief),/explicit components/);
 const bad=normalizeObjectBrief('Create a chair',{components:[{id:'x',role:'chair',geometry:{type:'box'}}]});
 assert.throws(()=>validateObjectPlan(bad),/placeholder/);
});

test('builds a multi-part assembly using different reusable construction methods',()=>{
 const assembly=buildObjectAssembly('Create a realistic desk lamp',plan);
 assert.equal(assembly.components.length,3);assert.ok(assembly.totals.vertices>0);
 assert.ok(assembly.components.every(c=>c.indices.length%3===0));
 assert.equal(assembly.acceptedForRelease,false);
});

test('rejects missing parents and over-budget plans before allocation',()=>{
 const orphan=normalizeObjectBrief('object',{components:[{id:'a',role:'part',parent:'missing',geometry:{type:'lathe',profile:[[0,0],[1,1]]}}]});
 assert.throws(()=>validateObjectPlan(orphan),/Unknown parent/);
 assert.throws(()=>validateObjectPlan(normalizeObjectBrief('object',plan),{maxVertices:2}),/budget/);
});

test('rejects invalid coordinates and self-intersecting profiles',()=>{
 assert.throws(()=>buildComponentGeometry({id:'bad',role:'bad',geometry:{type:'sweep',path:[[0,0,0],[NaN,1,0]]}}),/finite/);
 assert.throws(()=>buildComponentGeometry({id:'bad',role:'bad',geometry:{type:'extruded-profile',contour:[[0,0],[1,1],[0,1],[1,0]]}}),/self-intersect|area|counter-clockwise/);
});

test('beveled profile creates a distinct chamfer ring and rejects collapsed bevels',()=>{const result=buildComponentGeometry({id:'bevel',role:'chamfered housing',geometry:{type:'beveled-profile',contour:[[-1,-1],[1,-1],[1,1],[-1,1]],depth:.4,bevelSize:.1,bevelDepth:.08}});assert.equal(result.beveled,true);assert.ok(result.vertexCount>=16);assert.ok(result.triangleCount>0);assert.throws(()=>buildComponentGeometry({id:'bad',role:'bad',geometry:{type:'beveled-profile',contour:[[-1,-1],[1,-1],[1,1],[-1,1]],depth:.1,bevelSize:.8,bevelDepth:.08}}),/collapses|invalid/);});
test('Bezier patch builds a curved parametric surface from a 4x4 control grid',()=>{const controlPoints=Array.from({length:4},(_,j)=>Array.from({length:4},(_,i)=>[i/3,j/3,Math.sin(i/3*Math.PI)*Math.sin(j/3*Math.PI)*.2]));const result=buildComponentGeometry({id:'patch',role:'curved panel',geometry:{type:'bezier-patch',controlPoints,uSegments:8,vSegments:6}});assert.equal(result.vertexCount,63);assert.equal(result.triangleCount,96);assert.ok(result.positions.some(v=>Math.abs(v)>.01));});
test('geometry modifiers deform authored geometry without introducing invalid coordinates',()=>{const result=buildComponentGeometry({id:'twisted',role:'twisted rod',geometry:{type:'sweep',path:[[0,0,0],[0,1,0],[0,2,0]],radius:.1,modifiers:[{type:'twist',axis:'y',amount:1.2},{type:'taper',axis:'y',amount:.3}]}});assert.ok(result.positions.every(Number.isFinite));});
