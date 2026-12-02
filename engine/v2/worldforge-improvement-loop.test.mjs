import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateMP5A3Candidate,fingerprintCandidate,chooseImprovedCandidate,compareCandidateReports,MP5A3_REFERENCE_PROFILE} from './worldforge-improvement-loop.mjs';

const geometry={
 candidateId:'candidate-test',
 parts:[
  ...['receiver','barrel','handguard','magazine','grip','stockButt','frontSightBase','rearSightBase'].map(name=>({name,material:'metal',positions:[0,0,0,1,1,1],indices:[0,1,2]}))
 ],
 tubes:[{name:'triggerGuardNear',material:'steel',positions:[0,0,0,1,1,1],indices:[0,1,2]},{name:'stockRailNear',material:'steel',positions:[0,0,0,1,1,1],indices:[0,1,2]}],
 details:[{name:'orange',material:'orange',position:[0,0,0],scale:[1,1,1]},{name:'polymer',material:'polymer'},{name:'dark',material:'dark'}]
};
const audit={bounds:{min:[-3.3,-1.08,-.25],max:[3.44,1.02,.25]},invalid:0,degenerateFaces:0,boundaryEdges:0,nonManifoldEdges:0,partCount:35,vertices:1500,triangles:2500,widthScale:.92};

test('evaluation is read-only and reports fingerprint, weighted criteria and improvement actions',()=>{
 const before=fingerprintCandidate(geometry);
 const report=evaluateMP5A3Candidate({geometry,audit});
 assert.equal(report.schema,'worldforge.reference-improvement.v1');
 assert.equal(report.fingerprint,before);
 assert.equal(report.disposition,'needs-improvement');
 assert.ok(report.categories.proportions>=0&&report.categories.proportions<=100);
 assert.ok(report.recommendations.length>0);
 assert.equal(fingerprintCandidate(geometry),before);
 assert.equal(report.baselinePolicy.includes('never edits'),true);
});

test('visual review and verified references are required before eligibility',()=>{
 const review=MP5A3_REFERENCE_PROFILE.visualReview.map(()=>true);
 const evidence=['left','right','front','rear','top','bottom','oblique'].map(view=>({url:'https://example.invalid/'+view,view,variantMatch:true,comparisonValid:true}));
 const report=evaluateMP5A3Candidate({geometry,audit,visualReview:review,referenceEvidence:evidence,silhouetteComparisons:[{view:'side',score:92,iou:.9,boundaryF1:.9}],detailComparisons:[{view:'side',score:85,iou:.8}]});
 assert.equal(report.disposition,'eligible-for-human-acceptance');
 assert.equal(report.hardFailures.length,0);
});

test('candidate selector never promotes baseline and chooses highest eligible score',()=>{
 const a={disposition:'eligible-for-human-acceptance',fingerprint:'a',score:80};
 const b={disposition:'eligible-for-human-acceptance',fingerprint:'b',score:91};
 const c={disposition:'needs-improvement',fingerprint:'c',score:99};
 assert.equal(chooseImprovedCandidate([a,b,c],{baselineFingerprint:'a'}).selected,b);
 assert.equal(chooseImprovedCandidate([a],{baselineFingerprint:'a'}).selected,null);
});

test('candidate comparison preserves baseline unless score rises and all gates pass',()=>{
 const baseline={fingerprint:'base',score:80,categories:{proportions:80},hardFailures:[]};
 const worse={fingerprint:'worse',score:79,categories:{proportions:79},hardFailures:[]};
 const better={fingerprint:'better',score:82,categories:{proportions:82},hardFailures:[]};
 assert.equal(compareCandidateReports(worse,baseline).keepBaseline,true);
 assert.equal(compareCandidateReports(better,baseline).improved,true);
 assert.equal(compareCandidateReports({...better,hardFailures:['visual review pending']},baseline).improved,false);
});
