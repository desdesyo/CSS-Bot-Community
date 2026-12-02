import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdir } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { chromium } from 'playwright';

const root = process.cwd();
const out = join(root, 'artifacts');
await mkdir(out, { recursive: true });
const mime = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    if (pathname === '/favicon.ico') { res.writeHead(204); res.end(); return; }
    const path = resolve(root, '.' + (pathname === '/' ? '/engine/v2/worldforge-reference.html' : pathname));
    if (!path.startsWith(root + sep)) throw new Error('Path outside repository');
    const bytes = await readFile(path);
    res.writeHead(200, { 'content-type': mime[extname(path)] || 'application/octet-stream', 'access-control-allow-origin': '*' });
    res.end(bytes);
  } catch {
    res.writeHead(404); res.end('Not found');
  }
});
await new Promise(resolve => server.listen(4173, '127.0.0.1', resolve));
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('requestfailed', r => errors.push('requestfailed: ' + r.url() + ' :: ' + (r.failure()?.errorText || 'unknown')));
page.on('response', r => { if (r.status() >= 400) errors.push('HTTP ' + r.status() + ' ' + r.url()); });
page.on('console', msg => { if (msg.type() === 'error') errors.push('console: ' + msg.text()); });
try {
  const navigation = await page.goto('http://127.0.0.1:4173/engine/v2/worldforge-reference.html?q=MP5', { waitUntil: 'commit', timeout: 60000 });
  if (!navigation || navigation.status() >= 400) throw new Error('Reference page HTTP error: ' + (navigation?.status() ?? 'no response'));
  await page.waitForFunction(() => window.__WORLDFORGE_REFERENCE__ !== undefined, null, { timeout: 30000 }).catch(e => { throw new Error('WorldForge page failed to initialize: ' + e.message + '; page errors: ' + errors.join(' | ')); });
  await page.screenshot({ path: join(out, 'worldforge-mp5-preview.png'), fullPage: true });
  await page.waitForFunction(() => { const t = document.querySelector('#status')?.textContent || ''; const q = document.querySelector('#searchStatus')?.textContent || ''; return t.includes('АВТОСОЗДАНИЕ ЗАВЕРШЕНО') || t.includes('Автосоздание:') || t.includes('Не удалось загрузить') || q.includes('не найдено') || q.includes('Поиск не удался'); }, null, { timeout: 120000 });
  if (!(await page.locator('#status').innerText()).includes('АВТОСОЗДАНИЕ ЗАВЕРШЕНО')) throw new Error('WorldForge did not complete photo build. Status: ' + await page.locator('#status').innerText() + '; search: ' + await page.locator('#searchStatus').innerText() + '; errors: ' + errors.join(' | '));
  const status = await page.locator('#status').innerText();
  const details = await page.evaluate(() => ({
    reference: window.__WORLDFORGE_REFERENCE__?.reference,
    metrics: window.__WORLDFORGE_REFERENCE__?.metrics,
    meshCount: window.__WORLDFORGE_REFERENCE__?.objects?.length ?? 0,
    canvas: { width: document.querySelector('#view')?.width, height: document.querySelector('#view')?.height }
  }));
  if (!details.meshCount) throw new Error('WorldForge reported success but produced no renderable objects.');
  await page.screenshot({ path: join(out, 'worldforge-mp5-preview.png'), fullPage: true });
  const exported = await page.evaluate(async () => window.__WORLDFORGE_REFERENCE__.exportGLBBase64());
  const { writeFile } = await import('node:fs/promises');
  await writeFile(join(out, 'worldforge-mp5.glb'), Buffer.from(exported.base64, 'base64'));
  const report = {
    model: 'MP5 photo-derived WorldForge model',
    source: details.reference,
    status,
    metrics: details.metrics,
    meshCount: details.meshCount,
    limitations: 'Single-view photo-derived relief/extrusion. This is not full multi-view photogrammetry; hidden surfaces are inferred only as a shallow volume.',
    browserErrors: errors
  };
  const { writeFile, stat } = await import('node:fs/promises');
  await writeFile(join(out, 'worldforge-mp5-report.json'), JSON.stringify(report, null, 2));
  const modelStat = await stat(join(out, 'worldforge-mp5.glb'));
  if (modelStat.size < 10000) throw new Error('GLB output is unexpectedly small: ' + modelStat.size + ' bytes');
  console.log(JSON.stringify({ ...report, glbBytes: modelStat.size, exportFilename: exported.filename }, null, 2));
} catch (error) {
  const diagnostics = { error: error.message, pageStatus: await page.locator('#status').innerText().catch(() => 'missing'), searchStatus: await page.locator('#searchStatus').innerText().catch(() => 'missing'), browserErrors: errors };
  await page.screenshot({ path: join(out, 'worldforge-mp5-preview.png'), fullPage: true }).catch(() => {});
  const { writeFile } = await import('node:fs/promises');
  await writeFile(join(out, 'worldforge-mp5-report.json'), JSON.stringify(diagnostics, null, 2));
  console.error(JSON.stringify(diagnostics, null, 2));
  throw error;
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
