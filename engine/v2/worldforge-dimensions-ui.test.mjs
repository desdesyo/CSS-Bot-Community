import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const page=await readFile(new URL('./worldforge-dimensions.html',import.meta.url),'utf8');
test('engineering dimensions page loads its module and exposes all workflow panels',()=>{
 assert.match(page,/from '\.\/worldforge-dimensions\.mjs'/);
 for(const id of ['objectName','variant','searchSpecs','addDimension','dimensionList','conflicts','calibrate','align','overlaySource','overlayTarget','renderOverlay','compareMasks','exportDb','importFile'])assert.match(page,new RegExp('id="'+id+'"'));
});
test('engineering dimensions page keeps browser storage local and source provenance visible',()=>{
 assert.match(page,/localStorage\.setItem/);assert.match(page,/sourceUrl/);assert.match(page,/manufacturer/);assert.match(page,/technical-drawing/);assert.match(page,/image-estimate/);
});
test('reference modeler links to the engineering dimensions workspace',async()=>{
 const html=await readFile(new URL('./worldforge-reference.html',import.meta.url),'utf8');
 assert.match(html,/worldforge-dimensions\.html/);
 assert.match(html,/id="knownLengthMm"/);
 assert.match(html,/id="knownPixelSpan"/);
 assert.match(html,/worldforge-active-calibration/);
});
