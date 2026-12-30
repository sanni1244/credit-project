import "server-only";
import { ObjectId, type Db } from "mongodb";
import { GAME } from "@/config/game";
import { buyLimit, dayKey, fortuneCents, gateCents, maxBalanceCents, ownedGroupsOf, priceCents, sellCents, type BlockReason } from "@/lib/rules";
import {
  conductOf, countryMonthOf, dailyState, incomePerHourCents, levelOf, monthOf, withCountryPolicies, withPolicies,
  type Company, type CompanySize, type CompanyType, type Country, type CountryPolicies, type Daily, type Policies, type Points,
} from "@/lib/conduct";
import { getItems } from "./catalogue";
import { nextEventDelayMs, rollEvent, type GameEvent } from "./events";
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
  /** One small and one mega company at a time. `company` is the older single slot, read as small. */
  companies?: Partial<Record<CompanySize, Company | null>>;
  company?: Company | null;
  daily?: Daily;
  /** All money that came in on top of the fortune: earning, rewards, good events and profits. */
  incomeCents?: number;
  /** When the next random event can happen (ms), and events waiting to be shown. */
  nextEventAt?: number;
  events?: GameEvent[];
  /** The country the player is running, if any. */
  country?: Country | null;
  /** Points kept from companies and countries the player closed. */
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
  companies: companiesOf(p),
  country: p.country ? withCountryPolicies(p.country) : null,
  events: p.events ?? [],
  incomeCents: incomeOf(p),
  extraPoints: extraPointsOf(p),
  daily: dailyState(p.daily, dayKey()),
});

export function companiesOf(p: Pick<PlayerDoc, "companies" | "company">): { small: Company | null; mega: Company | null } {
  const legacy = !p.companies && p.company ? { ...p.company, size: "small" as const } : null;
  const fix = (c: Company | null | undefined) => (c ? withPolicies(c) : null);
  return { small: fix(p.companies?.small ?? legacy), mega: fix(p.companies?.mega) };
}

/** Points that don't come from owned items: closed companies plus the open ones. */
export function extraPointsOf(p: Pick<PlayerDoc, "companies" | "company" | "country" | "pastPoints">): Points {
  const c = companiesOf(p);
  const open = [c.small, c.mega, p.country ?? null];
  return {
    good: (p.pastPoints?.good ?? 0) + open.reduce((n, x) => n + (x?.good ?? 0), 0),
    bad: (p.pastPoints?.bad ?? 0) + open.reduce((n, x) => n + (x?.bad ?? 0), 0),
  };
}

const MAX_BALANCE_CENTS = maxBalanceCents;

/** Income so far; older saves didn't count it, so anything above the fortune counts as income. */
const incomeOf = (p: Pick<PlayerDoc, "incomeCents" | "balanceCents">) => p.incomeCents ?? Math.max(0, p.balanceCents - fortuneCents);

/** Adds money that came in (capped at the most anyone can hold) and counts it as income. */
function credit<T extends Pick<PlayerDoc, "incomeCents" | "balanceCents">>(p: T, cents: number): T {
  if (cents <= 0) return { ...p, balanceCents: Math.max(0, p.balanceCents + cents) };
  const balanceCents = Math.min(MAX_BALANCE_CENTS, p.balanceCents + cents);
  return { ...p, balanceCents, incomeCents: incomeOf(p) + (balanceCents - p.balanceCents) };
}

/** Pays in income earned since the last change, if the switch is on (capped for time away). */
function settleIncome(p: PlayerDoc, now = new Date()): PlayerDoc {
  if (!p.earnOn || !p.incomeRate) return { ...p, earnSince: now };
  const since = p.earnSince ? p.earnSince.getTime() : now.getTime();
  const hours = Math.min(GAME.earning.maxOfflineHours, Math.max(0, (now.getTime() - since) / 3_600_000));
  const paid = Math.floor(p.incomeRate * hours);
  return { ...credit(p, paid), earnSince: now };
}

