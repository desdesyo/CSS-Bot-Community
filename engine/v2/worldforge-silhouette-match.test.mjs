import test from 'node:test';
import assert from 'node:assert/strict';
import {extractForegroundMask,compareSilhouetteMasks,extractNormalizedEdgeMap,compareDetailEdgeMaps} from './worldforge-silhouette-match.mjs';

function rgbaMask(width,height,draw){
 const data=new Uint8ClampedArray(width*height*4);
 for(let i=0;i<width*height;i++){data[i*4]=18;data[i*4+1]=24;data[i*4+2]=28;data[i*4+3]=255;}
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(draw(x,y)){const i=(y*width+x)*4;data[i]=210;data[i+1]=210;data[i+2]=210;}
 return {data,width,height};
}
test('identical silhouettes score 100',()=>{
 const image=rgbaMask(100,60,(x,y)=>x>=10&&x<=89&&y>=25&&y<=34);
 const mask=extractForegroundMask(image);
 const result=compareSilhouetteMasks(mask,mask);
 assert.equal(mask.valid,true);assert.equal(result.score,100);assert.equal(result.iou,1);
});
test('changed silhouette scores lower and exposes overlap metrics',()=>{
 const a=extractForegroundMask(rgbaMask(100,60,(x,y)=>x>=10&&x<=89&&y>=25&&y<=34));
 const b=extractForegroundMask(rgbaMask(100,60,(x,y)=>x>=20&&x<=79&&y>=20&&y<=39));
 const result=compareSilhouetteMasks(a,b);
 assert.ok(result.score<100);assert.ok(result.iou<1);assert.ok(result.boundaryF1>=0);
});
test('empty image is rejected rather than assigned a fake score',()=>{
 const empty=extractForegroundMask(rgbaMask(40,40,()=>false));
 assert.equal(empty.valid,false);
 assert.throws(()=>compareSilhouetteMasks(empty,empty),/valid/);
});

test('detail edge maps measure internal geometry and reward exact matches',()=>{
 const reference=extractNormalizedEdgeMap(rgbaMask(100,60,(x,y)=>x>=10&&x<=89&&y>=15&&y<=44&&(x<18||x>81||y<19||y>40||((x>35&&x<65)&&(y===25||y===34)))));
 const same=extractNormalizedEdgeMap(rgbaMask(100,60,(x,y)=>x>=10&&x<=89&&y>=15&&y<=44&&(x<18||x>81||y<19||y>40||((x>35&&x<65)&&(y===25||y===34)))));
 const changed=extractNormalizedEdgeMap(rgbaMask(100,60,(x,y)=>x>=10&&x<=89&&y>=15&&y<=44&&(x<18||x>81||y<19||y>40)));
 assert.equal(compareDetailEdgeMaps(reference,same).score,100);
 assert.ok(compareDetailEdgeMaps(reference,changed).score<100);
});
