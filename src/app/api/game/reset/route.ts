import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { assertSameOrigin, handle, json } from "@/server/http";
import { publicPlayer, resetPlayer } from "@/server/players";
import { rateLimit } from "@/server/rate-limit";

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const user = await requireUser();
  await rateLimit("reset", user._id.toHexString(), 10, 3600);
  const { player } = await resetPlayer(await getDb(), user._id);
  return json({ ok: true, player: publicPlayer(player) });
});
