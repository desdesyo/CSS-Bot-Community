// Babylon scene integration for native connected-component Split / Join / Restore.
import {getBabylonTopologyMesh} from "./worldforge-topology-babylon-adapter.mjs";
import {splitTopologyComponents,joinTopologyMeshes} from "./worldforge-topology-components.mjs";

function createMesh(B,scene,topology,{name,parent=null,material=null,source=null}={}){
 const mesh=new B.Mesh(name,scene),positions=topology.positions.flat(),indices=[];
 for(const face of topology.faces)for(let i=1;i<face.length-1;i++)indices.push(face[0],face[i],face[i+1]);
 const normals=Array(positions.length).fill(0);B.VertexData.ComputeNormals(positions,indices,normals);
 const ranges=[0,1,2].map(axis=>{const values=topology.positions.map(p=>p[axis]);return {min:Math.min(...values),max:Math.max(...values)};});
 const spans=ranges.map((r,axis)=>({axis,span:r.max-r.min})).sort((a,b)=>a.span-b.span);
 const uvAxes=[spans[2].axis,spans[1].axis],uvs=[];
 for(const p of topology.positions)for(const axis of uvAxes){const range=ranges[axis];uvs.push((p[axis]-range.min)/(range.max-range.min||1));}
 const data=new B.VertexData();data.positions=positions;data.indices=indices;data.normals=normals;data.uvs=uvs;data.applyToMesh(mesh,true);
 mesh.parent=parent;mesh.material=material;mesh.isPickable=true;mesh.checkCollisions=!!source?.checkCollisions;mesh.receiveShadows=!!source?.receiveShadows;
 if(source){
  source.computeWorldMatrix?.(true);
  mesh.position.copyFrom(source.position);mesh.scaling.copyFrom(source.scaling);
  if(source.rotationQuaternion){mesh.rotationQuaternion=source.rotationQuaternion.clone();mesh.rotation.set(0,0,0);}else mesh.rotation.copyFrom(source.rotation);
 }
 mesh.metadata={...(topology.metadata||{}),worldForgeTopologyComponents:{schema:"solo.worldforge.topology-components/v1",operation:"created",sourceIds:[]}};
 mesh.refreshBoundingInfo?.(true);mesh.computeWorldMatrix?.(true);
 return mesh;
}
const sceneMeshes=scene=>scene.meshes||[];
const findMesh=(scene,id)=>sceneMeshes(scene).find(mesh=>mesh.uniqueId===id&&!mesh.isDisposed?.());
function assertSupportedSource(mesh){
 if(!mesh||mesh.isDisposed?.()||!mesh.isVerticesDataPresent?.("position")&& !mesh.metadata?.worldForgeTopology?.mesh)throw new TypeError("Split/Join requires an active editable mesh.");
 if(mesh.subMeshes?.length>1)throw new Error("Split/Join is blocked for multi-material meshes until material-region preservation is available.");
 if(mesh.morphTargetManager||mesh.skeleton||mesh.isAnInstance||mesh.hasThinInstances)throw new Error("Split/Join is blocked for skinned, morph-target, or instanced meshes.");
}

