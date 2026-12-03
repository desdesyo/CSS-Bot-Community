import test from 'node:test';
import assert from 'node:assert/strict';
import {predictModelRisks} from './worldforge-risk-predictor.mjs';
const plan=()=>({dimensions:{x:1,y:2,z:3,confidence:.95,source:'technical drawing'},referenceComparisons:[{view:'front'},{view:'left'},{view:'top'}],components:[
{id:'body',role:'housing',material:'metal',geometry:{type:'extruded-profile',contour:[[0,0],[1,0],[1,1]],depth:1}},
{id:'panel',role:'control panel',parent:'body',material:'paint',geometry:{type:'extruded-profile',contour:[[0,0],[1,0],[1,1]],depth:.1}},
{id:'handle',role:'handle',parent:'body',material:'rubber',geometry:{type:'sweep',path:[[0,0,0],[0,1,0]],radius:.1}}
]});
test('preflight recognizes a fully specified low-risk plan',()=>{const r=predictModelRisks(plan());assert.equal(r.buildRecommended,true);assert.equal(r.riskLevel,'low');assert.equal(r.readinessScore,100);});
test('preflight flags missing reference coverage and unverified dimensions',()=>{const p=plan();p.referenceComparisons=[];p.dimensions.confidence=.2;p.uncertainties=['Unknown rear detail'];const r=predictModelRisks(p);assert.ok(r.risks.some(x=>x.code==='insufficient-reference-views'));assert.ok(r.risks.some(x=>x.code==='low-dimension-confidence'));assert.equal(r.riskLevel,'high');});
test('preflight blocks incomplete construction recipes before geometry allocation',()=>{const p=plan();p.components[1].geometry={type:'lathe',profile:[]};const r=predictModelRisks(p);assert.equal(r.buildRecommended,false);assert.equal(r.summary.critical,1);});
