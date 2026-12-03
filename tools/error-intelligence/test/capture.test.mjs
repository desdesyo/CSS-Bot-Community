import test from "node:test";
import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
import {redact,normalize,fingerprint,extractErrorLines,uniqueErrorLines} from "../capture.mjs";
test("secret values are redacted",()=>{const x=redact("token=ghp_abcdefghijklmnopqrstuvwxyz0123456789 secret=hunter2");assert.doesNotMatch(x,/ghp_abcdefghijklmnopqrstuvwxyz|hunter2/);});
test("timestamps and SHA noise normalize",()=>{assert.equal(normalize("ERROR 2026-11-30T12:30:00Z abcdef1234567"),normalize("error 2026-12-01T12:30:00Z 1234567890abcde"));});
test("fingerprints are stable",()=>{assert.equal(fingerprint("Error: cannot find module x"),fingerprint("error: cannot find module x"));});
test("generic exit summary is not a diagnosis",()=>{assert.equal(extractErrorLines("Process completed with exit code 1\nError: package export not found").length,1);});
test("deprecation warnings are not errors",()=>{assert.equal(extractErrorLines("Warning: deprecated API\nDeprecationWarning: use another method").length,0);});

test("distinct actionable errors in one log are retained without duplicates",()=>{const lines=extractErrorLines("Error: missing module A\nError: missing module A\nError: missing config B");assert.equal(uniqueErrorLines(lines).length,2);});

test("URL query parameters are redacted before storing or searching logs",()=>{const x=redact("failed https://example.test/callback?token=secret123&state=private");assert.doesNotMatch(x,/secret123|private/);assert.match(x,/REDACTED_QUERY/);});

test("known Bash find-expression failure has a verified reusable fix",async()=>{const db=JSON.parse(await readFile(new URL("../known-errors.json",import.meta.url),"utf8"));const item=db.records.find(x=>x.id==="CI-BASH-FIND-EXPR-001");assert.ok(item);assert.equal(item.status,"verified-fixed");assert.match(item.rootCause,/two literal backslashes/);});


test("camera report stays available on touch while coordinate export stays compact",async()=>{
 const css=await readFile(new URL("../../../engine/v2/hud-v3.css",import.meta.url),"utf8");
 assert.match(css,/@media\s*\(pointer:\s*coarse\)\s*\{[^}]*#cameraPlacementPanel\s+#cameraExport\{display:none!important\}[^}]*#cameraPlacementPanel\s+#cameraReport\{display:block!important;grid-column:1\/-1\}/s);
 assert.doesNotMatch(css,/#cameraPlacementPanel\s+#cameraReport\s*\{[^}]*display:none!important/);
});
test("manual screenshot uploader has a persistent HUD button and opens the existing upload panel",async()=>{
 const html=await readFile(new URL("../../../engine/v2/index.html",import.meta.url),"utf8");
 const js=await readFile(new URL("../../../engine/v2/engine.js",import.meta.url),"utf8");
 const css=await readFile(new URL("../../../engine/v2/hud-v3.css",import.meta.url),"utf8");
 assert.match(html,/<button id="hudScreensQuick"[^>]*>СКРИН<\/button>/);
 assert.match(js,/\$\('hudScreensQuick'\)\?\.addEventListener\('click',openManualScreensPanel\)/);
 assert.match(css,/#hudScreensQuick\{[^}]*position:fixed!important/s);
});

test("SOLO GA wrong-scene regression has a strict release gate",async()=>{const db=JSON.parse(await readFile(new URL("../known-errors.json",import.meta.url),"utf8"));const item=db.records.find(x=>x.id==="WEB-SOLO-GA-WRONG-SCENE-001");assert.ok(item);assert.equal(item.status,"verified-fixed");assert.match(item.validation,/desktop and mobile/);});

test("SOLO GA portrait camera framing regression is verified on desktop and mobile",async()=>{const db=JSON.parse(await readFile(new URL("../known-errors.json",import.meta.url),"utf8"));const item=db.records.find(x=>x.id==="WEB-SOLO-GA-PORTRAIT-FRAME-001");assert.ok(item);assert.equal(item.status,"verified-fixed");assert.match(item.verification,/390x844/);});