const MONTH_MS = GAME.company.secondsPerMonth * 1000;

/** Runs every open company for the months that passed in real time, paid from (or into) the balance. */
function settleCompanies(p: PlayerDoc, now = Date.now()): PlayerDoc {
  const companies = companiesOf(p);
  let acc: Pick<PlayerDoc, "incomeCents" | "balanceCents"> = { balanceCents: p.balanceCents, incomeCents: incomeOf(p) };
  const maxMonths = Math.floor((GAME.company.maxAwayHours * 3_600_000) / MONTH_MS);
  for (const size of ["small", "mega"] as const) {
    const c = companies[size];
    if (!c || c.paused) continue;
    const since = c.since ?? now;
    const elapsed = Math.floor((now - since) / MONTH_MS);
    if (elapsed <= 0) {
      if (c.since === undefined) companies[size] = { ...c, since };
      continue;
    }
    const m = monthOf(c);
    let months = Math.min(elapsed, maxMonths);
    let outOfMoney = false;
    if (m.netCents > 0) {
      const affordable = Math.floor(acc.balanceCents / m.netCents);
      if (affordable < months) {
        months = affordable;
        outOfMoney = true;
      }
    }
    const net = m.netCents * months;
    acc = credit(acc, -net);
    companies[size] = {
      ...c,
      months: c.months + months,
      spentCents: c.spentCents + net,
      good: c.good + m.good * months,
      bad: c.bad + m.bad * months,
      since: outOfMoney || elapsed > maxMonths ? now : since + months * MONTH_MS,
      ...(outOfMoney ? { paused: true, outOfMoney: true } : {}),
    };
  }
  return { ...p, ...acc, companies, company: null };
}

/** Runs the player's country for the months that passed, the same way as companies. */
function settleCountry(p: PlayerDoc, now = Date.now()): PlayerDoc {
  const c = p.country;
  if (!c || c.paused) return p;
  const since = c.since ?? now;
  const elapsed = Math.floor((now - since) / MONTH_MS);
  if (elapsed <= 0) return c.since === undefined ? { ...p, country: { ...c, since } } : p;
  const maxMonths = Math.floor((GAME.company.maxAwayHours * 3_600_000) / MONTH_MS);
  const m = countryMonthOf(c);
  let months = Math.min(elapsed, maxMonths);
  let outOfMoney = false;
  if (m.netCents > 0) {
    const affordable = Math.floor(p.balanceCents / m.netCents);
    if (affordable < months) {
      months = affordable;
      outOfMoney = true;
    }
  }
  const net = m.netCents * months;
  return {
    ...credit(p, -net),
    country: {
      ...c,
      months: c.months + months,
      spentCents: c.spentCents + net,
      cutCents: c.cutCents + m.cutCents * months,
      good: c.good + m.good * months,
      bad: c.bad + m.bad * months,
      since: outOfMoney || elapsed > maxMonths ? now : since + months * MONTH_MS,
      ...(outOfMoney ? { paused: true, outOfMoney: true } : {}),
    },
  };
}

/** When its time has come, a random event happens and waits for the player to read it. */
function maybeEvent(p: PlayerDoc, items: Map<number, import("@/lib/catalogue-types").Item>, now = Date.now()): PlayerDoc {
  if (p.nextEventAt === undefined) return { ...p, nextEventAt: now + nextEventDelayMs() };
  if (now < p.nextEventAt) return p;
  const waiting = p.events ?? [];
  const next = { ...p, nextEventAt: now + nextEventDelayMs() };
  if (waiting.length >= GAME.events.maxWaiting) return next;
  const c = companiesOf(p);
  const ev = rollEvent({
    balanceCents: p.balanceCents,
    owned: p.owned,
    items,
    companies: [c.small, c.mega].filter((x): x is Company => Boolean(x)),
    country: p.country,
    incomePerHourCents: p.earnOn ? p.incomeRate : 0,
  });
  if (!ev) return next;
  return { ...credit(next, ev.amountCents), events: [...waiting, ev] };
}

