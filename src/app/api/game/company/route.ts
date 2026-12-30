import { z } from "zod";
import { GAME } from "@/config/game";
import { COMPANY_TYPES, POLICIES } from "@/lib/conduct";
import { requireUser, termsCurrent } from "@/server/auth";
import { getDb } from "@/server/db";
import { HttpError, assertSameOrigin, handle, json, readJson } from "@/server/http";
import { companyAction, publicPlayer, type CompanyAction } from "@/server/players";
import { rateLimit } from "@/server/rate-limit";

const keys = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
const staff = z.number().int().min(1).max(Math.max(...Object.values(GAME.company.sizes).map((s) => s.maxStaff)));
const size = z.enum(keys(GAME.company.sizes));
const pick = <K extends keyof typeof POLICIES>(k: K) => z.enum(keys(POLICIES[k].options)).optional();
const policies = {
  wage: pick("wage"),
  bonus: pick("bonus"),
  benefits: pick("benefits"),
  hours: pick("hours"),
  quality: pick("quality"),
  salary: pick("salary"),
};

const Body = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("create"),
      size,
      name: z.string().trim().min(2).max(40).regex(/^[\p{L}\p{N} .,&'!-]+$/u, "Use letters, numbers and simple punctuation."),
      type: z.enum(keys(COMPANY_TYPES)),
      staff,
      ...policies,
    })
    .strict(),
  z.object({ action: z.literal("update"), size, staff: staff.optional(), ...policies }).strict(),
  z.object({ action: z.literal("run"), size, months: z.number().int().min(1).max(GAME.company.maxMonthsPerRun) }).strict(),
  z.object({ action: z.literal("close"), size }).strict(),
]);

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const user = await requireUser();
  if (!termsCurrent(user)) throw new HttpError(403, "terms", "Please accept the updated Terms to keep playing.");
  await rateLimit("company", user._id.toHexString(), 60, 60);
  const body = (await readJson(req, Body, 1024)) as CompanyAction;
  const { player, result } = await companyAction(await getDb(), user._id, body);
  return json({ ok: true, result, player: publicPlayer(player) });
});
