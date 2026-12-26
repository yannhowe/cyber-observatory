import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const base = process.env.SENA_BASE || "http://127.0.0.1:3000";
const out = path.resolve("tests/visual");
fs.mkdirSync(out, { recursive: true });

const journeys = [
  ["home", "/"],
  ["landscape", "/landscape?from=2026-03-01&to=2026-04-01&market=SG,MY"],
  ["incident", "/incidents/harbourline-retail-2026"],
  ["defence", "/defence?technique=T1566"],
  ["vulnerabilities", "/vulnerabilities"],
  ["threats", "/threats"],
];

const browser = await chromium.launch();
const failures = [];

for (const viewport of [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 360, height: 740 },
]) {
  const page = await browser.newPage({ viewport });
  for (const [name, route] of journeys) {
    const response = await page.goto(base + route, { waitUntil: "networkidle" });
    if (!response || response.status() >= 400) failures.push(`${viewport.name} ${route} status ${response?.status()}`);
    const banner = await page.locator(".banner").innerText();
    if (!banner.includes("real collected source titles")) failures.push(`${viewport.name} ${route} missing public data banner`);
    const file = path.join(out, `${viewport.name}-${name}.png`);
    await page.screenshot({ path: file, fullPage: true });
  }
  await page.goto(base + "/landscape?from=2026-03-01&to=2026-04-01&market=SG,MY", { waitUntil: "networkidle" });
  await page.reload({ waitUntil: "networkidle" });
  if (!page.url().includes("market=SG,MY")) failures.push(`${viewport.name} filter lost on refresh`);
  await page.goto(base + "/admin", { waitUntil: "networkidle" });
  if (!page.url().includes("/admin/login")) failures.push(`${viewport.name} admin not redirected`);
  await page.close();
}

const incident = await browser.newPage();
await incident.goto(base + "/incidents/harbourline-retail-2026", { waitUntil: "networkidle" });
const text = await incident.innerText("body");
const evidenceHrefs = await incident.locator(".evidence-card a").evaluateAll((links) => links.map((link) => link.getAttribute("href") || ""));
if (!text.includes("T1566") || !evidenceHrefs.some((href) => href.includes("example.org"))) failures.push("incident evidence path missing");
await incident.close();
await browser.close();

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("journeys passed");
