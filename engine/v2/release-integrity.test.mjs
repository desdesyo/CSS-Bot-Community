// Release integrity checks for the static SOLO:WG deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';

const read = (name) => readFile(new URL(name, import.meta.url), 'utf8');

test('HTML bootstraps the engine through a non-empty cache-versioned module URL', async () => {
  const html = await read('./index.html');
  const match = html.match(/import\(['"]\.\/engine\.js\?v=([^'"]+)['"]\)/);
  assert.ok(match, 'index.html must bootstrap engine.js with a cache query');
  assert.ok(match[1].trim(), 'engine cache version must not be empty');
});

test('runtime-critical local modules have cache versions without pinning a particular release ID', async () => {
  const engine = await read('./engine.js');
  const criticalModules = [
    './engine-core.mjs',
    './human-bots.mjs',
    './weapon-viewmodel.mjs',
    './map-report-pipeline.mjs',
    './wg2-map.mjs'
  ];
  for (const modulePath of criticalModules) {
    const escaped = modulePath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`from\\s*['"]${escaped}\\?v=[^'"]+['"]`);
    assert.match(engine, pattern, `${modulePath} must use a non-empty cache version`);
  }
});

test('all relative module imports referenced by the engine resolve to repository files', async () => {
  const engine = await read('./engine.js');
  const imports = [...engine.matchAll(/(?:from\\s*|import\\s*\\()(['"])(\\.\\/[^'"]+)\\1/g)];
  assert.ok(imports.length > 0, 'engine must expose local module dependencies');
  for (const [, , specifier] of imports) {
    const localPath = specifier.split('?')[0];
    await assert.doesNotReject(() => access(new URL(localPath, import.meta.url)), `missing local module: ${localPath}`);
  }
});

test('HTML and engine entrypoints contain no visible literal backslash-n artifacts', async () => {
  const html = await read('./index.html');
  const engine = await read('./engine.js');
  assert.doesNotMatch(html, /\\\\n/);
  assert.doesNotMatch(engine, /\\\\n/);
});
