import { z } from "zod";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { assertSameOrigin, handle, json, readJson } from "@/server/http";
import { parseId, reportMessage } from "@/server/social";

const Body = z.object({ id: z.string().regex(/^[a-f0-9]{24}$/) }).strict();

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const user = await requireUser();
  const { id } = await readJson(req, Body, 256);
  await reportMessage(await getDb(), user, parseId(id));
  return json({ ok: true });
});
