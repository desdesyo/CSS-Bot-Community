#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const file = path.join(process.cwd(), 'web-chat/agent-runtime/src/index.ts');
const content = fs.readFileSync(file, 'utf8');

// Find all '/api/' absolute path references and their surrounding context up to 200 chars
const apiRoutePattern = /\/api\/[^\s"']+/gsi;
const apiRouteMatches = [...content.matchAll(apiRoutePattern)];
console.log(apiRouteMatches.length, 'API route references found in index.ts\n');

console.log('All API route mentions with context:');
apiRouteMatches.forEach((m, i) => {
  const start = Math.max(0, m.index || 0);
  const snippet = content.slice(Math.max(0, start - 50), Math.min(content.length, start + 150));
  console.log(`[${i + 1}] Range: ${start}..${start + m[0].length} | ${snippet}`);
  if (i < apiRouteMatches.length - 1 && i < 8) console.log('');
});
