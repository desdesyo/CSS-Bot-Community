import test from "node:test";
import assert from "node:assert/strict";
import {applyTopologyComponentsCommand} from "./worldforge-topology-components-babylon.mjs";

const cube=(id,offset=0)=>({
 id,name:id,revision:1,positions:[[offset,0,0],[offset+1,0,0],[offset+1,1,0],[offset,1,0],[offset,0,1],[offset+1,0,1],[offset+1,1,1],[offset,1,1]],
 faces:[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]
});
class Vec3{constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}copyFrom(v){this.x=v.x;this.y=v.y;this.z=v.z;}clone(){return new Vec3(this.x,this.y,this.z);}static TransformCoordinates(v){return v;}}
class Mesh{
 static next=1;
 constructor(name,scene){this.name=name;this.scene=scene;this.uniqueId=Mesh.next++;this.position=new Vec3();this.rotation=new Vec3();this.scaling=new Vec3(1,1,1);this.metadata={};this.isVisible=true;this.disposed=false;scene.meshes.push(this);}
 getTotalVertices(){return (this.positions||[]).length/3;}
 getTotalIndices(){return (this.indices||[]).length;}
 computeWorldMatrix(){return this;}
 getWorldMatrix(){return {};}
 setEnabled(value){this.enabled=value;}
 refreshBoundingInfo(){}
 dispose(){this.disposed=true;this.isVisible=false;}
 isDisposed(){return this.disposed;}
}
class VertexData{applyToMesh(mesh){mesh.positions=this.positions;mesh.indices=this.indices;mesh.normals=this.normals;mesh.uvs=this.uvs;}}
const B={Mesh,VertexData,Vector3:Vec3};
B.VertexData.ComputeNormals=(positions,indices,normals)=>normals.fill(0);
const makeSource=(scene,name,geometry)=>{const mesh=new Mesh(name,scene);mesh.metadata={worldForgeTopology:{mesh:geometry}};mesh.material={name:"shared"};return mesh;};

test("Babylon Split creates separate scene meshes and restore reinstates original",()=>{
 const scene={meshes:[]},source=makeSource(scene,"compound",{...cube("compound"),positions:[...cube("compound").positions,...cube("second",3).positions],faces:[...cube("compound").faces,...cube("second",3).faces.map(face=>face.map(index=>index+8))]});
 const result=applyTopologyComponentsCommand(B,scene,[source],{op:"GEOMETRY.TOPOLOGY.SPLIT_COMPONENTS"});
 assert.equal(result.components.length,2);
 assert.equal(source.isVisible,false);
 assert.equal(scene.meshes.filter(mesh=>mesh.isVisible).length,2);
 const restored=applyTopologyComponentsCommand(B,scene,[source],{op:"GEOMETRY.TOPOLOGY.RESTORE_COMPONENTS"});
 assert.equal(restored.disposedComponents,2);
 assert.equal(source.isVisible,true);
 assert.equal(scene.meshes.filter(mesh=>mesh.isVisible).length,1);
});

test("Babylon Join combines world-space geometry without welding and can restore sources",()=>{
 const scene={meshes:[]},a=makeSource(scene,"A",cube("A")),b=makeSource(scene,"B",cube("B",3));b.material=a.material;
 const result=applyTopologyComponentsCommand(B,scene,[a,b],{op:"GEOMETRY.TOPOLOGY.JOIN"});
 const joined=scene.meshes.find(mesh=>mesh.uniqueId===result.uniqueId);
 assert.equal(joined.getTotalVertices(),16);
 assert.equal(joined.getTotalIndices(),36);
 assert.equal(a.isVisible,false);assert.equal(b.isVisible,false);
 const restored=applyTopologyComponentsCommand(B,scene,[joined],{op:"GEOMETRY.TOPOLOGY.RESTORE_COMPONENTS"});
 assert.deepEqual(restored.restoredSources,["A","B"]);
 assert.equal(a.isVisible,true);assert.equal(b.isVisible,true);
 assert.equal(joined.isDisposed(),true);
});

test("Join rejects mixed materials before hiding any source",()=>{
 const scene={meshes:[]},a=makeSource(scene,"A",cube("A")),b=makeSource(scene,"B",cube("B",3));b.material={name:"different"};
 assert.throws(()=>applyTopologyComponentsCommand(B,scene,[a,b],{op:"GEOMETRY.TOPOLOGY.JOIN"}),/different materials/);
 assert.equal(a.isVisible,true);assert.equal(b.isVisible,true);
});
