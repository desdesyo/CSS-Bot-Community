import test from "node:test";
import {findBoundaryLoops} from "./worldforge-mfg-edit-ops.mjs";
const cubePositions=[-1,-1,-1,1,-1,-1,1,1,-1,-1,1,-1,-1,-1,1,1,-1,1,1,1,1,-1,1,1];
const cubeIndices=[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,3,7,6,3,6,2,0,4,7,0,7,3,1,2,6,1,6,5];
import assert from "node:assert/strict";
import {buildMirroredGeometry,buildArrayOffsets,buildLoopSubdivisionGeometry,buildBeveledGeometry,createMfgGeometryVariant,createMfgArrayVariants,createMfgExtrudeInsetVariant,createMfgBridgeEdgeLoopsVariant,createMfgWeldMergeVariant,createMfgFillHolesVariant,createMfgSplitComponentsVariant,createMfgJoinMeshesVariant} from "./worldforge-mfg-geometry-tools.mjs";

test("Mirror reflects actual vertex positions and reverses face winding",()=>{
 const result=buildMirroredGeometry([1,0,0,2,0,0,1,1,0],[0,1,2],{axis:"x",offset:0,uvs:[0,0,1,0,0,1]});
 assert.deepEqual(result.positions,[-1,0,0,-2,0,0,-1,1,0]);
 assert.deepEqual(result.indices,[0,2,1]);
 assert.equal(result.triangleCount,1);
 assert.deepEqual(result.uvs,[0,0,1,0,0,1]);
});
test("Array creates deterministic non-zero offsets and rejects unsafe counts",()=>{
 assert.deepEqual(buildArrayOffsets({count:3,axis:"z",spacing:1.5}),[{index:1,x:0,y:0,z:1.5},{index:2,x:0,y:0,z:3}]);
 assert.throws(()=>buildArrayOffsets({count:1}),/count/i);
 assert.throws(()=>buildArrayOffsets({count:33}),/count/i);
});
test("Loop subdivision smooths a closed tetrahedron and creates four child triangles per face",()=>{
 const p=[1,1,1,-1,-1,1,-1,1,-1,1,-1,-1];
 const ix=[0,2,1,0,1,3,0,3,2,1,2,3];
 const result=buildLoopSubdivisionGeometry(p,ix,{maxTriangles:100,uvs:[0,0,1,0,1,1,0,1]});
 assert.equal(result.triangleCount,16);
 assert.equal(result.vertexCount,10);
 assert.equal(result.subdivision,"Loop");
 assert.equal(result.uvs.length,result.vertexCount*2);
 assert.ok(result.uvs.every(Number.isFinite));
 assert.ok(result.positions.every(Number.isFinite));
 assert.throws(()=>buildLoopSubdivisionGeometry(p,ix,{maxTriangles:15}),/budget/i);
});
test("Loop subdivision refuses non-manifold edges",()=>{
 const p=[0,0,0,1,0,0,0,1,0,0,-1,0,0,0,1];
 const ix=[0,1,2,1,0,3,0,1,4];
 assert.throws(()=>buildLoopSubdivisionGeometry(p,ix),/non-manifold/i);
});

test("Mirror and Loop Subdivision reject UV0 buffers with mismatched vertex counts", () => {
 const p=[1,1,1,-1,-1,1,-1,1,-1,1,-1,-1],ix=[0,2,1,0,1,3,0,3,2,1,2,3];
 assert.throws(()=>buildMirroredGeometry(p,ix,{uvs:[0,0]}),/UV0 count/i);
 assert.throws(()=>buildLoopSubdivisionGeometry(p,ix,{uvs:[0,0]}),/UV0 count/i);
});

