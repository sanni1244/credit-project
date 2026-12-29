import { currentUser, publicUser } from "@/server/auth";
import { getDb, hasDb } from "@/server/db";
import { handle, json } from "@/server/http";
import { loadPlayer, publicPlayer } from "@/server/players";

export const GET = handle(async () => {
  if (!hasDb()) return json({ ok: true, user: null, player: null, db: false });
  const user = await currentUser();
  if (!user) return json({ ok: true, user: null, player: null, db: true });
  const player = await loadPlayer(await getDb(), user._id);
  return json({ ok: true, user: publicUser(user), player: publicPlayer(player), db: true });
});
