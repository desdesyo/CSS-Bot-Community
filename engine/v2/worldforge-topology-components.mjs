// WorldForge connected-component editing for real polygon meshes.
// Split separates disconnected shells; Join combines meshes without welding them.
import {validateTopologyMesh,auditTopologyMesh} from "./worldforge-topology-operations.mjs";

const clone=value=>structuredClone(value);

function disjointSet(size){
 const parent=Array.from({length:size},(_,i)=>i),rank=Array(size).fill(0);
 const find=value=>{let root=value;while(parent[root]!==root)root=parent[root];while(parent[value]!==value){const next=parent[value];parent[value]=root;value=next;}return root;};
 const unite=(a,b)=>{a=find(a);b=find(b);if(a===b)return;if(rank[a]<rank[b])[a,b]=[b,a];parent[b]=a;if(rank[a]===rank[b])rank[a]++;};
 return {find,unite};
}

/** Split a polygon mesh into face-connected shells. Faces sharing any vertex stay together. */
export function splitTopologyComponents(source){
 validateTopologyMesh(source);
 const faces=source.faces,sets=disjointSet(faces.length),owners=new Map();
 for(let faceIndex=0;faceIndex<faces.length;faceIndex++){
  for(const vertex of faces[faceIndex]){
   const prior=owners.get(vertex);
   if(prior===undefined)owners.set(vertex,faceIndex);else sets.unite(faceIndex,prior);
  }
 }
 const groups=new Map();
 for(let faceIndex=0;faceIndex<faces.length;faceIndex++){
  const root=sets.find(faceIndex),group=groups.get(root)||[];
  group.push(faceIndex);groups.set(root,group);
 }
 const components=[...groups.values()].map((faceIndices,index)=>{
  const vertexMap=new Map(),positions=[],componentFaces=[];
  for(const faceIndex of faceIndices){
   const mapped=faces[faceIndex].map(oldIndex=>{
    let next=vertexMap.get(oldIndex);
    if(next===undefined){next=positions.length;vertexMap.set(oldIndex,next);positions.push(source.positions[oldIndex].slice());}
    return next;
   });
   componentFaces.push(mapped);
  }
  const component={
   ...clone(source),id:String(source.id||source.name||"mesh")+":component:"+index,
   name:String(source.name||"Mesh")+"."+String(index+1).padStart(3,"0"),
   positions,faces:componentFaces,revision:(source.revision||0)+1,
   metadata:{...(clone(source.metadata||{})),lastTopologyOperation:"split-components",sourceFaceIndices:faceIndices.slice(),componentIndex:index}
  };
  const audit=auditTopologyMesh(component);
  if(audit.nonManifoldEdges||audit.windingErrors||audit.degenerateFaces)throw new Error("Split produced invalid component topology.");
  return component;
 });
 return components;
}

/** Join two or more meshes into one editable mesh; disconnected shells remain unwelded. */
export function joinTopologyMeshes(sources,{id="joined-mesh",name="Joined Mesh"}={}){
 if(!Array.isArray(sources)||sources.length<2)throw new TypeError("Join requires at least two polygon meshes.");
 sources.forEach(validateTopologyMesh);
 const positions=[],faces=[],sourceRanges=[];
 for(const source of sources){
  const vertexOffset=positions.length,faceOffset=faces.length;
  for(const point of source.positions)positions.push(point.slice());
  for(const face of source.faces)faces.push(face.map(index=>index+vertexOffset));
  sourceRanges.push({id:source.id??null,name:source.name??null,vertexStart:vertexOffset,vertexCount:source.positions.length,faceStart:faceOffset,faceCount:source.faces.length});
 }
 const joined={id,name,positions,faces,revision:1,metadata:{lastTopologyOperation:"join-meshes",joinedSources:sourceRanges}};
 const audit=auditTopologyMesh(joined);
 if(audit.nonManifoldEdges||audit.windingErrors||audit.degenerateFaces)throw new Error("Join produced invalid topology.");
 return joined;
}
