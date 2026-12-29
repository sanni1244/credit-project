import { z } from "zod";
import { requireAdmin } from "@/server/auth";
import { getDb } from "@/server/db";
import { assertSameOrigin, handle, json, readJson } from "@/server/http";
import { setCounting, visitorStats } from "@/server/visitors";

const Body = z.object({ countingEnabled: z.boolean() }).strict();

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  await requireAdmin();
  const body = await readJson(req, Body, 256);
  const db = await getDb();
  await setCounting(db, body.countingEnabled);
  return json({ ok: true, stats: await visitorStats(db) });
});
