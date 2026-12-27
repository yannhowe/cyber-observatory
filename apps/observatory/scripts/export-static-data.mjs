#!/usr/bin/env node
/**
 * Scaffold export. The full parser writes incidents, markets, graph, timeline, and meta.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const outDir = join(root, "../public/data");
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "meta.json"), JSON.stringify({ generatedAt: new Date().toISOString(), scaffold: true }, null, 2));
console.log(`Wrote scaffold data to ${outDir}`);
