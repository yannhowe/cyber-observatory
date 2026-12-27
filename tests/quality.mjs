import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";
import pixelmatch from "pixelmatch";

const base = process.env.SENA_BASE || "http://127.0.0.1:3000";
const baselineDir = path.resolve("tests/visual/baselines");
const currentDir = path.resolve("tests/visual/current");
fs.mkdirSync(currentDir, { recursive: true });

const routes = [
  ["home", "/"],
  ["landscape", "/landscape?from=2026-03-01&to=2026-04-01&market=SG,MY"],
  ["incident", "/incidents/dcs-card-centre-2026"],
  ["defence", "/defence"],
  ["vulnerabilities", "/vulnerabilities"],
  ["threats", "/threats"],
];

const failures = [];
const browser = await chromium.launch();

for (const viewport of [{ name: "desktop", width: 1280, height: 800 }, { name: "mobile", width: 360, height: 740 }]) {
  const page = await browser.newPage({ viewport });
  for (const [name, route] of routes) {
    const response = await page.goto(base + route, { waitUntil: "networkidle" });
    if (!response || response.status() >= 400) failures.push(`${viewport.name} ${route} ${response?.status()}`);
    const file = path.join(currentDir, `${viewport.name}-${name}.png`);
    await page.screenshot({ path: file, fullPage: true });
    const baseline = path.join(baselineDir, `${viewport.name}-${name}.png`);
    if (!fs.existsSync(baseline)) {
      failures.push(`missing baseline ${baseline}`);
      continue;
    }
    const img1 = PNG.sync.read(fs.readFileSync(baseline));
    const img2 = PNG.sync.read(fs.readFileSync(file));
    if (img1.width !== img2.width || img1.height !== img2.height) {
      failures.push(`${viewport.name}-${name} size changed baseline ${img1.width}x${img1.height} current ${img2.width}x${img2.height}`);
      continue;
    }
    const diff = pixelmatch(img1.data, img2.data, null, img1.width, img1.height, { threshold: 0.1 });
    const ratio = diff / (img1.width * img1.height);
    if (ratio > 0.02) failures.push(`${viewport.name}-${name} pixel diff ${ratio.toFixed(4)}`);
  }

  await page.goto(base + "/", { waitUntil: "networkidle" });
  const html = await page.content();
  if (!html.includes('rel="canonical"')) failures.push(`${viewport.name} missing canonical`);
  if (!html.includes("Open Directory of Cyber Incidents")) failures.push(`${viewport.name} missing title`);
  await page.keyboard.press("Tab");
  const focused = await page.evaluate(() => document.activeElement?.tagName);
  if (!focused) failures.push(`${viewport.name} keyboard focus missing`);
  await page.close();
}

const incident = await browser.newPage();
await incident.goto(base + "/incidents/dcs-card-centre-2026?lang=ja", { waitUntil: "networkidle" });
const text = await incident.innerText("body");
if (!text.includes("Translation unavailable") && !text.includes("Machine translation")) failures.push("localisation fallback missing");
await incident.close();

try {
  const axe = await import("@axe-core/playwright");
  for (const route of ["/", "/landscape?from=2026-03-01&to=2026-04-01&market=SG,MY", "/incidents/dcs-card-centre-2026", "/defence", "/vulnerabilities", "/threats"]) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(base + route, { waitUntil: "networkidle" });
    const results = await new axe.AxeBuilder({ page }).analyze();
    const serious = results.violations.filter((item) => ["serious", "critical"].includes(item.impact));
    if (serious.length) failures.push(`axe ${route}: ${serious.map((item) => item.id).join(",")}`);
    await context.close();
  }
} catch (error) {
  failures.push(`axe not run: ${error.message}`);
}

await browser.close();
if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("quality checks passed");
