#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const file = path.join(process.cwd(), 'web-chat/agent-runtime/src/index.ts');

const content = fs.readFileSync(file, 'utf8');

const patterns = [
  '/api/agents/status',
  '/api/agent/status',
  'AGENT_STATUS',
  'handleAgentsStatus',
  'handleAgentStatus',
  'route.*status.*Status'
];

console.log('Scanning agent-runtime/src/index.ts for agent-status routes and handlers...\n');
patterns.forEach(p => {
  const re = new RegExp(p, 'gsi');
  const matches = [...content.matchAll(re)];
  if (matches.length > 0) {
    console.log(`Pattern "${p}": ${matches.length} match(es)`);
    matches.slice(0, 3).forEach((m, i) => {
      const start = Math.max(0, m.index || 0);
      const end = Math.min(content.length, start + p.length);
      console.log(`  Instance ${i + 1} at ${start}..${end}`);
    });
    console.log('');
  } else {
    console.log(`Pattern "${p}" — NO MATCH`);
    console.log('');
  }
});

const allStatusRoutes = content.matchAll(/\/api\/[a-z][^\s"']*/gsi) || [];
const foundStatusRoutes = Array.from(allStatusRoutes).map((m, i) => `[${i + 1}] ${m[0]}`);
const apiStatusRoutes = foundStatusRoutes.filter(r => r.includes('/status') || r.includes('/AGENT'));

console.log('All status-related API routes:');
apiStatusRoutes.forEach(r => console.log(' -', r));
if (apiStatusRoutes.length === 0) console.log(' - none found');
