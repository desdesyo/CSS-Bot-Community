import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const url = process.env.WORLDFORGE_STOOL_VIEWER_URL;
if (!url) throw new Error("WORLDFORGE_STOOL_VIEWER_URL is required.");
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  const response = await page.goto(url, { waitUntil: "networkidle", timeout: 90000 });
  if (!response || response.status() !== 200) throw new Error("Published viewer did not return HTTP 200: " + (response?.status() ?? "no response"));
  await page.waitForFunction(() => {
    const viewer = window.__WORLDFORGE_STOOL_VIEWER__;
    return !!viewer?.renderer && !!viewer?.controls && viewer.parts >= 13 && viewer.renderer.info.render.calls > 0;
  }, null, { timeout: 60000 });
  const before = await page.evaluate(() => window.__WORLDFORGE_STOOL_VIEWER__.camera.position.toArray());
  const canvas = page.locator("canvas");
  await canvas.scrollIntoViewIfNeeded();
  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error("3D canvas has no visible bounds.");
  await page.mouse.move(bounds.x + bounds.width * 0.55, bounds.y + bounds.height * 0.55);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * 0.75, bounds.y + bounds.height * 0.45, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => window.__WORLDFORGE_STOOL_VIEWER__.camera.position.toArray());
  if (before.every((value, index) => Math.abs(value - after[index]) < 1e-4)) throw new Error("Orbit interaction did not change the camera.");
  if (errors.length) throw new Error("Browser errors: " + errors.join(" | "));
  await mkdir("artifacts/worldforge-stool-viewer", { recursive: true });
  await page.screenshot({ path: path.resolve("artifacts/worldforge-stool-viewer/live-mobile.png"), fullPage: true });
  console.log(JSON.stringify({ status: "PASS", http: response.status(), parts: await page.evaluate(() => window.__WORLDFORGE_STOOL_VIEWER__.parts), orbitChangedCamera: true, browserErrors: errors }, null, 2));
} finally {
  await browser.close();
}
