import test from "node:test";
import assert from "node:assert/strict";
import {createWorldForgeBackendRegistry,createWorldForgeExecutionTask,WORLDFORGE_CAPABILITIES} from "../../engine/v2/worldforge-execution-contract.mjs";

test("local editor remains independent when no optional provider is registered", async () => {
  const registry=createWorldForgeBackendRegistry();
  const task=createWorldForgeExecutionTask({id:"local-task-01",intent:"local edit",payload:{operation:"inspect"},requiredCapabilities:[]});
  await assert.rejects(()=>registry.resolve(task),/No available backend satisfies/);
  assert.deepEqual(registry.list(),[]);
});

test("provider is selected only when every requested capability is supported", async () => {
  const registry=createWorldForgeBackendRegistry();
  registry.register({id:"native-test",version:"1.0.0",capabilities:[WORLDFORGE_CAPABILITIES.MESH_CREATE],execute:async()=>({ok:true,assetId:"asset-1"})});
  const task=createWorldForgeExecutionTask({id:"mesh-task-01",intent:"create mesh",payload:{mesh:{}},requiredCapabilities:[WORLDFORGE_CAPABILITIES.MESH_CREATE]});
  const result=await registry.execute(task);
  assert.equal(result.backend.id,"native-test");
  assert.equal(result.assetId,"asset-1");
  const demanding=createWorldForgeExecutionTask({id:"mesh-task-02",intent:"retopology",payload:{},requiredCapabilities:[WORLDFORGE_CAPABILITIES.MESH_CREATE,WORLDFORGE_CAPABILITIES.RETOPOLOGY]});
  await assert.rejects(()=>registry.resolve(demanding),/No available backend satisfies/);
});

test("pinned unavailable backend does not silently fall back", async () => {
  const registry=createWorldForgeBackendRegistry();
  registry.register({id:"provider-a",version:"1",capabilities:["geometry.mesh.create"],execute:async()=>({ok:true})});
  const task=createWorldForgeExecutionTask({id:"pinned-task",intent:"create",payload:{},requiredCapabilities:["geometry.mesh.create"],preferredBackend:"provider-b"});
  await assert.rejects(()=>registry.resolve(task),/No available backend satisfies/);
});
