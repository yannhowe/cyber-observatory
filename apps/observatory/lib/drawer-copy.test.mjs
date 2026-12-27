import test from "node:test";
import assert from "node:assert/strict";
import { impactNotesCoveredBySummary, visibleImpactNotes } from "./drawer-copy.ts";

test("hides impact notes that restate the summary", () => {
  const summary =
    "Earth Sciences New Zealand confirmed that a malicious actor gained unauthorised access to its data on 17 December 2026. The organisation said potentially sensitive personal information may be involved and that it was still identifying affected people and organisations.";
  const notes =
    "Earth Sciences New Zealand said potentially sensitive personal information may be involved and that it was still identifying affected people and organisations.";
  assert.equal(impactNotesCoveredBySummary(summary, notes), true);
  assert.equal(visibleImpactNotes(summary, notes), "");
});

test("keeps impact notes that add recorded facts beyond the summary", () => {
  const summary =
    "Open Government Products said that on 12 December 2026 a threat actor created an account through a misconfigured unused Auth0 login method and used a valid token to read Parking.sg admin APIs that checked only token validity. The team said 47,820 parking session records were retrieved, including vehicle numbers, parking times and amounts paid, and that names, NRIC numbers and card details were not accessed.";
  const notes =
    "OGP said 47,820 parking session records were retrieved, covering vehicle numbers, car parks, times and amounts paid. Names, phone numbers, email addresses, NRIC or FIN numbers, and card details were not accessed. Motorist app use continued. The admin portal stayed offline pending review.";
  assert.equal(impactNotesCoveredBySummary(summary, notes), false);
  assert.equal(visibleImpactNotes(summary, notes), notes);
});

test("treats empty notes as covered", () => {
  assert.equal(impactNotesCoveredBySummary("A recorded summary.", ""), true);
  assert.equal(visibleImpactNotes("A recorded summary.", "  "), "");
});
