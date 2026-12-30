/**
 * Объединение неподвижных деталей с одним материалом в один вызов отрисовки.
 * Геометрия переносится без изменений; меняется только число мешей, которые рисует GPU.
 */
export const canBatch=B=>!!(B?.Matrix&&B?.VertexData&&B?.Mesh&&B?.VertexBuffer&&B?.Vector3&&B?.Quaternion);

/** Локальная матрица меша относительно предка (без участия камеры и остальной иерархии). */
function relativeMatrix(B,node,ancestor){
  let result=B.Matrix.Identity();
  for(let n=node;n&&n!==ancestor;n=n.parent){
    const rotation=n.rotationQuaternion||B.Quaternion.FromEulerAngles(n.rotation.x,n.rotation.y,n.rotation.z);
    result=result.multiply(B.Matrix.Compose(n.scaling,rotation,n.position));
  }
  return result;
}

export function batchKey(B,mesh){
  return[mesh.material.uniqueId,mesh.getVerticesDataKinds().slice().sort().join('+'),mesh.sideOrientation??'-',
    mesh.receiveShadows?1:0,mesh.renderingGroupId||0].join('|');
}

/** Один меш из parts в системе координат parent. Исходные меши не меняются. */
export function mergeParts(B,scene,name,parts,parent){
  const K=B.VertexBuffer,positions=[],normals=[],uvs=[],colors=[],indices=[],out=new B.Vector3();
  for(const part of parts){
    const matrix=relativeMatrix(B,part,parent),normalMatrix=B.Matrix.Transpose(B.Matrix.Invert(matrix));
    const p=part.getVerticesData(K.PositionKind,true,true),n=part.getVerticesData(K.NormalKind,true,true);
    const uv=part.getVerticesData(K.UVKind),c=part.getVerticesData(K.ColorKind),first=positions.length/3;
    for(let i=0;i<p.length;i+=3){
      B.Vector3.TransformCoordinatesFromFloatsToRef(p[i],p[i+1],p[i+2],matrix,out);positions.push(out.x,out.y,out.z);
      if(n){B.Vector3.TransformNormalFromFloatsToRef(n[i],n[i+1],n[i+2],normalMatrix,out);const l=out.length()||1;normals.push(out.x/l,out.y/l,out.z/l);}
    }
    if(uv)for(const v of uv)uvs.push(v);
    if(c)for(const v of c)colors.push(v);
    const index=part.getIndices(),mirrored=matrix.determinant()<0;
    for(let i=0;i<index.length;i+=3)indices.push(first+index[i],first+index[i+(mirrored?2:1)],first+index[i+(mirrored?1:2)]);
  }
  const source=parts[0],mesh=new B.Mesh(name,scene),data=new B.VertexData();
  data.positions=positions;data.indices=indices;
  if(normals.length)data.normals=normals;
  if(uvs.length)data.uvs=uvs;
  if(colors.length)data.colors=colors;
  data.applyToMesh(mesh);
  mesh.parent=parent;mesh.material=source.material;mesh.useVertexColors=source.useVertexColors;
  if(source.sideOrientation!==undefined&&source.sideOrientation!==null)mesh.sideOrientation=source.sideOrientation;
  mesh.receiveShadows=source.receiveShadows;mesh.renderingGroupId=source.renderingGroupId||0;
  mesh.isPickable=false;mesh.checkCollisions=false;
  return mesh;
}

export function groupBy(items,keyOf){
  const groups=new Map();
  for(const item of items){const key=keyOf(item);(groups.get(key)||groups.set(key,[]).get(key)).push(item);}
  return[...groups.values()];
}
