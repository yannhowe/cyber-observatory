import test from "node:test";
import assert from "node:assert/strict";
import { assignIncidentCodes, assignReportCodes } from "./public-codes.mjs";

test("incident codes use occurred year and a stable sequence", () => {
  const codes = assignIncidentCodes([
    { id: "b", slug: "later", disclosedOn: "2024-01-15", attackOn: "2024-01-15" },
    { id: "a", slug: "earlier", disclosedOn: "2024-01-05", attackOn: "2024-01-05" },
    { id: "c", slug: "next-year", disclosedOn: "2025-02-01", attackOn: null },
  ]);
  assert.equal(codes.get("a"), "INC-2024-0001");
  assert.equal(codes.get("b"), "INC-2024-0002");
  assert.equal(codes.get("c"), "INC-2025-0001");
});

test("report codes use published year and stay unique", () => {
  const codes = assignReportCodes([
    { id: "2", canonicalUrl: "https://example.test/b", publishedAt: "2026-08-07 00:00:00+00", fetchedAt: "2026-12-27" },
    { id: "1", canonicalUrl: "https://example.test/a", publishedAt: "2026-08-05 00:00:00+00", fetchedAt: "2026-12-27" },
  ]);
  assert.equal(codes.get("1"), "RPT-2026-0001");
  assert.equal(codes.get("2"), "RPT-2026-0002");
});
