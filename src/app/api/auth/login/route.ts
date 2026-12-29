import { z } from "zod";
import { emailSchema, publicUser, startSession, verifyPassword, type UserDoc } from "@/server/auth";
import { getDb } from "@/server/db";
import { HttpError, assertSameOrigin, clientIp, handle, json, readJson } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";

const Body = z.object({ email: emailSchema, password: z.string().min(1).max(128) }).strict();

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  await rateLimit("login-ip", clientIp(req), 20, 900);
  const body = await readJson(req, Body);
  await rateLimit("login-email", body.email, 10, 900);
  const db = await getDb();
  const user = await db.collection<UserDoc>("users").findOne({ email: body.email });
  const ok = await verifyPassword(body.password, user?.passwordHash);
  if (!user || !ok) throw new HttpError(401, "bad_login", "Email or password is wrong.");
  await startSession(user._id);
  return json({ ok: true, user: publicUser(user) });
});
