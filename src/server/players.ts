import "server-only";
import { ObjectId, type Db } from "mongodb";
import { GAME } from "@/config/game";
import { buyLimit, dayKey, fortuneCents, gateCents, ownedGroupsOf, priceCents, sellCents, type BlockReason } from "@/lib/rules";
import { COMPANY_TYPES, OWN_SALARY, WAGES, conductOf, incomePerHourCents, levelOf, monthOf, type Company, type Points } from "@/lib/conduct";
import { getItems } from "./catalogue";
import { HttpError } from "./http";

export type PlayerDoc = {
  _id: ObjectId; // same as the user's id
  balanceCents: number;
  owned: Record<string, number>;
  today: { day: string; counts: Record<string, number> };
  version: number;
  importedGuest: boolean;
  /** Earning switch, and when income was last paid in. */
  earnOn?: boolean;
  earnSince?: Date;
  /** Income per hour (cents) from what the player owns, kept up to date on every change. */
  incomeRate?: number;
  company?: Company | null;
  /** Points kept from companies the player closed. */
  pastPoints?: Points;
  createdAt: Date;
  updatedAt: Date;
};

const fresh = (userId: ObjectId): PlayerDoc => ({
  _id: userId,
  balanceCents: fortuneCents,
  owned: {},
  today: { day: dayKey(), counts: {} },
  version: 0,
  importedGuest: false,
  createdAt: new Date(),
  updatedAt: new Date(),
});

export const publicPlayer = (p: PlayerDoc) => ({
  balanceCents: p.balanceCents,
  owned: p.owned,
  today: p.today,
  version: p.version,
  importedGuest: p.importedGuest,
  earnOn: Boolean(p.earnOn),
  incomePerHourCents: p.incomeRate ?? 0,
  company: p.company ?? null,
  extraPoints: extraPointsOf(p),
});

/** Points that don't come from owned items: past companies plus the current one. */
export function extraPointsOf(p: Pick<PlayerDoc, "company" | "pastPoints">): Points {
  return {
    good: (p.pastPoints?.good ?? 0) + (p.company?.good ?? 0),
    bad: (p.pastPoints?.bad ?? 0) + (p.company?.bad ?? 0),
  };
}

const MAX_BALANCE_CENTS = fortuneCents * 100;

/** Pays in income earned since the last change, if the switch is on (capped for time away). */
function settleIncome(p: PlayerDoc, now = new Date()): PlayerDoc {
  if (!p.earnOn || !p.incomeRate) return { ...p, earnSince: now };
  const since = p.earnSince ? p.earnSince.getTime() : now.getTime();
  const hours = Math.min(GAME.earning.maxOfflineHours, Math.max(0, (now.getTime() - since) / 3_600_000));
  const paid = Math.floor(p.incomeRate * hours);
  return { ...p, balanceCents: Math.min(MAX_BALANCE_CENTS, p.balanceCents + paid), earnSince: now };
}

export async function loadPlayer(db: Db, userId: ObjectId): Promise<PlayerDoc> {
  const col = db.collection<PlayerDoc>("players");
  const found = await col.findOne({ _id: userId });
  if (found) return found;
  const p = fresh(userId);
  await col.updateOne({ _id: userId }, { $setOnInsert: p }, { upsert: true });
  return (await col.findOne({ _id: userId }))!;
}

type Changed = {
  next: Partial<Pick<PlayerDoc, "balanceCents" | "owned" | "today" | "importedGuest" | "earnOn" | "company" | "pastPoints">>;
  result: unknown;
};
type Change = (p: PlayerDoc) => Changed | Promise<Changed>;

/**
 * Applies a change with optimistic locking, retrying if another request changed the player first.
 * Income earned so far is paid in first, so every change starts from an up-to-date balance.
 */
async function mutate(db: Db, userId: ObjectId, change: Change) {
  const col = db.collection<PlayerDoc>("players");
  for (let attempt = 0; attempt < 5; attempt++) {
    const p0 = await loadPlayer(db, userId);
    const p = settleIncome(p0);
    const { next, result } = await change(p);
    const owned = next.owned ?? p.owned;
    const items = await getItems(Object.keys(owned).map(Number));
    const set = {
      balanceCents: p.balanceCents,
      earnSince: p.earnSince,
      ...next,
      incomeRate: incomePerHourCents(owned, items),
      updatedAt: new Date(),
    };
    const res = await col.findOneAndUpdate({ _id: userId, version: p0.version }, { $set: set, $inc: { version: 1 } }, { returnDocument: "after" });
    if (res) return { player: res, result };
  }
  throw new HttpError(409, "busy", "Too many changes at once. Try again.");
}

function rollDay(p: PlayerDoc) {
  return p.today.day === dayKey() ? p.today : { day: dayKey(), counts: {} };
}