/** Marks an event as read. */
export function dismissEvent(db: Db, userId: ObjectId, at: number) {
  return mutate(db, userId, (p) => ({ next: { events: (p.events ?? []).filter((e) => e.at !== at) }, result: null }));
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
  next: Partial<Pick<PlayerDoc, "balanceCents" | "owned" | "today" | "importedGuest" | "earnOn" | "companies" | "country" | "pastPoints" | "daily" | "events" | "incomeCents">>;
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
    const settled = settleCountry(settleCompanies(settleIncome(p0)));
    const p = maybeEvent(settled, await getItems(Object.keys(settled.owned).map(Number)));
    const { next, result } = await change(p);
    const owned = next.owned ?? p.owned;
    const items = await getItems(Object.keys(owned).map(Number));
    const set = {
      balanceCents: p.balanceCents,
      earnSince: p.earnSince,
      companies: companiesOf(p),
      company: null,
      country: p.country ?? null,
      events: p.events ?? [],
      nextEventAt: p.nextEventAt,
      incomeCents: incomeOf(p),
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
    let closedCountry = false;
    const owned = { ...p.owned };
    const counts = { ...today.counts };

    if (side === "buy") {
      const pts = conductOf(owned, items, extraPointsOf(p));
      const lim = buyLimit(
        { balanceCents, owned, today, signedUp: true, adultAllowed: adultOk, notoriety: levelOf(pts.bad), saint: levelOf(pts.good) },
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
      if (p.country && p.country.itemId === item.i && have - qty <= 0) closedCountry = true;
      if (have - qty > 0) owned[key] = have - qty;
      else delete owned[key];
    }
    if (balanceCents < 0 || balanceCents > MAX_BALANCE_CENTS) throw new HttpError(409, "bad_balance");
    return {
      next: {
        balanceCents,
        owned,
        today: { day: today.day, counts },
        ...(closedCountry && p.country ? { country: null, pastPoints: addPoints(p.pastPoints, p.country) } : {}),
      },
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
    companies: { small: null, mega: null },
    country: null,
    events: [],
    incomeCents: 0,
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
  | ({ action: "create"; size: CompanySize; name: string; type: CompanyType; staff: number } & Partial<Policies>)
  | ({ action: "update"; size: CompanySize; staff?: number } & Partial<Policies>)
  | { action: "pause"; size: CompanySize }
  | { action: "resume"; size: CompanySize }
  | { action: "close"; size: CompanySize };

export function companyAction(db: Db, userId: ObjectId, a: CompanyAction) {
  return mutate(db, userId, (p) => {
    const companies = companiesOf(p);
    const c = companies[a.size] ?? null;
    const spec = GAME.company.sizes[a.size];
    const staffOk = (n: number) => {
      if (n > spec.maxStaff) throw new HttpError(400, "staff", `A ${spec.label.toLowerCase()} can have up to ${spec.maxStaff.toLocaleString("en-US")} staff.`);
      return n;
    };
    const put = (next: Company | null) => ({ ...companies, [a.size]: next });
    if (a.action === "create") {
      if (c) throw new HttpError(409, "has_company", `You already run a ${spec.label.toLowerCase()}. Close it first.`);
      const setup = Math.round(spec.setupUsd * 100);
      if (p.balanceCents < setup) throw new HttpError(400, "funds", "Not enough money to start this company.");
      const { action: _a, ...rest } = a;
      void _a;
      const company: Company = withPolicies({ ...rest, staff: staffOk(a.staff), months: 0, spentCents: setup, good: 0, bad: 0, since: Date.now() });
      return { next: { companies: put(company), balanceCents: p.balanceCents - setup }, result: { spentCents: setup } };
    }
    if (!c) throw new HttpError(404, "no_company", "Start this company first.");
    if (a.action === "update") {
      const { action: _a, size: _s, ...changes } = a;
      void _a;
      void _s;
      const defined = Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined));
      const company = withPolicies({ ...c, ...defined, staff: staffOk(a.staff ?? c.staff) });
      return { next: { companies: put(company) }, result: null };
    }
    if (a.action === "pause" || a.action === "resume") {
      const running = a.action === "resume";
      if (running && monthOf(c).netCents > p.balanceCents) throw new HttpError(400, "funds", "Not enough money to pay everyone for a month.");
      const company: Company = { ...c, paused: !running, outOfMoney: false, since: Date.now() };
      return { next: { companies: put(company) }, result: null };
    }
    const past = p.pastPoints ?? { good: 0, bad: 0 };
    return { next: { companies: put(null), pastPoints: { good: past.good + c.good, bad: past.bad + c.bad } }, result: null };
  });
}

const addPoints = (past: Points | undefined, x: Points): Points => ({ good: (past?.good ?? 0) + x.good, bad: (past?.bad ?? 0) + x.bad });

export type CountryAction =
  | ({ action: "start"; itemId: number } & Partial<CountryPolicies>)
  | ({ action: "update" } & Partial<CountryPolicies>)
  | { action: "pause" }
  | { action: "resume" }
  | { action: "stop" };

/** Start, change, pause or stop running a country you own. Needs the Presidency item. */
export function countryAction(db: Db, userId: ObjectId, a: CountryAction) {
  return mutate(db, userId, async (p) => {
    const c = p.country ?? null;
    if (a.action === "start") {
      if (c) throw new HttpError(409, "has_country", "You already run a country. Stop running it first.");
      const items = await getItems([a.itemId, ...Object.keys(p.owned).map(Number)]);
      const item = items.get(a.itemId);
      if (!item || item.category !== GAME.country.category) throw new HttpError(400, "not_country", "That isn't a country.");
      if (!(p.owned[String(a.itemId)] > 0)) throw new HttpError(400, "not_owned", "Buy the country first.");
      const president = Object.keys(p.owned).some((id) => p.owned[id] > 0 && items.get(Number(id))?.n === GAME.country.presidencyItem);
      if (!president) throw new HttpError(400, "not_president", "You need the Presidency to run a country.");
      const { action: _a, itemId: _i, ...policies } = a;
      void _a;
      void _i;
      const country: Country = withCountryPolicies({
        ...policies,
        itemId: item.i,
        name: item.n.replace(/^Buy /, ""),
        gdpUsd: item.p,
        months: 0,
        spentCents: 0,
        cutCents: 0,
        good: 0,
        bad: 0,
        since: Date.now(),
      });
      return { next: { country }, result: null };
    }
    if (!c) throw new HttpError(404, "no_country", "You aren't running a country.");
    if (a.action === "update") {
      const { action: _a, ...changes } = a;
      void _a;
      const defined = Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined));
      return { next: { country: withCountryPolicies({ ...c, ...defined }) }, result: null };
    }
    if (a.action === "pause" || a.action === "resume") {
      const running = a.action === "resume";
      if (running && countryMonthOf(c).netCents > p.balanceCents) throw new HttpError(400, "funds", "Not enough money to run the country for a month.");
      return { next: { country: { ...c, paused: !running, outOfMoney: false, since: Date.now() } }, result: null };
    }
    return { next: { country: null, pastPoints: addPoints(p.pastPoints, c) }, result: null };
  });
}

/** Pays today's daily reward once, growing with the streak of days in a row. */
export function claimDaily(db: Db, userId: ObjectId) {
  return mutate(db, userId, (p) => {
    const today = dayKey();
    const d = dailyState(p.daily, today);
    if (d.claimedToday) throw new HttpError(409, "claimed", "You've already had today's reward. Come back tomorrow.");
    const cents = Math.round(d.rewardUsd * 100);
    return {
      next: { daily: { last: today, streak: d.nextStreak }, ...credit(p, cents) },
      result: { rewardCents: cents, streak: d.nextStreak },
    };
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
