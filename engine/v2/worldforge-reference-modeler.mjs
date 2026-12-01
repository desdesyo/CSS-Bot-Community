// WorldForge reference-guided geometry authoring.
// All render geometry is generated locally from traced reference contours;
// no third-party mesh is downloaded or embedded.
const finite = Number.isFinite;
const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));

export function resampleCatmullRom(points, segmentsPerSpan=6) {
  if (!Array.isArray(points) || points.length < 2) throw new TypeError('A curve needs at least two points.');
  const steps=Math.max(1,Math.min(32,Math.floor(segmentsPerSpan)));
  const out=[];
  const at=(i)=>points[clamp(i,0,points.length-1)];
  for(let i=0;i<points.length-1;i++){
    const p0=at(i-1),p1=at(i),p2=at(i+1),p3=at(i+2);
    for(let j=0;j<steps;j++){
      const t=j/steps,t2=t*t,t3=t2*t;
      const sample={};
      for(const k of ['x','y','z']){
        const a=p1[k]??0,b=p2[k]??0,c=p0[k]??0,d=p3[k]??0;
        sample[k]=.5*((2*a)+(-c+b)*t+(2*c-5*a+4*b-d)*t2+(-c+3*a-3*b+d)*t3);
      }
      out.push(sample);
    }
  }
  out.push({...points[points.length-1]});
  return out;
}

export function buildSweepGeometry({points,radius=.04,radialSegments=8,curveSegments=6,maxTriangles=12000}){
  if(!Array.isArray(points)||points.length<2||!points.every(p=>p&&[p.x,p.y,p.z??0].every(finite)))throw new TypeError('Sweep points must contain finite coordinates.');
  if(!finite(radius)||radius<=0)throw new RangeError('Sweep radius must be positive.');
  const sides=Math.max(3,Math.min(16,Math.floor(radialSegments)));
  const path=resampleCatmullRom(points,curveSegments);
  const maxRings=Math.max(2,Math.floor(maxTriangles/(sides*2))+1);
  const stride=Math.max(1,Math.ceil((path.length-1)/(maxRings-1)));
  const sampled=path.filter((_,i)=>i%stride===0);
  if(sampled[sampled.length-1]!==path[path.length-1])sampled.push(path[path.length-1]);
  const positions=[],normals=[],uvs=[],indices=[];
  for(let i=0;i<sampled.length;i++){
    const p=sampled[i],prev=sampled[Math.max(0,i-1)],next=sampled[Math.min(sampled.length-1,i+1)];
    let tx=next.x-prev.x,ty=next.y-prev.y,tz=(next.z??0)-(prev.z??0);
    const tl=Math.hypot(tx,ty,tz)||1;tx/=tl;ty/=tl;tz/=tl;
    let ax=0,ay=0,az=1;
    if(Math.abs(tz)>.92){ax=0;ay=1;az=0}
    let nx=ty*az-tz*ay,ny=tz*ax-tx*az,nz=tx*ay-ty*ax;
    const nl=Math.hypot(nx,ny,nz)||1;nx/=nl;ny/=nl;nz/=nl;
    const bx=ty*nz-tz*ny,by=tz*nx-tx*nz,bz=tx*ny-ty*nx;
    for(let j=0;j<sides;j++){
      const a=j/sides*Math.PI*2,c=Math.cos(a),s=Math.sin(a);
      const ox=nx*c+bx*s,oy=ny*c+by*s,oz=nz*c+bz*s;
      positions.push(p.x+ox*radius,p.y+oy*radius,(p.z??0)+oz*radius);
      normals.push(ox,oy,oz);uvs.push(j/sides,i/Math.max(1,sampled.length-1));
      if(i<sampled.length-1){const q=i*sides+j,r=i*sides+(j+1)%sides;indices.push(q,q+sides,r,r,q+sides,r+sides)}
    }
  }
  return {positions,normals,uvs,indices,vertexCount:positions.length/3,triangleCount:indices.length/3};
}

