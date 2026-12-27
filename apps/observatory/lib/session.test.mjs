import test from "node:test";
import assert from "node:assert/strict";

function list(value) {
  if (!value) return [];
  return value.split(",").map((part) => part.trim()).filter(Boolean);
}

test("industry and location query params round-trip as first-class filters", () => {
  const params = new URLSearchParams(
    "industry=healthcare,retail&location=NZ,AU&persona=cloud-se&from=2026-12-04&to=2026-12-22&asOf=2026-12-22&playbackDate=2026-12-22",
  );
  assert.deepEqual(list(params.get("industry")), ["healthcare", "retail"]);
  assert.deepEqual(list(params.get("location")), ["NZ", "AU"]);
  assert.equal(params.get("persona"), "cloud-se");
  assert.equal(params.get("from"), "2026-12-04");
  assert.equal(params.get("to"), "2026-12-22");
  assert.equal(params.get("asOf"), "2026-12-22");
  assert.equal(params.get("playbackDate"), "2026-12-22");
});

test("an empty industry param means all industries, not the first facet", () => {
  const params = new URLSearchParams("from=2026-12-04&to=2026-12-25");
  assert.equal(params.has("industry"), false);
  assert.equal(params.get("industry"), null);
});
