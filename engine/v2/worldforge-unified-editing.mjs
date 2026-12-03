// Shared surface sculpting for terrain and authored model geometry.
const finite = Number.isFinite;
export function collectEditableGeometry(root, scene) {
  if (!root) return [];
  if (root.getTotalVertices?.() > 0) return [root];
  const descendants = root.getChildMeshes?.(false) || [];
  return descendants.filter(m => m && m.getTotalVertices?.() > 0 && m.isVerticesDataPresent?.('position'));
}
export function applySurfaceBrush(B, meshes, point, { radius=2, strength=.35, mode='raise' }={}) {
  if (!Array.isArray(meshes) || !meshes.length || !point || ![point.x,point.y,point.z,radius,strength].every(finite) || radius<=0 || strength<0) throw new TypeError('Invalid sculpt brush input.');
  const snapshots=[]; let changedVertices=0;
  for (const mesh of meshes) {
    if (!mesh || mesh.isDisposed?.() || !mesh.isVerticesDataPresent?.(B.VertexBuffer.PositionKind)) continue;
    mesh.computeWorldMatrix(true);
    mesh.makeGeometryUnique?.();
    const positions=mesh.getVerticesData(B.VertexBuffer.PositionKind); if(!positions?.length) continue;
    const indices=mesh.getIndices()||[];
    const world=B.Vector3.TransformCoordinates;
    const inv=mesh.getWorldMatrix().clone(); inv.invert();
    const original=positions.slice(), updated=positions.slice();
    let neighbors=null;
    if(mode==='smooth'){
      neighbors=Array.from({length:positions.length/3},()=>[]);
      for(let i=0;i+2<indices.length;i+=3){const a=indices[i],b=indices[i+1],c=indices[i+2];neighbors[a].push(b,c);neighbors[b].push(a,c);neighbors[c].push(a,b)}
    }
    const worldVerts=new Array(positions.length/3);
    for(let i=0;i<worldVerts.length;i++)worldVerts[i]=world(new B.Vector3(positions[i*3],positions[i*3+1],positions[i*3+2]),mesh.getWorldMatrix());
    for(let i=0;i<worldVerts.length;i++){
      const v=worldVerts[i],dx=v.x-point.x,dy=v.y-point.y,dz=v.z-point.z,d=Math.hypot(dx,dy,dz);
      if(d>radius)continue;
      const t=1-d/radius,weight=t*t*(3-2*t); let targetY=v.y;
      if(mode==='raise')targetY+=strength*weight;
      else if(mode==='lower')targetY-=strength*weight;
      else if(mode==='flatten')targetY+=(point.y-v.y)*weight*Math.min(1,strength);
      else if(mode==='smooth'){
        const ns=neighbors[i];if(!ns?.length)continue;
        let avg=0;for(const n of ns)avg+=worldVerts[n].y;avg/=ns.length;
        targetY+=(avg-v.y)*weight*Math.min(1,strength);
      } else throw new TypeError('Unsupported sculpt mode: '+mode);
      const local=B.Vector3.TransformCoordinates(new B.Vector3(v.x,targetY,v.z),inv);
      updated[i*3]=local.x;updated[i*3+1]=local.y;updated[i*3+2]=local.z;changedVertices++;
    }
    if(updated.some((v,i)=>v!==original[i])){
      snapshots.push({mesh,positions:original});
      mesh.setVerticesData(B.VertexBuffer.PositionKind,updated,true,3);
      const normals=[];B.VertexData.ComputeNormals(updated,indices,normals);
      if(mesh.isVerticesDataPresent(B.VertexBuffer.NormalKind))mesh.setVerticesData(B.VertexBuffer.NormalKind,normals,true,3);
      mesh.refreshBoundingInfo(true);
    }
  }
  return {snapshots,changedVertices};
}
export function restoreSurfaceSnapshots(B,snapshots){
  for(const s of snapshots||[]){if(!s.mesh||s.mesh.isDisposed?.())continue;s.mesh.setVerticesData(B.VertexBuffer.PositionKind,s.positions,true,3);const normals=[];B.VertexData.ComputeNormals(s.positions,s.mesh.getIndices()||[],normals);if(s.mesh.isVerticesDataPresent(B.VertexBuffer.NormalKind))s.mesh.updateVerticesData(B.VertexBuffer.NormalKind,normals,true,false);s.mesh.refreshBoundingInfo(true)}
}

export function applyTerrainHeightBrush(B, mesh, point, {radius=6,strength=.35,direction=1}={}) {
  if(!mesh||!point||![point.x,point.y,point.z,radius,strength,direction].every(finite)||radius<=0||strength<0||![-1,1].includes(direction)) throw new TypeError('Invalid terrain brush input.');
  if(mesh.isDisposed?.()||!mesh.isVerticesDataPresent?.(B.VertexBuffer.PositionKind)) return {snapshots:[],changedVertices:0};
  mesh.computeWorldMatrix(true);mesh.makeGeometryUnique?.();
  const positions=mesh.getVerticesData(B.VertexBuffer.PositionKind);if(!positions?.length)return {snapshots:[],changedVertices:0};
  const original=positions.slice(),updated=positions.slice(),world=B.Vector3.TransformCoordinates,matrix=mesh.getWorldMatrix(),inv=matrix.clone();inv.invert();let changedVertices=0;
  for(let i=0;i<positions.length;i+=3){
    const v=world(new B.Vector3(positions[i],positions[i+1],positions[i+2]),matrix),dx=v.x-point.x,dz=v.z-point.z,d=Math.hypot(dx,dz);
    if(d>radius)continue;
    const t=1-d/radius,weight=t*t*(3-2*t),nextY=v.y+direction*strength*weight;
    const local=B.Vector3.TransformCoordinates(new B.Vector3(v.x,nextY,v.z),inv);
    updated[i]=local.x;updated[i+1]=local.y;updated[i+2]=local.z;changedVertices++;
  }
  if(!changedVertices||!updated.some((v,i)=>v!==original[i]))return {snapshots:[],changedVertices:0};
  mesh.setVerticesData(B.VertexBuffer.PositionKind,updated,true,3);
  const normals=[];B.VertexData.ComputeNormals(updated,mesh.getIndices()||[],normals);
  if(mesh.isVerticesDataPresent(B.VertexBuffer.NormalKind))mesh.setVerticesData(B.VertexBuffer.NormalKind,normals,true,3);
  mesh.refreshBoundingInfo(true);
  return {snapshots:[{mesh,positions:original}],changedVertices};
}
