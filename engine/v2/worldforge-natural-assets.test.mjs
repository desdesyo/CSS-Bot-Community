import test from 'node:test';
import assert from 'node:assert/strict';
import {buildNaturalAssetGeometry,buildIrregularStoneGeometry,buildTaperedTubeGeometry,buildNaturalPatchGeometry,createNaturalAssetMesh} from './worldforge-natural-assets.mjs';

const categories=['grass','forest-litter','stone','root','branch','moss','lichen','small-vegetation','erosion','trail','rubble'];
test('all natural categories generate finite authored triangle meshes with normals and UVs',()=>{
 for(const category of categories){
  const geometry=buildNaturalAssetGeometry(category,{seed:31,segments:12,across:6,blades:8,detail:1});
  assert.equal(geometry.category,category,category);
  assert.ok(geometry.positions.length>=9,category);
  assert.equal(geometry.positions.length%3,0,category);
  assert.equal(geometry.indices.length%3,0,category);
  assert.equal(geometry.normals.length,geometry.positions.length,category);
  assert.equal(geometry.uvs.length,geometry.positions.length/3*2,category);
  assert.ok(geometry.positions.every(Number.isFinite),category);
  assert.equal(geometry.topology.degenerateFaces,0,category);
  assert.equal(geometry.topology.nonManifoldEdges,0,category);
 }
});
test('irregular stone is a closed watertight non-placeholder solid',()=>{
 const geometry=buildIrregularStoneGeometry({seed:7,size:1.2,detail:2,roughness:.18});
 assert.equal(geometry.topology.watertight,true);
 assert.equal(geometry.topology.boundaryEdges,0);
 assert.ok(geometry.topology.triangleCount>100);
});
test('tapered roots and branches form closed swept tubes',()=>{
 for(const geometry of [
  buildTaperedTubeGeometry({seed:3}),
  buildNaturalAssetGeometry('root',{seed:3}),
  buildNaturalAssetGeometry('branch',{seed:4})
 ]){
  assert.equal(geometry.topology.watertight,true);
  assert.equal(geometry.topology.boundaryEdges,0);
  assert.equal(geometry.topology.degenerateFaces,0);
 }
});
test('surface patches, grass and terrain corridors remain open but manifold',()=>{
 for(const category of ['grass','forest-litter','moss','lichen','erosion','trail']){
  const g=buildNaturalAssetGeometry(category,{seed:11,segments:12,across:6,blades:8});
  assert.ok(g.topology.boundaryEdges>0,category);
  assert.equal(g.topology.nonManifoldEdges,0,category);
  assert.equal(g.topology.degenerateFaces,0,category);
 }
});
test('Babylon adapter creates a selectable mesh and preserves category metadata',()=>{
 class FakeMesh{constructor(name,scene){this.name=name;this.scene=scene;this.metadata={};}}
 class FakeVertexData{applyToMesh(mesh){mesh.positions=this.positions;mesh.indices=this.indices;mesh.normals=this.normals;mesh.uvs=this.uvs;}}
 const result=createNaturalAssetMesh({Mesh:FakeMesh,VertexData:FakeVertexData},{},'stone',{seed:5,detail:1});
 assert.equal(result.mesh.isPickable,true);
 assert.equal(result.mesh.metadata.worldForgeCategory,'stone');
 assert.equal(result.mesh.metadata.worldForgeGeneratedAsset,true);
 assert.equal(result.mesh.positions.length,result.geometry.positions.length);
});
