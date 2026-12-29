import { z } from "zod";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { assertSameOrigin, handle, json, readJson } from "@/server/http";
import { importGuest, publicPlayer } from "@/server/players";
import { rateLimit } from "@/server/rate-limit";

const Body = z
  .object({
    owned: z
      .record(z.string().regex(/^\d{1,10}$/), z.number().int().min(1).max(1_000_000))
      .refine((o) => Object.keys(o).length <= 6000, "Too many items"),
  })
  .strict();

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const user = await requireUser();
  await rateLimit("import", user._id.toHexString(), 5, 3600);
  const body = await readJson(req, Body, 200_000);
  const db = await getDb();
  const { player, result } = await importGuest(db, user._id, user.adultOk, body.owned);
  return json({ ok: true, ...(result as object), player: publicPlayer(player) });
});
