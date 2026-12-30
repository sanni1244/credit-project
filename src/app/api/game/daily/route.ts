import { requireUser, termsCurrent } from "@/server/auth";
import { getDb } from "@/server/db";
import { HttpError, assertSameOrigin, handle, json } from "@/server/http";
import { claimDaily, publicPlayer } from "@/server/players";
import { rateLimit } from "@/server/rate-limit";

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const user = await requireUser();
  if (!termsCurrent(user)) throw new HttpError(403, "terms", "Please accept the updated Terms to keep playing.");
  await rateLimit("daily", user._id.toHexString(), 10, 60);
  const { player, result } = await claimDaily(await getDb(), user._id);
  return json({ ok: true, result, player: publicPlayer(player) });
});