export async function trade(
  db: Db,
  userId: ObjectId,
  adultOk: boolean,
  itemId: number,
  side: "buy" | "sell",
  want: number,
) {
  const item = (await getItems([itemId])).get(itemId);
  if (!item) throw new HttpError(404, "unknown_item");
  const cost = priceCents(item);

  const out = await mutate(db, userId, async (p) => {
    const items = await getItems([itemId, ...Object.keys(p.owned).map(Number)]);
    const today = rollDay(p);
    const key = String(item.i);
    const have = p.owned[key] ?? 0;
    let qty: number;
    let reason: BlockReason | undefined;
    let balanceCents = p.balanceCents;
    const owned = { ...p.owned };
    const counts = { ...today.counts };

    if (side === "buy") {
      const notoriety = levelOf(conductOf(owned, items, extraPointsOf(p)).bad);
      const lim = buyLimit(
        { balanceCents, owned, today, signedUp: true, adultAllowed: adultOk, notoriety },
        item,
        want,
        ownedGroupsOf(owned, items),
      );
      qty = lim.qty;
      reason = lim.reason;
      balanceCents -= cost * qty;
      if (qty > 0) {
        owned[key] = have + qty;
        counts[key] = (counts[key] ?? 0) + qty;
      }
    } else {
      qty = Math.min(have, want);
      balanceCents += sellCents(item) * qty;
      if (have - qty > 0) owned[key] = have - qty;
      else delete owned[key];
    }
    if (balanceCents < 0 || balanceCents > MAX_BALANCE_CENTS) throw new HttpError(409, "bad_balance");
    return {
      next: { balanceCents, owned, today: { day: today.day, counts } },
      result: { qty, reason },
    };
  });

  const { qty } = out.result as { qty: number };
  if (qty > 0) {
    await db.collection("trades").insertOne({ userId, itemId, side, qty, cents: cost * qty, at: new Date() });
  }
  return out;
}

export async function resetPlayer(db: Db, userId: ObjectId) {
  return mutate(db, userId, () => ({
    next: publicPlayerFresh(),
    result: null,
  }));
}

function publicPlayerFresh() {
  return {
    balanceCents: fortuneCents,
    owned: {},
    today: { day: dayKey(), counts: {} },
    earnOn: false,
    company: null,
    pastPoints: { good: 0, bad: 0 },
  };
}

/** Turns earning on or off. Income up to now is paid in first. */
export function setEarning(db: Db, userId: ObjectId, on: boolean) {
  return mutate(db, userId, () => ({ next: { earnOn: on }, result: null }));
}

/** Pays in income earned so far. */
export function collectIncome(db: Db, userId: ObjectId) {
  return mutate(db, userId, () => ({ next: {}, result: null }));
}

export type CompanyAction =
  | { action: "create"; name: string; type: keyof typeof COMPANY_TYPES; staff: number; wage: keyof typeof WAGES; salary: keyof typeof OWN_SALARY }
  | { action: "update"; staff?: number; wage?: keyof typeof WAGES; salary?: keyof typeof OWN_SALARY }
  | { action: "run"; months: number }
  | { action: "close" };

export function companyAction(db: Db, userId: ObjectId, a: CompanyAction) {
  return mutate(db, userId, (p) => {
    const c = p.company ?? null;
    if (a.action === "create") {
      if (c) throw new HttpError(409, "has_company", "You already run a company. Close it first.");
      const setup = Math.round(GAME.company.setupUsd * 100);
      if (p.balanceCents < setup) throw new HttpError(400, "funds", "Not enough money to start a company.");
      const company: Company = { name: a.name, type: a.type, staff: a.staff, wage: a.wage, salary: a.salary, months: 0, spentCents: setup, good: 0, bad: 0 };
      return { next: { company, balanceCents: p.balanceCents - setup }, result: { spentCents: setup } };
    }
    if (!c) throw new HttpError(404, "no_company", "Start a company first.");
    if (a.action === "update") {
      const company = { ...c, staff: a.staff ?? c.staff, wage: a.wage ?? c.wage, salary: a.salary ?? c.salary };
      return { next: { company }, result: null };
    }
    if (a.action === "run") {
      const m = monthOf(c);
      const net = m.netCents * a.months;
      if (net > 0 && p.balanceCents < net) throw new HttpError(400, "funds", "Not enough money to pay everyone for that long.");
      const company = {
        ...c,
        months: c.months + a.months,
        spentCents: c.spentCents + net,
        good: c.good + m.good * a.months,
        bad: c.bad + m.bad * a.months,
      };
      return {
        next: { company, balanceCents: Math.min(MAX_BALANCE_CENTS, p.balanceCents - net) },
        result: { netCents: net, good: m.good * a.months, bad: m.bad * a.months },
      };
    }
    const past = p.pastPoints ?? { good: 0, bad: 0 };
    return { next: { company: null, pastPoints: { good: past.good + c.good, bad: past.bad + c.bad } }, result: null };
  });
}

/** Moves a guest's local purchases into a new account once, re-checking every item and the guest limit. */
export async function importGuest(
  db: Db,
  userId: ObjectId,
  adultOk: boolean,
  guestOwned: Record<string, number>,
) {
  const wanted = Object.keys(guestOwned).slice(0, 6000).map(Number);
  return mutate(db, userId, async (p) => {
    const items = await getItems([...wanted, ...Object.keys(p.owned).map(Number)]);
    if (p.importedGuest || Object.keys(p.owned).length > 0) {
      return { next: { importedGuest: true }, result: { imported: 0 } };
    }
    let balanceCents = p.balanceCents;
    const owned: Record<string, number> = {};
    const today = rollDay(p);
    const counts: Record<string, number> = { ...today.counts };
    let imported = 0;
    for (const [id, n] of Object.entries(guestOwned)) {
      const item = items.get(Number(id));
      if (!item) continue;
      const lim = buyLimit(
        { balanceCents, owned, today: { day: today.day, counts }, signedUp: false, adultAllowed: adultOk },
        item,
        n,
        ownedGroupsOf(owned, items),
      );
      if (lim.qty <= 0) continue;
      balanceCents -= priceCents(item) * lim.qty;
      owned[id] = lim.qty;
      counts[id] = (counts[id] ?? 0) + lim.qty;
      imported += lim.qty;
    }
    if (fortuneCents - balanceCents > gateCents) throw new HttpError(400, "guest_limit");
    return { next: { balanceCents, owned, today: { day: today.day, counts }, importedGuest: true }, result: { imported } };
  });
}

export const maxQty = GAME.maxQtyPerRequest;
