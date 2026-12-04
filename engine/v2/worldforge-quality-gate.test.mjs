import test from 'node:test';import assert from 'node:assert/strict';
import {inspectTriangleGeometry,evaluateModelMeshes,assertModelExportable} from './worldforge-quality-gate.mjs';
test('valid tetrahedron passes closed topology audit',()=>{const a=inspectTriangleGeometry([0,0,0,1,0,0,0,1,0,0,0,1],[0,2,1,0,1,3,1,2,3,2,0,3]);assert.equal(a.valid,true);assert.equal(a.closed,true);assert.equal(a.boundaryEdges,0)});
test('open surface reports boundary edges and non-manifold topology is visible',()=>{const a=inspectTriangleGeometry([0,0,0,1,0,0,1,1,0,0,1,0],[0,1,2,0,2,3]);assert.equal(a.boundaryEdges,4);const b=inspectTriangleGeometry([0,0,0,1,0,0,1,1,0,0,1,0],[0,1,2,0,1,3,0,1,2]);assert.ok(b.nonManifoldEdges>0)});
test('invalid coordinates, indices and degenerate faces are detected',()=>{assert.equal(inspectTriangleGeometry([0,0,0,1,0,0,NaN,1,0],[0,1,2]).valid,false);assert.equal(inspectTriangleGeometry([0,0,0,1,0,0,0,1,0],[0,1,9]).invalidIndices,1);assert.equal(inspectTriangleGeometry([0,0,0,1,0,0,2,0,0],[0,1,2]).degenerateTriangles,1)});
function meshWithTriangles(count){const positions=[],indices=[];for(let i=0;i<count;i++){const n=positions.length/3,x=i*2;positions.push(x,0,0,x+1,0,0,x,1,0);indices.push(n,n+1,n+2)}return {getVerticesData:()=>positions,getIndices:()=>indices,getTotalVertices:()=>positions.length/3,material:{}}}
test('low-detail placeholders are blocked even when their indices are valid',()=>{const report=evaluateModelMeshes([meshWithTriangles(1)]);assert.ok(report.blockers.some(x=>x.includes('недостаточная геометрия')));assert.throws(()=>assertModelExportable(report),/недостаточная геометрия/)});
test('sufficient authored geometry is measurable and exportable',()=>{const report=evaluateModelMeshes([meshWithTriangles(100)]);assert.equal(report.triangles,100);assert.equal(typeof report.score,'number');assert.equal(report.visualSimilarity,'not-evaluated');assert.doesNotThrow(()=>assertModelExportable(report))});
test('geometry budgets reject excessive meshes and invalid settings',()=>{const report=evaluateModelMeshes([meshWithTriangles(100)],{maxTriangles:90});assert.ok(report.blockers.some(x=>x.includes('слишком тяжёлая геометрия')));assert.throws(()=>evaluateModelMeshes([],{maxTriangles:0}),/Invalid WorldForge quality limits/)});


import {inspectMaterialAppearance,inspectAssemblySeams,auditMultiViewEvidence} from './worldforge-quality-gate.mjs';
test('PBR audit blocks unintended transparent seams and metallic materials without reflections',()=>{
 const meshes=[{material:{name:'chrome',metallic:.9,roughness:.96,alpha:1}}];
 const result=inspectMaterialAppearance(meshes);
 assert.equal(result.passed,false);
 assert.ok(result.blockers.some(x=>x.includes('reflection texture')));
 assert.ok(result.warnings.some(x=>x.includes('визуально матовым')));
 const transparent=inspectMaterialAppearance([{material:{name:'body-glass-leak',alpha:.5}}]);
 assert.ok(transparent.blockers.some(x=>x.includes('непреднамеренная прозрачность')));
 const intentional=inspectMaterialAppearance([{material:{name:'glass',alpha:.4,metadata:{worldforgeTransparencyIntent:true}}}]);
 assert.equal(intentional.passed,true);
});
test('assembly seam audit catches duplicate coplanar triangles across separate parts',()=>{
 const part=()=>({getVerticesData:()=>[0,0,0,1,0,0,0,1,0],getIndices:()=>[0,1,2]});
 const result=inspectAssemblySeams([part(),part()]);
 assert.equal(result.duplicateTriangleCount,1);
 assert.equal(result.passed,false);
 assert.equal(inspectAssemblySeams([part()]).passed,true);
});
test('multi-view delivery certificate requires twenty real hashed angle captures',()=>{
 const evidence=Array.from({length:20},(_,i)=>({angle:i*18,imageHash:'0123456789abcdef'+String(i).padStart(2,'0')}));
 assert.equal(auditMultiViewEvidence(evidence).passed,true);
 assert.equal(auditMultiViewEvidence(evidence.slice(0,19)).missingAngles,1);
 assert.equal(auditMultiViewEvidence([{angle:0}]).invalidEvidence,1);
});

test('seam audit uses world transforms and does not flag separated identical parts',()=>{
 const matrix=(x)=>({m:[1,0,0,0,0,1,0,0,0,0,1,0,x,0,0,1]});
 const part=(x)=>({getVerticesData:()=>[0,0,0,1,0,0,0,1,0],getIndices:()=>[0,1,2],computeWorldMatrix(){},getWorldMatrix:()=>matrix(x)});
 assert.equal(inspectAssemblySeams([part(0),part(0)]).duplicateTriangleCount,1);
 assert.equal(inspectAssemblySeams([part(0),part(4)]).duplicateTriangleCount,0);
});
