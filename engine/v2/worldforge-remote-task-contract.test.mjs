import test from "node:test";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {validateWorldForgeRemoteTask,WORLDFORGE_REMOTE_TASK_SCHEMA} from "./worldforge-remote-task-contract.mjs";

test("remote task contract normalizes a natural-language production request",()=>{
 const task=validateWorldForgeRemoteTask({schema:WORLDFORGE_REMOTE_TASK_SCHEMA,id:"revolver-visual",prompt:"Create a realistic non-functional revolver prop",referenceCount:0});
 assert.equal(task.mode,"production-agent");
 assert.equal(task.export.glb,true);
 assert.equal(task.export.screenshot,true);
 assert.equal(task.export.views,true);
 assert.equal(task.sessionMode,"continue");
});
test("remote task contract accepts a bounded sequence of workspace commands",()=>{
 const task=validateWorldForgeRemoteTask({schema:WORLDFORGE_REMOTE_TASK_SCHEMA,id:"inspect-01",commands:[{op:"inspect"},{op:"set_camera",args:{fit:true}}]});
 assert.equal(task.mode,"commands");
 assert.equal(task.commands.length,2);
 assert.equal(task.sessionMode,"continue");
});
test("remote task contract rejects mismatched ids, unknown modes and malformed commands",()=>{
 const base={schema:WORLDFORGE_REMOTE_TASK_SCHEMA,id:"task-01",commands:[{op:"inspect"}]};
 assert.throws(()=>validateWorldForgeRemoteTask(base,{expectedId:"task-02"}),/does not match/);
 assert.throws(()=>validateWorldForgeRemoteTask({...base,mode:"shell"}),/mode/);
 assert.throws(()=>validateWorldForgeRemoteTask({...base,sessionMode:"reuse-everything"}),/sessionMode/);
 assert.throws(()=>validateWorldForgeRemoteTask({schema:WORLDFORGE_REMOTE_TASK_SCHEMA,id:"empty-commands",mode:"commands",commands:[]}),/requires at least one command/);
 assert.throws(()=>validateWorldForgeRemoteTask({...base,commands:[{op:"Inspect"}]}),/Invalid remote command/);
 assert.throws(()=>validateWorldForgeRemoteTask({...base,commands:Array(65).fill({op:"inspect"})}),/64/);
});
test("remote task contract refuses empty work and unsafe payload shapes",()=>{
 assert.throws(()=>validateWorldForgeRemoteTask({schema:WORLDFORGE_REMOTE_TASK_SCHEMA,id:"empty-01"}),/prompt or at least one command/);
 assert.throws(()=>validateWorldForgeRemoteTask({schema:WORLDFORGE_REMOTE_TASK_SCHEMA,id:"bad-01",prompt:42}),/prompt/);
 assert.throws(()=>validateWorldForgeRemoteTask({schema:WORLDFORGE_REMOTE_TASK_SCHEMA,id:"bad-02",commands:[{op:"inspect",args:[]}]}),/args must be an object/);
});

test("remote browser runner is valid Node.js module syntax",()=>{
 const runner=fileURLToPath(new URL("../../scripts/worldforge-remote-browser-runner.mjs",import.meta.url));
 assert.doesNotThrow(()=>execFileSync(process.execPath,["--check",runner],{stdio:"pipe"}));
});
