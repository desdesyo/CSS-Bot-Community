#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DIR = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, "artifacts", "error-intelligence");
const TIMEOUT_MS = 15000;
const args = process.argv.slice(2);
const command = args[0] || "help";

function readJson(file) { return JSON.parse(fs.readFileSync(path.join(DIR, file), "utf8")); }
function normalize(s) {
  return String(s).replace(/\x1b\[[0-9;]*m/g, "").replace(/\r/g, "")
    .replace(/https?:\/\/[^\s)]+/g, "<URL>")
    .replace(/\b\d{4}-\d\d-\d\d[T ][\d:.Z+-]+\b/g, "<TIME>")
    .replace(/\b[0-9a-f]{7,40}\b/gi, "<SHA>")
    .replace(/\b(?:[A-Z]:\\|\/)(?:[^\s:]+[\\/])+[^\s:]+/g, "<PATH>")
    .replace(/\s+/g, " ").trim().toLowerCase();
}
function fingerprint(s) {
  return crypto.createHash("sha256").update(normalize(s)).digest("hex").slice(0, 20);
}
function validate() {
  const sources = readJson("sources.json");
  const kb = readJson("known-errors.json");
  const errors = [];
  if (sources.schemaVersion !== 1 || !Array.isArray(sources.sources)) errors.push("Invalid source registry schema");
  if (kb.schemaVersion !== 1 || !Array.isArray(kb.records)) errors.push("Invalid known-error registry schema");
  const ids = new Set();
  for (const s of sources.sources || []) {
    if (!s.id || !s.name || !s.url || ids.has(s.id)) errors.push("Invalid/duplicate source: " + (s.id || "<missing>"));
    ids.add(s.id);
  }
  const caseIds = new Set();
  for (const r of kb.records || []) {
    if (!r.id || !r.title || !Array.isArray(r.signature) || !r.signature.length || !Array.isArray(r.sources)) errors.push("Malformed case: " + (r.id || "<missing>"));
    if (caseIds.has(r.id)) errors.push("Duplicate case ID: " + r.id);
    caseIds.add(r.id);
  }
  const result = { status: errors.length ? "failed" : "passed", sourceCount: sources.sources.length, caseCount: kb.records.length, errors };
  console.log(JSON.stringify(result, null, 2));
  return errors.length ? 1 : 0;
}
function diagnose(file) {
  if (!file || !fs.existsSync(path.resolve(file))) {
    console.error("Usage: diagnose <existing-log-file>");
    return 2;
  }
  const raw = fs.readFileSync(path.resolve(file), "utf8");
  const kb = readJson("known-errors.json");
  const matches = kb.records.map(r => {
    const hits = r.signature.filter(sig => raw.toLowerCase().includes(sig.toLowerCase()));
    return { record: r, hits };
  }).filter(x => x.hits.length).sort((a,b) => b.hits.length-a.hits.length);
  const actionable = matches.filter(x => x.record.status !== "insufficient-data");
  const report = {
    createdAt: new Date().toISOString(),
    input: path.basename(file),
    rawFingerprint: fingerprint(raw),
    status: actionable.length ? "matched-patterns-needs-verification" : "insufficient-data",
    matches: matches.map(x => ({ id:x.record.id, title:x.record.title, status:x.record.status, matchedSignatures:x.hits, rootCause:x.record.rootCause, safeNextSteps:x.record.safeNextSteps, doNotDo:x.record.doNotDo, sources:x.record.sources, validation:x.record.validation })),
    firstErrorLines: raw.split("\n").map((line,i)=>({line:i+1,text:line.trim()})).filter(x=>/error|failed|exception|fatal|denied|not found|cannot|unable|exit code/i.test(x.text)).slice(0,40),
    note: "Pattern matches are leads, not proof. Inspect the first actionable error and exact environment. Raw logs are not sent to external services."
  };
  console.log(JSON.stringify(report, null, 2));
  return 0;
}
function findPackageLocks(dir, found = [], depth = 0) {
  if (depth > 7) return found;
  let entries;
  try { entries = fs.readdirSync(dir, {withFileTypes:true}); } catch { return found; }
  for (const ent of entries) {
    if (ent.name === "node_modules" || ent.name === ".git" || ent.name === "vendor" || ent.name === "build") continue;
    const p = path.join(dir, ent.name);
    if (ent.isFile() && ent.name === "package-lock.json") found.push(p);
    else if (ent.isDirectory()) findPackageLocks(p, found, depth+1);
  }
  return found;
}
function packageEntries(lockPath) {
  const lock = JSON.parse(fs.readFileSync(lockPath,"utf8"));
  const out = [];
  if (lock.packages && typeof lock.packages === "object") {
    for (const [key, value] of Object.entries(lock.packages)) {
      if (!key || !value?.version) continue;
      const match = key.match(/(?:^|\/)node_modules\/(.+)$/);
      const name = match?.[1];
      if (!name || name.startsWith(".")) continue;
      out.push({name,version:String(value.version)});
    }
  } else if (lock.dependencies && typeof lock.dependencies === "object") {
    const walk = (deps) => { for (const [name,v] of Object.entries(deps)) { if(v?.version) out.push({name,version:String(v.version)}); if(v?.dependencies) walk(v.dependencies); } };
    walk(lock.dependencies);
  }
  return out;
}
async function fetchJson(url, init={}) {
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(),TIMEOUT_MS);
  try {
    const res = await fetch(url,{...init,signal:controller.signal,headers:{"accept":"application/json","user-agent":"SOLO-Error-Intelligence/0.1",...(init.headers||{})}});
    const body = await res.text();
    if (!res.ok) throw new Error("HTTP "+res.status+" from "+url+": "+body.slice(0,300));
    return JSON.parse(body);
  } finally { clearTimeout(timer); }
}
async function audit() {
  const locks = findPackageLocks(ROOT);
  const packages = [];
  const files = [];
  for (const f of locks) {
    const entries = packageEntries(f);
    files.push({path:path.relative(ROOT,f),packageCount:entries.length});
    packages.push(...entries);
  }
  const unique = new Map(packages.map(p=>[p.name+"@"+p.version,p]));
  const all = [...unique.values()];
  if (!all.length) {
    let probe;
    try {
      const data = await fetchJson("https://api.osv.dev/v1/query", {
        method:"POST",
        headers:{"content-type":"application/json"},
        body:JSON.stringify({package:{name:"lodash",ecosystem:"npm"},version:"4.17.21"})
      });
      probe={status:"live",source:"OSV.dev",probePackage:"lodash@4.17.21",returnedAdvisories:(data.vulns||[]).length};
    } catch(e) {
      probe={status:"blocked",error:String(e.message||e)};
    }
    const report={schemaVersion:1,createdAt:new Date().toISOString(),status:probe.status==="live"?"incomplete-no-lockfiles":"blocked",dependencyAudit:"not-performed-no-lockfiles",databaseConnectivityProbe:probe,lockFiles:files,uniquePackages:0,note:"The live database was contacted, but this repository has no supported lockfile. The probe is not a dependency audit and does not establish that project dependencies are vulnerability-free."};
    fs.mkdirSync(OUT,{recursive:true});
    fs.writeFileSync(path.join(OUT,"dependency-audit.json"),JSON.stringify(report,null,2)+"\\n");
    console.log(JSON.stringify(report,null,2));
    return probe.status==="live"?0:2;
  }
  let osv;
  try {
    const results = [];
    for (let i=0;i<all.length;i+=1000) {
      const batch=all.slice(i,i+1000);
      const data=await fetchJson("https://api.osv.dev/v1/querybatch",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({queries:batch.map(p=>({package:{name:p.name,ecosystem:"npm"},version:p.version}))})});
      if (!Array.isArray(data.results) || data.results.length!==batch.length) throw new Error("OSV returned an unexpected result count");
      results.push(...data.results.map((r,index)=>({package:batch[index],vulns:r.vulns||[]})));
    }
    osv={status:"live",queriedPackages:all.length,affectedPackages:results.filter(x=>x.vulns.length).length,findings:results.flatMap(x=>x.vulns.map(v=>({package:x.package.name,version:x.package.version,id:v.id,modified:v.modified,summary:v.summary||null,detailsUrl:v.references?.[0]?.url||null})))};
  } catch(e) {
    osv={status:"blocked",error:String(e.message||e)};
  }
  const report={schemaVersion:1,createdAt:new Date().toISOString(),status:osv.status==="live"?"completed":"blocked",source:{id:"osv",url:"https://osv.dev/",api:"https://api.osv.dev/v1/querybatch"},lockFiles:files,uniquePackages:all.length,osv};
  fs.mkdirSync(OUT,{recursive:true});
  fs.writeFileSync(path.join(OUT,"dependency-audit.json"),JSON.stringify(report,null,2)+"\n");
  console.log(JSON.stringify(report,null,2));
  return osv.status==="live"?0:2;
}
if (command==="validate") process.exitCode=validate();
else if (command==="diagnose") process.exitCode=diagnose(args[1]);
else if (command==="audit") process.exitCode=await audit();
else {
  console.log("SOLO Error Intelligence\n  validate\n  diagnose <log-file>\n  audit");
  process.exitCode=command==="help"?0:2;
}
