import { z } from "zod";
import { MIN_AGE, TERMS_VERSION } from "@/config/legal";
import { publicUser, requireUser, type UserDoc } from "@/server/auth";
import { getDb } from "@/server/db";
import { assertSameOrigin, handle, json, readJson } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";

const Body = z
  .object({
    over18: z.literal(true, { message: `You need to be ${MIN_AGE} or older to keep playing with an account.` }),
    acceptTerms: z.literal(true, { message: "Please accept the Terms to keep playing." }),
  })
  .strict();

/** For accounts made before the current Terms: confirm age and accept the latest version. */
export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const user = await requireUser();
  await rateLimit("terms", user._id.toHexString(), 20, 3600);
  await readJson(req, Body);
  const now = new Date();
  const db = await getDb();
  const updated = await db
    .collection<UserDoc>("users")
    .findOneAndUpdate(
      { _id: user._id },
      { $set: { adultOk: true, adultConfirmedAt: user.adultConfirmedAt ?? now, termsVersion: TERMS_VERSION, termsAcceptedAt: now } },
      { returnDocument: "after" },
    );
  return json({ ok: true, user: publicUser(updated ?? user) });
});
