import { z } from "zod";
import { listItems } from "@/server/catalogue";
import { privateCache, publicCache } from "@/server/cache";
import { adultAllowed, currentUser } from "@/server/auth";
import { HttpError, clientIp, handle } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { hasDb } from "@/server/db";

const num = z.coerce.number().finite().min(0).max(1e16);
const Query = z
  .object({
    q: z.string().trim().max(60).optional(),
    category: z.string().trim().min(1).max(60).optional(),
    min: num.optional(),
    max: num.optional(),
    sort: z.enum(["price-asc", "price-desc", "name"]).default("price-asc"),
    cursor: z.string().max(200).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(40),
    adult: z.literal("1").optional(),
  })
  .strict();

export const GET = handle(async (req) => {
  const params = Object.fromEntries(new URL(req.url).searchParams);
  const parsed = Query.safeParse(params);
  if (!parsed.success) throw new HttpError(400, "invalid_input", parsed.error.issues[0]?.message);
  if (hasDb()) await rateLimit("items", clientIp(req), 600, 60);
  // Most requests get one shared cached answer without 18+ items. Signed-in adults ask with adult=1,
  // which is checked against their session and answered privately (a different URL, so never shared).
  const { adult, ...query } = parsed.data;
  const adultOk = adult === "1" && hasDb() && adultAllowed(await currentUser());
  const page = await listItems(query, adultOk);
  return Response.json(page, { headers: adult ? privateCache : publicCache });
});
