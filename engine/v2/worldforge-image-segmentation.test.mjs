import test from 'node:test';
import assert from 'node:assert/strict';
import {segmentBackground,applyAlphaMask} from './worldforge-image-segmentation.mjs';
const image=(rows)=>{const h=rows.length,w=rows[0].length,data=new Uint8ClampedArray(w*h*4);rows.forEach((row,y)=>row.forEach((c,x)=>{const i=(y*w+x)*4;data.set([...c,255],i)}));return {width:w,height:h,data}};
test('removes only the connected background region and preserves a foreground seed',()=>{
 const bg=[20,180,30],fg=[180,40,30],im=image([[bg,bg,bg,bg],[bg,fg,fg,bg],[bg,fg,fg,bg],[bg,bg,bg,bg]]);
 const mask=segmentBackground(im,{backgroundSeeds:[{x:0,y:0}],foregroundSeeds:[{x:1,y:1}],tolerance:8,feather:0});
 assert.equal(mask[0],0);assert.equal(mask[5],255);assert.equal(mask[6],255);
});
test('supports multiple background colours and disconnected background patches',()=>{
 const a=[0,0,0],b=[255,255,255],fg=[220,20,20],im=image([[a,a,fg,b],[a,fg,fg,b],[a,a,fg,b]]);
 const mask=segmentBackground(im,{backgroundSeeds:[{x:0,y:0},{x:3,y:0}],tolerance:4,feather:0});
 assert.equal(mask[0],0);assert.equal(mask[3],0);assert.equal(mask[5],255);
});
test('applies alpha without changing source RGB values',()=>{
 const im=image([[[10,20,30],[40,50,60]]]),out=applyAlphaMask(im,new Uint8Array([0,128]));
 assert.deepEqual([...out.data],[10,20,30,0,40,50,60,128]);
});
test('rejects missing seeds and malformed image data',()=>{
 const im=image([[[0,0,0]]]);assert.throws(()=>segmentBackground(im),/точку/);
 assert.throws(()=>segmentBackground({width:1,height:1,data:new Uint8Array(2)},{backgroundSeeds:[{x:0,y:0}]}),/RGBA/);
});
