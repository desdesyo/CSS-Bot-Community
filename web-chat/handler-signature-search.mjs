#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const file = path.join(process.cwd(), 'web-chat/agent-runtime/src/index.ts');
const content = fs.readFileSync(file, 'utf8');

console.log('--- Exported functions names (ecma: top-level) ---');
const reExport = /(?:export\s+(?:default\s+)?|(?:async\s+)?function)\s+(\w+)/gsi;
const exportMatches = [...content.matchAll(reExport)];
for (const m of exportMatches.slice(0, 30)) {
  if (content.slice(m.index - 20, m.index).includes('export ') || content.slice(m.index, m.index + 6).includes('function')) {
    console.log(m[1], `at ${m.index}`);
  }
}
console.log('');

console.log('--- Route and handler registration patterns ---');
const reRoute = /(?:function|const)\s+(\w+).*?\/api\/[^\s"']/gsi;
const routeMatches = [...content.matchAll(reRoute)];
for (const m of routeMatches) {
  console.log(`${m[1]}() at ${m.index}, route: ${m[0]}`);
}
