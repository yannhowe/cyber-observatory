import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyControlCategories, CONTROL_CATEGORY_IDS } from "./control-categories.mjs";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "../public/data");

function read(name) {
  return JSON.parse(readFileSync(join(dataDir, name), "utf8"));
}

test("control categories stay evidenced and leave silent records unclassified", () => {
  const incidents = read("incidents.json");
  assert.equal(incidents.length, 943);
  assert.ok(incidents.every((incident) => Array.isArray(incident.controlCategories)));
  assert.ok(
    incidents.every((incident) =>
      incident.controlCategories.every((id) => CONTROL_CATEGORY_IDS.includes(id)),
    ),
  );

  const unclassified = incidents.filter((incident) => incident.controlCategories.length === 0);
  const classified = incidents.filter((incident) => incident.controlCategories.length > 0);
  assert.ok(classified.length > 0);
  assert.ok(unclassified.length > 0);
  assert.equal(classified.length + unclassified.length, incidents.length);

  const byId = Object.fromEntries(incidents.map((incident) => [incident.id, incident]));
  assert.deepEqual(byId["earth-sciences-nz-2026"].controlCategories, []);
  assert.deepEqual(byId["fmg-2026"].controlCategories, []);
  assert.deepEqual(byId["pcgg-breach-notice-2026"].controlCategories, []);
  assert.ok(byId["coastguard-nz-2026"].controlCategories.includes("third-party"));
  assert.ok(byId["bunnings-2026"].controlCategories.includes("application"));
  assert.equal(byId["bunnings-2026"].controlCategories.includes("third-party"), false);
  assert.ok(byId["manage-my-health-2025"].controlCategories.includes("identity-iam"));
  assert.ok(byId["changi-airport-2026"].controlCategories.includes("cloud-cspm"));
  assert.ok(byId["gmp-recruitment-2026"].controlCategories.includes("endpoint-edr"));
  assert.ok(byId["gmp-recruitment-2026"].controlCategories.includes("network"));
  assert.ok(byId["dcs-card-centre-2026"].controlCategories.includes("application"));
  assert.equal(byId["dcs-card-centre-2026"].controlCategories.includes("identity-iam"), false);
  assert.ok(byId["unc3886-singapore-telcos-2025"].controlCategories.includes("network"));
  assert.ok(byId["kfc-japan-2026"].controlCategories.includes("third-party"));
  assert.ok(byId["kmart-yotpo-2026"].controlCategories.includes("third-party"));
  assert.ok(byId["suntory-2026"].controlCategories.includes("cloud-cspm"));
  assert.equal(byId["suntory-2026"].controlCategories.includes("endpoint-edr"), false);
  assert.ok(byId["umd-ticketek-entertainment-group-2024-06-26-f1604c3d"].controlCategories.includes("cloud-cspm"));
  assert.ok(byId["umd-canva-pty-ltd-2026-09-17-00ba7a05"].controlCategories.includes("cloud-cspm"));
  assert.ok(byId["umd-nikkei-2026-10-05-a6284b93"].controlCategories.includes("cloud-cspm"));
  assert.ok(byId["umd-nissui-logistics-corp-2026-10-08-247f5946"].controlCategories.includes("cloud-cspm"));
  assert.ok(byId["umd-ibaraki-prefecture-2026-10-09-cbe8aa45"].controlCategories.includes("cloud-cspm"));
  assert.equal(byId["umd-koa-glass-co-ltd-2026-05-26-k9m2q7v4"].controlCategories.includes("cloud-cspm"), false);
  assert.equal(byId["umd-culines-2026-10-14-7445683e"].controlCategories.includes("cloud-cspm"), false);
  assert.equal(byId["parking-sg-2026"].controlCategories.includes("cloud-cspm"), false);
  assert.equal(byId["umd-somalia-e-visa-platform-2025-11-13-a3c8e19d"].controlCategories.includes("cloud-cspm"), false);
  assert.ok(byId["ransomlook-goodoc-20261226"].controlCategories.includes("endpoint-edr"));
  assert.ok(
    incidents.some(
      (incident) =>
        incident.eventTypes.some((type) => /exploitation of application server/i.test(type)) &&
        incident.controlCategories.includes("application"),
    ),
  );
});

