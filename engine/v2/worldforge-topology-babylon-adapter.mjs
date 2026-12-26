import {validateTopologyMesh,extrudeTopologyRegion,insetTopologyFace,auditTopologyMesh} from "./worldforge-topology-operations.mjs";
const clone=value=>structuredClone(value);
const finite=Number.isFinite;
const weldKey=p=>p.map(v=>Math.round(v*1e8)).join(":");

export function topologyMeshFromBabylonMesh(mesh){
 if(!mesh||mesh.isDisposed?.()||!mesh.isVerticesDataPresent?.("position"))throw new TypeError("An active Babylon mesh with positions is required.");
 const raw=mesh.getVerticesData("position"),indices=mesh.getIndices?.();
 if(!raw?.length||raw.length%3)throw new Error("Mesh position buffer is invalid.");
 const sourceCount=raw.length/3,sourceIndices=indices?.length?Array.from(indices):Array.from({length:sourceCount},(_,i)=>i);
 if(sourceIndices.length%3)throw new Error("Topology adapter requires triangulated Babylon geometry.");
 const positions=[],faces=[],welded=new Map(),remap=[];
 for(let i=0;i<sourceCount;i++){
  const p=[Number(raw[i*3]),Number(raw[i*3+1]),Number(raw[i*3+2])];
  if(p.some(v=>!finite(v)))throw new Error("Mesh contains non-finite positions.");
  const key=weldKey(p);let id=welded.get(key);
  if(id===undefined){id=positions.length;welded.set(key,id);positions.push(p);}
  remap.push(id);
 }
 for(let i=0;i<sourceIndices.length;i+=3){
  const tri=sourceIndices.slice(i,i+3).map(index=>{
   if(!Number.isInteger(index)||index<0||index>=sourceCount)throw new Error("Mesh contains an invalid vertex index.");
   return remap[index];
  });
  if(new Set(tri).size===3)faces.push(tri);
 }
 const meshData={id:String(mesh.name||"mesh"),name:String(mesh.name||"Mesh"),positions,faces,revision:1,metadata:{source:"babylon",sourceUniqueId:mesh.uniqueId}};
 validateTopologyMesh(meshData);return meshData;
}
export function getBabylonTopologyMesh(mesh){
 const stored=mesh?.metadata?.worldForgeTopology?.mesh;
 if(stored){validateTopologyMesh(stored);return clone(stored);}
 return topologyMeshFromBabylonMesh(mesh);
}
export function commitTopologyMeshToBabylon(B,mesh,topologyMesh,{operation="topology-edit"}={}){
 validateTopologyMesh(topologyMesh);
 if(!mesh||mesh.isDisposed?.())throw new TypeError("Cannot commit topology to a disposed mesh.");
 if(mesh.subMeshes?.length>1)throw new Error("Topology editing is blocked for multi-material meshes until material-region preservation is available.");
 if(mesh.morphTargetManager||mesh.skeleton)throw new Error("Topology editing is blocked for skinned or morph-target meshes.");
 const positions=topologyMesh.positions.flat(),indices=[];
 for(const face of topologyMesh.faces)for(let i=1;i<face.length-1;i++)indices.push(face[0],face[i],face[i+1]);
 const normals=Array(positions.length).fill(0);B.VertexData.ComputeNormals(positions,indices,normals);
 const xs=topologyMesh.positions.map(p=>p[0]),ys=topologyMesh.positions.map(p=>p[1]),zs=topologyMesh.positions.map(p=>p[2]);
 const ranges=[xs,ys,zs].map(values=>({min:Math.min(...values),max:Math.max(...values)}));
 const axes=ranges.map((r,i)=>({i,span:r.max-r.min})).sort((a,b)=>a.span-b.span);
 const uvAxes=[axes[2].i,axes[1].i],uvs=[];
 for(const p of topologyMesh.positions)for(const axis of uvAxes){const r=ranges[axis];uvs.push((p[axis]-r.min)/(r.max-r.min||1));}
 const data=new B.VertexData();data.positions=positions;data.indices=indices;data.normals=normals;data.uvs=uvs;
 const prior=mesh.metadata?.worldForgeTopology;
 const snapshot=prior?.mesh?clone(prior.mesh):topologyMeshFromBabylonMesh(mesh);
 data.applyToMesh(mesh,true);
 mesh.metadata={...(mesh.metadata||{}),worldForgeTopology:{schema:"solo.worldforge.topology/v1",mesh:clone(topologyMesh),previous:prior?.previous||snapshot,operation}};
 mesh.refreshBoundingInfo?.(true);mesh.computeWorldMatrix?.(true);
 return {ok:true,operation,target:mesh.name,revision:topologyMesh.revision,topology:auditTopologyMesh(topologyMesh),triangles:indices.length/3,editableTopology:true,uvPolicy:"dominant-axis planar projection"};
}
export function applyTopologyCommand(B,mesh,command){
 const source=getBabylonTopologyMesh(mesh);let result;
 if(command.op==="GEOMETRY.TOPOLOGY.EXTRUDE")result=extrudeTopologyRegion(source,command.faces,command.distance);
 else if(command.op==="GEOMETRY.TOPOLOGY.INSET")result=insetTopologyFace(source,command.face,command.distance);
 else throw new RangeError("Unsupported topology operation: "+command.op);
 return commitTopologyMeshToBabylon(B,mesh,result,{operation:command.op});
}

export function restoreTopologySnapshot(B,mesh){
 const stored=mesh?.metadata?.worldForgeTopology;
 if(!stored?.previous)throw new Error("No retained pre-topology snapshot exists for this mesh.");
 const restored=clone(stored.previous);
 restored.revision=Math.max(1,Number(stored.mesh?.revision||1)+1);
 return commitTopologyMeshToBabylon(B,mesh,restored,{operation:"GEOMETRY.TOPOLOGY.RESTORE"});
}
