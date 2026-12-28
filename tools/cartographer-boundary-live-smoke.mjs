import { chromium } from 'playwright';

const base = process.env.CARTOGRAPHER_URL || 'http://127.0.0.1:4173/engine/v2/worldforge.html';
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
try {
  const normal = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await normal.goto(base, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await normal.waitForFunction(() => window.name === 'worldforge_cartographer', null, { timeout: 90000 });
  const shell = await normal.evaluate(() => ({
    title: document.title,
    app: window.name,
    canvas: !!document.querySelector('#view')
  }));
  if (shell.app !== 'worldforge_cartographer' || !shell.canvas) {
    throw new Error('Normal Cartographer map route did not initialize: ' + JSON.stringify(shell));
  }

  const blocked = await browser.newPage();
  const routeErrors = [];
  blocked.on('pageerror', error => routeErrors.push(String(error?.message || error)));
  await blocked.goto(base + '?modelAssetId=standalone-model', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await blocked.waitForTimeout(500);
  if (!routeErrors.some(message => /Cartographer route blocked/i.test(message))) {
    throw new Error('Standalone model route was not blocked at runtime: ' + JSON.stringify(routeErrors));
  }

  await normal.waitForFunction(() => {
    const input = document.querySelector('#projectFile');
    return !!input && typeof input.onchange === 'function';
  }, null, { timeout: 90000 });

  const payload = {
    format: 'worldforge-editor-project',
    version: 2,
    transforms: [],
    assets: [{ id: 'standalone-model', name: 'Standalone model', mimeType: 'model/gltf-binary' }],
    placements: [{ assetId: 'standalone-model', x: 0, y: 0, z: 0 }]
  };
  await normal.locator('#projectFile').setInputFiles({
    name: 'standalone-model-project.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(payload))
  });
  await normal.waitForFunction(() => /no map.*terrain content/i.test(document.querySelector('#status')?.textContent || ''), null, { timeout: 10000 });
  const rejection = await normal.locator('#status').innerText();
  if (!/no map.*terrain content/i.test(rejection)) {
    throw new Error('Standalone model project upload was not rejected: ' + rejection);
  }

  console.log(JSON.stringify({
    ok: true,
    normalMapRoute: 'initialized',
    standaloneModelRoute: 'blocked',
    standaloneModelProjectUpload: 'rejected',
    routeError: routeErrors[0],
    uploadMessage: rejection
  }, null, 2));
} catch (error) {
  console.error(String(error?.stack || error));
  process.exitCode = 1;
} finally {
  await browser.close();
}