test("Babylon geometry variant creates a separate mesh and preserves UV0 and PBR material", () => {
 const vector=()=>({x:0,y:0,z:0,copyFrom(value){this.x=value.x;this.y=value.y;this.z=value.z;}});
 class Mesh {constructor(name,scene){this.name=name;this.scene=scene;this.position=vector();this.rotation=vector();this.scaling={x:1,y:1,z:1,copyFrom(value){this.x=value.x;this.y=value.y;this.z=value.z;}};}}
 class VertexData {applyToMesh(mesh){mesh.data={positions:this.positions,indices:this.indices,normals:this.normals,uvs:this.uvs};}}
 VertexData.ComputeNormals=(positions,indices,normals)=>{for(let i=0;i<positions.length;i++)normals[i]=0;};
 const B={Mesh,VertexData,VertexBuffer:{PositionKind:"position",UVKind:"uv"}};
 const scene={},material={name:"PBR"},parent={name:"root"};
 const source={name:"panel",material,parent,position:vector(),rotation:vector(),scaling:{x:1,y:1,z:1},isPickable:true,metadata:{part:"panel"},getVerticesData:kind=>kind==="position"?[1,0,0,2,0,0,1,1,0]:[0,0,1,0,0,1],getIndices:()=>[0,1,2]};
 const result=createMfgGeometryVariant(B,scene,source,{operation:"mirror",axis:"x"});
 assert.notEqual(result.mesh,source);
 assert.equal(result.mesh.parent,parent);
 assert.equal(result.mesh.material,material);
 assert.deepEqual(result.mesh.data.uvs,[0,0,1,0,0,1]);
 assert.deepEqual(result.mesh.data.indices,[0,2,1]);
 assert.equal(result.mesh.metadata.worldForgeMfg.reversible,true);
 assert.equal(result.mesh.metadata.worldForgeMfg.uvCount,6);
 assert.equal("uvs" in result.mesh.metadata.worldForgeMfg,false);
});

test("Babylon Array creates independent positioned mesh instances", () => {
 const vector=()=>({x:0,y:0,z:0,copyFrom(value){this.x=value.x;this.y=value.y;this.z=value.z;}});
 const parent={name:"root"},material={name:"PBR"};
 const source={name:"vent",parent,material,position:vector(),clone(name,newParent){return{name,parent:newParent,position:vector(),material:null,dispose(){this.disposed=true;}};}};
 const result=createMfgArrayVariants({}, {}, source,{count:3,axis:"z",spacing:.5});
 assert.equal(result.count,3);
 assert.equal(result.created.length,2);
 assert.equal(result.created[0].position.z,.5);
 assert.equal(result.created[1].position.z,1);
 assert.equal(result.created[0].material,material);
 assert.notEqual(result.created[0],result.created[1]);
});

test("Bevel creates width-controlled chamfer faces on a closed tetrahedron",()=>{
 const p=[1,1,1,-1,-1,1,-1,1,-1,1,-1,-1],ix=[0,2,1,0,1,3,0,3,2,1,2,3];
 const small=buildBeveledGeometry(p,ix,{width:.05,maxTriangles:500});
 const large=buildBeveledGeometry(p,ix,{width:.15,maxTriangles:500});
 assert.ok(small.triangleCount>ix.length/3);
 assert.equal(small.uvs,null);
 assert.ok(small.positions.every(Number.isFinite));
 assert.ok(large.positions.every(Number.isFinite));
 assert.notDeepEqual(small.positions,large.positions);
 assert.ok(small.triangleCount<=500);
 assert.throws(()=>buildBeveledGeometry(p,ix,{width:0}),/positive/i);
 assert.throws(()=>buildBeveledGeometry([0,0,0,1,0,0,0,1,0],[0,1,2],{width:.1}),/closed/i);
});

test("Bevel welds duplicated per-face seam vertices before checking manifold edges",()=>{
 const source=[1,1,1,-1,-1,1,-1,1,-1,1,-1,-1];
 const faces=[0,2,1,0,1,3,0,3,2,1,2,3];
 const positions=[],indices=[];
 for(const id of faces){positions.push(source[id*3],source[id*3+1],source[id*3+2]);indices.push(indices.length);}
 const result=buildBeveledGeometry(positions,indices,{width:.05,maxTriangles:500});
 assert.ok(result.triangleCount>faces.length/3);
 assert.ok(result.positions.every(Number.isFinite));
 assert.ok(result.indices.every(index=>Number.isInteger(index)&&index>=0&&index<result.vertexCount));
});

