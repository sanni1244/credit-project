import "server-only";
import { GAME } from "@/config/game";
import type { Item } from "@/lib/catalogue-types";
import { monthOf, type Company, type Country } from "@/lib/conduct";
import file from "../../data/events.json";

/** [id, scope, kind, value, title, body]. See scripts/make-events.py. */
type Raw = [number, string, "f" | "v" | "s" | "g" | "e", number, string, string];

export type GameEvent = { id: number; at: number; title: string; body: string; amountCents: number; away?: boolean };

const all = (file as unknown as { events: Raw[] }).events;
const byScope = new Map<string, Raw[]>();
for (const e of all) {
  const list = byScope.get(e[1]) ?? [];
  list.push(e);
  byScope.set(e[1], list);
}
export const EVENT_COUNT = all.length;

export type EventContext = {
  balanceCents: number;
  owned: Record<string, number>;
  items: Map<number, Item>;
  companies?: Company[];
  countries?: Country[];
  incomePerHourCents?: number;
  /** Only pick something that goes wrong (used after a long time away). */
  troubleOnly?: boolean;
};

const pick = <T>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
const pickOrNone = <T>(xs: T[]): T | undefined => (xs.length ? pick(xs) : undefined);
const plainName = (n: string) => n.replace(/^Buy (the )?/, "").replace(/ \(satire\)$/, "");

/** Picks an event that fits what the player has, and works out what it does to their balance. */
export function rollEvent(ctx: EventContext): GameEvent | null {
  for (let tries = 0; tries < (ctx.troubleOnly ? 30 : 1); tries++) {
    const ev = rollOnce(ctx);
    if (ev && (!ctx.troubleOnly || ev.amountCents < 0)) return ev;
  }
  return null;
}

function rollOnce(ctx: EventContext): GameEvent | null {
  const country = ctx.countries?.length ? pickOrNone(ctx.countries.filter((c) => !c.paused)) : undefined;
  // What the player owns, by category.
  const cats = new Map<string, { value: number; names: string[] }>();
  for (const [id, qty] of Object.entries(ctx.owned)) {
    const it = ctx.items.get(Number(id));
    if (!it || qty <= 0) continue;
    const c = cats.get(it.category) ?? { value: 0, names: [] };
    c.value += it.p * qty;
    c.names.push(plainName(it.n));
    cats.set(it.category, c);
  }
  const ownedScopes = [...cats.keys()].map((c) => `c:${c}`).filter((s) => byScope.has(s));
  const companies = (ctx.companies ?? []).filter((c) => !c.paused);

  const choices: [string[], number][] = [[["any"], 3]];
  if (ownedScopes.length) choices.push([ownedScopes, 3]);
  if (companies.length) choices.push([["co", ...companies.map((c) => `co:${c.type}`)], 3]);
  if (country) choices.push([["country"], 2]);
  if ((ctx.incomePerHourCents ?? 0) > 0) choices.push([["earn"], 1]);
  let r = Math.random() * choices.reduce((n, [, w]) => n + w, 0);
  let scopes = choices[0][0];
  for (const [s, w] of choices) {
    if ((r -= w) <= 0) {
      scopes = s;
      break;
    }
  }
  const scope = pick(scopes);
  const list = byScope.get(scope);
  if (!list?.length) return null;
  const [id, , kind, v, title, body] = pick(list);

  const company = scope.startsWith("co:") ? companies.find((c) => `co:${c.type}` === scope) : pick(companies);
  const cat = scope.startsWith("c:") ? cats.get(scope.slice(2)) : undefined;
  let base = 0;
  // Once you're broke, events about your money are sized from the starting fortune instead.
  if (kind === "f") base = ctx.balanceCents > 0 ? ctx.balanceCents : GAME.fortuneUsd * 100 * 0.01;
  else if (kind === "v") base = (cat?.value ?? 0) * 100;
  else if (kind === "s") base = company ? monthOf(company).revenueCents : 0;
  else if (kind === "g") base = country ? (country.gdpUsd * 100) / 12 : 0;
  else if (kind === "e") base = ctx.incomePerHourCents ?? 0;
  let amountCents = Math.round(base * v);
  // A good event never pays more than 2% of the starting fortune. A bad one can take what you have and
  // up to 0.5% of the starting fortune more, so an unlucky player can end up below zero.
  const fortune = GAME.fortuneUsd * 100;
  amountCents = Math.max(-(Math.max(0, ctx.balanceCents) + Math.round(fortune * 0.005)), Math.min(Math.round(fortune * 0.02), amountCents));
  if (amountCents === 0) return null;

  const fill = (s: string) =>
    s
      .replaceAll("{item}", cat ? pick(cat.names) : "")
      .replaceAll("{company}", company?.name ?? "your company")
      .replaceAll("{country}", country?.name ?? "your country");
  return { id, at: Date.now(), title: fill(title), body: fill(body), amountCents };
}

/** Time online between events. */
export const EVENT_EVERY_MS = GAME.events.onlineMinutes * 60_000;
