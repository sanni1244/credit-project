import { z } from "zod";
import { GAME } from "@/config/game";
import { COMPANY_TYPES, OWN_SALARY, WAGES } from "@/lib/conduct";
import { requireUser, termsCurrent } from "@/server/auth";
import { getDb } from "@/server/db";
import { HttpError, assertSameOrigin, handle, json, readJson } from "@/server/http";
import { companyAction, publicPlayer } from "@/server/players";
import { rateLimit } from "@/server/rate-limit";

const keys = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
const staff = z.number().int().min(1).max(GAME.company.maxStaff);
const wage = z.enum(keys(WAGES));
const salary = z.enum(keys(OWN_SALARY));

const Body = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("create"),
      name: z.string().trim().min(2).max(40).regex(/^[\p{L}\p{N} .,&'!-]+$/u, "Use letters, numbers and simple punctuation."),
      type: z.enum(keys(COMPANY_TYPES)),
      staff,
      wage,
      salary,
    })
    .strict(),
  z.object({ action: z.literal("update"), staff: staff.optional(), wage: wage.optional(), salary: salary.optional() }).strict(),
  z.object({ action: z.literal("run"), months: z.number().int().min(1).max(GAME.company.maxMonthsPerRun) }).strict(),
  z.object({ action: z.literal("close") }).strict(),
]);

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const user = await requireUser();
  if (!termsCurrent(user)) throw new HttpError(403, "terms", "Please accept the updated Terms to keep playing.");
  await rateLimit("company", user._id.toHexString(), 60, 60);
  const body = await readJson(req, Body, 512);
  const { player, result } = await companyAction(await getDb(), user._id, body);
  return json({ ok: true, result, player: publicPlayer(player) });
});
