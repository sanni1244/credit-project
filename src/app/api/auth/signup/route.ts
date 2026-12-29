import { MongoServerError } from "mongodb";
import { z } from "zod";
import { emailSchema, hashPassword, nameSchema, passwordSchema, publicUser, startSession, type UserDoc } from "@/server/auth";
import { getDb } from "@/server/db";
import { HttpError, assertSameOrigin, clientIp, handle, json, readJson } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { ObjectId } from "mongodb";
import { MIN_AGE, TERMS_VERSION } from "@/config/legal";

const Body = z
  .object({
    email: emailSchema,
    password: passwordSchema,
    name: nameSchema,
    over18: z.literal(true, { message: `You need to be ${MIN_AGE} or older to sign up.` }),
    acceptTerms: z.literal(true, { message: "Please accept the Terms to sign up." }),
  })
  .strict();

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  await rateLimit("signup", clientIp(req), 5, 3600);
  const body = await readJson(req, Body);
  const db = await getDb();
  const user: UserDoc = {
    _id: new ObjectId(),
    email: body.email,
    name: body.name,
    passwordHash: await hashPassword(body.password),
    adultOk: true,
    adultConfirmedAt: new Date(),
    termsVersion: TERMS_VERSION,
    termsAcceptedAt: new Date(),
    createdAt: new Date(),
  };
  try {
    await db.collection<UserDoc>("users").insertOne(user);
  } catch (e) {
    if (e instanceof MongoServerError && e.code === 11000) {
      throw new HttpError(409, "email_taken", "That email already has an account. Try logging in.");
    }
    throw e;
  }
  await startSession(user._id);
  return json({ ok: true, user: publicUser(user) }, 201);
});
