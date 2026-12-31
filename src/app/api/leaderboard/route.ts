import { getDb, hasDb } from "@/server/db";
import { clientIp, handle, json } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { leaderboards } from "@/server/social";

const g = globalThis as unknown as { _board?: { at: number; data: Awaited<ReturnType<typeof leaderboards>> } };

export const GET = handle(async (req) => {
  if (!hasDb()) return json({ ok: true, richest: [], poorest: [], at: Date.now() });
  await rateLimit("leaderboard", clientIp(req), 60, 60);
  // One shared answer for a minute per server, so a busy board costs one query a minute.
  if (!g._board || Date.now() - g._board.at > 60_000) g._board = { at: Date.now(), data: await leaderboards(await getDb()) };
  return json({ ok: true, ...g._board.data }, 200, { "Cache-Control": "public, max-age=30, s-maxage=60" });
});
