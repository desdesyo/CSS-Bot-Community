import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

const MAP_VISUAL_PATHS=[
  /^engine\/v2\/poison-river-layout(?:\.|\/)/,
  /^engine\/v2\/poison-river-stage1-(?:runtime|forest|environment|story-props|audio|author-geometry|blueprint)(?:\.|\/)/,
  /^engine\/v2\/poison-river-(?:worldforge|blueprint|workbench)(?:\.|\/)/,
  /^docs\/poison-river-knowledge\//,
  /^tools\/poison-river-preview-capture\.mjs$/
];

export function shouldCapturePoisonRiverVisualReview(files){
  return files.some(file=>MAP_VISUAL_PATHS.some(pattern=>pattern.test(String(file))));
}

if(import.meta.url===new URL(process.argv[1],'file:').href){
  const base=process.env.BASE_SHA,head=process.env.HEAD_SHA;
  if(!base||!head)throw new Error('BASE_SHA and HEAD_SHA are required for map-scope detection');
  const files=execFileSync('git',['diff','--name-only',base,head],{encoding:'utf8'}).split(/\r?\n/).filter(Boolean);
  const capture=shouldCapturePoisonRiverVisualReview(files);
  if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,'capture_visuals='+String(capture)+'\n');
  console.log(JSON.stringify({captureVisualReview:capture,changedFiles:files.length,mapVisualFiles:files.filter(file=>MAP_VISUAL_PATHS.some(pattern=>pattern.test(file)))}));
}