function cross2(a,b,c){return (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)}
function pointInTriangle(p,a,b,c){
  const d1=cross2(p,a,b),d2=cross2(p,b,c),d3=cross2(p,c,a);
  return !(d1<0||d2<0||d3<0)&&!(d1>0||d2>0||d3>0);
}
export function buildExtrudedPolygonGeometry({points,depth=.12,maxTriangles=12000}){
  if(!Array.isArray(points)||points.length<3||!points.every(p=>p&&finite(p.x)&&finite(p.y)))throw new TypeError('An outline needs at least three finite 2D points.');
  if(!finite(depth)||depth<=0)throw new RangeError('Extrusion depth must be positive.');
  let poly=points.map(p=>({x:p.x,y:p.y}));
  if(Math.hypot(poly[0].x-poly.at(-1).x,poly[0].y-poly.at(-1).y)<1e-7)poly.pop();
  if(poly.length<3)throw new TypeError('Outline is degenerate.');
  const area=poly.reduce((s,p,i)=>s+p.x*poly[(i+1)%poly.length].y-poly[(i+1)%poly.length].x*p.y,0);
  if(Math.abs(area)<1e-8)throw new TypeError('Outline area is zero.');
  if(area<0)poly.reverse();
  const remaining=poly.map((_,i)=>i),faces=[];
  let guard=poly.length*poly.length;
  while(remaining.length>3&&guard-->0){
    let clipped=false;
    for(let k=0;k<remaining.length;k++){
      const ia=remaining[(k+remaining.length-1)%remaining.length],ib=remaining[k],ic=remaining[(k+1)%remaining.length];
      const a=poly[ia],b=poly[ib],c=poly[ic];
      if(cross2(a,b,c)<=1e-9)continue;
      if(remaining.some(id=>id!==ia&&id!==ib&&id!==ic&&pointInTriangle(poly[id],a,b,c)))continue;
      faces.push([ia,ib,ic]);remaining.splice(k,1);clipped=true;break;
    }
    if(!clipped)throw new TypeError('Outline must be a simple non-self-intersecting polygon.');
  }
  if(remaining.length===3)faces.push(remaining);
  const n=poly.length,positions=[],uvs=[],indices=[];
  for(const z of [-depth/2,depth/2])for(const p of poly){positions.push(p.x,p.y,z);uvs.push(p.x,p.y)}
  for(const [a,b,c] of faces){indices.push(a,c,b,a+n,b+n,c+n)}
  for(let i=0;i<n;i++){const j=(i+1)%n;indices.push(i,j,i+n,j,j+n,i+n)}
  if(indices.length/3>maxTriangles)throw new RangeError('Geometry exceeds triangle budget.');
  return {positions,uvs,indices,vertexCount:positions.length/3,triangleCount:indices.length/3,outline:poly};
}
export function createSweepMesh(BABYLON,scene,options){
  const data=buildSweepGeometry(options),mesh=new BABYLON.Mesh(options.name||'Reference sweep',scene),vd=new BABYLON.VertexData();
  vd.positions=data.positions;vd.indices=data.indices;vd.normals=data.normals;vd.uvs=data.uvs;vd.applyToMesh(mesh,true);
  mesh.metadata={worldForge:{kind:'reference-sweep',vertexCount:data.vertexCount,triangleCount:data.triangleCount}};
  return {mesh,geometry:data};
}
export function createExtrudedPolygonMesh(BABYLON,scene,options){
  const data=buildExtrudedPolygonGeometry(options),mesh=new BABYLON.Mesh(options.name||'Reference extrusion',scene),vd=new BABYLON.VertexData();
  vd.positions=data.positions;vd.indices=data.indices;vd.uvs=data.uvs;vd.normals=[];
  BABYLON.VertexData.ComputeNormals(vd.positions,vd.indices,vd.normals);vd.applyToMesh(mesh,true);
  mesh.metadata={worldForge:{kind:'reference-extrusion',vertexCount:data.vertexCount,triangleCount:data.triangleCount}};
  return {mesh,geometry:data};
}