test("Babylon Extrude / Inset creates a separate reversible mesh and preserves source UV0",()=>{
 const vector=()=>({x:0,y:0,z:0,copyFrom(value){this.x=value.x;this.y=value.y;this.z=value.z;}});
 class Mesh {constructor(name,scene){this.name=name;this.scene=scene;this.position=vector();this.rotation=vector();this.scaling={x:1,y:1,z:1,copyFrom(value){this.x=value.x;this.y=value.y;this.z=value.z;}};}}
 class VertexData {applyToMesh(mesh){mesh.data={positions:this.positions,indices:this.indices,normals:this.normals,uvs:this.uvs};}}
 VertexData.ComputeNormals=(positions,indices,normals)=>{for(let i=0;i<positions.length;i++)normals[i]=0;};
 const B={Mesh,VertexData,VertexBuffer:{PositionKind:"position",UVKind:"uv"}},scene={},parent={name:"root"};
 const positions=[-1,-1,-1,1,-1,-1,1,1,-1,-1,1,-1,-1,-1,1,1,-1,1,1,1,1,-1,1,1],indices=[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,3,7,6,3,6,2,0,4,7,0,7,3,1,2,6,1,6,5],uvs=Array.from({length:8},(_,i)=>[i%2,(i>>1)%2]).flat();
 const source={name:"cube",parent,material:{name:"PBR"},position:vector(),rotation:vector(),scaling:{x:1,y:1,z:1},isPickable:true,metadata:{part:"body"},getVerticesData:kind=>kind==="position"?positions:uvs,getIndices:()=>indices};
 const result=createMfgExtrudeInsetVariant(B,scene,source,{faceIndices:[2,3],distance:.5,inset:.05});
 assert.notEqual(result.mesh,source);assert.equal(result.mesh.parent,parent);assert.equal(result.mesh.material,source.material);
 assert.equal(result.mesh.metadata.worldForgeMfg.reversible,true);assert.equal(result.mesh.metadata.worldForgeMfg.uv0Transferred,true);
 assert.equal(result.selectedFaces,2);assert.equal(result.boundaryEdges,4);assert.equal(result.mesh.data.uvs.length,result.vertexCount*2);
});


test("Babylon Bridge Edge Loops creates a separate mesh and preserves UV0 and source transforms",()=>{
 const vector=()=>({x:0,y:0,z:0,copyFrom(value){this.x=value.x;this.y=value.y;this.z=value.z;}});
 class Mesh {constructor(name,scene){this.name=name;this.scene=scene;this.position=vector();this.rotation=vector();this.scaling={x:1,y:1,z:1,copyFrom(value){this.x=value.x;this.y=value.y;this.z=value.z;}};}}
 class VertexData {applyToMesh(mesh){mesh.data={positions:this.positions,indices:this.indices,normals:this.normals,uvs:this.uvs};}}
 VertexData.ComputeNormals=(positions,indices,normals)=>{for(let i=0;i<positions.length;i++)normals[i]=0;};
 const B={Mesh,VertexData,VertexBuffer:{PositionKind:"position",UVKind:"uv"}},scene={},parent={name:"root"};
 const positions=[-1,-1,-1,1,-1,-1,1,1,-1,-1,1,-1,-1,-1,1,1,-1,1,1,1,1,-1,1,1],indices=[0,2,1,0,3,2,4,5,6,4,6,7],uvs=Array.from({length:8},(_,i)=>[i%2,(i>>1)%2]).flat();
 const {loops}=findBoundaryLoops(positions,indices);
 const source={name:"open tube",parent,material:{name:"PBR"},position:vector(),rotation:vector(),scaling:{x:1,y:1,z:1},isPickable:true,metadata:{part:"tube"},getVerticesData:kind=>kind==="position"?positions:uvs,getIndices:()=>indices};
 const result=createMfgBridgeEdgeLoopsVariant(B,scene,source,{loopA:loops[0],loopB:loops[1]});
 assert.notEqual(result.mesh,source);assert.equal(result.mesh.parent,parent);assert.equal(result.mesh.material,source.material);
 assert.equal(result.mesh.metadata.worldForgeMfg.reversible,true);assert.equal(result.mesh.metadata.worldForgeMfg.uv0Transferred,true);
 assert.equal(result.bridgedEdges,4);assert.equal(result.mesh.data.uvs.length,result.vertexCount*2);
});


