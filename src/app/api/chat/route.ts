import { z } from "zod";
import { requireUser, termsCurrent } from "@/server/auth";
import { getDb } from "@/server/db";
import { HttpError, assertSameOrigin, handle, json, readJson } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { CHANNELS, listMessages, parseId, postMessage } from "@/server/social";

const Query = z
  .object({
    ch: z.enum(CHANNELS).optional(),
    dm: z.string().regex(/^[a-f0-9]{24}$/).optional(),
    since: z.coerce.number().int().nonnegative().optional(),
  })
  .strict()
  .refine((q) => Boolean(q.ch) !== Boolean(q.dm), "Pick a channel or a player.");

const Body = z
  .object({
    ch: z.enum(CHANNELS).optional(),
    dm: z.string().regex(/^[a-f0-9]{24}$/).optional(),
    body: z.string().max(2000),
  })
  .strict()
  .refine((q) => Boolean(q.ch) !== Boolean(q.dm), "Pick a channel or a player.");

async function player() {
  const user = await requireUser();
  if (!termsCurrent(user)) throw new HttpError(403, "terms", "Please accept the updated Terms to use chat.");
  return user;
}

export const GET = handle(async (req) => {
  const user = await player();
  const parsed = Query.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) throw new HttpError(400, "invalid_input", parsed.error.issues[0]?.message);
  await rateLimit("chat-read", user._id.toHexString(), 120, 60);
  const q = parsed.data;
  const messages = await listMessages(await getDb(), user, q.ch ? { ch: q.ch } : { dm: parseId(q.dm!) }, q.since);
  return json({ ok: true, messages });
});

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const user = await player();
  const body = await readJson(req, Body, 4096);
  const message = await postMessage(await getDb(), user, body.ch ? { ch: body.ch } : { dm: parseId(body.dm!) }, body.body);
  return json({ ok: true, message });
});
