import { z } from "zod";
import { listItems } from "@/server/catalogue";
import { publicCache } from "@/server/cache";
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
  })
  .strict();

export const GET = handle(async (req) => {
  const params = Object.fromEntries(new URL(req.url).searchParams);
  const parsed = Query.safeParse(params);
  if (!parsed.success) throw new HttpError(400, "invalid_input", parsed.error.issues[0]?.message);
  if (hasDb()) await rateLimit("items", clientIp(req), 600, 60);
  // 18+ items are off for everyone while the setting is off, so one shared cached answer serves all players.
  const page = await listItems(parsed.data, false);
  return Response.json(page, { headers: publicCache });
});
