/**
 * Canonical vocabulary for exported event types, sectors, and actors.
 * Display labels are Title Case. Reviewed kebab-case slugs fold onto those labels.
 * UMD `Disruptive` stays distinct from reviewed `Disruption`.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const maps = JSON.parse(
  readFileSync(join(dirname(fileURLToPath(import.meta.url)), "taxonomy-maps.json"), "utf8"),
);

const SMALL_WORDS = new Set(["of", "and", "the", "for", "in", "on", "to"]);
const KEBAB_OR_LOWER_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ACTOR_FOLD_RE = /[^a-z0-9]+/g;

export const EVENT_TYPE_CANONICAL = maps.eventTypes;
export const SECTOR_CANONICAL = maps.sectors;
export const ACTOR_CANONICAL = maps.actors;

export function foldLabel(value) {
  return String(value || "")
    .trim()
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function foldActor(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(ACTOR_FOLD_RE, "");
}

export function isKebabOrLowerSlug(value) {
  return typeof value === "string" && KEBAB_OR_LOWER_RE.test(value);
}

export function titleCaseLabel(value) {
  return foldLabel(value)
    .split(" ")
    .filter(Boolean)
    .map((word, index) => {
      if (index > 0 && SMALL_WORDS.has(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

function splitCompound(value) {
  return String(value || "")
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean);
}

function uniquePreserve(values) {
  const seen = new Set();
  const out = [];
  for (const value of values) {
    if (!value || seen.has(value)) continue;
    seen.add(value);
    out.push(value);
  }
  return out;
}

export function normalizeEventType(value) {
  const folded = foldLabel(value);
  if (!folded) return "";
  if (EVENT_TYPE_CANONICAL[folded]) return EVENT_TYPE_CANONICAL[folded];
  return titleCaseLabel(value);
}

export function normalizeEventTypes(values) {
  const items = Array.isArray(values) ? values : [];
  const out = [];
  for (const raw of items) {
    for (const part of splitCompound(raw)) {
      const label = normalizeEventType(part);
      if (label) out.push(label);
    }
  }
  return uniquePreserve(out);
}

export function normalizeSector(value) {
  const trimmed = String(value || "").trim().replace(/\s+/g, " ");
  if (!trimmed) return "";
  const folded = foldLabel(trimmed);
  if (SECTOR_CANONICAL[folded]) return SECTOR_CANONICAL[folded];
  if (isKebabOrLowerSlug(trimmed) || trimmed === trimmed.toLowerCase()) return titleCaseLabel(trimmed);
  const titled = titleCaseLabel(trimmed);
  if (foldLabel(titled) === folded && titled !== trimmed && / Of | And | The /.test(trimmed)) return titled;
  return trimmed;
}

export function normalizeSectors(values) {
  const items = Array.isArray(values) ? values : [];
  return uniquePreserve(items.map((value) => normalizeSector(value)).filter(Boolean));
}

const ACTOR_PHRASE_REPLACEMENTS = [
  ["NullSec Philippines", "Nullsec Philippines"],
  ["HappyGoLuckyPH", "Happy Go Lucky PH"],
  ["BrainCipher", "Brain Cipher"],
  ["Bytetobreach", "ByteToBreach"],
  ["bytetobreach", "ByteToBreach"],
  ["DireWolf", "Direwolf"],
  ["Settra", "SETTRA"],
];

export function normalizeActor(value) {
  const trimmed = String(value || "").trim().replace(/\s+/g, " ");
  if (!trimmed) return "";
  const exact = ACTOR_CANONICAL[foldActor(trimmed)] || ACTOR_CANONICAL[foldLabel(trimmed)];
  if (exact) return exact;
  let out = trimmed;
  for (const [from, to] of ACTOR_PHRASE_REPLACEMENTS) {
    out = out.replaceAll(from, to);
  }
  return out;
}

export function normalizeActors(values) {
  const items = Array.isArray(values) ? values : [];
  return uniquePreserve(items.map((value) => normalizeActor(value)).filter(Boolean));
}

export function normalizeMarket(value) {
  return String(value || "").trim().toUpperCase();
}

export function normalizeMarkets(values) {
  const items = Array.isArray(values) ? values : [];
  return uniquePreserve(items.map((value) => normalizeMarket(value)).filter(Boolean));
}
