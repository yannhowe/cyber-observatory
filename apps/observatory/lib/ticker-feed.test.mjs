import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const ticker = readFileSync(join(root, "components/shell/ActivityTicker.tsx"), "utf8");
const css = readFileSync(join(root, "app/globals.css"), "utf8");

test("verified ticker is an upward stepped feed with a 4.5s hold", () => {
  assert.match(ticker, /TICKER_HOLD_MS = 4500/);
  assert.match(ticker, /incident\.incidentCode/);
  assert.match(ticker, /translateY\(-\$\{distance\}px\)/);
  assert.match(ticker, /prefers-reduced-motion: reduce/);
  assert.match(ticker, /onPointerDown/);
  assert.match(ticker, /onFocusCapture/);
  assert.doesNotMatch(ticker, /concat\(items\)/);
  assert.doesNotMatch(css, /ticker-scroll/);
  assert.match(css, /\.ticker-lane \{[\s\S]*flex-direction:\s*column/);
  assert.match(css, /\.ticker-item \{[\s\S]*white-space:\s*normal/);
  assert.match(css, /\.ticker-item strong,[\s\S]*overflow-wrap:\s*anywhere/);
});
