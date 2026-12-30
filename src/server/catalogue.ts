import "server-only";
import type { AnyBulkWriteOperation, Db, Filter, Sort } from "mongodb";
import bundled from "@/generated/catalogue.json";
import { GAME } from "@/config/game";
import type { CatalogueFile, CategoryCount, Item, ItemPage, ItemQuery, RawItem } from "@/lib/catalogue-types";
import { getDb, hasDb } from "./db";
import { HttpError } from "./http";

/** One item in the `items` collection. `sn` is a lowercase search string. */
export type ItemDoc = Omit<RawItem, "i" | "c" | "s"> & {
  _id: number;
  category: string;
  source: { title: string; url: string; date: string };
  sn: string;
  updatedAt: Date;
};

const seedFile = bundled as CatalogueFile;
export const searchText = (n: string, category: string, tag?: string) => `${n} ${category} ${tag ?? ""}`.toLowerCase();

function seedDoc(it: RawItem): ItemDoc {
  const { i, c, s, ...rest } = it;
  const [title, url, date] = seedFile.sources[s] ?? ["", "", ""];
  const category = seedFile.categories[c];
  return { ...rest, _id: i, category, source: { title, url, date }, sn: searchText(it.n, category, it.t), updatedAt: new Date() };
}

export function toItem(d: ItemDoc): Item {
  const { _id, source, sn, updatedAt, ...rest } = d;
  void sn;
  void updatedAt;
  return { ...rest, i: _id, src: source };
}

// ---------- caches (per server instance) ----------

const g = globalThis as unknown as {
  _seeded?: Promise<void>;
  _cats?: { at: number; value: CategoryCount[] };
  _itemCache?: Map<number, { at: number; item: Item | null }>;
};
const ITEM_TTL = 30_000;
const CAT_TTL = 60_000;
const itemCache = (g._itemCache ??= new Map());

export function clearCatalogueCache() {
  itemCache.clear();
  g._cats = undefined;
}

/** Adds bundled items the database doesn't have yet and builds the indexes. Never overwrites edits. */
async function ensureSeeded(db: Db) {
  g._seeded ??= (async () => {
    const col = db.collection<ItemDoc>("items");
    await Promise.all([
      col.createIndex({ p: 1, _id: 1 }),
      col.createIndex({ category: 1, p: 1, _id: 1 }),
      col.createIndex({ n: 1, _id: 1 }),
      col.createIndex({ category: 1, n: 1, _id: 1 }),
      col.createIndex({ n: 1 }, { unique: true, name: "unique_name" }),
    ]);
    if ((await col.estimatedDocumentCount()) < seedFile.items.length) {
      const ops: AnyBulkWriteOperation<ItemDoc>[] = seedFile.items.map((it) => {
        const doc = seedDoc(it);
        return { updateOne: { filter: { _id: doc._id }, update: { $setOnInsert: doc }, upsert: true } };
      });
      for (let k = 0; k < ops.length; k += 1000) await col.bulkWrite(ops.slice(k, k + 1000), { ordered: false });
    }
    await syncGameFields(db);
  })().catch((e) => {
    g._seeded = undefined;
    throw e;
  });
  await g._seeded;
}

// Game-rule fields come from the seed file and the admin editor never changes them, so when the
// rules change (FIELDS_VERSION) they are copied onto existing items. Admin edits (name, price, limits) stay.
const FIELDS_VERSION = "2026-12-30-conduct";
const GAME_FIELDS = ["g", "b", "m", "y", "q", "r", "e"] as const;

async function syncGameFields(db: Db) {
  const meta = db.collection<{ _id: string; version: string }>("meta");
  if ((await meta.findOne({ _id: "itemFields" }))?.version === FIELDS_VERSION) return;
  const ops: AnyBulkWriteOperation<ItemDoc>[] = seedFile.items.map((it) => {
    const set: Record<string, unknown> = {};
    const unset: Record<string, ""> = {};
    for (const f of GAME_FIELDS) {
      const v = (it as Record<string, unknown>)[f];
      if (v === undefined) unset[f] = "";
      else set[f] = v;
    }
    return { updateOne: { filter: { _id: it.i }, update: { ...(Object.keys(set).length ? { $set: set } : {}), ...(Object.keys(unset).length ? { $unset: unset } : {}) } } };
  });
  const col = db.collection<ItemDoc>("items");
  for (let k = 0; k < ops.length; k += 1000) await col.bulkWrite(ops.slice(k, k + 1000), { ordered: false });
  await meta.updateOne({ _id: "itemFields" }, { $set: { version: FIELDS_VERSION } }, { upsert: true });
  clearCatalogueCache();
}

async function itemsCol() {
  const db = await getDb();
  await ensureSeeded(db);
  return db.collection<ItemDoc>("items");
}

// ---------- in-memory fallback when no database is configured (local development) ----------

const fallbackDocs = () => seedFile.items.map(seedDoc);

// ---------- cursor pagination ----------

