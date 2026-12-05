import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,statSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const workflowUrl=new URL('../.github/workflows/solo-map-photo-audit.yml',import.meta.url);
const workflow=readFileSync(workflowUrl,'utf8');
const lines=workflow.split(/\r?\n/);
const startLine=lines.findIndex(line=>line.includes('for file in'));
const endLine=lines.findIndex((line,index)=>index>startLine&&line.includes('; do'));
const paths=startLine>=0&&endLine>startLine
  ?lines.slice(startLine+1,endLine+1).map(line=>{
    let value=line.trim();
    if(value.endsWith('; do'))value=value.slice(0,-4).trim();
    if(value.endsWith('\\'))value=value.slice(0,-1).trim();
    return value;
  }).filter(Boolean)
  :[];

test('browser audit syntax-check manifest references the current Poison River module',()=>{
  assert.ok(paths.length>0,'runtime module manifest must remain present');
  assert.match(workflow,/group:\s*solo-ui-audit-\$\{\{\s*github\.ref\s*\}\}\s+cancel-in-progress:\s*true/,'newer revisions must supersede stale browser audit runs');
  assert.ok(paths.includes('engine/v2/poison-river-worldforge.mjs'));
  assert.ok(!paths.includes('engine/v2/poison-river-map.mjs'));
  assert.ok(paths.length>=18,'runtime module manifest unexpectedly lost coverage');
});

test('every browser audit runtime module exists and is non-empty',()=>{
  assert.ok(paths.length>0,'runtime module manifest must remain present');
  for(const relative of paths){
    const absolute=fileURLToPath(new URL('../'+relative,import.meta.url));
    assert.ok(existsSync(absolute),'missing runtime module: '+relative);
    assert.ok(statSync(absolute).size>0,'empty runtime module: '+relative);
  }
});
