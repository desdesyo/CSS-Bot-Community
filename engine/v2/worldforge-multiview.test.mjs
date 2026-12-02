import test from 'node:test';
import assert from 'node:assert/strict';
import {MP5A3_VIEW_SPECS,isExplicitMP5A3Reference,matchesMP5A3View,selectDistinctMP5A3ViewReferences} from './worldforge-multiview.mjs';

test('all seven views have independent camera poses and search queries',()=>{
 assert.equal(MP5A3_VIEW_SPECS.length,7);
 assert.equal(new Set(MP5A3_VIEW_SPECS.map(x=>x.view)).size,7);
 for(const spec of MP5A3_VIEW_SPECS){assert.ok(spec.queries.length);assert.ok(Number.isFinite(spec.alpha));assert.ok(Number.isFinite(spec.beta));}
});
test('requires explicit MP5A3 variant identity, not generic MP5',()=>{
 assert.equal(isExplicitMP5A3Reference({title:'MP5A3 front view.jpg'}),true);
 assert.equal(isExplicitMP5A3Reference({title:'Heckler Koch MP5 front view.jpg'}),false);
});
test('requires view evidence in the actual filename',()=>{
 const front=MP5A3_VIEW_SPECS.find(x=>x.view==='front');
 assert.equal(matchesMP5A3View({title:'MP5A3 front view.jpg'},front),true);
 assert.equal(matchesMP5A3View({title:'MP5A3.jpg'},front),false);
});
test('does not reuse one photograph for multiple views and marks gaps unavailable',()=>{
 const shared={title:'MP5A3 left side right side profile.jpg',sourceUrl:'https://commons.wikimedia.org/wiki/File:MP5A3_side_profile.jpg'};
 const results={left:[shared],right:[shared]};
 const selected=selectDistinctMP5A3ViewReferences(results);
 assert.equal(selected.find(x=>x.view==='left').status,'matched');
 assert.equal(selected.find(x=>x.view==='right').status,'unavailable');
 assert.equal(selected.filter(x=>x.status==='matched').length,1);
});