test("Babylon Weld Merge creates a separate compacted mesh and preserves source metadata",()=>{
 const vector=()=>({x:0,y:0,z:0,copyFrom(value){this.x=value.x;this.y=value.y;this.z=value.z;}});
 class Mesh {constructor(name,scene){this.name=name;this.scene=scene;this.position=vector();this.rotation=vector();this.scaling={x:1,y:1,z:1,copyFrom(value){this.x=value.x;this.y=value.y;this.z=value.z;}};}}
 class VertexData {applyToMesh(mesh){mesh.data={positions:this.positions,indices:this.indices,normals:this.normals,uvs:this.uvs};}}
 VertexData.ComputeNormals=(positions,indices,normals)=>{for(let i=0;i<positions.length;i++)normals[i]=0;};
 const B={Mesh,VertexData,VertexBuffer:{PositionKind:"position",UVKind:"uv"}},scene={},parent={name:"root"};
 const sourcePositions=[-1,-1,-1,1,-1,-1,1,1,-1,-1,1,-1,-1,-1,1,1,-1,1,1,1,1,-1,1,1],sourceIndices=[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,3,7,6,3,6,2,0,4,7,0,7,3,1,2,6,1,6,5],positions=[],indices=[];
 for(const id of sourceIndices){positions.push(...sourcePositions.slice(id*3,id*3+3));indices.push(indices.length);}
 const source={name:"duplicated cube",parent,material:{name:"PBR"},position:vector(),rotation:vector(),scaling:{x:1,y:1,z:1},isPickable:true,metadata:{part:"body"},subMeshes:[],getVerticesData:kind=>kind==="position"?positions:null,getIndices:()=>indices};
 const result=createMfgWeldMergeVariant(B,scene,source,{tolerance:1e-5});
 assert.notEqual(result.mesh,source);assert.equal(result.mesh.parent,parent);assert.equal(result.mesh.material,source.material);
 assert.equal(result.vertexCount,8);assert.equal(result.mergedVertices,28);assert.equal(result.mesh.metadata.worldForgeMfg.reversible,true);
});


test("Babylon Fill Holes creates a separate mesh and transfers UV0",()=>{
 const vector=()=>({x:0,y:0,z:0,copyFrom(value){this.x=value.x;this.y=value.y;this.z=value.z;}});
 class Mesh {constructor(name,scene){this.name=name;this.scene=scene;this.position=vector();this.rotation=vector();this.scaling={x:1,y:1,z:1,copyFrom(value){this.x=value.x;this.y=value.y;this.z=value.z;}};}}
 class VertexData {applyToMesh(mesh){mesh.data={positions:this.positions,indices:this.indices,normals:this.normals,uvs:this.uvs};}}
 VertexData.ComputeNormals=(positions,indices,normals)=>{for(let i=0;i<positions.length;i++)normals[i]=0;};
 const B={Mesh,VertexData,VertexBuffer:{PositionKind:"position",UVKind:"uv"}},scene={},parent={name:"root"};
 const positions=[-1,-1,-1,1,-1,-1,1,1,-1,-1,1,-1,-1,-1,1,1,-1,1,1,1,1,-1,1,1],indices=[0,1,5,0,5,4,3,7,6,3,6,2,0,4,7,0,7,3,1,2,6,1,6,5],uvs=Array.from({length:8},(_,id)=>[id%2,(id>>1)%2]).flat(),loops=findBoundaryLoops(positions,indices).loops;
 const source={name:"open tube",parent,material:{name:"PBR"},position:vector(),rotation:vector(),scaling:{x:1,y:1,z:1},isPickable:true,metadata:{part:"tube"},getVerticesData:kind=>kind==="position"?positions:uvs,getIndices:()=>indices};
 const result=createMfgFillHolesVariant(B,scene,source,{loops});
 assert.notEqual(result.mesh,source);assert.equal(result.mesh.parent,parent);assert.equal(result.mesh.material,source.material);
 assert.equal(result.filledLoops,2);assert.equal(result.addedFaces,8);assert.equal(result.mesh.metadata.worldForgeMfg.reversible,true);
 assert.equal(result.mesh.data.uvs.length,result.vertexCount*2);
});


