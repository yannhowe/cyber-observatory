import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CRAWL_SOURCE_CATEGORIES,
  CRAWL_SOURCE_STATUSES,
  UMD_CISSM_SOURCE,
  buildCrawlSources,
  isHttpUrl,
  loadCrawlSources,
  statusForHealth,
  verifiedSourceUrl,
} from "./crawl-sources.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../..");

test("health labels map to public crawl-source statuses", () => {
  assert.equal(statusForHealth("healthy"), "active");
  assert.equal(statusForHealth("partial"), "partial");
  assert.equal(statusForHealth("unavailable"), "unavailable");
  assert.equal(statusForHealth(""), "partial");
});

test("verified URL prefers a reachable homepage, then the fetched endpoint", () => {
  assert.equal(
    verifiedSourceUrl(
      { homepage_url: "https://www.csa.gov.sg/alerts-and-advisories/", endpoint: "https://www.csa.gov.sg/alerts-and-advisories/rss.xml" },
      { homepage_status: 200, homepage_url: "https://www.csa.gov.sg/alerts-and-advisories/", available: true, final_url: "https://www.csa.gov.sg/alerts-and-advisories/rss.xml" },
    ),
    "https://www.csa.gov.sg/alerts-and-advisories/",
  );
  assert.equal(
    verifiedSourceUrl(
      { homepage_url: "https://www.phnompenhpost.com/", endpoint: "https://www.phnompenhpost.com/feed" },
      { homepage_status: 403, homepage_url: "https://www.phnompenhpost.com/", available: true, final_url: "https://phnompenhpost.com/feed/" },
    ),
    "https://phnompenhpost.com/feed/",
  );
  assert.equal(
    verifiedSourceUrl(
      { endpoint: "https://www.mycert.org.my/portal/rss", homepage_url: "https://www.mycert.org.my/" },
      { homepage_status: 403, available: false, endpoint: "https://www.mycert.org.my/portal/rss" },
    ),
    "https://www.mycert.org.my/portal/rss",
  );
});

test("repo manifests export every configured candidate plus the UMD dataset", () => {
  const candidates = JSON.parse(readFileSync(join(repoRoot, "sources/candidates.json"), "utf8"));
  const sources = loadCrawlSources(repoRoot);
  assert.equal(candidates.candidates.length, 50);
  assert.equal(sources.length, 51);
  assert.equal(new Set(sources.map((source) => source.id)).size, sources.length);
  assert.ok(sources.every((source) => source.name && source.market && source.category && source.status && isHttpUrl(source.url)));
  assert.ok(sources.every((source) => CRAWL_SOURCE_STATUSES.includes(source.status)));
  assert.ok(sources.every((source) => CRAWL_SOURCE_CATEGORIES.includes(source.category)));
  assert.ok(sources.some((source) => source.name === "SingCERT" && source.category === "CERT" && source.market === "SG"));
  assert.ok(sources.some((source) => source.name === "PDPC" && source.category === "Regulator"));
  assert.ok(sources.some((source) => source.name === "CNA" && source.category === "News"));
  assert.ok(sources.some((source) => source.name === "RansomLook" && source.category === "Aggregator" && source.status === "active"));
  assert.ok(sources.some((source) => source.id === UMD_CISSM_SOURCE.id && source.category === "Dataset" && source.market === "Global"));
  assert.ok(sources.some((source) => source.name === "TWCERT/CC" && source.status === "active"));
  assert.ok(sources.some((source) => source.name === "MyCERT" && source.status === "unavailable"));
  assert.ok(sources.some((source) => source.name === "ThaiCERT" && source.status === "partial"));
  assert.equal(sources.filter((source) => source.status === "active").length, 31);
  assert.equal(sources.filter((source) => source.status === "partial").length, 12);
  assert.equal(sources.filter((source) => source.status === "unavailable").length, 8);
});

test("builder rejects a candidate with no usable URL", () => {
  assert.throws(
    () =>
      buildCrawlSources(
        { candidates: [{ publisher: "Broken", market: "SG", role: "news", endpoint: "not-a-url" }] },
        { results: [] },
        [],
      ),
    /Unable to export crawl source/,
  );
});
