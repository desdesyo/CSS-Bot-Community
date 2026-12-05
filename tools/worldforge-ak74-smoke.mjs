import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const url = process.env.SOLO_AK74_URL;
if (!url) throw new Error('SOLO_AK74_URL is required');
await mkdir('artifacts/ak74-acceptance', { recursive: true });
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => {
    const api = window.__WORLDFORGE_REFERENCE__;
    return !!api?.activeModelRoot && /АК-74/.test(document.querySelector('#assetLibraryStatus')?.textContent || '');
  }, undefined, { timeout: 25000 });
  await page.waitForFunction(() => /\d+\s*(verts|вершин)/i.test(window.__WORLDFORGE_REFERENCE__?.metrics || document.querySelector('#metrics')?.textContent || ''), undefined, { timeout: 15000 });

  const report = await page.evaluate(() => {
    const api = window.__WORLDFORGE_REFERENCE__;
    const root = api.activeModelRoot;
    const meshes = root.getChildMeshes(false);
    root.computeWorldMatrix(true);
    let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const mesh of meshes) {
      mesh.computeWorldMatrix(true);
      const bounds = mesh.getBoundingInfo().boundingBox;
      const lo = [bounds.minimumWorld.x, bounds.minimumWorld.y, bounds.minimumWorld.z];
      const hi = [bounds.maximumWorld.x, bounds.maximumWorld.y, bounds.maximumWorld.z];
      for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], lo[i]); max[i] = Math.max(max[i], hi[i]); }
    }
    const materials = meshes.map(mesh => mesh.material).filter(Boolean);
    return {
      modelId: root.metadata?.worldForge?.modelId,
      componentCount: root.metadata?.worldForge?.components?.length || 0,
      meshCount: meshes.length,
      dimensions: max.map((value, i) => +(value - min[i]).toFixed(3)),
      allOpaque: materials.length > 0 && materials.every(material =>
        material.alpha >= 0.999 &&
        (material.transparencyMode === BABYLON.PBRMaterial.PBRMATERIAL_OPAQUE ||
         material.transparencyMode === BABYLON.Material.MATERIAL_OPAQUE)
      ),
      cameraRadius: api.camera?.radius,
      spinEnabled: api.spinEnabled,
      canvas: (() => { const rect = document.querySelector('#view').getBoundingClientRect(); return { width: rect.width, height: rect.height }; })()
    };
  });
  assert.equal(report.modelId, 'solo-ak74-exterior-r2', 'the selected asset must be the AK-74 model');
  assert.ok(report.componentCount >= 15, 'AK-74 authored component manifest is incomplete');
  assert.ok(report.meshCount >= 25, 'AK-74 must contain its authored exterior geometry');
  assert.ok(report.dimensions[0] > 0.8 && report.dimensions[1] > 0.25 && report.dimensions[2] > 0.06,
    'AK-74 geometry bounds are too small or flattened: ' + JSON.stringify(report.dimensions));
  assert.equal(report.allOpaque, true, 'AK-74 materials must be fully opaque');
  assert.ok(report.cameraRadius >= 1.5, 'inspection camera must remain outside the model');
  assert.equal(report.spinEnabled, true, 'AK-74 turntable must start enabled');
  assert.ok(report.canvas.width >= 300 && report.canvas.height >= 400, 'mobile model viewport is not visible');

  await page.screenshot({ path: 'artifacts/ak74-acceptance/ak74-front.png', fullPage: true });
  for (const [name, angle] of [['side', Math.PI / 2], ['rear', Math.PI], ['opposite', Math.PI * 1.5]]) {
    await page.evaluate(value => { window.__WORLDFORGE_REFERENCE__.activeModelRoot.rotation.y = value; }, angle);
    await page.waitForTimeout(350);
    await page.screenshot({ path: 'artifacts/ak74-acceptance/ak74-' + name + '.png', fullPage: true });
  }
  const rotationBefore = await page.evaluate(() => window.__WORLDFORGE_REFERENCE__.activeModelRoot.rotation.y);
  await page.waitForTimeout(650);
  const rotationAfter = await page.evaluate(() => window.__WORLDFORGE_REFERENCE__.activeModelRoot.rotation.y);
  assert.notEqual(rotationAfter, rotationBefore, 'AK-74 turntable must rotate the actual model');
  assert.deepEqual(errors, [], 'browser console/page errors: ' + errors.join(' | '));
  console.log('AK-74 targeted browser acceptance passed: ' + JSON.stringify(report));
} finally {
  await browser.close();
}
