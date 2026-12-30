import { z } from "zod";
import { requireUser, termsCurrent } from "@/server/auth";
import { getDb } from "@/server/db";
import { HttpError, assertSameOrigin, handle, json, readJson } from "@/server/http";
import { collectIncome, publicPlayer, setEarning } from "@/server/players";
import { rateLimit } from "@/server/rate-limit";

// { on: true | false } turns earning on or off; {} just pays in what was earned so far.
const Body = z.object({ on: z.boolean().optional() }).strict();

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const user = await requireUser();
  if (!termsCurrent(user)) throw new HttpError(403, "terms", "Please accept the updated Terms to keep playing.");
  await rateLimit("earn", user._id.toHexString(), 30, 60);
  const body = await readJson(req, Body, 128);
  const db = await getDb();
  const { player } = body.on === undefined ? await collectIncome(db, user._id) : await setEarning(db, user._id, body.on);
  return json({ ok: true, player: publicPlayer(player) });
});
