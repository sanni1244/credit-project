import { categoryCounts } from "@/server/catalogue";
import { adultAllowed, currentUser } from "@/server/auth";
import { privateCache, publicCache } from "@/server/cache";
import { hasDb } from "@/server/db";
import { handle } from "@/server/http";

export const GET = handle(async (req) => {
  const adult = new URL(req.url).searchParams.get("adult") === "1";
  const adultOk = adult && hasDb() && adultAllowed(await currentUser());
  return Response.json({ categories: await categoryCounts(adultOk) }, { headers: adult ? privateCache : publicCache });
});
