import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
import { once } from 'node:events';
import { chromium } from 'playwright';

const root = resolve('dist');
if (!existsSync(resolve(root, 'engine/v2/index.html'))) {
  throw new Error('dist/engine/v2/index.html is missing; build the Pages artifact first');
}
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.png': 'image/png',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.hdr': 'application/octet-stream'
};
const server = createServer((req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    const file = resolve(root, '.' + pathname);
    if (file !== root && !file.startsWith(root + sep)) {
      res.writeHead(403).end('Forbidden');
      return;
    }
    const target = existsSync(file) && statSync(file).isDirectory() ? resolve(file, 'index.html') : file;
    if (!existsSync(target) || !statSync(target).isFile()) {
      res.writeHead(404).end('Not found');
      return;
    }
    res.writeHead(200, {
      'content-type': mime[extname(target).toLowerCase()] || 'application/octet-stream',
      'cache-control': 'no-store'
    });
    createReadStream(target).pipe(res);
  } catch (error) {
    res.writeHead(400).end('Bad request');
  }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const address = server.address();
const baseUrl = `http://127.0.0.1:${address.port}/engine/v2/?sceneIndex=octree`;
let browser;
try {
  browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
  });
  const page = await browser.newPage({
    viewport: { width: 915, height: 412 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36'
  });
  const pageErrors = [];
  const consoleErrors = [];
  const failedRequests = [];
  page.on('pageerror', error => pageErrors.push(error.stack || error.message));
  page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  page.on('requestfailed', request => failedRequests.push({ url: request.url(), error: request.failure()?.errorText || 'unknown' }));

  await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
  try {
    await page.waitForFunction(() => {
      const health = window.__SOLO_ENGINE_HEALTH__;
      return health?.state === 'ready' || health?.state === 'error';
    }, undefined, { timeout: 60000 });
  } catch (error) {
    const diagnostics = await page.evaluate(() => ({
      health: window.__SOLO_ENGINE_HEALTH__ || null,
      loadState: document.getElementById('loadState')?.textContent || null,
      loadDetail: document.getElementById('loadDetail')?.textContent || null,
      scriptStatus: [...document.scripts].map(script => ({ src: script.src, type: script.type })),
      canvas: (() => { const c = document.getElementById('renderCanvas'); return c ? { width: c.width, height: c.height, clientWidth: c.clientWidth, clientHeight: c.clientHeight } : null; })(),
      babylon: !!window.BABYLON
    }));
    throw new Error('Engine boot did not reach ready/error state. Diagnostics: ' + JSON.stringify({ diagnostics, pageErrors, consoleErrors, failedRequests, timeout: error.message }));
  }
  let health = await page.evaluate(() => window.__SOLO_ENGINE_HEALTH__);
  if (health?.state !== 'ready') {
    throw new Error('Engine failed before enabling START: ' + (health?.error || JSON.stringify(health)) + '; console=' + JSON.stringify(consoleErrors) + '; failedRequests=' + JSON.stringify(failedRequests));
  }
  if (pageErrors.length) throw new Error('Browser runtime errors before START: ' + pageErrors.join('\n'));
  await page.waitForFunction(() => window.__SOLO_ENGINE_HEALTH__?.frames >= 5, undefined, { timeout: 15000 });
  const start = page.locator('#start');
  if (await start.isDisabled()) throw new Error('START remains disabled after engine reported ready');
  await start.click();
  await page.waitForFunction(() => {
    const health = window.__SOLO_ENGINE_HEALTH__;
    const overlay = document.getElementById('overlay');
    return health?.gameStarted === true && overlay?.style.display === 'none';
  }, undefined, { timeout: 10000 });
  await page.waitForFunction(() => { const h=window.__SOLO_ENGINE_HEALTH__; return h?.frames>=20&&h?.worldActiveMeshes>0; }, undefined, { timeout: 20000 });
  health = await page.evaluate(() => window.__SOLO_ENGINE_HEALTH__);
  if (pageErrors.length) throw new Error('Browser runtime errors after START: ' + pageErrors.join('\n'));
  if (!(health.canvasWidth > 0 && health.canvasHeight > 0)) throw new Error('Canvas has no drawing buffer: ' + JSON.stringify(health));
  if (!(health.worldActiveMeshes > 0)) throw new Error('World is blank: '+JSON.stringify(health));
  if (health.sceneProfile?.mode !== 'baseline' || health.sceneProfile?.octreeEnabled) throw new Error('Unsafe scene index: '+JSON.stringify(health.sceneProfile));
  const viewport=health.viewport;
  if (!viewport || Math.abs(viewport.cssAspect-viewport.renderAspect)>0.08) throw new Error('Canvas/render-target aspect mismatch: '+JSON.stringify(viewport));
  console.log(JSON.stringify({
    result: 'PASS',
    url: baseUrl,
    mobile: health.mobile,
    frames: health.frames,
    canvas: [health.canvasWidth, health.canvasHeight],
    worldActiveMeshes: health.worldActiveMeshes,
    activeMeshes: health.activeMeshes,
    drawCalls: health.drawCalls,
    viewport: health.viewport,
    sceneProfile: health.sceneProfile,
    bootDurationMs: health.bootDurationMs,
    mapStats: health.mapStats || null
  }, null, 2));
} finally {
  if (browser) await browser.close();
  server.close();
}
