// Image-space silhouette comparison for reference-driven model iteration.
// Input images are normalized to masks; this module never edits candidate geometry.
export const SILHOUETTE_MATCH_VERSION='1.0.0';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const median=values=>{const a=[...values].sort((x,y)=>x-y);return a[Math.floor(a.length/2)]??0;};

export function extractForegroundMask({data,width,height,threshold=34,size=128}){
 if(!data||!Number.isInteger(width)||!Number.isInteger(height)||data.length!==width*height*4)throw new TypeError('Expected RGBA image data and dimensions');
 const sample=[];
 const points=[[0,0],[width-1,0],[0,height-1],[width-1,height-1]];
 for(const [x,y] of points){const i=(y*width+x)*4;sample.push([data[i],data[i+1],data[i+2]]);}
 const bg=[0,1,2].map(k=>median(sample.map(p=>p[k])));
 const raw=new Uint8Array(width*height);
 for(let i=0;i<raw.length;i++){
  const p=i*4,dr=data[p]-bg[0],dg=data[p+1]-bg[1],db=data[p+2]-bg[2];
  raw[i]=Math.sqrt(dr*dr+dg*dg+db*db)>threshold?1:0;
 }
 // Ignore border-connected background; it prevents dark reference backgrounds from
 // being counted as the object when the object itself is a dark firearm.
 const seen=new Uint8Array(raw.length),stack=[];
 for(let x=0;x<width;x++){stack.push(x,(height-1)*width+x);}
 for(let y=0;y<height;y++){stack.push(y*width,y*width+width-1);}
 while(stack.length){
  const i=stack.pop();if(i<0||i>=raw.length||seen[i]||raw[i])continue;
  seen[i]=1;const x=i%width,y=(i/width)|0;
  if(x)stack.push(i-1);if(x+1<width)stack.push(i+1);if(y)stack.push(i-width);if(y+1<height)stack.push(i+width);
 }
 for(let i=0;i<raw.length;i++)if(!raw[i]&&seen[i])raw[i]=0;else if(!raw[i])raw[i]=1;
 let minX=width,minY=height,maxX=-1,maxY=-1,count=0;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(raw[y*width+x]){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);count++;}
 if(maxX<minX||count<8)return {mask:new Uint8Array(size*size),size,valid:false,foregroundPixels:count,bounds:null,aspectRatio:0};
 const bw=maxX-minX+1,bh=maxY-minY+1,scale=Math.min((size-8)/bw,(size-8)/bh),dw=Math.max(1,Math.round(bw*scale)),dh=Math.max(1,Math.round(bh*scale)),ox=Math.floor((size-dw)/2),oy=Math.floor((size-dh)/2);
 const mask=new Uint8Array(size*size);
 for(let y=0;y<dh;y++)for(let x=0;x<dw;x++){
  const sx=minX+Math.min(bw-1,Math.floor(x/scale)),sy=minY+Math.min(bh-1,Math.floor(y/scale));
  mask[(oy+y)*size+ox+x]=raw[sy*width+sx];
 }
 return {mask,size,valid:true,foregroundPixels:count,bounds:{x:minX,y:minY,width:bw,height:bh},aspectRatio:bw/bh,background:bg};
}

function boundary(mask,size){
 const out=new Uint8Array(mask.length);
 for(let y=1;y<size-1;y++)for(let x=1;x<size-1;x++){
  const i=y*size+x;if(!mask[i])continue;
  if(!mask[i-1]||!mask[i+1]||!mask[i-size]||!mask[i+size])out[i]=1;
 }
 return out;
}
function tolerantHits(source,target,size,radius=2){
 const sourceBoundary=boundary(source,size),targetBoundary=boundary(target,size);let hits=0,total=0;
 for(let y=1;y<size-1;y++)for(let x=1;x<size-1;x++){
  const i=y*size+x;if(!sourceBoundary[i])continue;total++;
  let found=false;
  for(let dy=-radius;dy<=radius&&!found;dy++)for(let dx=-radius;dx<=radius;dx++){
   if(dx*dx+dy*dy>radius*radius)continue;
   if(targetBoundary[(y+dy)*size+x+dx]){found=true;break;}
  }
  if(found)hits++;
 }
 return {hits,total};
}
export function compareSilhouetteMasks(reference,candidate){
 if(!reference?.valid||!candidate?.valid||reference.size!==candidate.size)throw new TypeError('Two valid, equally sized silhouette masks are required');
 const a=reference.mask,b=candidate.mask;let intersection=0,union=0,areaA=0,areaB=0;
 for(let i=0;i<a.length;i++){if(a[i])areaA++;if(b[i])areaB++;if(a[i]&&b[i])intersection++;if(a[i]||b[i])union++;}
 const iou=union?intersection/union:0;
 const ab=tolerantHits(a,b,reference.size),ba=tolerantHits(b,a,reference.size);
 const precision=ba.total?ba.hits/ba.total:0,recall=ab.total?ab.hits/ab.total:0;
 const boundaryF1=precision+recall?2*precision*recall/(precision+recall):0;
 const areaRatio=areaA?areaB/areaA:0;
 const aspectDelta=Math.abs(Math.log((candidate.aspectRatio||1)/(reference.aspectRatio||1)));
 const score=Math.round(clamp((iou*.55+boundaryF1*.3+Math.exp(-aspectDelta)*.15)*100,0,100)*100)/100;
 return {score,iou:Math.round(iou*10000)/10000,boundaryF1:Math.round(boundaryF1*10000)/10000,areaRatio:Math.round(areaRatio*10000)/10000,aspectRatioReference:reference.aspectRatio,aspectRatioCandidate:candidate.aspectRatio,aspectDelta:Math.round(aspectDelta*10000)/10000,method:'normalized-binary-mask-iou-plus-tolerant-boundary-f1',size:reference.size};
}
