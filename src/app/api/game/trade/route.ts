import { z } from "zod";
import { GAME } from "@/config/game";
import { adultAllowed, requireUser, termsCurrent } from "@/server/auth";
import { HttpError } from "@/server/http";
import { getDb } from "@/server/db";
import { assertSameOrigin, handle, json, readJson } from "@/server/http";
import { publicPlayer, trade } from "@/server/players";
import { rateLimit } from "@/server/rate-limit";

const Body = z
  .object({
    itemId: z.number().int().nonnegative().max(2_000_000_000),
    side: z.enum(["buy", "sell"]),
    qty: z.number().int().min(1).max(GAME.maxQtyPerRequest),
  })
  .strict();

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const user = await requireUser();
  if (!termsCurrent(user)) throw new HttpError(403, "terms", "Please accept the updated Terms to keep playing.");
  await rateLimit("trade", user._id.toHexString(), 120, 60);
  const body = await readJson(req, Body, 512);
  const db = await getDb();
  const { player, result } = await trade(db, user._id, adultAllowed(user), body.itemId, body.side, body.qty);
  return json({ ok: true, ...(result as object), player: publicPlayer(player) });
});
