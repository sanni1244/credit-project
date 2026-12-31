import "server-only";
import { ObjectId, type Db } from "mongodb";
import { GAME } from "@/config/game";
import { buyLimit, dayKey, fortuneCents, gateCents, moneyOf, ownedGroupsOf, priceCents, sellCents, type BlockReason } from "@/lib/rules";
import { awayHours, bumpStreak, countrySlots, stageOf, streakNow, type Progress, type Streak } from "@/lib/progress";
import {
  conductOf, countryMonthOf, dailyState, incomePerHourCents, levelOf, makeLadder, monthOf, withCountryPolicies, withPolicies,
  type Company, type CompanySize, type CompanyType, type Country, type CountryPolicies, type Daily, type Policies, type Points,
} from "@/lib/conduct";
import { getItems } from "./catalogue";
import { EVENT_EVERY_MS, rollEvent, type GameEvent } from "./events";
import type { Item } from "@/lib/catalogue-types";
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
  /** Events waiting to be shown. */
  events?: GameEvent[];
  /** Time spent online since the last random event (ms), and when the player was last seen (ms). */
  onlineMs?: number;
  lastSeenAt?: number;
  /** Days in a row with play, for the progression locks. */
  play?: Streak;
  /** Countries the player is running. `country` is the older single slot. */
  countries?: Country[];
  country?: Country | null;
  /** Points kept from companies and countries the player closed. */
  pastPoints?: Points;
  createdAt: Date;
  updatedAt: Date;
};

const freshDaily = (): Daily => ({ last: "", streak: 0, ladder: makeLadder() });

const fresh = (userId: ObjectId): PlayerDoc => ({
  _id: userId,
  balanceCents: fortuneCents,
  owned: {},
  today: { day: dayKey(), counts: {} },
  version: 0,
  importedGuest: false,
  daily: freshDaily(),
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
  countries: countriesOf(p),
  events: p.events ?? [],
  streak: streakNow(p.play, dayKey()),
  countrySlots: countrySlots(streakNow(p.play, dayKey())),
  incomeCents: incomeOf(p),
  extraPoints: extraPointsOf(p),
  daily: dailyState(p.daily, dayKey()),
});

export function companiesOf(p: Pick<PlayerDoc, "companies" | "company">): { small: Company | null; mega: Company | null } {
  const legacy = !p.companies && p.company ? { ...p.company, size: "small" as const } : null;
  const fix = (c: Company | null | undefined) => (c ? withPolicies(c) : null);
  return { small: fix(p.companies?.small ?? legacy), mega: fix(p.companies?.mega) };
}

export function countriesOf(p: Pick<PlayerDoc, "countries" | "country">): Country[] {
  const list = p.countries ?? (p.country ? [p.country] : []);
  return list.map(withCountryPolicies);
}

/** Points that don't come from owned items: closed companies plus the open ones. */
export function extraPointsOf(p: Pick<PlayerDoc, "companies" | "company" | "country" | "countries" | "pastPoints">): Points {
  const c = companiesOf(p);
  const open = [c.small, c.mega, ...countriesOf(p)];
  return {
    good: (p.pastPoints?.good ?? 0) + open.reduce((n, x) => n + (x?.good ?? 0), 0),
    bad: (p.pastPoints?.bad ?? 0) + open.reduce((n, x) => n + (x?.bad ?? 0), 0),
  };
}

/** Income so far; older saves didn't count it, so anything above the fortune counts as income. */
const incomeOf = (p: Pick<PlayerDoc, "incomeCents" | "balanceCents">) => p.incomeCents ?? Math.max(0, p.balanceCents - fortuneCents);

/** Adds money that came in and counts it as income. There's no top limit, and a loss can go below zero. */
function credit<T extends Pick<PlayerDoc, "incomeCents" | "balanceCents">>(p: T, cents: number): T {
  if (cents <= 0) return { ...p, balanceCents: p.balanceCents + cents };
  return { ...p, balanceCents: p.balanceCents + cents, incomeCents: incomeOf(p) + cents };
}

const HOUR_MS = 3_600_000;

