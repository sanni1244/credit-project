import { requireAdmin } from "@/server/auth";
import { getDb } from "@/server/db";
import { handle, json } from "@/server/http";
import { visitorStats } from "@/server/visitors";

export const GET = handle(async () => {
  await requireAdmin();
  return json({ ok: true, stats: await visitorStats(await getDb()) });
});