test("classifier ignores negated or later-control wording", () => {
  assert.deepEqual(
    classifyControlCategories({
      summary: "The organisation confirmed unauthorised access to its data.",
      eventTypes: ["Data Breach"],
      citations: [],
      technicalDetails: { affectedSystems: [], initialAccess: "", attackVector: "", malwareFamily: "", ransomwareGroup: "", impactNotes: "" },
    }),
    [],
  );
  assert.deepEqual(
    classifyControlCategories({
      summary: "Files were taken from on-premises servers. Live cloud systems were unaffected.",
      eventTypes: ["Data Breach"],
      citations: [],
      technicalDetails: { affectedSystems: [], initialAccess: "", attackVector: "", malwareFamily: "", ransomwareGroup: "", impactNotes: "The notice did not name a malware family or CVE." },
    }),
    [],
  );
  assert.ok(
    classifyControlCategories({
      summary: "A third-party email platform was used to reach the database.",
      eventTypes: ["Data Breach"],
      citations: [],
      technicalDetails: { affectedSystems: [], initialAccess: "", attackVector: "", malwareFamily: "", ransomwareGroup: "", impactNotes: "" },
    }).includes("third-party"),
  );
});

function classifySummary(summary) {
  return classifyControlCategories({
    summary,
    eventTypes: ["Data Breach"],
    citations: [],
    technicalDetails: {
      affectedSystems: [],
      initialAccess: "",
      attackVector: "",
      malwareFamily: "",
      ransomwareGroup: "",
      impactNotes: "",
    },
  });
}

test("cloud-cspm covers containers, storage, cloud databases, and SaaS misconfiguration", () => {
  assert.ok(classifySummary("Attackers reached a misconfigured Kubernetes cluster and pulled secrets from the pods.").includes("cloud-cspm"));
  assert.ok(classifySummary("The intrusion abused an exposed Docker API on the container runtime.").includes("cloud-cspm"));
  assert.ok(classifySummary("Records were copied from a publicly accessible storage bucket.").includes("cloud-cspm"));
  assert.ok(classifySummary("Customer files sat in unprotected object storage with no access control.").includes("cloud-cspm"));
  assert.ok(classifySummary("An open Elasticsearch cluster leaked the indexed customer records.").includes("cloud-cspm"));
  assert.ok(classifySummary("The MongoDB instance was reachable without authentication.").includes("cloud-cspm"));
  assert.ok(classifySummary("Misconfigured Firebase rules exposed the production database.").includes("cloud-cspm"));
  assert.ok(classifySummary("A Supabase project with public policies leaked user rows.").includes("cloud-cspm"));
  assert.ok(classifySummary("Stolen credentials were used against a Snowflake warehouse.").includes("cloud-cspm"));
  assert.ok(classifySummary("The Amazon RDS snapshot was shared publicly.").includes("cloud-cspm"));
  assert.ok(classifySummary("Cosmos DB keys were found in a public repository.").includes("cloud-cspm"));
  assert.ok(classifySummary("A BigQuery dataset was left readable by any authenticated user.").includes("cloud-cspm"));
  assert.ok(classifySummary("The Heroku app stored production credentials in a public config var.").includes("cloud-cspm"));
  assert.ok(classifySummary("A Vercel deployment exposed environment secrets.").includes("cloud-cspm"));
  assert.ok(classifySummary("Attackers used a misconfigured SaaS tenant to export mailboxes.").includes("cloud-cspm"));
  assert.ok(classifySummary("The Salesforce account was accessed through a connected vendor app.").includes("cloud-cspm"));
  assert.ok(classifySummary("Outsiders logged into a Google Workspace account and read employee mail.").includes("cloud-cspm"));
});

test("cloud-cspm ignores generic on-prem web apps and non-cloud container wording", () => {
  assert.equal(
    classifySummary("Attackers exploited a SQL injection flaw in the organisation's public website and CMS portal.").includes("cloud-cspm"),
    false,
  );
  assert.equal(
    classifySummary("A Japanese glass-container manufacturer reported ransomware on internal servers.").includes("cloud-cspm"),
    false,
  );
  assert.equal(
    classifySummary("The container shipping line said extortionists claimed theft of EDI and manifest data.").includes("cloud-cspm"),
    false,
  );
  assert.equal(
    classifySummary("A threat actor created an account through a misconfigured unused Auth0 login method.").includes("cloud-cspm"),
    false,
  );
  assert.equal(
    classifySummary("The e-visa application server was hosted on a misconfigured shared cPanel environment.").includes("cloud-cspm"),
    false,
  );
  assert.equal(
    classifySummary("Campaign reporting noted Cloudflare Workers use for command-and-control.").includes("cloud-cspm"),
    false,
  );
  assert.equal(
    classifySummary("Spear-phishing used OneDrive-delivered ZIP files that dropped a backdoor.").includes("cloud-cspm"),
    false,
  );
  assert.equal(
    classifySummary("Backdoors used Discord, Slack, Microsoft 365 Outlook, and File.io for command-and-control.").includes("cloud-cspm"),
    false,
  );
  assert.equal(
    classifySummary("Files were taken from on-premises servers. Live cloud systems were unaffected.").includes("cloud-cspm"),
    false,
  );
});