/** Pays in income earned since the last change, if the switch is on (slower, then stopped, while away). */
function settleIncome(p: PlayerDoc, now = new Date()): PlayerDoc {
  if (!p.earnOn || !p.incomeRate) return { ...p, earnSince: now };
  const since = p.earnSince ? p.earnSince.getTime() : now.getTime();
  const paid = Math.floor(p.incomeRate * awayHours((now.getTime() - since) / HOUR_MS));
  return { ...credit(p, paid), earnSince: now };
}

const MONTH_MS = GAME.company.secondsPerMonth * 1000;

/** Months to run since `since`: one per real minute, slower once you've been away a while. */
function monthsSince(since: number, now: number) {
  const elapsed = Math.max(0, now - since);
  if (elapsed <= GAME.away.fullHours * HOUR_MS) {
    const months = Math.floor(elapsed / MONTH_MS);
    return { months, next: since + months * MONTH_MS };
  }
  return { months: Math.floor((awayHours(elapsed / HOUR_MS) * HOUR_MS) / MONTH_MS), next: now };
}

/** How many months the balance can pay for (the last one may tip it below zero). */
const affordableMonths = (balanceCents: number, netCents: number) => (balanceCents <= 0 ? 0 : Math.ceil(balanceCents / netCents));

/** Runs every open company for the months that passed in real time, paid from (or into) the balance. */
function settleCompanies(p: PlayerDoc, now = Date.now()): PlayerDoc {
  const companies = companiesOf(p);
  let acc: Pick<PlayerDoc, "incomeCents" | "balanceCents"> = { balanceCents: p.balanceCents, incomeCents: incomeOf(p) };
  for (const size of ["small", "mega"] as const) {
    const c = companies[size];
    if (!c || c.paused) continue;
    const since = c.since ?? now;
    const run = monthsSince(since, now);
    if (run.months <= 0) {
      companies[size] = { ...c, since: run.next };
      continue;
    }
    const m = monthOf(c);
    let months = run.months;
    let outOfMoney = false;
    if (m.netCents > 0 && affordableMonths(acc.balanceCents, m.netCents) < months) {
      months = affordableMonths(acc.balanceCents, m.netCents);
      outOfMoney = true;
    }
    const net = m.netCents * months;
    acc = credit(acc, -net);
    companies[size] = {
      ...c,
      months: c.months + months,
      spentCents: c.spentCents + net,
      good: c.good + m.good * months,
      bad: c.bad + m.bad * months,
      since: outOfMoney ? now : run.next,
      ...(outOfMoney ? { paused: true, outOfMoney: true } : {}),
    };
  }
  return { ...p, ...acc, companies, company: null };
}

/** Runs each country for the months that passed, the same way as companies. */
function settleCountries(p: PlayerDoc, now = Date.now()): PlayerDoc {
  let acc: PlayerDoc = { ...p, countries: countriesOf(p), country: null };
  const out: Country[] = [];
  for (const c of acc.countries ?? []) {
    if (c.paused) {
      out.push(c);
      continue;
    }
    const since = c.since ?? now;
    const run = monthsSince(since, now);
    if (run.months <= 0) {
      out.push({ ...c, since: run.next });
      continue;
    }
    const m = countryMonthOf(c);
    let months = run.months;
    let outOfMoney = false;
    if (m.netCents > 0 && affordableMonths(acc.balanceCents, m.netCents) < months) {
      months = affordableMonths(acc.balanceCents, m.netCents);
      outOfMoney = true;
    }
    const net = m.netCents * months;
    acc = credit(acc, -net);
    out.push({
      ...c,
      months: c.months + months,
      spentCents: c.spentCents + net,
      cutCents: c.cutCents + m.cutCents * months,
      good: c.good + m.good * months,
      bad: c.bad + m.bad * months,
      since: outOfMoney ? now : run.next,
      ...(outOfMoney ? { paused: true, outOfMoney: true } : {}),
    });
  }
  return { ...acc, countries: out };
}

/**
 * Counts time online and, for every 6 minutes of it, a random event happens and waits to be read.
 * Coming back after more than 12 hours away, one thing has gone wrong while you were gone.
 */
