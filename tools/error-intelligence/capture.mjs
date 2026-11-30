#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {pathToFileURL} from "node:url";
const BASE=path.join(process.cwd(),"tools/error-intelligence");
const KB=path.join(BASE,"known-errors.json"), INCIDENTS=path.join(BASE,"incidents.jsonl"), RESEARCH=path.join(BASE,"research");
export const redact=s=>String(s).replace(/(authorization:\s*(?:bearer|basic)\s+)[^\s]+/gi,"$1[REDACTED]").replace(/((?:token|password|secret|api[_-]?key)\s*[=:]\s*)[^\s,;]+/gi,"$1[REDACTED]").replace(/\bgh[pousr]_[A-Za-z0-9_]{20,}\b/g,"[REDACTED_GITHUB_TOKEN]").replace(/\bAKIA[0-9A-Z]{16}\b/g,"[REDACTED_AWS_KEY]").replace(/(https?:\/\/[^?\s]+)\?[^\s)]+/g,"$1?[REDACTED_QUERY]").replace(/\x1b\[[0-9;]*m/g,"").replace(/\b\d{4}-\d\d-\d\d[T ][\d:.Z+-]+\b/g,"<TIME>").replace(/\b[0-9a-f]{7,40}\b/gi,"<SHA>");
export const normalize=s=>redact(s).replace(/https?:\/\/[^\s)]+/g,"<URL>").replace(/\s+/g," ").trim().toLowerCase();
export const fingerprint=s=>crypto.createHash("sha256").update(normalize(s)).digest("hex").slice(0,24);
export const uniqueErrorLines=lines=>[...new Map(lines.map(line=>[fingerprint(line.text),line])).values()];
export const extractErrorLines=raw=>redact(raw).split(/\r?\n/).map((text,i)=>({line:i+1,text:text.trim()})).filter(x=>x.text&&/\b(error|fatal|exception|traceback|failed|failure|denied|not found|cannot|could not|unable to|blocked|timed out|timeout|exceeded the maximum execution time|ENOENT|EACCES|EPERM|ECONNRESET|ECONNREFUSED|ETIMEDOUT|ERR_[A-Z_]+|TS\d{4}|C\d{4}|LNK\d{4})\b/i.test(x.text)&&!/warning:|deprecated|process completed with exit code 1/i.test(x.text)).slice(0,25);
const read=()=>JSON.parse(fs.readFileSync(KB,"utf8"));
const walk=(dir,out=[])=>{for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())walk(p,out);else if(/\.(log|txt|out)$/i.test(e.name))out.push(p);}return out;};
async function fetchJson(url,headers={}){const c=new AbortController(),t=setTimeout(()=>c.abort(),12000);try{const r=await fetch(url,{headers:{"accept":"application/vnd.github+json","user-agent":"SOLO-Error-Intelligence/1.0",...headers},signal:c.signal});if(!r.ok)throw Error("HTTP "+r.status);return await r.json();}finally{clearTimeout(t);}}
async function research(q,token){const github={status:"not-queried"},stackOverflow={status:"not-queried"};try{const d=await fetchJson("https://api.github.com/search/issues?q="+encodeURIComponent('"'+q.slice(0,150)+'"')+"&per_page=5",token?{authorization:"Bearer "+token}:{});Object.assign(github,{status:"live",total_count:d.total_count||0,items:(d.items||[]).map(x=>({title:x.title,url:x.html_url,state:x.state,updated_at:x.updated_at}))});}catch(e){Object.assign(github,{status:"blocked",error:String(e.message||e)});}try{const d=await fetchJson("https://api.stackexchange.com/2.3/search/advanced?site=stackoverflow&pagesize=5&order=desc&sort=relevance&q="+encodeURIComponent(q.slice(0,150)));Object.assign(stackOverflow,{status:"live",items:(d.items||[]).map(x=>({title:x.title,url:x.link,score:x.score,is_answered:x.is_answered,accepted_answer_id:x.accepted_answer_id,last_activity_date:x.last_activity_date?new Date(x.last_activity_date*1000).toISOString():null}))});}catch(e){Object.assign(stackOverflow,{status:"blocked",error:String(e.message||e)});}return{queriedAt:new Date().toISOString(),query:q,github,stackOverflow};}
async function main(){
 const [cmd,arg]=process.argv.slice(2);
 if(cmd==="capture"){
  if(!arg||!fs.existsSync(arg))throw Error("Usage: capture <log-directory>");
  const kb=read(),files=walk(arg),events=[],ctx={repository:process.env.GITHUB_REPOSITORY||null,runId:process.env.RUN_ID||null,runUrl:process.env.RUN_URL||null,headSha:process.env.HEAD_SHA||null,headBranch:process.env.HEAD_BRANCH||null,workflow:process.env.WORKFLOW_NAME||null,conclusion:process.env.RUN_CONCLUSION||"unknown"};
  for(const f of files){
   const raw=fs.readFileSync(f,"utf8").slice(0,5*1024*1024);
   const lines=extractErrorLines(raw);
   const candidates=uniqueErrorLines(lines).slice(0,10);
   for(const primary of candidates){
    const fp=fingerprint(primary.text),now=new Date().toISOString();
    let rec=kb.records.find(r=>(r.signature||[]).some(s=>normalize(primary.text).includes(normalize(s))||normalize(s).includes(normalize(primary.text))));
    const known=!!rec;
    if(!rec){
     rec={id:"ERR-"+fp,category:"unclassified",fingerprint:fp,title:primary.text.slice(0,180),signature:[primary.text.slice(0,300)],severity:"unknown",status:"new-needs-research",rootCause:null,diagnosis:"Captured from a failed workflow; root cause not established.",safeNextSteps:["Inspect full failed step and surrounding logs","Search project history and external sources","Create a minimal reproduction","Verify any proposed change with a targeted regression test"],doNotDo:["Do not apply unverified internet fixes","Do not suppress the failing check"],sources:[],occurrences:0,attempts:0,successfulResolutions:0,createdAt:now};
     kb.records.push(rec);
    }
    const regression=known&&rec.status==="verified-fixed";if(regression){rec.status="regression";rec.regressions=(rec.regressions||0)+1;}rec.occurrences=(rec.occurrences||0)+1;rec.attempts=(rec.attempts||0)+1;rec.attemptHistory=rec.attemptHistory||[];rec.attemptHistory.push({at:now,incidentId:"INC-"+fp,runId:ctx.runId,commit:ctx.headSha,workflow:ctx.workflow,conclusion:ctx.conclusion});rec.updatedAt=now;rec.lastIncidentId="INC-"+fp;
    events.push({id:"INC-"+fp,createdAt:now,fingerprint:fp,errorText:primary.text.slice(0,500),errorLine:primary.line,relatedErrorLines:lines.slice(0,10),logFile:path.basename(f),context:{...ctx,runnerOS:raw.match(/Operating System\s+([^\n]+)/i)?.[1]?.trim()||null,nodeVersion:raw.match(/node:\s*v([^\s]+)/i)?.[1]||null,npmVersion:raw.match(/npm:\s*([^\s]+)/i)?.[1]||null},matchedRecordId:rec.id,wasPreviouslyKnown:known,needsResearch:!known||regression,verification:"not-tested"});
   }
  }
  fs.mkdirSync(RESEARCH,{recursive:true});const old=fs.existsSync(INCIDENTS)?fs.readFileSync(INCIDENTS,"utf8").split(/\r?\n/).filter(Boolean).map(JSON.parse):[],seen=new Set(old.map(x=>x.id+"|"+(x.context?.runId||"")));const fresh=events.filter(x=>{const key=x.id+"|"+(x.context?.runId||"");if(seen.has(key))return false;seen.add(key);return true;});fs.appendFileSync(INCIDENTS,fresh.map(JSON.stringify).join("\n")+(fresh.length?"\n":""));fs.writeFileSync(KB,JSON.stringify(kb,null,2)+"\n");const results=[];for(const e of fresh.filter(x=>x.needsResearch)){const r=await research(e.errorText,process.env.GITHUB_TOKEN);fs.writeFileSync(path.join(RESEARCH,e.id+".json"),JSON.stringify({incidentId:e.id,recordId:e.matchedRecordId,...r},null,2)+"\n");const record=kb.records.find(x=>x.id===e.matchedRecordId);const links=[...(r.github.items||[]).map(x=>x.url),...(r.stackOverflow.items||[]).map(x=>x.url)].filter(Boolean);record.sources=[...new Set([...(record.sources||[]),...links])];record.researchStatus=r.github.status==="blocked"&&r.stackOverflow.status==="blocked"?"blocked":links.length?"found-unverified":"no-results";record.researchSummary={queriedAt:r.queriedAt,githubStatus:r.github.status,stackOverflowStatus:r.stackOverflow.status,resultCount:links.length};if(record.status==="new-needs-research")record.status=record.researchStatus==="blocked"?"research-blocked":record.researchStatus==="found-unverified"?"research-found-unverified":"research-no-results";results.push({id:e.id,github:r.github.status,stackOverflow:r.stackOverflow.status,links:links.length});}fs.writeFileSync(KB,JSON.stringify(kb,null,2)+"\n");console.log(JSON.stringify({status:"captured",logs:files.length,newIncidents:fresh.length,duplicates:events.length-fresh.length,records:kb.records.length,research:results},null,2));return;
 }
 if(cmd==="research"){const kb=read(),r=kb.records.find(x=>x.id===arg);if(!r)throw Error("Unknown record ID");const result=await research((r.signature||[])[0]||r.title,process.env.GITHUB_TOKEN);fs.mkdirSync(RESEARCH,{recursive:true});fs.writeFileSync(path.join(RESEARCH,r.id+".json"),JSON.stringify({recordId:r.id,...result},null,2)+"\n");console.log(JSON.stringify(result,null,2));return;}
 if(cmd==="verify"){
  const [recordId,runId]=process.argv.slice(3);
  if(!recordId||!runId)throw Error("Usage: verify <record-id> <successful-run-id>");
  const repository=process.env.GITHUB_REPOSITORY;
  const token=process.env.GITHUB_TOKEN;
  if(!repository||!token)throw Error("GITHUB_REPOSITORY and GITHUB_TOKEN are required");
  const run=await fetchJson("https://api.github.com/repos/"+repository+"/actions/runs/"+runId,{authorization:"Bearer "+token});
  if(run.conclusion!=="success")throw Error("Run is not successful: "+run.conclusion);
  const jobs=await fetchJson("https://api.github.com/repos/"+repository+"/actions/runs/"+runId+"/jobs?per_page=100",{authorization:"Bearer "+token});
  const testSteps=(jobs.jobs||[]).flatMap(j=>(j.steps||[]).filter(s=>s.conclusion==="success"&&/test|regression|verify/i.test(s.name)).map(s=>({job:j.name,step:s.name,conclusion:s.conclusion})));
  if(!testSteps.length)throw Error("No successful test/regression/verify step found in the run; refusing to mark the fix verified");
  const kb=read(),record=kb.records.find(x=>x.id===recordId);
  if(!record)throw Error("Unknown record ID");
  record.status="verified-fixed";record.successfulResolutions=(record.successfulResolutions||0)+1;record.updatedAt=new Date().toISOString();
  record.verifiedSolutions=record.verifiedSolutions||[];
  record.verifiedSolutions.push({runId:Number(runId),runUrl:run.html_url,commit:run.head_sha,workflow:run.name,verifiedAt:new Date().toISOString(),successfulTestSteps:testSteps});
  fs.writeFileSync(KB,JSON.stringify(kb,null,2)+"\n");
  console.log(JSON.stringify({status:"verified-fixed",recordId,runUrl:run.html_url,commit:run.head_sha,testSteps},null,2));return;
 }
 if(cmd==="validate"){const kb=read(),errors=[],ids=new Set();for(const r of kb.records){if(!r.id||!r.title||!r.signature?.length)errors.push("Malformed "+(r.id||"?"));if(ids.has(r.id))errors.push("Duplicate "+r.id);ids.add(r.id);}if(fs.existsSync(INCIDENTS))for(const [i,l] of fs.readFileSync(INCIDENTS,"utf8").split(/\r?\n/).entries())if(l)try{JSON.parse(l)}catch{errors.push("Invalid incident line "+(i+1));}console.log(JSON.stringify({status:errors.length?"failed":"passed",records:kb.records.length,errors},null,2));if(errors.length)process.exitCode=1;return;}
 console.log("capture <log-dir> | research <record-id> | validate");
}
if(import.meta.url===pathToFileURL(process.argv[1]||"").href)main().catch(e=>{console.error(e);process.exitCode=2;});
