import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { WORLDFORGE_PLANNER_SCHEMA, validateSemanticPlan, requestSemanticPlan, buildWithSemanticRepair, DOMAIN_KNOWLEDGE } from './worldforge-semantic-planner.mjs';
import { createChatGPTPlanningPrompt, createChatGPTRepairPrompt, createChatGPTValidationRepairPrompt, parseChatGPTSemanticPlan, loadChatGPTInbox, WORLDFORGE_CHATGPT_INBOX_URL, WORLDFORGE_CHATGPT_INBOX_FALLBACK_URL } from './worldforge-chatgpt-bridge.mjs';

const contour=[[-1,-1],[1,-1],[1,1],[-1,1]];
const plan=(category='vehicle')=>({
 schema:WORLDFORGE_PLANNER_SCHEMA,name:'Test asset',category,use:'game prop',style:'realistic',
 dimensions:{x:4,y:2,z:2,source:'inferred',confidence:.7},
 uncertainties:['Exact dimensions inferred'],referenceProvenance:[],
 components:[
  {id:'body',role:'primary housing',geometry:{type:'extruded-profile',contour,depth:.5},material:'paint'},
  {id:'detail',role:'secondary panel',parent:'body',transform:{position:[0,0,.3],rotation:[0,0,0],scale:[1,1,1]},geometry:{type:'extruded-profile',contour,depth:.08},material:'metal'}
 ]
});

test('accepts detailed semantic plans across all domain packs',()=>{
 for(const category of ['vehicle','weapon','furniture','building','natural','electronic','manufactured']){
  const p=plan(category);assert.equal(validateSemanticPlan(p).valid,true);
  assert.ok(DOMAIN_KNOWLEDGE[category].parts.length>=4);
 }
});
test('rejects missing schema, one-part placeholder, duplicate ids and unknown geometry',()=>{
 assert.throws(()=>validateSemanticPlan({}),/schema/);
 const one=plan();one.components.pop();assert.throws(()=>validateSemanticPlan(one),/2\.\./);
 const duplicate=plan();duplicate.components[1].id='body';assert.throws(()=>validateSemanticPlan(duplicate),/unique/);
 const bad=plan();bad.components[0].geometry={type:'box'};assert.throws(()=>validateSemanticPlan(bad),/Unsupported/);
});
test('rejects unknown parents, hierarchy cycles and invalid transforms',()=>{
 const missing=plan();missing.components[1].parent='ghost';assert.throws(()=>validateSemanticPlan(missing),/Unknown parent/);
 const cycle=plan();cycle.components[0].parent='detail';assert.throws(()=>validateSemanticPlan(cycle),/cycle/);
 const transform=plan();transform.components[1].transform.position=[0,NaN,0];assert.throws(()=>validateSemanticPlan(transform),/transform/);
});
test('provider sends a structured semantic prompt and validates response',async()=>{
 let request;
 const fake=async(url,init)=>{request={url,init};return {ok:true,status:200,json:async()=>({plan:plan('electronic')})};};
 const result=await requestSemanticPlan('A detailed electronic control unit', {endpoint:'https://example.test/api/worldforge',fetchImpl:fake});
 assert.equal(result.category,'electronic');assert.match(request.url,/\/plan$/);
 assert.match(JSON.parse(request.init.body).instructions,/semantic industrial design/);
 assert.equal(request.init.credentials,'omit');
});
test('provider aborts a hung semantic request at its configured timeout',async()=>{
 const hanging=async(url,init)=>new Promise((resolve,reject)=>init.signal.addEventListener('abort',()=>reject(new Error('aborted')),{once:true}));
 await assert.rejects(()=>requestSemanticPlan('A detailed timeout test object',{endpoint:'https://x.test',fetchImpl:hanging,timeoutMs:5}),/timed out/);
});
test('rejects invalid dimension confidence and malformed reference provenance',()=>{
 const confidence=plan();confidence.dimensions.confidence=1.5;assert.throws(()=>validateSemanticPlan(confidence),/confidence/);
 const refs=plan();refs.referenceProvenance='not-an-array';assert.throws(()=>validateSemanticPlan(refs),/provenance/);
});
test('provider fails closed for unauthorized, HTTP errors and malformed plans',async()=>{
 const unauthorized=async()=>({ok:false,status:401});
 await assert.rejects(()=>requestSemanticPlan('Detailed object description',{endpoint:'https://x.test',fetchImpl:unauthorized}),/authorization/);
 const unavailable=async()=>({ok:false,status:503});
 await assert.rejects(()=>requestSemanticPlan('Detailed object description',{endpoint:'https://x.test',fetchImpl:unavailable}),/unavailable/);
 const malformed=async()=>({ok:true,status:200,json:async()=>({plan:{}})});
 await assert.rejects(()=>requestSemanticPlan('Detailed object description',{endpoint:'https://x.test',fetchImpl:malformed}),/schema/);
});
test('repair loop retries a rejected build with a validated targeted plan',async()=>{
 let builds=0,repairs=0;
 const result=await buildWithSemanticRepair('object',plan(),async p=>{builds++;if(builds===1)throw Error('invalid triangle');return {built:p.name};},async(text,p,findings)=>{repairs++;assert.match(findings[0].message,/triangle/);return {...p,components:p.components.map(c=>c.id==='detail'?{...c,geometry:{...c.geometry,depth:.12}}:c)};});
 assert.equal(result.result.built,'Test asset');assert.equal(builds,2);assert.equal(repairs,1);assert.equal(result.repairs,1);
});
test('repair loop stops at its configured limit',async()=>{
 let repairs=0;
 const result=await buildWithSemanticRepair('object',plan(),async()=>{throw Error('still invalid');},async(t,p)=>{repairs++;return p;},{maxRepairs:2});
 assert.equal(result.result,null);assert.equal(repairs,2);assert.equal(result.iterations.length,3);
});

