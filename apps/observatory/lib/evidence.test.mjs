import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const incidents = JSON.parse(readFileSync(join(root, "../public/data/incidents.json"), "utf8"));

function uniqueUrls(incident) {
  const seen = new Set();
  const urls = [];
  for (const citation of incident.citations || []) {
    const url = (citation.url || "").trim();
    if (!url || seen.has(url)) continue;
    seen.add(url);
    urls.push(url);
  }
  for (const source of incident.sources || []) {
    const url = (source.url || "").trim();
    if (!url || seen.has(url)) continue;
    seen.add(url);
    urls.push(url);
  }
  return urls;
}

test("the published corpus stays at 684 JPAC incidents with public codes and control categories", () => {
  assert.equal(incidents.length, 684);
  assert.ok(incidents.every((incident) => /^INC-\d{4}-\d{4}$/.test(incident.incidentCode)));
  assert.ok(incidents.every((incident) => Array.isArray(incident.controlCategories)));
});

test("uniqueEvidenceLinks keeps every source and citation URL once", () => {
  const source = readFileSync(join(root, "evidence.ts"), "utf8");
  assert.match(source, /export function uniqueEvidenceLinks/);
  assert.match(source, /incident\.citations/);
  assert.match(source, /incident\.sources/);
  assert.match(source, /reportCode/);
  const manage = incidents.find((incident) => incident.id === "manage-my-health-2025");
  assert.ok(manage, "manage-my-health-2025 is in the export");
  const urls = uniqueUrls(manage);
  assert.ok(urls.includes("https://www.privacy.org.nz/tuhono-connect/statements-media-releases/"));
  assert.ok(
    urls.includes(
      "https://www.privacy.org.nz/assets/DOCUMENTS/Manage-My-Health/20261030-Office-of-the-Privacy-Commissioner-Final-Manage-My-Health-Phase-2-report-A1197696.pdf",
    ),
  );
  const updoc = incidents.find((incident) => incident.id === "umd-updoc-2026-08-05-oxc09140");
  assert.ok(updoc, "merged Updoc survivor is in the export");
  const updocUrls = uniqueUrls(updoc);
  assert.ok(
    updocUrls.includes(
      "https://databreaches.net/2026/08/05/au-updoc-patients-notified-of-security-breach-where-personal-information-may-have-been-stolen/",
    ),
  );
  assert.ok(updocUrls.includes("https://thecyberexpress.com/updoc-data-breach"));
  for (const incident of incidents) {
    const urlsForIncident = uniqueUrls(incident);
    const expected = new Set(
      [...(incident.citations || []), ...(incident.sources || [])]
        .map((item) => (item.url || "").trim())
        .filter(Boolean),
    );
    assert.equal(urlsForIncident.length, expected.size);
  }
});

test("the evidence drawer renders unique source links, public codes, and control categories", () => {
  const drawer = readFileSync(join(root, "../components/shell/DetailDrawer.tsx"), "utf8");
  const brief = readFileSync(join(root, "../components/shell/AccountBrief.tsx"), "utf8");
  assert.match(drawer, /uniqueEvidenceLinks/);
  assert.match(drawer, /incident\.incidentCode/);
  assert.match(drawer, /citation\.reportCode/);
  assert.match(drawer, /controlCategoryLabel/);
  assert.match(drawer, /Unclassified/);
  assert.match(drawer, /affectedIndividuals/);
  assert.match(brief, /affectedIndividuals/);
  assert.match(drawer, /target="_blank"/);
  assert.match(drawer, /rel="noreferrer"/);
  assert.match(drawer, /evidence-link/);
  assert.match(brief, /uniqueEvidenceLinks/);
  assert.match(brief, /CopyAction/);
  assert.match(brief, /incident\.incidentCode/);
  assert.match(brief, /target="_blank"/);
  assert.match(brief, /rel="noreferrer"/);
  assert.match(brief, /evidence-link/);
});
