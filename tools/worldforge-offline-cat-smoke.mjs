import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const base = process.env.SOLO_BASE_URL || "http://127.0.0.1:4173";
const output = "artifacts/ui-audit";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--enable-webgl", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
const pageErrors = [];
page.on("pageerror", error => pageErrors.push(error.message));
try {
  await page.goto(base + "/engine/v2/worldforge-reference.html", { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForSelector("#status", { state: "attached", timeout: 30000 });
  await page.waitForFunction(() => Boolean(window.BABYLON?.Engine), null, { timeout: 30000 });
  await page.locator("#drawerHeader").click();
  await page.locator("#openPen").click();
  await page.locator('button[data-model="cat-figurine"]').click();
  await page.waitForFunction(() => document.querySelector("#status")?.textContent.includes("Статуэтка создана локально"), null, { timeout: 30000 });
  await page.waitForFunction(() => document.querySelector("#metrics")?.textContent.includes("tris"), null, { timeout: 15000 });
  const canvas = await page.locator("#view").evaluate(element => ({ width: element.width, height: element.height, rect: element.getBoundingClientRect().toJSON() }));
  if (canvas.width < 320 || canvas.height < 240 || canvas.rect.width < 320 || canvas.rect.height < 240) throw new Error("WorldForge canvas did not initialize at a usable size: " + JSON.stringify(canvas));
  await page.locator("#offlineAudit").click();
  await page.waitForFunction(() => document.querySelector("#status")?.textContent.includes("ОФЛАЙН QA:"), null, { timeout: 30000 });
  const report = await page.locator("#status").innerText();
  if (!/некорректных: 0/.test(report)) throw new Error("Offline QA found invalid mesh geometry: " + report);
  await page.locator("#drawerHeader").click();
  await page.waitForTimeout(250);
  await page.screenshot({ path: output + "/worldforge-offline-cat.png", fullPage: true });
  if (pageErrors.length) throw new Error("Browser page errors: " + pageErrors.join(" | "));
  console.log(JSON.stringify({ ok: true, canvas, metrics: await page.locator("#metrics").innerText(), report, screenshot: output + "/worldforge-offline-cat.png" }, null, 2));
} catch (error) {
  await page.screenshot({ path: output + "/worldforge-offline-cat-failure.png", fullPage: true }).catch(() => {});
  console.error(error);
  if (pageErrors.length) console.error("Browser page errors:", pageErrors);
  process.exitCode = 1;
} finally {
  await browser.close();
}
