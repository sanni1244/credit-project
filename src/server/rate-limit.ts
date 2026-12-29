import "server-only";
import { getDb } from "./db";
import { HttpError, hashKey } from "./http";

/** Fixed-window limit stored in MongoDB, so it holds across serverless instances. */
export async function rateLimit(bucket: string, who: string, limit: number, windowSec: number) {
  const db = await getDb();
  const windowStart = Math.floor(Date.now() / 1000 / windowSec);
  const _id = `${bucket}:${hashKey(who)}:${windowStart}`;
  const res = await db.collection<{ _id: string; n: number; expiresAt: Date }>("rateLimits").findOneAndUpdate(
    { _id },
    { $inc: { n: 1 }, $setOnInsert: { expiresAt: new Date((windowStart + 1) * windowSec * 1000 + 60_000) } },
    { upsert: true, returnDocument: "after" },
  );
  if ((res?.n ?? 0) > limit) throw new HttpError(429, "too_many_requests", "Too many requests. Try again soon.");
}
