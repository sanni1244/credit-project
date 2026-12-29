import { z } from "zod";
import { getDb, hasDb } from "@/server/db";
import { assertSameOrigin, clientIp, handle, json, readJson } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { getSettings, recordHeartbeat } from "@/server/visitors";

const Body = z.object({ visitorId: z.string().uuid() }).strict();

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  if (!hasDb()) return json({ ok: true, counted: false });
  const body = await readJson(req, Body, 256);
  await rateLimit("heartbeat", clientIp(req), 300, 60);
  const db = await getDb();
  if (!(await getSettings(db)).countingEnabled) return json({ ok: true, counted: false });
  await recordHeartbeat(db, body.visitorId);
  return json({ ok: true, counted: true });
});
