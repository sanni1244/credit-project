import { z } from "zod";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { assertSameOrigin, handle, json, readJson } from "@/server/http";
import { dismissEvent, publicPlayer } from "@/server/players";
import { rateLimit } from "@/server/rate-limit";

// Marks a random event as read.
const Body = z.object({ at: z.number().int().positive() }).strict();

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const user = await requireUser();
  await rateLimit("events", user._id.toHexString(), 60, 60);
  const { at } = await readJson(req, Body, 128);
  const { player } = await dismissEvent(await getDb(), user._id, at);
  return json({ ok: true, player: publicPlayer(player) });
});
