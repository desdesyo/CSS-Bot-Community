import {readdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {validateReport30} from '../tools/validate-map-report-30.mjs';
const ISO = v => typeof v==='string' && Number.isFinite(Date.parse(v)) && /^\d{4}-\d{2}-\d{2}T/.test(v);
const signatures={
 '.png':b=>b.length>=8&&b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71&&b[4]===13&&b[5]===10&&b[6]===26&&b[7]===10,
 '.jpg':b=>b.length>=4&&b[0]===255&&b[1]===216&&b[b.length-2]===255&&b[b.length-1]===217,
 '.jpeg':b=>b.length>=4&&b[0]===255&&b[1]===216&&b[b.length-2]===255&&b[b.length-1]===217
};
const safe=p=>typeof p==='string'&&p.length>0&&!p.startsWith('/')&&!p.split(/[\\/]/).some(x=>x==='..'||x==='.');
async function walk(dir,base=dir){const out=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())out.push(...await walk(p,base));else if(e.isFile())out.push(path.relative(base,p).split(path.sep).join('/'));}return out;}
const category=p=>{const a=p.split('/');if(a[0]!=='logs')return null;if(a[1]==='by-date'&&['30','logs','bugs','points','screenshots'].includes(a[3]))return a[3];if(['30','logs','bugs','points','screenshots'].includes(a[1]))return a[1];if(a[1]==='manual-screenshots')return 'screenshots';if(a[1]==='map-problem-points')return 'points';return null;};
const datePrefix=p=>{const m=p.match(/(?:^|\/)(\d{4}-\d{2}-\d{2})T/);return m&&m[1];};
const issue=(a,severity,code,file,message)=>a.push({severity,code,file,message});
export async function auditReportArchive(root='.',{changedPaths=[],now=Date.now(),recentWindowMs=86400000}={}){
 const logRoot=path.join(root,'logs'),all=await walk(logRoot).catch(()=>[]),set=new Set(all.map(x=>'logs/'+x)),issues=[],changed=new Set(changedPaths),stats={files:all.length,json:0,bugs:0,gameplayLogs:0,map30:0,points:0,screenshotManifests:0,images:0},images=new Map();
 const recent=t=>ISO(t)&&now-Date.parse(t)<=recentWindowMs;
 const severity=(file,t)=>changed.has(file)||recent(t)?'error':'warning';
 for(const rel of all){const ext=path.extname(rel).toLowerCase();if(!signatures[ext])continue;const p='logs/'+rel,b=new Uint8Array(await readFile(path.join(logRoot,rel)));images.set(p,b);stats.images++;if(!signatures[ext](b))issue(issues,'error','IMAGE_SIGNATURE_INVALID',p,'Неверная сигнатура изображения '+ext);}
 for(const rel of all.filter(x=>x.toLowerCase().endsWith('.json'))){
  const file='logs/'+rel,cat=category(file);stats.json++;let d;
  try{d=JSON.parse(await readFile(path.join(logRoot,rel),'utf8'));}catch(e){issue(issues,changed.has(file)?'error':'warning','JSON_PARSE_ERROR',file,e.message);continue;}
  if(!d||typeof d!=='object'||Array.isArray(d)){issue(issues,'error','JSON_ROOT_INVALID',file,'Корень JSON должен быть объектом');continue;}
  if(file==='logs/REPORTS_CATALOG.json'){
   for(const x of Object.values(d.byDate||{}).flat())if(x?.path&&!set.has(x.path))issue(issues,'error','CATALOG_REFERENCE_MISSING',file,'Нет файла '+x.path);
   for(const x of d.exactUserWording||[])if(x?.path&&!set.has(x.path))issue(issues,'error','CATALOG_EXACT_REPORT_MISSING',file,'Нет JSON '+x.path);
   continue;
  }
  const created=d.createdAt||d.updatedAt||d.timestamp;
  if(created&&!ISO(created))issue(issues,severity(file,null),'TIMESTAMP_INVALID',file,'Ожидается ISO-8601 UTC');
  const named=datePrefix(file);if(named&&ISO(created)&&named!==created.slice(0,10))issue(issues,severity(file,created),'FILENAME_DATE_MISMATCH',file,'Дата в имени не совпадает с createdAt');
  if(cat==='bugs'){
   stats.bugs++;
   if(!d.id||!ISO(d.createdAt)||typeof d.description!=='string')issue(issues,severity(file,d.createdAt),'BUG_SCHEMA_INVALID',file,'Нужны id, createdAt и строковое description');
   if(d.screenshot?.captured===true){if(!safe(d.screenshot.path))issue(issues,severity(file,d.createdAt),'BUG_SCREENSHOT_PATH_INVALID',file,'Некорректный путь screenshot.path');else if(!set.has(d.screenshot.path))issue(issues,severity(file,d.createdAt),'BUG_SCREENSHOT_MISSING',file,'Скриншот заявлен, но отсутствует: '+d.screenshot.path);}
   if(d.topDownMapScreenshot?.captured===true&&safe(d.topDownMapScreenshot.path)&&!set.has(d.topDownMapScreenshot.path))issue(issues,severity(file,d.createdAt),'BUG_ATTACHMENT_MISSING',file,'Нет top-down изображения: '+d.topDownMapScreenshot.path);
   if(d.recentGameplayLog?.path&&safe(d.recentGameplayLog.path)&&!set.has(d.recentGameplayLog.path))issue(issues,severity(file,d.createdAt),'BUG_GAMEPLAY_LOG_MISSING',file,'Нет игрового лога: '+d.recentGameplayLog.path);
  }else if(cat==='logs'){
   stats.gameplayLogs++;if(!ISO(d.createdAt)||(!Array.isArray(d.events)&&!Array.isArray(d.records)))issue(issues,severity(file,d.createdAt),'GAMEPLAY_LOG_SCHEMA_INVALID',file,'Нужны createdAt и events[] или records[]');
  }else if(cat==='30'){
   stats.map30++;if(!ISO(d.createdAt)||!d.id)issue(issues,severity(file,d.createdAt),'MAP30_SCHEMA_INVALID',file,'Нужны id и createdAt');
   if(d.type==='manual-camera-ground-level-visual-audit'){try{validateReport30(d,{files:images,reportPath:file});}catch(e){issue(issues,severity(file,d.createdAt),'MAP30_VALIDATION_FAILED',file,e.message);}}
   else for(const p of d.pipeline?.uploadedFiles||[])if(safe(p)&&!set.has(p))issue(issues,severity(file,d.createdAt),'MAP30_ATTACHMENT_MISSING',file,'Нет файла ракурса: '+p);
  }else if(cat==='points'){
   stats.points++;if(!Array.isArray(d.points)||!Number.isFinite(d.limit)||d.limit<1||d.limit>5)issue(issues,severity(file,d.updatedAt),'POINTS_SCHEMA_INVALID',file,'Нужны points[] и limit от 1 до 5');
   else{const ids=new Set();for(const p of d.points){if(!Number.isInteger(p.id)||ids.has(p.id)||![p.x,p.y,p.z,p.yaw,p.pitch].every(Number.isFinite)||typeof p.description!=='string'||!ISO(p.createdAt)||!['active','resolved','closed'].includes(p.status)){issue(issues,severity(file,d.updatedAt),'POINT_SCHEMA_INVALID',file,'Точка содержит неверный id, координаты, направление, описание, статус или дату');break;}ids.add(p.id);}}
  }else if(cat==='screenshots'&&d.type==='user-selected-screenshots'){
   stats.screenshotManifests++;if(!Array.isArray(d.files)||!d.files.length)issue(issues,severity(file,d.createdAt),'SCREENSHOT_MANIFEST_EMPTY',file,'Пустой манифест изображений');
   else for(const x of d.files)if(!safe(x.path)||!set.has(x.path))issue(issues,severity(file,d.createdAt),'SCREENSHOT_MANIFEST_FILE_MISSING',file,'Нет файла из манифеста: '+String(x.path));
  }
  for(const p of d.pipeline?.uploadedFiles||[])if(safe(p)&&!set.has(p))issue(issues,severity(file,created),'DECLARED_UPLOAD_MISSING',file,'Нет declared upload: '+p);
 }
 const dates=new Set(all.map(datePrefix).filter(Boolean));
 for(const day of dates)if(!set.has('logs/by-date/'+day+'/INDEX.md'))issue(issues,'warning','DAILY_INDEX_MISSING','logs/by-date/'+day+'/INDEX.md','Нет дневного индекса');
 if(set.has('logs/REPORTS_CATALOG.json'))try{
  const c=JSON.parse(await readFile(path.join(logRoot,'REPORTS_CATALOG.json'),'utf8'));
  for(const [day,items] of Object.entries(c.byDate||{})){if(!set.has('logs/by-date/'+day+'/INDEX.md'))issue(issues,'warning','CATALOG_DAILY_INDEX_MISSING','logs/REPORTS_CATALOG.json','Нет дневного индекса '+day);for(const x of items||[])if(!set.has(x.path))issue(issues,'error','CATALOG_PATH_MISSING','logs/REPORTS_CATALOG.json','Нет файла '+x.path);}
  for(const x of c.exactUserWording||[])if(x.screenshotPath&&x.screenshotPresent!==set.has(x.screenshotPath))issue(issues,'warning','CATALOG_ATTACHMENT_STATUS_STALE','logs/REPORTS_CATALOG.json','Устарел статус вложения для '+x.path);
 }catch(e){issue(issues,'error','CATALOG_INVALID','logs/REPORTS_CATALOG.json',e.message);}
 const errors=issues.filter(x=>x.severity==='error'),warnings=issues.filter(x=>x.severity==='warning');
 return {ok:errors.length===0,checkedAt:new Date(now).toISOString(),stats,errors,warnings,issueCount:issues.length};
}
if(process.argv[1]&&import.meta.url===new URL('file://'+path.resolve(process.argv[1])).href){
 const root=process.argv[2]||'.',changed=(process.env.REPORT_CHANGED_PATHS||'').split('\n').filter(Boolean),result=await auditReportArchive(root,{changedPaths:changed});
 await writeFile(path.resolve(root,'report-audit.json'),JSON.stringify(result,null,2)+'\n');
 const md=['# Проверка архива игровых отчётов','','Результат: '+(result.ok?'PASS':'FAIL'),'Файлов: '+result.stats.files+'; JSON: '+result.stats.json+'; багов: '+result.stats.bugs+'; игровых логов: '+result.stats.gameplayLogs+'; отчётов 30: '+result.stats.map30+'; точек: '+result.stats.points+'; манифестов скриншотов: '+result.stats.screenshotManifests+'; изображений: '+result.stats.images+'.','Ошибок: '+result.errors.length+'; предупреждений: '+result.warnings.length+'.'];
 for(const [name,list] of [['Ошибки',result.errors],['Предупреждения',result.warnings]])if(list.length){md.push('## '+name);for(const x of list)md.push('- '+x.code+' — '+x.file+': '+x.message);}
 const summary=md.join('\n')+'\n';if(process.env.GITHUB_STEP_SUMMARY)await writeFile(process.env.GITHUB_STEP_SUMMARY,summary,{flag:'a'});console.log(summary);process.exitCode=result.ok?0:1;
}
