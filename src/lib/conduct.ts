// Saint vs Villain scoring and the company simulation, shared by the browser and the server.
import { GAME } from "@/config/game";
import type { RuleItem } from "./catalogue-types";

export type Points = { good: number; bad: number };

export const levelOf = (points: number) =>
  points < 1 ? 0 : Math.max(0, Math.min(GAME.conduct.maxLevel, String(Math.floor(points)).length - 3));

/** Points needed to reach a level (the next level starts at 10^(level+2)). */
export const pointsFor = (level: number) => (level <= 0 ? 0 : 10 ** (level + 2));

export const SAINT_TITLES = ["Nobody yet", "Tipper", "Neighbour", "Helper", "Patron", "Philanthropist", "Hero", "Champion", "Legend", "Living saint", "Patron saint"];
export const VILLAIN_TITLES = ["Clean record", "Rule bender", "Shady", "Crook", "Mob boss", "Tycoon of sin", "Supervillain", "Arch-villain", "Menace", "Doomsday", "End of days"];

type ConductItem = Pick<RuleItem, "p" | "g" | "b">;

/** Good and bad points from what a player owns, plus anything earned elsewhere (their company). */
export function conductOf(owned: Record<string, number>, byId: Map<number, ConductItem>, extra?: Partial<Points>): Points {
  let good = extra?.good ?? 0;
  let bad = extra?.bad ?? 0;
  for (const [id, qty] of Object.entries(owned)) {
    const it = byId.get(Number(id));
    if (!it || qty <= 0) continue;
    const thousands = (it.p * qty) / 1000;
    if (it.g) good += thousands * it.g;
    if (it.b) bad += thousands * it.b;
  }
  return { good, bad };
}

/** Earnings per hour, in cents, from owned items that earn. */
export function incomePerHourCents(owned: Record<string, number>, byId: Map<number, Pick<RuleItem, "p" | "e">>) {
  let perFive = 0;
  for (const [id, qty] of Object.entries(owned)) {
    const it = byId.get(Number(id));
    if (it?.e && qty > 0) perFive += it.p * 100 * qty * (GAME.earning.pctPer5Min / 100);
  }
  return Math.floor(perFive * 12);
}

// ---------- your own company ----------

export const COMPANY_TYPES = {
  tech: { label: "Tech start-up", revenuePerStaff: 5_200, good: 0, bad: 0 },
  clean: { label: "Clean energy", revenuePerStaff: 4_000, good: 2, bad: 0 },
  food: { label: "Food and drinks", revenuePerStaff: 3_200, good: 0, bad: 0 },
  media: { label: "Media and films", revenuePerStaff: 4_200, good: 0, bad: 0 },
  fashion: { label: "Fashion", revenuePerStaff: 3_600, good: 0, bad: 0 },
  airline: { label: "Airline", revenuePerStaff: 5_000, good: 0, bad: 1 },
  plastic: { label: "Plastic factory", revenuePerStaff: 4_400, good: 0, bad: 2 },
  oil: { label: "Oil and gas", revenuePerStaff: 6_500, good: 0, bad: 3 },
  coal: { label: "Coal mine", revenuePerStaff: 4_800, good: 0, bad: 3 },
  tobacco: { label: "Tobacco", revenuePerStaff: 5_400, good: 0, bad: 3 },
} as const;
export type CompanyType = keyof typeof COMPANY_TYPES;

export const WAGES = {
  low: { label: "Below fair", perMonth: 1_200, good: 0, bad: 2 },
  fair: { label: "Fair", perMonth: 4_500, good: 1, bad: 0 },
  generous: { label: "Generous", perMonth: 9_000, good: 2, bad: 0 },
} as const;
export type WageLevel = keyof typeof WAGES;

export const OWN_SALARY = {
  token: { label: "$1 a year", perMonth: 0.08, good: 2_000, bad: 0 },
  modest: { label: "$10K a month", perMonth: 10_000, good: 500, bad: 0 },
  huge: { label: "$5M a month", perMonth: 5_000_000, good: 0, bad: 2_000 },
} as const;
export type OwnSalary = keyof typeof OWN_SALARY;

export type CompanySize = keyof typeof GAME.company.sizes;
export const COMPANY_SIZES = Object.keys(GAME.company.sizes) as CompanySize[];

export type Company = {
  name: string;
  size: CompanySize;
  type: CompanyType;
  staff: number;
  wage: WageLevel;
  salary: OwnSalary;
  months: number;
  spentCents: number;
  good: number;
  bad: number;
};

/** What running the company for one month costs (negative means it made money) and the points it adds. */
export function monthOf(c: Pick<Company, "type" | "staff" | "wage" | "salary"> & { size?: CompanySize }) {
  const t = COMPANY_TYPES[c.type];
  const w = WAGES[c.wage];
  const s = OWN_SALARY[c.salary];
  // Revenue per person grows a little with good pay (happier staff), but never covers fair pay plus overhead.
  const productivity = c.wage === "generous" ? 1.15 : c.wage === "low" ? 0.8 : 1;
  // Your own salary goes back to you, so it only moves your points, not your money.
  const overhead = GAME.company.overheadPerStaffUsd * GAME.company.sizes[c.size ?? "small"].overheadFactor;
  const costUsd = c.staff * (w.perMonth + overhead);
  const revenueUsd = c.staff * t.revenuePerStaff * productivity;
  const netCents = Math.round((costUsd - revenueUsd) * 100);
  const good = c.staff * (w.good + t.good) + s.good;
  const bad = c.staff * (w.bad + t.bad) + s.bad;
  return { netCents, costCents: Math.round(costUsd * 100), revenueCents: Math.round(revenueUsd * 100), good, bad };
}

// ---------- daily reward ----------

export type Daily = { last: string; streak: number };

const prevDay = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

/** Where the daily reward stands today: the streak it would make and what it pays. */
export function dailyState(d: Daily | null | undefined, today: string) {
  const claimedToday = d?.last === today;
  const streakNow = !d ? 0 : d.last === today || d.last === prevDay(today) ? d.streak : 0;
  const nextStreak = claimedToday ? streakNow : streakNow + 1;
  const table = GAME.dailyRewardUsd;
  const rewardUsd = table[Math.min(nextStreak, table.length) - 1] ?? table[0];
  return { claimedToday, streak: streakNow, nextStreak, rewardUsd };
}
