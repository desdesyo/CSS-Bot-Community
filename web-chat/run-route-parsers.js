#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const scriptPath = path.join(process.cwd(), 'web-chat', 'route-parsers.mjs');
const result = spawnSync('node', [scriptPath], { cwd: process.cwd(), encoding: 'utf8' });
if (result.stdout) console.log(result.stdout);
if (result.stderr) console.error('stderr:', result.stderr);
process.exit(result.status);
