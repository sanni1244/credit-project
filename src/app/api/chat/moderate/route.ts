import { z } from "zod";
import { requireAdmin } from "@/server/auth";
import { getDb } from "@/server/db";
import { assertSameOrigin, handle, json, readJson } from "@/server/http";
import { moderateMessage, parseId } from "@/server/social";

const Body = z.object({ id: z.string().regex(/^[a-f0-9]{24}$/), action: z.enum(["delete", "clear"]) }).strict();

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  await requireAdmin();
  const { id, action } = await readJson(req, Body, 256);
  await moderateMessage(await getDb(), parseId(id), action);
  return json({ ok: true });
});
