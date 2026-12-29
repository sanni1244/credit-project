import { z } from "zod";
import { requireAdmin } from "@/server/auth";
import { clearCatalogueCache, itemsCol, searchText, type ItemDoc } from "@/server/catalogue";
import { HttpError, assertSameOrigin, handle, json, readJson } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { nameId } from "@/lib/ids";

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const text = (max: number) => z.string().trim().min(1).max(max);
const price = z.number().finite().min(0.01).max(1e15);
const cap = z.number().int().min(1).max(1_000_000);

export const GET = handle(async (req) => {
  await requireAdmin();
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 60);
  const col = await itemsCol();
  const filter = q ? { sn: { $regex: escapeRegex(q.toLowerCase()) } } : {};
  const [items, total] = await Promise.all([col.find(filter).sort({ n: 1 }).limit(50).toArray(), col.estimatedDocumentCount()]);
  return json({ ok: true, total, items });
});

const Update = z
  .object({
    id: z.number().int().nonnegative(),
    changes: z
      .object({
        n: text(120),
        category: text(60),
        p: price,
        d: cap,
        u: z.boolean(),
        l: z.boolean(),
        h: z.boolean(),
        x: z.string().trim().max(200),
      })
      .partial()
      .strict()
      .refine((c) => Object.keys(c).length > 0, "Nothing to change"),
  })
  .strict();

const Create = z
  .object({
    n: text(120),
    category: text(60),
    p: price,
    d: cap.default(100),
    u: z.boolean().default(false),
    x: z.string().trim().max(200).default(""),
    sourceTitle: z.string().trim().max(120).default("Added by admin"),
    sourceUrl: z.union([z.literal(""), z.string().url().max(500).startsWith("https://")]).default(""),
  })
  .strict();

const Body = z.union([z.object({ update: Update }).strict(), z.object({ create: Create }).strict()]);

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const admin = await requireAdmin();
  await rateLimit("admin-items", admin._id.toHexString(), 120, 60);
  const body = await readJson(req, Body, 4096);
  const col = await itemsCol();

  if ("update" in body) {
    const { id, changes } = body.update;
    const $set: Record<string, unknown> = { updatedAt: new Date() };
    const $unset: Record<string, ""> = {};
    for (const [k, v] of Object.entries(changes)) {
      // Flags are stored only when on, matching the catalogue format.
      if (typeof v === "boolean" && k !== "x") {
        if (v) $set[k] = 1;
        else $unset[k] = "";
      } else if (k === "x" && v === "") $unset.x = "";
      else $set[k] = v;
    }
    if (changes.n || changes.category) {
      const current = await col.findOne({ _id: id });
      if (!current) throw new HttpError(404, "unknown_item", "Item not found.");
      $set.sn = searchText(changes.n ?? current.n, changes.category ?? current.category, current.t);
    }
    if (changes.n) {
      const clash = await col.findOne({ n: changes.n, _id: { $ne: id } });
      if (clash) throw new HttpError(409, "name_taken", "Another item already has that name.");
    }
    const res = await col.findOneAndUpdate(
      { _id: id },
      Object.keys($unset).length ? { $set, $unset } : { $set },
      { returnDocument: "after" },
    );
    if (!res) throw new HttpError(404, "unknown_item", "Item not found.");
    clearCatalogueCache();
    return json({ ok: true, item: res });
  }

  const c = body.create;
  if (await col.findOne({ n: c.n })) throw new HttpError(409, "name_taken", "An item with that name already exists.");
  let id = nameId(c.n);
  for (let attempt = 1; await col.findOne({ _id: id }); attempt++) id = nameId(c.n, attempt);
  const doc: ItemDoc = {
    _id: id,
    n: c.n,
    category: c.category,
    p: c.p,
    d: c.d,
    ...(c.u ? { u: 1 as const } : {}),
    ...(c.x ? { x: c.x } : {}),
    f: "admin",
    sn: searchText(c.n, c.category),
    source: { title: c.sourceTitle, url: c.sourceUrl, date: new Date().toISOString().slice(0, 10) },
    updatedAt: new Date(),
  };
  await col.insertOne(doc);
  clearCatalogueCache();
  return json({ ok: true, item: doc }, 201);
});