function onlineTick(p: PlayerDoc, items: Map<number, Item>, now = Date.now()): PlayerDoc {
  const last = p.lastSeenAt;
  const gap = last === undefined ? 0 : Math.max(0, now - last);
  let out: PlayerDoc = { ...p, lastSeenAt: now };
  let onlineMs = (p.onlineMs ?? 0) + (gap <= GAME.events.maxGapSeconds * 1000 ? gap : 0);
  const c = companiesOf(p);
  const roll = (troubleOnly: boolean) =>
    rollEvent({
      balanceCents: out.balanceCents,
      owned: p.owned,
      items,
      companies: [c.small, c.mega].filter((x): x is Company => Boolean(x)),
      countries: countriesOf(p),
      incomePerHourCents: p.earnOn ? p.incomeRate : 0,
      troubleOnly,
    });
  const add = (ev: GameEvent | null, away = false) => {
    const waiting = out.events ?? [];
    if (!ev || waiting.length >= GAME.events.maxWaiting) return;
    out = { ...credit(out, ev.amountCents), events: [...waiting, away ? { ...ev, away: true } : ev] };
  };
  if (last !== undefined && gap > GAME.away.calmHours * HOUR_MS) add(roll(true), true);
  if (onlineMs >= EVENT_EVERY_MS) {
    onlineMs -= EVENT_EVERY_MS;
    add(roll(false));
  }
  return { ...out, onlineMs: Math.min(onlineMs, EVENT_EVERY_MS) };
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
  next: Partial<Pick<PlayerDoc, "balanceCents" | "owned" | "today" | "importedGuest" | "earnOn" | "companies" | "countries" | "pastPoints" | "daily" | "events" | "incomeCents">>;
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
    const settled = settleCountries(settleCompanies(settleIncome(p0)));
    const ticked = onlineTick(settled, await getItems(Object.keys(settled.owned).map(Number)));
    // Every visit counts towards the play streak, and every player gets a daily reward ladder of their own.
    const p: PlayerDoc = {
      ...ticked,
      play: bumpStreak(ticked.play, dayKey()),
      daily: ticked.daily?.ladder ? ticked.daily : { ...(ticked.daily ?? { last: "", streak: 0 }), ladder: makeLadder() },
    };
    const { next, result } = await change(p);
    const owned = next.owned ?? p.owned;
    const items = await getItems(Object.keys(owned).map(Number));
    const set = {
      balanceCents: p.balanceCents,
      earnSince: p.earnSince,
      companies: companiesOf(p),
      company: null,
      country: null,
      countries: countriesOf(p),
      events: p.events ?? [],
      onlineMs: p.onlineMs ?? 0,
      lastSeenAt: p.lastSeenAt,
      play: p.play,
      daily: p.daily,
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
    let closedCountry: Country | undefined;
    const owned = { ...p.owned };
    const counts = { ...today.counts };

    if (side === "buy") {
      const pts = conductOf(owned, items, extraPointsOf(p));
      const progress: Progress = {
        stage: stageOf(owned, items, moneyOf({ balanceCents, incomeCents: incomeOf(p) }).spentCents),
        streak: streakNow(p.play, dayKey()),
      };
      const lim = buyLimit(
        { balanceCents, owned, today, signedUp: true, adultAllowed: adultOk, notoriety: levelOf(pts.bad), saint: levelOf(pts.good), progress },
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
      if (have - qty <= 0) closedCountry = countriesOf(p).find((c) => c.itemId === item.i);
      if (have - qty > 0) owned[key] = have - qty;
      else delete owned[key];
    }
    if (side === "buy" && qty > 0 && balanceCents < 0) throw new HttpError(409, "bad_balance");
    return {
      next: {
        balanceCents,
        owned,
        today: { day: today.day, counts },
        ...(closedCountry
          ? { countries: countriesOf(p).filter((c) => c.itemId !== item.i), pastPoints: addPoints(p.pastPoints, closedCountry) }
          : {}),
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
    countries: [],
    events: [],
    incomeCents: 0,
    pastPoints: { good: 0, bad: 0 },
    daily: freshDaily(),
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
  | ({ action: "update"; itemId: number } & Partial<CountryPolicies>)
  | { action: "pause"; itemId: number }
  | { action: "resume"; itemId: number }
  | { action: "stop"; itemId: number };

/**
 * Start, change, pause or stop running a country you own. Needs the Presidency item.
 * One country to start with; every 30 days in a row of play lets you run one more.
 */
export function countryAction(db: Db, userId: ObjectId, a: CountryAction) {
  return mutate(db, userId, async (p) => {
    const list = countriesOf(p);
    const c = list.find((x) => x.itemId === a.itemId) ?? null;
    const put = (next: Country | null) => list.flatMap((x) => (x.itemId === a.itemId ? (next ? [next] : []) : [x]));
    if (a.action === "start") {
      if (c) throw new HttpError(409, "has_country", "You already run this country.");
      const streak = streakNow(p.play, dayKey());
      const slots = countrySlots(streak);
      if (list.length >= slots) {
        const days = slots * GAME.country.streakPerExtra;
        throw new HttpError(409, "country_slots", `You can run ${slots === 1 ? "one country" : `${slots} countries`} for now. A ${days}-day play streak lets you run one more (you have ${streak}).`);
      }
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
      return { next: { countries: [...list, country] }, result: null };
    }
    if (!c) throw new HttpError(404, "no_country", "You aren't running that country.");
    if (a.action === "update") {
      const { action: _a, itemId: _i, ...changes } = a;
      void _a;
      void _i;
      const defined = Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined));
      return { next: { countries: put(withCountryPolicies({ ...c, ...defined })) }, result: null };
    }
    if (a.action === "pause" || a.action === "resume") {
      const running = a.action === "resume";
      if (running && countryMonthOf(c).netCents > p.balanceCents) throw new HttpError(400, "funds", "Not enough money to run the country for a month.");
      return { next: { countries: put({ ...c, paused: !running, outOfMoney: false, since: Date.now() }) }, result: null };
    }
    return { next: { countries: put(null), pastPoints: addPoints(p.pastPoints, c) }, result: null };
  });
}

/** Pays today's daily reward once, growing with the streak of days in a row. */
export function claimDaily(db: Db, userId: ObjectId) {
  return mutate(db, userId, (p) => {
    const today = dayKey();
    const d = dailyState(p.daily, today);
    if (d.claimedToday) throw new HttpError(409, "claimed", "You've already had today's reward. Come back tomorrow.");
    const cents = Math.round(d.rewardUsd * 100);
    const paid = credit(p, cents);
    return {
      next: { balanceCents: paid.balanceCents, incomeCents: paid.incomeCents, daily: { ...p.daily, last: today, streak: d.nextStreak } },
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
    // Items open up in stages (a home first, and so on), so go round a few times: each pass can
    // unlock items the one before couldn't take yet.
    const pending = new Map(Object.entries(guestOwned));
    const streak = streakNow(p.play, dayKey());
    for (let pass = 0, moved = true; pass < 6 && moved && pending.size; pass++) {
      moved = false;
      const progress: Progress = { stage: stageOf(owned, items, fortuneCents - balanceCents), streak };
      for (const [id, n] of pending) {
        const item = items.get(Number(id));
        if (!item) {
          pending.delete(id);
          continue;
        }
        const lim = buyLimit(
          { balanceCents, owned, today: { day: today.day, counts }, signedUp: false, adultAllowed: adultOk, progress },
          item,
          n,
          ownedGroupsOf(owned, items),
        );
        if (lim.qty <= 0) continue;
        balanceCents -= priceCents(item) * lim.qty;
        owned[id] = lim.qty;
        counts[id] = (counts[id] ?? 0) + lim.qty;
        imported += lim.qty;
        pending.delete(id);
        moved = true;
      }
    }
    if (fortuneCents - balanceCents > gateCents) throw new HttpError(400, "guest_limit");
    return { next: { balanceCents, owned, today: { day: today.day, counts }, importedGuest: true }, result: { imported } };
  });
}

export const maxQty = GAME.maxQtyPerRequest;
