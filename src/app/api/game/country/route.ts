import { z } from "zod";
import { COUNTRY_POLICIES } from "@/lib/conduct";
import { requireUser, termsCurrent } from "@/server/auth";
import { getDb } from "@/server/db";
import { HttpError, assertSameOrigin, handle, json, readJson } from "@/server/http";
import { countryAction, publicPlayer, type CountryAction } from "@/server/players";
import { rateLimit } from "@/server/rate-limit";

const keys = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
const pick = <K extends keyof typeof COUNTRY_POLICIES>(k: K) => z.enum(keys(COUNTRY_POLICIES[k].options)).optional();
const policies = { tax: pick("tax"), services: pick("services"), army: pick("army"), freedom: pick("freedom"), cut: pick("cut") };

const itemId = z.number().int().nonnegative().max(2_000_000_000);
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), itemId, ...policies }).strict(),
  z.object({ action: z.literal("update"), itemId, ...policies }).strict(),
  z.object({ action: z.literal("pause"), itemId }).strict(),
  z.object({ action: z.literal("resume"), itemId }).strict(),
  z.object({ action: z.literal("stop"), itemId }).strict(),
]);

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const user = await requireUser();
  if (!termsCurrent(user)) throw new HttpError(403, "terms", "Please accept the updated Terms to keep playing.");
  await rateLimit("country", user._id.toHexString(), 60, 60);
  const body = (await readJson(req, Body, 512)) as CountryAction;
  const { player, result } = await countryAction(await getDb(), user._id, body);
  return json({ ok: true, result, player: publicPlayer(player) });
});
