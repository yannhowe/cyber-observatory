import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const observatoryRoot = pathToFileURL(`${join(dirname(fileURLToPath(import.meta.url)), "../..")}/`).href;

register(
  `data:text/javascript,${encodeURIComponent(`
    const observatoryRoot = ${JSON.stringify(observatoryRoot)};
    export async function resolve(specifier, context, nextResolve) {
      if (specifier.startsWith("@/")) {
        const mapped = new URL(specifier.slice(2), observatoryRoot);
        try {
          return await nextResolve(mapped.href, context);
        } catch {
          return nextResolve(mapped.href + ".ts", context);
        }
      }
      if (
        (specifier.startsWith("./") || specifier.startsWith("../")) &&
        !/\\.(ts|tsx|mjs|js|json)$/.test(specifier)
      ) {
        try {
          return await nextResolve(specifier + ".ts", context);
        } catch {
          return nextResolve(specifier, context);
        }
      }
      return nextResolve(specifier, context);
    }
    export async function load(url, context, nextLoad) {
      if (url.endsWith(".json")) {
        return nextLoad(url, { ...context, importAttributes: { type: "json" } });
      }
      return nextLoad(url, context);
    }
  `)}`,
  pathToFileURL("./"),
);

const { hotspotCollection } = await import("./geo.ts");

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const incidents = JSON.parse(readFileSync(join(root, "public/data/incidents.json"), "utf8"));
const markets = JSON.parse(readFileSync(join(root, "public/data/markets.json"), "utf8"));

test("compact JPAC markets paint after larger neighbours so Singapore stays tappable", () => {
  const codes = hotspotCollection(incidents, markets).features.map((feature) => String(feature.properties?.market ?? ""));
  const singapore = codes.indexOf("SG");
  const malaysia = codes.indexOf("MY");
  const indonesia = codes.indexOf("ID");
  assert.ok(singapore >= 0 && malaysia >= 0 && indonesia >= 0);
  assert.ok(singapore > malaysia, "Singapore should paint after Malaysia");
  assert.ok(singapore > indonesia, "Singapore should paint after Indonesia");
});