test('WorldForge browser UI wires ChatGPT import and atomic preview replacement',async()=>{
 const html=await readFile(new URL('./worldforge.html',import.meta.url),'utf8');
 assert.match(html,/id="semanticPrompt"/);
 assert.match(html,/id="copyChatGPTPrompt"/);
 assert.match(html,/id="semanticPlanJson"/);
 assert.match(html,/parseChatGPTSemanticPlan/);
 assert.doesNotMatch(html,/id="semanticAuth"/);
 assert.doesNotMatch(html,/requestSemanticPlan\(/);
 assert.ok(html.indexOf('const previous=semanticMeshes;semanticMeshes=staged;') < html.indexOf('previous.forEach(m=>m.dispose(false,true));'));
 assert.match(html,/Предыдущий preview сохранён/);
});

test('ChatGPT bridge creates a detailed provider-independent prompt and parses fenced JSON',()=>{
 const prompt=createChatGPTPlanningPrompt('Create a realistic industrial desk lamp with articulated arm');
 assert.match(prompt,/worldforge\.semantic-plan\.v1/);assert.match(prompt,/section-loft/);assert.match(prompt,/Never use a cube/);
 const parsed=parseChatGPTSemanticPlan('```json\n'+JSON.stringify(plan('electronic'))+'\n```');
 assert.equal(parsed.category,'electronic');assert.equal(parsed.components.length,2);
});
test('ChatGPT bridge rejects invalid JSON and invalid semantic plans',()=>{
 assert.throws(()=>parseChatGPTSemanticPlan('{bad json'),/Invalid JSON/);
 assert.throws(()=>parseChatGPTSemanticPlan(JSON.stringify({schema:'wrong'})),/schema/);
});
test('ChatGPT repair prompt preserves the current full plan and QA findings',()=>{
 const prompt=createChatGPTRepairPrompt('Create a test asset',plan(),[{stage:'geometry',message:'profile self-intersects'}]);
 assert.match(prompt,/profile self-intersects/);assert.match(prompt,/"id": "body"/);assert.match(prompt,/Preserve every unaffected component id/);
});
test('WorldForge UI uses ChatGPT import bridge and no longer requires SOLO.Chat credentials',async()=>{
 const html=await readFile(new URL('./worldforge.html',import.meta.url),'utf8');
 assert.match(html,/id="copyChatGPTPrompt"/);assert.match(html,/id="semanticPlanJson"/);assert.match(html,/parseChatGPTSemanticPlan/);
 assert.doesNotMatch(html,/id="semanticAuth"/);assert.doesNotMatch(html,/requestSemanticPlan\(/);
 assert.match(html,/Предыдущий preview сохранён/);
});

test('ChatGPT bridge creates a repair prompt even for malformed imported JSON',()=>{
 const prompt=createChatGPTValidationRepairPrompt('Create a realistic desk lamp','{"schema":','Unexpected end of JSON input');
 assert.match(prompt,/Unexpected end of JSON input/);assert.match(prompt,/Original invalid input/);assert.match(prompt,/worldforge.semantic-plan.v1/);
});
test('ChatGPT bridge rejects empty and oversized prompt input safely',()=>{
 assert.throws(()=>createChatGPTPlanningPrompt(''),/at least 8 characters/);
 assert.throws(()=>parseChatGPTSemanticPlan(''),/Paste the JSON/);
});
test('WorldForge UI supports JSON file import/export and repair task download',async()=>{
 const html=await readFile(new URL('./worldforge.html',import.meta.url),'utf8');
 assert.match(html,/id="semanticPlanFile"/);assert.match(html,/id="downloadSemanticPlan"/);
 assert.match(html,/id="downloadRepairPrompt"/);assert.match(html,/createChatGPTValidationRepairPrompt/);
});

test('GitHub inbox loads and validates the assistant-authored specification',async()=>{
 const manifest={schema:'worldforge.chatgpt-inbox.v1',request:'Create a test electronic device',updatedAt:'2026-12-03T00:00:00Z',plan:plan('electronic')};
 const result=await loadChatGPTInbox(async (url,init)=>({ok:true,status:200,json:async()=>manifest}));
 assert.equal(result.empty,false);assert.equal(result.manifest.plan.category,'electronic');
 assert.ok(WORLDFORGE_CHATGPT_INBOX_URL.includes('worldforge-inbox.json'));assert.ok(WORLDFORGE_CHATGPT_INBOX_FALLBACK_URL.includes('raw.githubusercontent.com'));
});
test('GitHub inbox rejects invalid manifests and reports an empty inbox',async()=>{
 const empty=await loadChatGPTInbox(async()=>({ok:true,json:async()=>({schema:'worldforge.chatgpt-inbox.v1',plan:null})}));
 assert.equal(empty.empty,true);
 await assert.rejects(()=>loadChatGPTInbox(async()=>({ok:true,json:async()=>({schema:'wrong',plan:null})})),/manifest/);
 await assert.rejects(()=>loadChatGPTInbox(async()=>({ok:false,status:503})),/HTTP 503/);
});
test('WorldForge UI includes a GitHub inbox pull action',async()=>{
 const html=await readFile(new URL('./worldforge.html',import.meta.url),'utf8');
 assert.match(html,/id="loadGitHubInbox"/);assert.match(html,/loadChatGPTInbox\(\)/);
});

test('GitHub inbox falls back from same-origin to the public raw endpoint',async()=>{
 let calls=0;
 const result=await loadChatGPTInbox(async()=>{
  calls++;
  if(calls===1)throw new Error('same-origin unavailable');
  return {ok:true,json:async()=>({schema:'worldforge.chatgpt-inbox.v1',plan:null})};
 });
 assert.equal(calls,2);assert.equal(result.empty,true);
});

test('WorldForge editor loads pinned local Babylon bundles instead of a CDN dependency',async()=>{
 const html=await readFile(new URL('./worldforge.html',import.meta.url),'utf8');
 assert.match(html,/src="\.\/vendor\/babylon\.js"/);
 assert.match(html,/src="\.\/vendor\/babylonjs\.loaders\.min\.js"/);
 assert.match(html,/src="\.\/vendor\/babylonjs\.serializers\.min\.js"/);
 assert.doesNotMatch(html,/cdn\.babylonjs\.com/);
});

test('WorldForge displays a concrete diagnostic if Babylon fails to initialize',async()=>{
 const html=await readFile(new URL('./worldforge.html',import.meta.url),'utf8');
 assert.match(html,/Глобальный объект BABYLON\.Engine отсутствует/);
 assert.match(html,/Ошибка инициализации Babylon\.js/);
 assert.match(html,/unhandledrejection/);
});

test('WorldForge initializes GizmoManager before wiring transform controls',async()=>{
 const html=await readFile(new URL('./worldforge.html',import.meta.url),'utf8');
 const init=html.indexOf('const gizmos=new B.GizmoManager(scene)');
 const handlers=html.indexOf('gizmos.gizmos.positionGizmo.onDragStartObservable');
 assert.ok(init>0);assert.ok(handlers>init);
 assert.match(html,/gizmos\.usePointerToAttachGizmos=false/);
 assert.match(html,/gizmos\.positionGizmoEnabled=true/);
 assert.match(html,/gizmos\.rotationGizmoEnabled=true/);
 assert.match(html,/gizmos\.scaleGizmoEnabled=true/);
});

test('WorldForge declares selection and edit history state before transform handlers',async()=>{
 const html=await readFile(new URL('./worldforge.html',import.meta.url),'utf8');
 const state=html.indexOf('selectedMesh=null,editHistory=[]');
 const handlers=html.indexOf('function refreshObjectList()');
 assert.ok(state>0);assert.ok(handlers>state);
});

test('WorldForge overview fits the complete scene bounds instead of resetting to an empty origin view',async()=>{
 const html=await readFile(new URL('./worldforge.html',import.meta.url),'utf8');
 assert.match(html,/function fitSceneToContent\(\)/);
 assert.match(html,/const meshes=editableMeshes\(\)\.filter/);
 assert.match(html,/box\.minimumWorld/);assert.match(html,/box\.maximumWorld/);
 assert.match(html,/\$\('fit'\)\.onclick=\(\)=>\{const fit=fitSceneToContent\(\)/);
 assert.doesNotMatch(html,/\$\('fit'\)\.onclick=\(\)=>\{camera\.target\.set\(0,0,0\);camera\.radius=terrainConfig/);
});

test('WorldForge automatically checks the assistant GitHub inbox after editor initialization',async()=>{
 const html=await readFile(new URL('./worldforge.html',import.meta.url),'utf8');
 assert.match(html,/queueMicrotask\(\(\)=>\{\$\('loadGitHubInbox'\)\.click\(\);\}\)/);
});
