import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeObjectBrief,validateObjectPlan,buildComponentGeometry,buildObjectAssembly,createObjectAssemblyMeshes} from './worldforge-universal-object-pipeline.mjs';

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

test('Babylon assembly applies stable component parent relationships',()=>{
 class MockMesh{
  constructor(name){this.name=name;this.position={set(){}};this.rotation={set(){}};this.scaling={set(){}};this.metadata=null;this.parent=null;this.isVisible=true;this.visibility=1;this.isPickable=true;this.alwaysSelectAsActiveMesh=false;this.enabled=true;}setEnabled(value){this.enabled=value;}isEnabled(){return this.enabled;}computeWorldMatrix(){}
 }
 class MockVertexData{static ComputeNormals(positions,indices,normals){assert.ok(Array.isArray(normals));for(let i=0;i<positions.length;i++)normals[i]=0;} applyToMesh(mesh){assert.ok(Array.isArray(this.normals));mesh.applied=true;}}
 const BABYLON={Mesh:MockMesh,VertexData:MockVertexData};
 const components=['base','child'].map(componentId=>({componentId,role:componentId,material:'metal',positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2],uvs:[],vertexCount:3,triangleCount:1}));
 const assembly={components,brief:{components:[{id:'base'},{id:'child',parent:'base'}]}};
 const meshes=createObjectAssemblyMeshes(BABYLON,{},assembly,()=>null);
 assert.equal(meshes.length,2);
 assert.equal(meshes[1].parent,meshes[0]);
});