export function applyTopologyComponentsCommand(B,scene,targets,command){
 if(!B||!scene||!Array.isArray(targets)||!targets.length)throw new TypeError("An active Babylon scene and mesh selection are required.");
 if(command.op==="GEOMETRY.TOPOLOGY.SPLIT_COMPONENTS"){
  if(targets.length!==1)throw new Error("Split Components requires exactly one source mesh.");
  const source=targets[0];assertSupportedSource(source);
  const geometry=getBabylonTopologyMesh(source),parts=splitTopologyComponents(geometry);
  if(parts.length<2)throw new Error("Split found only one connected component; the source was not changed.");
  const created=parts.map((part,index)=>createMesh(B,scene,part,{name:part.name||source.name+".part-"+(index+1),parent:source.parent,material:source.material,source}));
  source.metadata={...(source.metadata||{}),worldForgeTopologyComponents:{schema:"solo.worldforge.topology-components/v1",operation:"split-source",childIds:created.map(mesh=>mesh.uniqueId),originalVisibility:source.isVisible!==false,originalEnabled:source.isEnabled?.()!==false}};
  source.setEnabled?.(false);source.isVisible=false;
  return {ok:true,command:command.op,source:source.name,components:created.map(mesh=>({name:mesh.name,uniqueId:mesh.uniqueId,vertices:mesh.getTotalVertices(),faces:parts[created.indexOf(mesh)].faces.length})),sourcePreserved:true};
 }
 if(command.op==="GEOMETRY.TOPOLOGY.JOIN"){
  if(targets.length<2)throw new Error("Join requires at least two selected meshes.");
  targets.forEach(assertSupportedSource);
  const material=targets[0].material;
  if(targets.some(mesh=>mesh.material!==material))throw new Error("Join blocked: selected meshes use different materials; material-region preservation is not available yet.");
  const geometries=targets.map(mesh=>{
   mesh.computeWorldMatrix?.(true);
   const geometry=getBabylonTopologyMesh(mesh),world=mesh.getWorldMatrix(),points=geometry.positions.map(p=>{
    const v=B.Vector3.TransformCoordinates(new B.Vector3(p[0],p[1],p[2]),world);return [v.x,v.y,v.z];
   });
   return {...geometry,positions:points};
  });
  const joined=joinTopologyMeshes(geometries,{id:"joined:"+targets.map(mesh=>mesh.uniqueId).join("-"),name:"Joined "+targets.map(mesh=>mesh.name).join(" + ")});
  const result=createMesh(B,scene,joined,{name:joined.name,material});
  result.metadata={...(result.metadata||{}),worldForgeTopologyComponents:{schema:"solo.worldforge.topology-components/v1",operation:"join-result",sources:targets.map(mesh=>({id:mesh.uniqueId,visible:mesh.isVisible!==false,enabled:mesh.isEnabled?.()!==false}))}};
  for(const source of targets){source.setEnabled?.(false);source.isVisible=false;}
  return {ok:true,command:command.op,result:result.name,uniqueId:result.uniqueId,sourceMeshes:targets.map(mesh=>mesh.name),vertices:result.getTotalVertices(),triangles:Math.floor(result.getTotalIndices()/3),sourcesPreserved:true};
 }
 if(command.op==="GEOMETRY.TOPOLOGY.RESTORE_COMPONENTS"){
  if(targets.length!==1)throw new Error("Restore Components requires exactly one split source or joined result.");
  const target=targets[0],record=target.metadata?.worldForgeTopologyComponents;
  if(!record)throw new Error("No Split/Join component snapshot is stored on this mesh.");
  if(record.operation==="split-source"){
   const children=(record.childIds||[]).map(id=>findMesh(scene,id)).filter(Boolean);
   for(const child of children)child.dispose(false,false);
   target.setEnabled?.(record.originalEnabled!==false);target.isVisible=record.originalVisibility!==false;
   const metadata={...(target.metadata||{})};delete metadata.worldForgeTopologyComponents;target.metadata=metadata;
   return {ok:true,command:command.op,restored:target.name,disposedComponents:children.length};
  }
  if(record.operation==="join-result"){
   const sourceRecords=record.sources||[],sources=sourceRecords.map(item=>findMesh(scene,item.id)).filter(Boolean);
   if(sources.length!==sourceRecords.length)throw new Error("Restore blocked: one or more original joined meshes are missing.");
   for(let index=0;index<sources.length;index++){sources[index].setEnabled?.(sourceRecords[index].enabled!==false);sources[index].isVisible=sourceRecords[index].visible!==false;}
   target.dispose(false,false);
   return {ok:true,command:command.op,restoredSources:sources.map(mesh=>mesh.name),disposedJoinedMesh:target.name};
  }
  throw new Error("Unsupported component snapshot type.");
 }
 throw new RangeError("Unsupported topology components command: "+command.op);
}
