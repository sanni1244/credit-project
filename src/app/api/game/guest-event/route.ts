import { z } from "zod";
import { GAME } from "@/config/game";
import { getItems } from "@/server/catalogue";
import { hasDb } from "@/server/db";
import { rollEvent } from "@/server/events";
import { assertSameOrigin, clientIp, handle, json, readJson } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";

// Guests keep their game in the browser, so this only picks an event for what they say they own.
// It changes nothing on the server; the browser applies the amount to the guest's own save.
const Body = z
  .object({
    balanceCents: z.number().int().min(0).max(Math.round(GAME.maxBalanceUsd * 100)),
    owned: z.record(z.string().regex(/^\d{1,10}$/), z.number().int().min(1).max(GAME.maxQtyPerRequest)),
  })
  .strict();

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  if (hasDb()) await rateLimit("guest-event", clientIp(req), 30, 3600);
  const body = await readJson(req, Body, 64_000);
  const ids = Object.keys(body.owned).slice(0, 2000).map(Number);
  const items = await getItems(ids);
  const event = rollEvent({ balanceCents: body.balanceCents, owned: body.owned, items });
  return json({ ok: true, event });
});
