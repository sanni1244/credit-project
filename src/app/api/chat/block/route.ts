import { z } from "zod";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { assertSameOrigin, handle, json, readJson } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { parseId, setBlock } from "@/server/social";

const Body = z.object({ id: z.string().regex(/^[a-f0-9]{24}$/), on: z.boolean() }).strict();

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const user = await requireUser();
  await rateLimit("chat-block", user._id.toHexString(), 30, 60);
  const { id, on } = await readJson(req, Body, 256);
  await setBlock(await getDb(), user, parseId(id), on);
  return json({ ok: true });
});
