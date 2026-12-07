import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {TEC9_MODEL_ID,TEC9_ENVELOPE_MM,TEC9_COMPONENTS,TEC9_SEMANTIC_COMPONENTS,auditTec9Manifest} from "./worldforge-tec9.mjs";

const source=readFileSync(new URL("./worldforge-tec9.mjs",import.meta.url),"utf8");
const html=readFileSync(new URL("./worldforge-reference.html",import.meta.url),"utf8");

test("Tec-9 is a versioned, visual-only game asset with a compact envelope",()=>{
 const report=auditTec9Manifest();
 assert.equal(TEC9_MODEL_ID,"solo-tec9-exterior-r1");
 assert.equal(report.visualOnly,true);
 assert.deepEqual(TEC9_ENVELOPE_MM,{length:330,height:190,width:34});
 assert.ok(TEC9_COMPONENTS.includes("rounded upper receiver shell"));
 assert.ok(TEC9_COMPONENTS.includes("curved magazine shell"));
});
test("Tec-9 uses authored swept shells, rounded hard-surface forms and PBR materials",()=>{
 assert.match(source,/const swept\s*=\s*\(/);
 assert.match(source,/const roundedBox\s*=\s*\(/);
 assert.match(source,/new B\.PBRMaterial/);
 assert.match(source,/DynamicTexture/);
 assert.match(source,/visualOnly:\s*true/);
 assert.doesNotMatch(source,/notFunctional:\s*false/);
});
test("WorldForge exposes one-click Tec-9 creation and GLB export",()=>{
 assert.match(html,/data-model="tec9"/);
 assert.match(html,/createTec9Model\(B,scene\)/);
 assert.match(html,/id="exportPen"/);
});

test("Tec-9 authored components expose stable semantic component identities",()=>{
 const magazine=TEC9_SEMANTIC_COMPONENTS.find(item=>item.id==="magazine");
 const receiver=TEC9_SEMANTIC_COMPONENTS.find(item=>item.id==="receiver");
 assert.equal(magazine.meshName,"Curved magazine shell");
 assert.ok(magazine.aliases.includes("магазин"));
 assert.ok(magazine.surfaces.includes("left"));
 assert.equal(receiver.role,"receiver-shell");
 assert.equal(TEC9_SEMANTIC_COMPONENTS.some(item=>item.id==="barrel"),false);
});
