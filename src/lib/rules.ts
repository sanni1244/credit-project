// Buy rules shared by the browser and the server, so both agree on what is allowed.
import { GAME } from "@/config/game";
import type { RuleItem } from "./catalogue-types";
import { lockOf, type Progress } from "./progress";

export type BlockReason =
  | "signup"
  | "signup-gate"
  | "owned"
  | "cap"
  | "funds"
  | "group"
  | "adult"
  | "requires"
  | "notoriety"
  | "unavailable"
  | "restricted"
  | "one-each"
  | "too-good"
  | "too-evil"
  | "stage"
  | "streak";

export type RuleState = {
  balanceCents: number;
  owned: Record<string, number>;
  today: { day: string; counts: Record<string, number> };
  signedUp: boolean;
  adultAllowed: boolean;
  /** Villain level (0 to 10), from the Saint vs Villain meters. */
  notoriety?: number;
  /** Saint level (0 to 10). */
  saint?: number;
  /** All the money that came in on top of the starting fortune (earning, rewards, events, profits). */
  incomeCents?: number;
  /** Stage reached and play streak, for the progression locks. */
  progress?: Progress;
};

export const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);
export const priceCents = (item: Pick<RuleItem, "p">) => Math.round(item.p * 100);
/** What selling one returns: full price, or less for items that earn. */
export const sellCents = (item: Pick<RuleItem, "p" | "e">) =>
  item.e ? Math.floor(priceCents(item) * GAME.earning.sellBackShare) : priceCents(item);
export const fortuneCents = Math.round(GAME.fortuneUsd * 100);
export const gateCents = Math.round(GAME.signupGateUsd * 100);

/**
 * Money math in one place. Everything you've had = the fortune plus all money that came in since.
 * Spent = everything you've had minus what's left, so it can't pass 100% when money comes in later.
 */
export function moneyOf(s: { balanceCents: number; incomeCents?: number }) {
  const totalCents = fortuneCents + Math.max(0, s.incomeCents ?? 0);
  const spentCents = Math.max(0, totalCents - s.balanceCents);
  return { totalCents, spentCents, incomeCents: totalCents - fortuneCents, share: totalCents > 0 ? spentCents / totalCents : 0 };
}

/** How many of `item` can be bought now (up to `want`), and why not more. */
export function buyLimit(
  s: RuleState,
  item: RuleItem & { category?: string },
  want: number,
  ownedGroups: Set<string>,
): { qty: number; reason?: BlockReason } {
  if (item.h) return { qty: 0, reason: "unavailable" };
  if (item.p > GAME.maxBuyPriceUsd) return { qty: 0, reason: "restricted" };
  if (item.a && !(GAME.adultCategoryEnabled && s.adultAllowed)) return { qty: 0, reason: "adult" };
  if (item.l && !s.signedUp) return { qty: 0, reason: "signup" };
  if (item.q !== undefined && !(s.owned[item.q] > 0)) return { qty: 0, reason: "requires" };
  const lock = s.progress && !(s.owned[item.i] > 0) ? lockOf(item, s.progress) : null;
  if (lock) return { qty: 0, reason: lock.kind };
  const villain = s.notoriety ?? 0;
  const saint = s.saint ?? 0;
  if (item.y && saint >= GAME.conduct.shadyRefusedAtSaint && saint > villain) return { qty: 0, reason: "too-good" };
  if (item.y && villain < item.y) return { qty: 0, reason: "notoriety" };
  if (item.g && villain >= GAME.conduct.goodRefusedAtVillain && villain > saint) return { qty: 0, reason: "too-evil" };
  const have = s.owned[item.i] ?? 0;
  if (item.o && have === 0 && ownedGroups.has(item.o)) return { qty: 0, reason: "group" };

  const cost = priceCents(item);
  let qty = Math.max(0, Math.floor(want));
  let reason: BlockReason | undefined;
  const cap = (n: number, r: BlockReason) => {
    if (n < qty) {
      qty = Math.max(0, n);
      reason = r;
    }
  };

  if (item.u) cap(1 - have, "owned");
  else if (item.p > GAME.oneEachAboveUsd) cap(1 - have, "one-each");
  if (item.d) {
    const boughtToday = s.today.day === dayKey() ? (s.today.counts[item.i] ?? 0) : 0;
    cap(item.d - boughtToday, "cap");
  }
  if (cost > 0) cap(Math.floor(s.balanceCents / cost), "funds");
  if (!s.signedUp && cost > 0) {
    const room = gateCents - moneyOf(s).spentCents;
    cap(Math.floor(room / cost), "signup-gate");
  }
  return { qty, reason: qty < want ? reason : undefined };
}

export function ownedGroupsOf(owned: Record<string, number>, byId: Map<number, Pick<RuleItem, "o">>) {
  const g = new Set<string>();
  for (const id of Object.keys(owned)) {
    const o = byId.get(Number(id))?.o;
    if (o && owned[id] > 0) g.add(o);
  }
  return g;
}
