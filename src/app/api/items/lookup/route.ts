import { z } from "zod";
import { getItems } from "@/server/catalogue";
import { privateCache } from "@/server/cache";
import { assertSameOrigin, clientIp, handle, readJson } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { hasDb } from "@/server/db";

const Body = z.object({ ids: z.array(z.number().int().nonnegative().max(2_000_000_000)).max(1000) }).strict();

/** Details for specific items, such as the ones a player owns. */
export const POST = handle(async (req) => {
  assertSameOrigin(req);
  if (hasDb()) await rateLimit("lookup", clientIp(req), 120, 60);
  const { ids } = await readJson(req, Body, 16_384);
  const items = await getItems(ids);
  return Response.json({ items: [...items.values()] }, { headers: privateCache });
});