type Cursor = { k: number | string; id: number };
const encode = (c: Cursor) => Buffer.from(JSON.stringify(c)).toString("base64url");
function decode(s: string | undefined): Cursor | null {
  if (!s) return null;
  try {
    const c = JSON.parse(Buffer.from(s, "base64url").toString());
    if ((typeof c.k === "number" || typeof c.k === "string") && Number.isInteger(c.id)) return c;
  } catch {
    /* fall through */
  }
  throw new HttpError(400, "bad_cursor", "Bad page cursor.");
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function buildFilter(q: ItemQuery, adultOk: boolean): Filter<ItemDoc> {
  const and: Filter<ItemDoc>[] = [{ h: { $exists: false } }];
  if (!(GAME.adultCategoryEnabled && adultOk)) and.push({ a: { $exists: false } });
  if (q.category) and.push({ category: q.category });
  if (q.min !== undefined) and.push({ p: { $gte: q.min } });
  if (q.max !== undefined) and.push({ p: { $lte: q.max } });
  for (const word of (q.q ?? "").toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6)) {
    and.push({ sn: { $regex: escapeRegex(word) } });
  }
  return { $and: and };
}

const sortKey = (sort: ItemQuery["sort"]) => (sort === "name" ? "n" : "p");

function cursorFilter(q: ItemQuery, c: Cursor): Filter<ItemDoc> {
  const key = sortKey(q.sort);
  const op = q.sort === "price-desc" ? "$lt" : "$gt";
  return { $or: [{ [key]: { [op]: c.k } }, { [key]: c.k, _id: { [op]: c.id } }] } as Filter<ItemDoc>;
}

export async function listItems(q: ItemQuery, adultOk: boolean): Promise<ItemPage> {
  const cursor = decode(q.cursor);
  const key = sortKey(q.sort);
  const dir = q.sort === "price-desc" ? -1 : 1;

  if (!hasDb()) {
    const words = (q.q ?? "").toLowerCase().split(/\s+/).filter(Boolean);
    let docs = fallbackDocs().filter(
      (d) =>
        !d.h &&
        (!d.a || (GAME.adultCategoryEnabled && adultOk)) &&
        (!q.category || d.category === q.category) &&
        (q.min === undefined || d.p >= q.min) &&
        (q.max === undefined || d.p <= q.max) &&
        words.every((w) => d.sn.includes(w)),
    );
    const cmp = (a: ItemDoc, b: ItemDoc) => {
      const av = a[key] as number | string;
      const bv = b[key] as number | string;
      return (av < bv ? -1 : av > bv ? 1 : a._id - b._id) * dir;
    };
    docs.sort(cmp);
    const total = cursor ? null : docs.length;
    if (cursor) docs = docs.filter((d) => cmp(d, { ...d, [key]: cursor.k, _id: cursor.id } as ItemDoc) > 0);
    const page = docs.slice(0, q.limit);
    const last = page[q.limit - 1];
    return { items: page.map(toItem), total, nextCursor: last && docs.length > q.limit ? encode({ k: last[key] as number, id: last._id }) : null };
  }

  const col = await itemsCol();
  const base = buildFilter(q, adultOk);
  const filter = cursor ? { $and: [base, cursorFilter(q, cursor)] } : base;
  const sort: Sort = { [key]: dir, _id: dir };
  const [docs, total] = await Promise.all([
    col.find(filter).sort(sort).limit(q.limit + 1).toArray(),
    cursor ? Promise.resolve(null) : col.countDocuments(base),
  ]);
  const page = docs.slice(0, q.limit);
  const last = page[page.length - 1];
  return {
    items: page.map(toItem),
    total,
    nextCursor: docs.length > q.limit && last ? encode({ k: last[key] as number | string, id: last._id }) : null,
  };
}

export async function categoryCounts(adultOk: boolean): Promise<CategoryCount[]> {
  const showAdult = GAME.adultCategoryEnabled && adultOk;
  if (!showAdult && g._cats && Date.now() - g._cats.at < CAT_TTL) return g._cats.value;
  let value: CategoryCount[];
  if (!hasDb()) {
    const counts = new Map<string, number>();
    for (const d of fallbackDocs()) if (!d.h && (!d.a || showAdult)) counts.set(d.category, (counts.get(d.category) ?? 0) + 1);
    value = [...counts].map(([name, count]) => ({ name, count }));
  } else {
    const col = await itemsCol();
    const match: Filter<ItemDoc> = showAdult ? { h: { $exists: false } } : { h: { $exists: false }, a: { $exists: false } };
    const rows = await col
      .aggregate<{ _id: string; count: number }>([{ $match: match }, { $group: { _id: "$category", count: { $sum: 1 } } }])
      .toArray();
    value = rows.map((r) => ({ name: r._id, count: r.count }));
  }
  value.sort((a, b) => a.name.localeCompare(b.name));
  if (!showAdult) g._cats = { at: Date.now(), value };
  return value;
}

/** Looks items up by id, from the per-instance cache first. Hidden items are included so owners can sell them. */
export async function getItems(ids: number[]): Promise<Map<number, Item>> {
  const out = new Map<number, Item>();
  const missing: number[] = [];
  const now = Date.now();
  for (const id of new Set(ids)) {
    const hit = itemCache.get(id);
    if (hit && now - hit.at < ITEM_TTL) {
      if (hit.item) out.set(id, hit.item);
    } else missing.push(id);
  }
  if (missing.length) {
    const docs = hasDb()
      ? await (await itemsCol()).find({ _id: { $in: missing } }).toArray()
      : fallbackDocs().filter((d) => missing.includes(d._id));
    const found = new Map(docs.map((d) => [d._id, toItem(d)]));
    for (const id of missing) {
      const item = found.get(id) ?? null;
      itemCache.set(id, { at: now, item });
      if (item) out.set(id, item);
    }
    if (itemCache.size > 20_000) itemCache.clear();
  }
  return out;
}

export { itemsCol };
