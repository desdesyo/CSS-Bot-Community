import { chromium } from 'playwright';

const base = process.env.CARTOGRAPHER_URL || 'http://127.0.0.1:4173/engine/v2/worldforge.html';
const target = new URL(base);
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(target.origin + '/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.addScriptTag({
    type: 'module',
    content: `
      import { assertCartographerRoute, assertCartographerMapProject } from '/engine/v2/cartographer-boundary.mjs';
      const map = {
        format: 'worldforge-editor-project',
        version: 2,
        terrain: { width: 180, depth: 180 },
        assets: [{ id: 'tree-01', mimeType: 'model/gltf-binary' }],
        placements: [{ assetId: 'tree-01', x: 0, y: 0, z: 0 }]
      };
      let routeBlocked = false;
      let standaloneRejected = false;
      try { assertCartographerRoute('?modelAssetId=standalone-model'); }
      catch (error) { routeBlocked = /Cartographer route blocked/i.test(error.message); }
      try {
        assertCartographerMapProject({
          format: 'worldforge-editor-project',
          version: 2,
          transforms: [],
          assets: [{ id: 'standalone-model' }],
          placements: [{ assetId: 'standalone-model', x: 0, y: 0, z: 0 }]
        });
      } catch (error) { standaloneRejected = /no map.*terrain content/i.test(error.message); }
      window.__CARTOGRAPHER_BOUNDARY_SMOKE__ = {
        normalRoute: assertCartographerRoute('').mode,
        validMapWithPlacedGlb: assertCartographerMapProject(map) === map,
        routeBlocked,
        standaloneRejected
      };
    `
  });
  await page.waitForFunction(() => !!window.__CARTOGRAPHER_BOUNDARY_SMOKE__, null, { timeout: 15000 });
  const result = await page.evaluate(async (url) => {
    const source = await fetch(url).then(response => {
      if (!response.ok) throw new Error('Cartographer entrypoint fetch failed: ' + response.status);
      return response.text();
    });
    return {
      ...window.__CARTOGRAPHER_BOUNDARY_SMOKE__,
      entrypointWiresRouteGuard: /assertCartographerRoute\\(location\\.search\\)/.test(source),
      entrypointWiresProjectGuard: /assertCartographerMapProject\\(data\\)/.test(source)
    };
  }, base);
  if (result.normalRoute !== 'map-only' ||
      !result.validMapWithPlacedGlb ||
      !result.routeBlocked ||
      !result.standaloneRejected ||
      !result.entrypointWiresRouteGuard ||
      !result.entrypointWiresProjectGuard) {
    throw new Error('Cartographer browser boundary acceptance failed: ' + JSON.stringify(result));
  }
  console.log(JSON.stringify({ ok: true, ...result }, null, 2));
} catch (error) {
  console.error(String(error?.stack || error));
  process.exitCode = 1;
} finally {
  await browser.close();
}
