// Turns the research catalogue CSV into one compact JSON file the browser loads once.
// Uses data/item-catalogue.csv when present, otherwise data/sample-catalogue.csv.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import Papa from "papaparse";
import type { CatalogueFile, RawItem } from "../src/lib/catalogue-types";

type Row = Record<string, string>;

const root = process.cwd();
const full = join(root, "data", "item-catalogue.csv");
const sample = join(root, "data", "sample-catalogue.csv");
const input = existsSync(full) ? full : sample;

const csv = readFileSync(input, "utf8");
const parsed = Papa.parse<Row>(csv, { header: true, skipEmptyLines: true });
if (parsed.errors.length) {
  console.warn(`CSV warnings: ${parsed.errors.length}`, parsed.errors.slice(0, 3));
}

const bool = (v: string | undefined) => v?.trim().toLowerCase() === "true";
const num = (v: string | undefined) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const categories: string[] = [];
const catIndex = new Map<string, number>();
const sources: [string, string, string][] = [];
const srcIndex = new Map<string, number>();
const items: RawItem[] = [];
const skipped: string[] = [];
const usedIds = new Set<number>();

// Stable id from the item's name, so saved games survive catalogue updates.
function stableId(name: string): number {
  for (let attempt = 0; ; attempt++) {
    let h = 0x811c9dc5;
    const key = attempt ? `${name}#${attempt}` : name;
    for (let k = 0; k < key.length; k++) {
      h ^= key.charCodeAt(k);
      h = Math.imul(h, 0x01000193);
    }
    const id = (h >>> 0) % 2_000_000_000;
    if (!usedIds.has(id)) {
      usedIds.add(id);
      return id;
    }
  }
}

for (const r of parsed.data) {
  const name = r.name?.trim();
  const price = num(r.price_usd);
  // The game counts money in cents, so skip anything cheaper than one cent.
  if (!name || price < 0.01) {
    skipped.push(`${name || "(no name)"} at $${price}`);
    continue;
  }

  const cat = r.category?.trim() || "Other";
  if (!catIndex.has(cat)) {
    catIndex.set(cat, categories.length);
    categories.push(cat);
  }

  const srcKey = `${r.source_title}|${r.source_url}|${r.source_date}`;
  if (!srcIndex.has(srcKey)) {
    srcIndex.set(srcKey, sources.length);
    sources.push([r.source_title ?? "", r.source_url ?? "", r.source_date ?? ""]);
  }

  const item: RawItem = {
    i: stableId(name),
    n: name,
    c: catIndex.get(cat)!,
    p: price,
    s: srcIndex.get(srcKey)!,
  };
  if (bool(r.unique)) item.u = 1;
  if (bool(r.locked_until_signup)) item.l = 1;
  if (num(r.age_gate) > 0) item.a = num(r.age_gate);
  if (num(r.daily_cap) > 0) item.d = num(r.daily_cap);
  if (num(r.streak_days) > 0) item.k = num(r.streak_days);
  if (r.confidence && r.confidence !== "verified") item.f = r.confidence;
  if (r.tag) item.t = r.tag;
  if (r.impact) item.m = r.impact;
  if (r.own_group) item.o = r.own_group;
  if (r.requires) item.r = r.requires;
  if (num(r.good_per_1000_usd)) item.g = num(r.good_per_1000_usd);
  if (num(r.bad_per_1000_usd)) item.b = num(r.bad_per_1000_usd);
  if (num(r.min_notoriety)) item.y = num(r.min_notoriety);
  if (r.note) item.x = r.note;
  items.push(item);
}

// Link "requires" names to item ids, so the rules can check ownership.
const idByName = new Map(items.map((it) => [it.n, it.i]));
for (const it of items) {
  if (!it.r) continue;
  const id = idByName.get(it.r);
  if (id === undefined) console.warn(`requires not found: ${it.n} -> ${it.r}`);
  else it.q = id;
}

const out: CatalogueFile = {
  v: 1,
  builtFrom: input.endsWith("item-catalogue.csv") ? "full" : "sample",
  builtAt: new Date().toISOString(),
  categories,
  sources,
  items,
};

const json = JSON.stringify(out);
mkdirSync(join(root, "public"), { recursive: true });
writeFileSync(join(root, "public", "catalogue.json"), json);
mkdirSync(join(root, "src", "generated"), { recursive: true });
writeFileSync(join(root, "src", "generated", "catalogue.json"), json);
console.log(
  `catalogue: ${items.length} items, ${categories.length} categories from ${out.builtFrom} CSV`,
);
if (skipped.length) console.log(`skipped (under one cent): ${skipped.join("; ")}`);
