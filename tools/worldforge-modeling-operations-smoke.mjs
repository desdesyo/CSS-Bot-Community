import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";

const base=process.env.SOLO_BASE_URL||"http://127.0.0.1:4173";
const output="artifacts/ui-audit";
await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true,args:["--no-sandbox","--enable-webgl","--ignore-gpu-blocklist"]});
const context=await browser.newContext({viewport:{width:960,height:720},deviceScaleFactor:1});
const page=await context.newPage(),pageErrors=[];
page.on("pageerror",error=>pageErrors.push(error.message));
try{
 await page.goto(base+"/engine/v2/worldforge-reference.html?view=picker&wfui=1.0&asset=cat-figurine",{waitUntil:"domcontentloaded",timeout:45000});
 await page.waitForFunction(()=>window.__WORLDFORGE_WORKSPACE__&&window.worldForgeCommandCenter?.execute,null,{timeout:45000});
 const report=await page.evaluate(async()=>{
  const workspace=window.__WORLDFORGE_WORKSPACE__,groupId="modeling-ops-smoke";
  const root=new window.BABYLON.TransformNode("WF_GROUP:"+groupId,workspace.scene);root.parent=workspace.ensureRoot();root.position.set(8,8,8);
  const positions=[-1,-1,-1,1,-1,-1,1,1,-1,-1,1,-1,-1,-1,1,1,-1,1,1,1,1,-1,1,1];
  const indices=[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,3,7,6,3,6,2,0,4,7,0,7,3,1,2,6,1,6,5];
  const bridgeIndices=indices.slice(0,12),openTubeIndices=indices.slice(12),editOps=await import(new URL("./worldforge-mfg-edit-ops.mjs?v=3-fill-holes",location.href).href),bridgeLoops=editOps.findBoundaryLoops(positions,bridgeIndices).loops,holeLoops=editOps.findBoundaryLoops(positions,openTubeIndices).loops;
  const duplicatedPositions=[];for(const id of indices)duplicatedPositions.push(...positions.slice(id*3,id*3+3));const duplicatedIndices=Array.from({length:indices.length},(_,id)=>id);
  const splitPositions=[...positions,...positions.map((value,index)=>value+(index%3===0?4:0))],splitIndices=[...indices,...indices.map(id=>id+8)];
  const cases=[
   {name:"voxel",source:"WF_TEMP_VOXEL_CUBE",command:{op:"GEOMETRY.REMESH",target:"WF_TEMP_VOXEL_CUBE",method:"voxel",resolution:12},expected:"WF_TEMP_VOXEL_CUBE · VOXEL-REMESH"},
   {name:"sdf",source:"WF_TEMP_SDF_CUBE",command:{op:"GEOMETRY.REMESH",target:"WF_TEMP_SDF_CUBE",method:"sdf",resolution:12},expected:"WF_TEMP_SDF_CUBE · SDF-REMESH"},
   {name:"qem",source:"WF_TEMP_QEM_CUBE",command:{op:"GEOMETRY.DECIMATE",target:"WF_TEMP_QEM_CUBE",targetRatio:.8,preserveBoundary:true,preserveHardEdges:false},expected:"WF_TEMP_QEM_CUBE · QEM-DECIMATE"},
   {name:"quad",source:"WF_TEMP_QUAD_CUBE",command:{op:"GEOMETRY.QUAD_REMESH",target:"WF_TEMP_QUAD_CUBE",maxQuads:240000},expected:"WF_TEMP_QUAD_CUBE · QUAD-REMESH"},
   {name:"boolean",source:"WF_TEMP_BOOLEAN_SOURCE",operand:"WF_TEMP_BOOLEAN_OPERAND",operandPositions:positions.map((value,index)=>value+(index%3===0?.5:0)),command:{op:"GEOMETRY.BOOLEAN",target:"WF_TEMP_BOOLEAN_SOURCE",operand:"WF_TEMP_BOOLEAN_OPERAND",operation:"difference"},expected:"WF_TEMP_BOOLEAN_SOURCE · BOOLEAN DIFFERENCE"},
   {name:"extrude",source:"WF_TEMP_EXTRUDE_CUBE",command:{op:"GEOMETRY.EXTRUDE_INSET",target:"WF_TEMP_EXTRUDE_CUBE",faceIndices:[2,3],distance:.5,inset:.05},expected:"WF_TEMP_EXTRUDE_CUBE · EXTRUDE/INSET"},
   {name:"bridge",source:"WF_TEMP_BRIDGE_CUBE",indices:bridgeIndices,command:{op:"GEOMETRY.BRIDGE_LOOPS",target:"WF_TEMP_BRIDGE_CUBE",loopA:bridgeLoops[0],loopB:bridgeLoops[1]},expected:"WF_TEMP_BRIDGE_CUBE · BRIDGE EDGE LOOPS"},
   {name:"weld",source:"WF_TEMP_WELD_CUBE",positions:duplicatedPositions,indices:duplicatedIndices,command:{op:"GEOMETRY.WELD_MERGE",target:"WF_TEMP_WELD_CUBE",tolerance:.0001,preserveUVSeams:true,preserveMaterialSeams:true,preserveBoundary:false},expected:"WF_TEMP_WELD_CUBE · WELD/MERGE"},
   {name:"fill",source:"WF_TEMP_FILL_CUBE",indices:openTubeIndices,command:{op:"GEOMETRY.FILL_HOLES",target:"WF_TEMP_FILL_CUBE",loops:holeLoops,planarityRatio:.15},expected:"WF_TEMP_FILL_CUBE · FILL HOLES"},
   {name:"split",source:"WF_TEMP_SPLIT_CUBES",positions:splitPositions,indices:splitIndices,command:{op:"GEOMETRY.SPLIT_COMPONENTS",target:"WF_TEMP_SPLIT_CUBES"},expectedMeshes:["WF_TEMP_SPLIT_CUBES · COMPONENT 1","WF_TEMP_SPLIT_CUBES · COMPONENT 2"]},
   {name:"join",source:"WF_TEMP_JOIN_A",operand:"WF_TEMP_JOIN_B",operandPositions:positions.map((value,index)=>value+(index%3===0?4:0)),command:{op:"GEOMETRY.JOIN_MESHES",targets:["WF_TEMP_JOIN_A","WF_TEMP_JOIN_B"]},expected:"JOINED · 2 MESHES"}
  ];
  const results=[];
  try{
   for(const item of cases){
    let source=null,operand=null;
    try{
     source=workspace.createMeshFromGeometry({name:item.source,positions:item.positions||positions,indices:item.indices||indices,groupId});
     if(item.operand)operand=workspace.createMeshFromGeometry({name:item.operand,positions:item.operandPositions||positions,indices,groupId});
     const result=await window.worldForgeCommandCenter.execute(item.command);
     const meshes=workspace.inspect().meshes,sourceState=meshes.find(mesh=>mesh.id===source.id),operandState=operand?meshes.find(mesh=>mesh.id===operand.id):null,expectedNames=item.expectedMeshes||[item.expected],outputStates=expectedNames.map(name=>meshes.find(mesh=>mesh.name===name));
     if(result.command!==item.command.op||!(result.triangles>0)||!sourceState||sourceState.visible!==false||(operand&&(!operandState||operandState.visible!==false))||outputStates.some(state=>!state||state.visible!==true))throw new Error(item.name+" acceptance incomplete: "+JSON.stringify({result,sourceState,operandState,outputStates}));
     if(item.name==="qem"&&!(result.collapsedEdges>0))throw new Error("QEM did not collapse edges: "+JSON.stringify(result));
     if(item.name==="quad"&&!(result.quadCount>0))throw new Error("Quad Remesh did not emit quads: "+JSON.stringify(result));
     if(item.name==="extrude"&&(result.selectedFaces!==2||result.boundaryEdges!==4))throw new Error("Extrude Inset selection mismatch: "+JSON.stringify(result));
     if(item.name==="bridge"&&(result.bridgedEdges!==4||result.loopVertexCount!==4))throw new Error("Bridge loop mismatch: "+JSON.stringify(result));
     if(item.name==="weld"&&(result.mergedVertices!==28||result.vertices!==8))throw new Error("Weld Merge did not weld duplicate vertices: "+JSON.stringify(result));
     if(item.name==="fill"&&(result.filledLoops!==2||result.addedFaces!==8||result.vertices!==10))throw new Error("Fill Holes did not cap both temporary boundaries: "+JSON.stringify(result));
     if(item.name==="split"&&(result.componentCount!==2||result.components.length!==2))throw new Error("Split Components did not separate the two temporary islands: "+JSON.stringify(result));
     if(item.name==="join"&&(result.sourceCount!==2||result.vertices!==16||result.triangles!==24))throw new Error("Join Meshes did not combine both temporary cubes: "+JSON.stringify(result));
     results.push({name:item.name,ok:true,command:result.command,operation:result.operation,vertices:result.vertices,triangles:result.triangles,quadCount:result.quadCount??null,collapsedEdges:result.collapsedEdges??null,bridgedEdges:result.bridgedEdges??null,mergedVertices:result.mergedVertices??null,filledLoops:result.filledLoops??null,addedFaces:result.addedFaces??null,sourcePreservedHidden:sourceState.visible===false,outputMeshes:expectedNames,separateOutputVisible:outputStates.every(state=>state.visible===true)});
    }finally{
     workspace.clearGeometryVariants();
     if(source)workspace.removeMesh(source.id);
     if(operand)workspace.removeMesh(operand.id);
    }
   }
   return {ok:true,sourceModel:"temporary test meshes only",operations:results};
  }finally{workspace.clearGeometryVariants();root.dispose(false,true);}
 });
 if(!report.ok||report.operations.length!==11)throw new Error("Modeling operations smoke incomplete: "+JSON.stringify(report));
 if(pageErrors.length)throw new Error("Browser page errors: "+pageErrors.join("; "));
 await writeFile(output+"/worldforge-modeling-operations-smoke.json",JSON.stringify({...report,pageErrors},null,2));
 console.log(JSON.stringify({...report,pageErrors},null,2));
}finally{await browser.close();}
