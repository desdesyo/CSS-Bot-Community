// Local, quota-free image segmentation helpers for the WorldForge browser editor.
// Seeded flood fill is intentionally deterministic and runs on the user's device.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const idx=(x,y,w)=>y*w+x;

export function segmentBackground(imageData,{width=imageData?.width,height=imageData?.height,backgroundSeeds=[],foregroundSeeds=[],tolerance=34,feather=1}={}){
  if(!imageData?.data||!Number.isInteger(width)||!Number.isInteger(height)||imageData.data.length!==width*height*4)throw new TypeError('Ожидаются корректные RGBA-данные изображения.');
  if(!backgroundSeeds.length)throw new TypeError('Отметь хотя бы одну точку на фоне.');
  const n=width*height,seen=new Uint8Array(n),alpha=new Uint8Array(n),queue=new Int32Array(n);
  const t=clamp(Number(tolerance)||0,1,150),limit=t*t*3;
  const protectedMask=new Uint8Array(n);
  for(const p of foregroundSeeds){const cx=Math.round(p.x),cy=Math.round(p.y);for(let y=Math.max(0,cy-5);y<=Math.min(height-1,cy+5);y++)for(let x=Math.max(0,cx-5);x<=Math.min(width-1,cx+5);x++)protectedMask[idx(x,y,width)]=1;}
  const seeds=backgroundSeeds.map(p=>{const x=clamp(Math.round(p.x),0,width-1),y=clamp(Math.round(p.y),0,height-1),i=idx(x,y,width),d=imageData.data;return {i,r:d[i*4],g:d[i*4+1],b:d[i*4+2]};});
  let head=0,tail=0;
  for(const s of seeds){if(protectedMask[s.i]||seen[s.i])continue;seen[s.i]=1;queue[tail++]=s.i;}
  while(head<tail){
    const i=queue[head++],x=i%width,y=(i/width)|0,d=imageData.data;
    const seed=seeds.reduce((best,s)=>{const dr=d[i*4]-s.r,dg=d[i*4+1]-s.g,db=d[i*4+2]-s.b,dist=dr*dr+dg*dg+db*db;return dist<best?dist:best},Infinity);
    alpha[i]=0;
    const neighbors=[];if(x>0)neighbors.push(i-1);if(x+1<width)neighbors.push(i+1);if(y>0)neighbors.push(i-width);if(y+1<height)neighbors.push(i+width);
    for(const j of neighbors){if(seen[j]||protectedMask[j])continue;const r=d[j*4],g=d[j*4+1],b=d[j*4+2];let best=Infinity;for(const s of seeds){const dr=r-s.r,dg=g-s.g,db=b-s.b,dist=dr*dr+dg*dg+db*db;if(dist<best)best=dist}if(best<=limit){seen[j]=1;queue[tail++]=j}}
  }
  alpha.fill(255);
  for(let k=0;k<tail;k++)alpha[queue[k]]=0;
  const radius=clamp(Math.floor(feather),0,3);
  if(radius){const softened=alpha.slice();for(let y=0;y<height;y++)for(let x=0;x<width;x++){const i=idx(x,y,width);if(alpha[i]===0)continue;let bg=0,total=0;for(let oy=-radius;oy<=radius;oy++)for(let ox=-radius;ox<=radius;ox++){const xx=x+ox,yy=y+oy;if(xx<0||yy<0||xx>=width||yy>=height)continue;total++;if(alpha[idx(xx,yy,width)]===0)bg++}if(bg)softened[i]=Math.round(255*(1-bg/(total+1)*.72))}return softened}
  return alpha;
}

export function applyAlphaMask(imageData,alpha){
  if(!imageData?.data||alpha?.length!==imageData.width*imageData.height)throw new TypeError('Размер маски не совпадает с изображением.');
  const out=new ImageData(new Uint8ClampedArray(imageData.data),imageData.width,imageData.height);
  for(let i=0;i<alpha.length;i++)out.data[i*4+3]=Math.round(out.data[i*4+3]*alpha[i]/255);
  return out;
}

export function maskToRgba(imageData,alpha){return applyAlphaMask(imageData,alpha)}
