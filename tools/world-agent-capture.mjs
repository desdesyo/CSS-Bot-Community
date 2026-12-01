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
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
  page.on('pageerror', error => pageErrors.push(String(error?.stack || error)));
  const response = await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  if (!response?.ok()) throw new Error('WAA preview HTTP response: ' + response?.status());
  await page.locator('#poisonRiver').click();
  await page.waitForFunction(
    () => window.__WAA_POISON_RIVER__?.status === 'GENERATED_PREVIEW_NOT_RUNTIME_INTEGRATED',
    { timeout: 90000 }
  );
  await page.waitForTimeout(1800);
  await page.screenshot({ path: out + '/desktop-perspective.png', fullPage: false });

  const preview = await page.evaluate(() => {
    const p = window.__WAA_PREVIEW__;
    if (!p) throw new Error('WAA preview diagnostics were not exposed');
    return {
      status: window.__WAA_POISON_RIVER__?.status,
      map: window.__WAA_POISON_RIVER__?.id,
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
  await writeFile(out + '/metrics.json', JSON.stringify({ ...preview, pageErrors }, null, 2));

  const mobile = await browser.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  mobile.on('pageerror', error => pageErrors.push(String(error?.stack || error)));
  await mobile.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await mobile.locator('#poisonRiver').click();
  await mobile.waitForFunction(
    () => window.__WAA_POISON_RIVER__?.status === 'GENERATED_PREVIEW_NOT_RUNTIME_INTEGRATED',
    { timeout: 90000 }
  );
  await mobile.waitForTimeout(1500);
  await mobile.screenshot({ path: out + '/mobile-preview.png', fullPage: false });
  if (pageErrors.length) throw new Error('Browser page errors:\\n' + pageErrors.join('\\n'));
  console.log(JSON.stringify({ ...preview, screenshots: out, pageErrors }, null, 2));
} finally {
  await browser.close();
}
