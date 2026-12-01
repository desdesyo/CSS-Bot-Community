import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const baseUrl = process.env.WAA_PREVIEW_URL || 'http://127.0.0.1:4173/engine/world-agent/';
const out = 'artifacts/poison-river';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader']
});
const pageErrors = [];
const consoleErrors = [];
const failedRequests = [];

async function openAndBuild(page, label) {
  page.on('pageerror', error => pageErrors.push(label + ': ' + String(error?.stack || error)));
  page.on('console', message => {
    if (message.type() === 'error') consoleErrors.push(label + ': ' + message.text());
  });
  page.on('requestfailed', request => failedRequests.push({
    label, url: request.url(), error: request.failure()?.errorText || 'unknown'
  }));
  const response = await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  if (!response?.ok()) throw new Error(label + ' WAA preview HTTP response: ' + response?.status());
  // The page is a module with remote Three.js imports; wait for its real handlers, not only DOMContentLoaded.
  await page.waitForFunction(() => window.__WAA_EDITOR_READY__ === true, null, { timeout: 90000 });
  await page.locator('#poisonRiver').click();
  try {
    await page.waitForFunction(
      () => window.__WAA_POISON_RIVER__?.status === 'GENERATED_PREVIEW_NOT_RUNTIME_INTEGRATED',
      null,
      { timeout: 90000 }
    );
  } catch (error) {
    const diagnostic = await page.evaluate(() => ({
      url: location.href,
      status: window.__WAA_POISON_RIVER__?.status || null,
      previewExposed: Boolean(window.__WAA_PREVIEW__),
      pageStatus: document.querySelector('#status')?.innerText || '',
      stats: document.querySelector('#stats')?.innerText || '',
      report: document.querySelector('#report')?.innerText || '',
      bodyText: (document.body?.innerText || '').slice(0, 1800)
    })).catch(e => ({ diagnosticError: String(e) }));
    await page.screenshot({ path: out + '/' + label + '-debug.png' }).catch(() => {});
    throw new Error(label + ' build did not reach GENERATED state: ' + error.message +
      '\\nBrowser state: ' + JSON.stringify(diagnostic) +
      '\\nPage errors: ' + JSON.stringify(pageErrors) +
      '\\nConsole errors: ' + JSON.stringify(consoleErrors) +
      '\\nFailed requests: ' + JSON.stringify(failedRequests));
  }
  await page.waitForTimeout(1800);
}

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
  await openAndBuild(page, 'desktop');
  await page.screenshot({ path: out + '/desktop-perspective.png', fullPage: false });
  const preview = await page.evaluate(() => {
    const p = window.__WAA_PREVIEW__;
    if (!p) throw new Error('WAA preview diagnostics were not exposed');
    return {
      status: window.__WAA_POISON_RIVER__?.status,
      map: window.__WAA_POISON_RIVER__?.id,
      forestCount: window.__WAA_POISON_RIVER__?.forestCount ?? 0,
      grass: window.__WAA_REPEAT_TEST__,
      objectGroups: p.objectCount,
      colliderParts: p.colliderCount,
      drawCalls: p.renderer.info.render.calls,
      triangles: p.renderer.info.render.triangles,
      statsText: document.querySelector('#stats')?.innerText || '',
      reportText: document.querySelector('#report')?.innerText || ''
    };
  });
  await page.evaluate(() => {
    const p = window.__WAA_PREVIEW__;
    p.camera.position.set(0, 175, 0.01);
    p.camera.up.set(0, 0, -1);
    p.controls.target.set(0, 0, 0);
    p.controls.update();
    p.camera.lookAt(0, 0, 0);
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: out + '/desktop-top-down.png', fullPage: false });

  const mobile = await browser.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  await openAndBuild(mobile, 'mobile');
  await mobile.screenshot({ path: out + '/mobile-preview.png', fullPage: false });

  await writeFile(out + '/metrics.json', JSON.stringify({
    ...preview, pageErrors, consoleErrors, failedRequests
  }, null, 2));
  if (pageErrors.length) throw new Error('Browser page errors:\\n' + pageErrors.join('\\n'));
  console.log(JSON.stringify({ ...preview, screenshots: out, pageErrors, consoleErrors, failedRequests }, null, 2));
} finally {
  await browser.close();
}