test("Babylon Split Components creates independent component meshes with shared material identity",()=>{
 const vector=()=>({x:0,y:0,z:0,copyFrom(value){this.x=value.x;this.y=value.y;this.z=value.z;}});
 class Mesh {constructor(name,scene){this.name=name;this.scene=scene;this.subMeshes=[];this.position=vector();this.rotation=vector();this.scaling={x:1,y:1,z:1,copyFrom(value){this.x=value.x;this.y=value.y;this.z=value.z;}};}}
 class VertexData {applyToMesh(mesh){mesh.data={positions:this.positions,indices:this.indices,normals:this.normals,uvs:this.uvs};}}
 VertexData.ComputeNormals=(positions,indices,normals)=>{for(let i=0;i<positions.length;i++)normals[i]=0;};
 const B={Mesh,VertexData,VertexBuffer:{PositionKind:"position",UVKind:"uv"},SubMesh:{AddToMesh:(materialIndex,verticesStart,verticesCount,indexStart,indexCount,mesh)=>mesh.subMeshes.push({materialIndex,indexStart,indexCount})}},scene={},material={subMaterials:[{name:"A"},{name:"B"}]};
 const second=cubePositions.map((value,index)=>value+(index%3===0?4:0)),positions=[...cubePositions,...second],indices=[...cubeIndices,...cubeIndices.map(id=>id+8)],uvs=Array.from({length:16},(_,id)=>[id%2,(id>>1)%2]).flat();
 const source={name:"two parts",parent:null,material,position:vector(),rotation:vector(),scaling:{x:1,y:1,z:1},isPickable:true,metadata:{assembly:"test"},subMeshes:[{indexStart:0,indexCount:36,materialIndex:0},{indexStart:36,indexCount:36,materialIndex:1}],getVerticesData:kind=>kind==="position"?positions:kind==="uv"?uvs:null,getIndices:()=>indices};
 const result=createMfgSplitComponentsVariant(B,scene,source);
 assert.equal(result.meshes.length,2);assert.ok(result.meshes.every(mesh=>mesh.material===material&&mesh.metadata.worldForgeMfg.reversible));
 assert.ok(result.meshes.every(mesh=>mesh.data.uvs.length===mesh.data.positions.length/3*2));
});
test("Babylon Join Meshes preserves transforms, UV0 and distinct source materials",()=>{
 const vector=()=>({x:0,y:0,z:0,copyFrom(value){this.x=value.x;this.y=value.y;this.z=value.z;}});
 class Mesh {constructor(name,scene){this.name=name;this.scene=scene;this.subMeshes=[];this.position=vector();this.rotation=vector();this.scaling={x:1,y:1,z:1,copyFrom(value){this.x=value.x;this.y=value.y;this.z=value.z;}};}}
 class VertexData {applyToMesh(mesh){mesh.data={positions:this.positions,indices:this.indices,normals:this.normals,uvs:this.uvs};}}
 VertexData.ComputeNormals=(positions,indices,normals)=>{for(let i=0;i<positions.length;i++)normals[i]=0;};
 class MultiMaterial {constructor(name,scene){this.name=name;this.scene=scene;this.subMaterials=[];}}
 const B={Mesh,VertexData,MultiMaterial,Vector3:class{constructor(x,y,z){this.x=x;this.y=y;this.z=z;}static TransformCoordinates(v){return v;}},Matrix:{Identity:()=>({}),Invert:()=>({})},VertexBuffer:{PositionKind:"position",UVKind:"uv"},SubMesh:{AddToMesh:(materialIndex,verticesStart,verticesCount,indexStart,indexCount,mesh)=>mesh.subMeshes.push({materialIndex,indexStart,indexCount})}},scene={},parent={name:"root"},matA={name:"steel"},matB={name:"rubber"},uvs=Array.from({length:8},(_,id)=>[id%2,(id>>1)%2]).flat();
 const make=(name,positions,material)=>({name,parent,material,subMeshes:[{indexStart:0,indexCount:36,materialIndex:0}],isPickable:true,getVerticesData:kind=>kind==="position"?positions:kind==="uv"?uvs:null,getIndices:()=>cubeIndices,getWorldMatrix:()=>({}),computeWorldMatrix:()=>{}});
 const sourceA=make("A",cubePositions,matA),sourceB=make("B",cubePositions.map((value,index)=>value+(index%3===0?4:0)),matB);
 const result=createMfgJoinMeshesVariant(B,scene,[sourceA,sourceB]);
 assert.equal(result.sourceCount,2);assert.equal(result.mesh.parent,parent);assert.equal(result.mesh.material.subMaterials.length,2);
 assert.equal(result.mesh.subMeshes.length,2);assert.equal(result.mesh.data.uvs.length,result.vertexCount*2);
});
