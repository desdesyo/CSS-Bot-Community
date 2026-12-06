import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldForgeControlProject} from './worldforge-control-project.mjs';

test('control landscape contains a high ridge, deep ravine, flat glade, authored assets and paths',()=>{
 const project=createWorldForgeControlProject({seed:41,terrainSegments:32,assetSeed:9});
 assert.equal(project.kind,'worldforge-control-project');
 assert.equal(project.terrain.heights.length,33*33);
 assert.ok(project.qa.terrain.minHeight<-12);
 assert.ok(project.qa.terrain.maxHeight>15);
 assert.ok(project.qa.scatter.placements>=180);
 assert.equal(project.assets.length,9);
 assert.equal(project.paths.trail.topology.degenerateFaces,0);
 assert.equal(project.paths.erosion.topology.degenerateFaces,0);
 assert.equal(project.qa.passed,true);
 assert.deepEqual(project.qa.geometry,{assetIssues:[],pathIssues:[]});
 for(const asset of project.assets){
  assert.equal(asset.geometry.positions.length,asset.geometry.normals.length,asset.category+' normals');
  assert.equal(asset.geometry.uvs.length,asset.geometry.positions.length/3*2,asset.category+' UVs');
  assert.ok(asset.geometry.indices.length>0,asset.category+' indices');
 }
});
test('control landscape covers each scatter category and respects exclusion zones',()=>{
 const project=createWorldForgeControlProject({seed:41,terrainSegments:32,assetSeed:9});
 for(const category of ['grass','forest-litter','stone','root','branch','moss','lichen','small-vegetation','rubble'])assert.ok(project.qa.scatter.categoryCounts[category]>0,category);
 for(const placement of project.placements)for(const zone of project.exclusionZones)assert.ok(Math.hypot(placement.x-zone.x,placement.z-zone.z)>=zone.radius);
});
test('control landscape generation is deterministic for identical seeds',()=>{
 const a=createWorldForgeControlProject({seed:99,terrainSegments:24,assetSeed:17});
 const b=createWorldForgeControlProject({seed:99,terrainSegments:24,assetSeed:17});
 assert.deepEqual(a.terrain.heights,b.terrain.heights);
 assert.deepEqual(a.placements,b.placements);
 assert.deepEqual(a.qa,b.qa);
});
