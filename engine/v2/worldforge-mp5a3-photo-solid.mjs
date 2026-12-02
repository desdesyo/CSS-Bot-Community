// MP5A3 photo-faithful 2.5D exterior solid: exact source silhouette + mirrored faces + variable thickness.
export const MP5A3_PHOTO_ID='mp5a3-photo-solid-20261202-c2';
export const MP5A3_PHOTO_SOURCE=Object.freeze({
  title:'HK MP5 noBG.png',
  image:'https://upload.wikimedia.org/wikipedia/commons/c/c0/HK_MP5_noBG.png',
  page:'https://commons.wikimedia.org/wiki/File:HK_MP5_noBG.png',
  author:'Dybdal / Mattes; derivative upload by Auge=mit',
  license:'CC BY-SA 3.0',
  licenseUrl:'https://creativecommons.org/licenses/by-sa/3.0/',
  sourceDimensions:[1250,550],
  note:'Transparent-background MP5A3 side photograph. Used as the visible source texture; the back face is mirrored as a separate UV set.'
});
export const MP5A3_PHOTO_DIMENSIONS=Object.freeze({
  collapsedLength:.535,
  extendedLength:.694,
  maxWidth:.050,
  referenceHeight:.260,
  units:'metres',
  source:'H&K Military/LE Catalog 2018; external published dimensions, not factory drawings'
});
const finite=Number.isFinite;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function depthAt(u,v){
  const g=(x,y,cx,cy,sx,sy)=>Math.exp(-.5*(((x-cx)/sx)**2+((y-cy)/sy)**2));
  // Variable thickness is constrained by the visible component layout and the published 50 mm maximum width.
  const zones=[
    [.050,g(u,v,.53,.45,.17,.12)],
    [.048,g(u,v,.82,.44,.105,.105)],
    [.034,g(u,v,.17,.44,.13,.11)],
    [.040,g(u,v,.40,.76,.075,.16)],
    [.030,g(u,v,.68,.75,.075,.17)],
    [.014,g(u,v,.95,.44,.055,.035)],
    [.023,g(u,v,.70,.18,.24,.055)]
  ];
  let depth=.010;
  for(const [d,w] of zones)depth=Math.max(depth,d*w);
  return clamp(depth,.009,.050);
}
export function buildMP5A3PhotoSolidGeometry(alpha,width,height,{maxWidth=320,threshold=72,worldWidth=MP5A3_PHOTO_DIMENSIONS.collapsedLength}={}){
  if(!(alpha instanceof Uint8Array||alpha instanceof Uint8ClampedArray)||!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||alpha.length!==width*height)throw new TypeError('Invalid photo alpha mask.');
  let minX=width,minY=height,maxX=0,maxY=0,sourcePixels=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(alpha[y*width+x]>=threshold){sourcePixels++;minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x+1);maxY=Math.max(maxY,y+1);}
  if(!sourcePixels)throw new TypeError('Source image has no opaque MP5 silhouette.');
  const cropW=maxX-minX,cropH=maxY-minY,cols=Math.min(maxWidth,cropW),rows=Math.max(1,Math.round(cols*cropH/cropW));
  const grid=new Uint8Array(cols*rows),depths=new Float32Array(cols*rows);
  let occupied=0;
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const sx=minX+Math.min(cropW-1,Math.floor((x+.5)*cropW/cols)),sy=minY+Math.min(cropH-1,Math.floor((y+.5)*cropH/rows));
    const i=y*cols+x;if(alpha[sy*width+sx]>=threshold){grid[i]=1;occupied++;depths[i]=depthAt((x+.5)/cols,(y+.5)/rows);}
  }
  if(occupied<100)throw new TypeError('Silhouette mask is unexpectedly small after resampling.');
  // Smooth depth values while keeping the original alpha silhouette unchanged.
  for(let pass=0;pass<3;pass++){
    const next=depths.slice();
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){const i=y*cols+x;if(!grid[i])continue;let sum=depths[i]*4,w=4;
      for(const [dx,dy,k] of [[-1,0,1],[1,0,1],[0,-1,1],[0,1,1]]){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=cols||yy>=rows)continue;const j=yy*cols+xx;if(!grid[j])continue;sum+=depths[j]*k;w+=k;}
      next[i]=sum/w;
    }depths.set(next);
  }
  const cornerDepth=new Float32Array((cols+1)*(rows+1)),cornerCount=new Uint8Array(cornerDepth.length);
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){const i=y*cols+x;if(!grid[i])continue;const d=depths[i];for(const [cx,cy] of [[x,y],[x+1,y],[x+1,y+1],[x,y+1]]){const j=cy*(cols+1)+cx;cornerDepth[j]+=d;cornerCount[j]++;}}
  for(let i=0;i<cornerDepth.length;i++)if(cornerCount[i])cornerDepth[i]/=cornerCount[i];
  const worldHeight=worldWidth*cropH/cropW,positions=[],uvs=[],front=[],back=[],sides=[],maps=[new Map(),new Map()];
  const vertex=(x,y,side)=>{
    const map=maps[side>0?0:1],key=x+','+y;if(map.has(key))return map.get(key);
    const d=cornerDepth[y*(cols+1)+x]||.010,id=positions.length/3;
    positions.push((x/cols-.5)*worldWidth,(.5-y/rows)*worldHeight,side*d/2);
    const u=x/cols;uvs.push(side>0?u:1-u,1-y/rows);map.set(key,id);return id;
  };
  const quad=(target,a,b,c,d)=>target.push(a,c,b,a,d,c);
  const quadReverse=(target,a,b,c,d)=>target.push(a,b,c,a,c,d);
  const solid=(x,y)=>x>=0&&y>=0&&x<cols&&y<rows&&grid[y*cols+x]===1;
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)if(solid(x,y)){
    const fa=vertex(x,y,1),fb=vertex(x+1,y,1),fc=vertex(x+1,y+1,1),fd=vertex(x,y+1,1);
    const ba=vertex(x,y,-1),bb=vertex(x+1,y,-1),bc=vertex(x+1,y+1,-1),bd=vertex(x,y+1,-1);
    quad(front,fa,fb,fc,fd);quadReverse(back,ba,bb,bc,bd);
    if(!solid(x,y-1))quadReverse(sides,fa,fb,bb,ba);
    if(!solid(x+1,y))quadReverse(sides,fb,fc,bc,bb);
    if(!solid(x,y+1))quadReverse(sides,fc,fd,bd,bc);
    if(!solid(x-1,y))quadReverse(sides,fd,fa,ba,bd);
  }
  const indices=[...front,...back,...sides],frontIndexCount=front.length,backIndexCount=back.length,sideIndexCount=sides.length;
  const edges=new Map();for(let i=0;i<indices.length;i+=3)for(const [a,b] of [[indices[i],indices[i+1]],[indices[i+1],indices[i+2]],[indices[i+2],indices[i]]]){const k=a<b?a+':'+b:b+':'+a;edges.set(k,(edges.get(k)||0)+1);}
  let boundaryEdges=0,nonManifoldEdges=0;for(const n of edges.values()){if(n===1)boundaryEdges++;else if(n!==2)nonManifoldEdges++;}
  return {positions,uvs,indices,frontIndexCount,backIndexCount,sideIndexCount,vertexCount:positions.length/3,triangleCount:indices.length/3,gridWidth:cols,gridHeight:rows,occupiedCells:occupied,sourcePixels,crop:{minX,minY,maxX,maxY,width:cropW,height:cropH},worldWidth,worldHeight,boundsAudit:{boundaryEdges,nonManifoldEdges,closed:boundaryEdges===0&&nonManifoldEdges===0},maxDepth:Math.max(...depths)};
}
export function createMP5A3PhotoSolid(B,scene,sourceCanvas){
  if(!B?.MeshBuilder||!scene||!sourceCanvas)throw new TypeError('Babylon scene and source canvas are required.');
  const ctx=sourceCanvas.getContext('2d',{willReadFrequently:true}),image=ctx.getImageData(0,0,sourceCanvas.width,sourceCanvas.height);
  const alpha=new Uint8Array(sourceCanvas.width*sourceCanvas.height);
  for(let i=0;i<alpha.length;i++)alpha[i]=image.data[i*4+3];
  const geometry=buildMP5A3PhotoSolidGeometry(alpha,sourceCanvas.width,sourceCanvas.height);
  const cropCanvas=document.createElement('canvas');cropCanvas.width=geometry.crop.width;cropCanvas.height=geometry.crop.height;
  cropCanvas.getContext('2d').drawImage(sourceCanvas,geometry.crop.minX,geometry.crop.minY,geometry.crop.width,geometry.crop.height,0,0,geometry.crop.width,geometry.crop.height);
  const backCanvas=document.createElement('canvas');backCanvas.width=cropCanvas.width;backCanvas.height=cropCanvas.height;
  const backCtx=backCanvas.getContext('2d');backCtx.translate(backCanvas.width,0);backCtx.scale(-1,1);backCtx.drawImage(cropCanvas,0,0);
  const makeTexture=(name,canvas)=>{const t=new B.DynamicTexture(name,{width:canvas.width,height:canvas.height},scene,false);t.hasAlpha=true;t.getContext().drawImage(canvas,0,0);t.update();return t;};
  const frontTexture=makeTexture('MP5A3 source photograph front',cropCanvas),backTexture=makeTexture('MP5A3 mirrored source photograph back',backCanvas);
  const frontMat=new B.PBRMaterial('MP5A3 photo surface front',scene);frontMat.albedoTexture=frontTexture;frontMat.useAlphaFromAlbedoTexture=true;frontMat.metallic=.08;frontMat.roughness=.72;frontMat.backFaceCulling=false;
  const backMat=new B.PBRMaterial('MP5A3 photo surface mirrored back',scene);backMat.albedoTexture=backTexture;backMat.useAlphaFromAlbedoTexture=true;backMat.metallic=.08;backMat.roughness=.72;backMat.backFaceCulling=false;
  const sideMat=new B.PBRMaterial('MP5A3 solid filled sidewalls',scene);sideMat.albedoColor=new B.Color3(.075,.085,.082);sideMat.metallic=.55;sideMat.roughness=.62;
  const mesh=new B.Mesh('MP5A3 photo-faithful variable-depth solid C2',scene),vd=new B.VertexData();
  vd.positions=geometry.positions;vd.indices=geometry.indices;vd.uvs=geometry.uvs;vd.normals=[];B.VertexData.ComputeNormals(vd.positions,vd.indices,vd.normals);vd.applyToMesh(mesh,true);
  const multi=new B.MultiMaterial('MP5A3 three-surface material',scene);multi.subMaterials=[frontMat,backMat,sideMat];mesh.material=multi;mesh.subMeshes=[];
  new B.SubMesh(0,0,geometry.vertexCount,0,geometry.frontIndexCount,mesh);
  new B.SubMesh(1,0,geometry.vertexCount,geometry.frontIndexCount,geometry.backIndexCount,mesh);
  new B.SubMesh(2,0,geometry.vertexCount,geometry.frontIndexCount+geometry.backIndexCount,geometry.sideIndexCount,mesh);
  mesh.metadata={worldForge:{candidateId:MP5A3_PHOTO_ID,source:MP5A3_PHOTO_SOURCE,method:'photo silhouette extrusion with mirrored faces and variable depth',photogrammetry:false,geometry:{vertices:geometry.vertexCount,triangles:geometry.triangleCount,closed:geometry.boundsAudit.closed,depthRangeMetres:[.009,geometry.maxDepth]},nonFunctional:true}};
  return {mesh,geometry,source:MP5A3_PHOTO_SOURCE};
}
