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

// ---------- your own companies ----------
// Game numbers, not measured figures. Money per person is per month, in US dollars.

export const COMPANY_TYPES = {
  tech: { label: "Tech start-up", marketWage: 9_000, revenuePerStaff: 11_000, good: 0, bad: 0 },
  clean: { label: "Clean energy", marketWage: 6_500, revenuePerStaff: 8_200, good: 2, bad: 0 },
  food: { label: "Food and drinks", marketWage: 3_000, revenuePerStaff: 4_900, good: 0, bad: 0 },
  media: { label: "Media and films", marketWage: 6_000, revenuePerStaff: 7_900, good: 0, bad: 0 },
  fashion: { label: "Fashion", marketWage: 3_500, revenuePerStaff: 5_500, good: 0, bad: 0 },
  airline: { label: "Airline", marketWage: 6_500, revenuePerStaff: 8_600, good: 0, bad: 1 },
  plastic: { label: "Plastic factory", marketWage: 4_000, revenuePerStaff: 6_300, good: 0, bad: 2 },
  oil: { label: "Oil and gas", marketWage: 8_000, revenuePerStaff: 11_500, good: 0, bad: 3 },
  coal: { label: "Coal mine", marketWage: 4_500, revenuePerStaff: 6_900, good: 0, bad: 3 },
  tobacco: { label: "Tobacco", marketWage: 4_000, revenuePerStaff: 6_600, good: 0, bad: 3 },
} as const;
export type CompanyType = keyof typeof COMPANY_TYPES;

type Option = { label: string; mood: number; good: number; bad: number; [extra: string]: number | string };

/** The ways you run a company. Each option moves staff mood (and so output) and your points. */
export const POLICIES = {
  wage: {
    label: "Staff pay",
    options: {
      low: { label: "Below market", share: 0.6, mood: -2, good: 0, bad: 2 },
      fair: { label: "Market rate", share: 1, mood: 0, good: 1, bad: 0 },
      generous: { label: "Above market", share: 1.4, mood: 2, good: 2, bad: 0 },
    },
  },
  bonus: {
    label: "Bonuses",
    options: {
      none: { label: "None", mood: 0, good: 0, bad: 0 },
      yearly: { label: "Yearly bonus", mood: 1, good: 1, bad: 0 },
      profit: { label: "Profit share", mood: 2, good: 1, bad: 0 },
    },
  },
  benefits: {
    label: "Health and pension",
    options: {
      none: { label: "None", share: 0, mood: -1, good: 0, bad: 1 },
      basic: { label: "Basic", share: 0.1, mood: 0, good: 0, bad: 0 },
      full: { label: "Full cover", share: 0.25, mood: 1, good: 1, bad: 0 },
    },
  },
  hours: {
    label: "Working hours",
    options: {
      flexible: { label: "Flexible", output: 0.95, mood: 1, good: 1, bad: 0 },
      normal: { label: "Normal", output: 1, mood: 0, good: 0, bad: 0 },
      long: { label: "Long hours", output: 1.2, mood: -2, good: 0, bad: 2 },
    },
  },
  quality: {
    label: "Product quality",
    options: {
      budget: { label: "Budget", materials: 400, price: 0.75, mood: 0, good: 0, bad: 1 },
      standard: { label: "Standard", materials: 1_000, price: 1, mood: 0, good: 0, bad: 0 },
      premium: { label: "Premium", materials: 2_400, price: 1.3, mood: 1, good: 0, bad: 0 },
    },
  },
  salary: {
    label: "Your own salary",
    options: {
      modest: { label: "Modest", share: 0.002, mood: 1, good: 1, bad: 0 },
      market: { label: "Market", share: 0.02, mood: 0, good: 0, bad: 0 },
      greedy: { label: "Greedy", share: 0.12, mood: -2, good: 0, bad: 2 },
    },
  },
} as const satisfies Record<string, { label: string; options: Record<string, Option> }>;

export type PolicyKey = keyof typeof POLICIES;
export type Policies = { [K in PolicyKey]: keyof (typeof POLICIES)[K]["options"] };
export const POLICY_KEYS = Object.keys(POLICIES) as PolicyKey[];
export const DEFAULT_POLICIES: Policies = { wage: "fair", bonus: "none", benefits: "basic", hours: "normal", quality: "standard", salary: "market" };

// Owner pay is a share of the company's sales, never less than this floor for its size.
const SALARY_FLOOR = { small: { modest: 3_000, market: 15_000, greedy: 150_000 }, mega: { modest: 25_000, market: 400_000, greedy: 8_000_000 } };

export type CompanySize = keyof typeof GAME.company.sizes;
export const COMPANY_SIZES = Object.keys(GAME.company.sizes) as CompanySize[];

export type Company = Policies & {
  name: string;
  size: CompanySize;
  type: CompanyType;
  staff: number;
  months: number;
  spentCents: number;
  good: number;
  bad: number;
  /** When it last ran (ms since 1970). Months run in real time from here. */
  since?: number;
  paused?: boolean;
  /** Set when it stopped by itself because your money ran out. */
  outOfMoney?: boolean;
};

/** Fills in any policy an older save didn't have. */
export function withPolicies<T extends Partial<Policies>>(c: T): T & Policies {
  const out = { ...DEFAULT_POLICIES, ...c } as T & Policies;
  for (const k of POLICY_KEYS) if (!(out[k] in POLICIES[k].options)) (out as Record<string, string>)[k] = DEFAULT_POLICIES[k];
  return out;
}

const opt = <K extends PolicyKey>(k: K, v: Policies[K]) => (POLICIES[k].options as Record<string, Option & Record<string, number | string>>)[v as string];

export type CompanyPlan = Partial<Policies> & { size: CompanySize; type: CompanyType; staff: number };

/** One month of running the company: every cost, the sales, your take-home pay, staff mood and points. */
export function monthOf(plan: CompanyPlan) {
  const c = withPolicies(plan);
  const t = COMPANY_TYPES[c.type];
  const size = GAME.company.sizes[c.size];
  const n = c.staff;

  const mood = POLICY_KEYS.reduce((m, k) => m + opt(k, c[k]).mood, 0);
  const moodFactor = Math.max(0.6, Math.min(1.35, 1 + mood * 0.05));
  const output = (opt("hours", c.hours).output as number) * moodFactor;

  const wage = t.marketWage * (opt("wage", c.wage).share as number) * size.wageFactor;
  const wages = n * wage;
  const benefits = wages * (opt("benefits", c.benefits).share as number);
  const materials = n * (opt("quality", c.quality).materials as number);
  const overhead = n * GAME.company.overheadPerStaffUsd * size.overheadFactor;
  const sales = n * t.revenuePerStaff * size.salesFactor * output * (opt("quality", c.quality).price as number);

  const beforeBonus = sales - wages - benefits - materials - overhead;
  const bonuses = c.bonus === "yearly" ? wages / 12 : c.bonus === "profit" ? Math.max(0, beforeBonus) * 0.15 : 0;
  const costs = wages + benefits + materials + overhead + bonuses;

  // Your salary is paid out of sales and comes back to you, so it changes mood and points, not your fortune.
  const salary = Math.max(SALARY_FLOOR[c.size][c.salary], sales * (opt("salary", c.salary).share as number));

  const perStaff = (k: "good" | "bad") =>
    POLICY_KEYS.filter((key) => key !== "salary").reduce((x, key) => x + (opt(key, c[key])[k] as number), 0) + t[k];
  const ownerWeight = c.size === "mega" ? 5_000 : 500;
  const good = n * perStaff("good") + opt("salary", c.salary).good * ownerWeight;
  const bad = n * perStaff("bad") + opt("salary", c.salary).bad * ownerWeight;

  const cents = (x: number) => Math.round(x * 100);
  return {
    mood,
    moodLabel: mood >= 3 ? "Happy" : mood >= 0 ? "Steady" : mood >= -3 ? "Unhappy" : "Miserable",
    wagePerStaffCents: cents(wage),
    wagesCents: cents(wages),
    benefitsCents: cents(benefits),
    materialsCents: cents(materials),
    overheadCents: cents(overhead),
    bonusesCents: cents(bonuses),
    costCents: cents(costs),
    revenueCents: cents(sales),
    salaryCents: cents(salary),
    netCents: cents(costs - sales),
    good,
    bad,
  };
}

// ---------- running a country ----------
// A country's price is one year of its GDP, so a game month is a twelfth of that.

export const COUNTRY_POLICIES = {
  tax: {
    label: "Taxes",
    options: {
      low: { label: "Low", share: 0.1, mood: 2, good: 0, bad: 0 },
      medium: { label: "Medium", share: 0.14, mood: 0, good: 0, bad: 0 },
      high: { label: "High", share: 0.19, mood: -4, good: 0, bad: 0 },
    },
  },
  services: {
    label: "Schools and hospitals",
    options: {
      basic: { label: "Basic", share: 0.1, mood: -2, good: 0, bad: 1 },
      good: { label: "Good", share: 0.13, mood: 1, good: 1, bad: 0 },
      excellent: { label: "Excellent", share: 0.2, mood: 2, good: 2, bad: 0 },
    },
  },
  army: {
    label: "Army",
    options: {
      small: { label: "Small", share: 0.01, mood: 0, good: 0, bad: 0 },
      normal: { label: "Normal", share: 0.02, mood: 0, good: 0, bad: 0 },
      huge: { label: "Huge", share: 0.05, mood: -1, good: 0, bad: 2 },
    },
  },
  freedom: {
    label: "Freedom",
    options: {
      free: { label: "Free", collect: 1, mood: 2, good: 2, bad: 0 },
      controlled: { label: "Controlled", collect: 1.05, mood: 0, good: 0, bad: 0 },
      iron: { label: "Iron fist", collect: 1.1, mood: -3, good: 0, bad: 3 },
    },
  },
  cut: {
    label: "Your cut",
    options: {
      honest: { label: "Honest", share: 0, mood: 1, good: 1, bad: 0 },
      skim: { label: "Skim a little", share: 0.0015, mood: -1, good: 0, bad: 2 },
      loot: { label: "Loot it", share: 0.005, mood: -3, good: 0, bad: 4 },
    },
  },
} as const satisfies Record<string, { label: string; options: Record<string, Option> }>;

export type CountryPolicyKey = keyof typeof COUNTRY_POLICIES;
export type CountryPolicies = { [K in CountryPolicyKey]: keyof (typeof COUNTRY_POLICIES)[K]["options"] };
export const COUNTRY_POLICY_KEYS = Object.keys(COUNTRY_POLICIES) as CountryPolicyKey[];
export const DEFAULT_COUNTRY: CountryPolicies = { tax: "medium", services: "good", army: "normal", freedom: "controlled", cut: "honest" };

export type Country = CountryPolicies & {
  itemId: number;
  name: string;
  gdpUsd: number;
  months: number;
  spentCents: number;
  cutCents: number;
  good: number;
  bad: number;
  since?: number;
  paused?: boolean;
  outOfMoney?: boolean;
};

export function withCountryPolicies<T extends Partial<CountryPolicies>>(c: T): T & CountryPolicies {
  const out = { ...DEFAULT_COUNTRY, ...c } as T & CountryPolicies;
  for (const k of COUNTRY_POLICY_KEYS) if (!(out[k] in COUNTRY_POLICIES[k].options)) (out as Record<string, string>)[k] = DEFAULT_COUNTRY[k];
  return out;
}

const copt = <K extends CountryPolicyKey>(k: K, v: CountryPolicies[K]) =>
  (COUNTRY_POLICIES[k].options as Record<string, Option & Record<string, number | string>>)[v as string];

const SURPLUS_TO_YOU = 0.25;

/** One month of running a country: what the government collects and spends, your cut, the mood and points. */
export function countryMonthOf(plan: Partial<CountryPolicies> & { gdpUsd: number }) {
  const c = withCountryPolicies(plan);
  const gdp = plan.gdpUsd / 12;
  const mood = COUNTRY_POLICY_KEYS.reduce((m, k) => m + copt(k, c[k]).mood, 0);
  // Happy people pay their taxes. Unhappy people protest and stop paying: strikes from mood -3,
  // the streets fill from -6, and the government collects far less.
  const protests = mood <= -6 ? 0.35 : mood <= -3 ? 0.65 : 1;
  const collect = Math.max(0.7, Math.min(1.2, 1 + mood * 0.03)) * (copt("freedom", c.freedom).collect as number) * protests;
  const taxes = gdp * (copt("tax", c.tax).share as number) * collect;
  const services = gdp * (copt("services", c.services).share as number);
  const army = gdp * (copt("army", c.army).share as number);
  const cut = gdp * (copt("cut", c.cut).share as number);
  // You cover any shortfall in full. A surplus mostly stays in the country's treasury; only a small
  // share comes to you as a dividend. Your cut always comes to you.
  const balance = taxes - services - army;
  const dividend = balance > 0 ? balance * SURPLUS_TO_YOU : 0;
  const saved = balance > 0 ? balance - dividend : 0;
  const net = (balance < 0 ? -balance : 0) - dividend - cut;
  const weight = gdp / 100_000;
  const pts = (k: "good" | "bad") => COUNTRY_POLICY_KEYS.reduce((x, key) => x + (copt(key, c[key])[k] as number), 0) * weight;
  const cents = (x: number) => Math.round(x * 100);
  return {
    mood,
    moodLabel: mood >= 4 ? "Happy" : mood >= 0 ? "Calm" : mood >= -2 ? "Grumbling" : mood >= -5 ? "On strike" : "Protests in the streets",
    taxesCents: cents(taxes),
    servicesCents: cents(services),
    armyCents: cents(army),
    cutCents: cents(cut),
    dividendCents: cents(dividend),
    savedCents: cents(saved),
    netCents: cents(net),
    good: pts("good"),
    bad: pts("bad"),
  };
}

// ---------- daily reward ----------

export type Daily = { last: string; streak: number; ladder?: number[] };

const prevDay = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

/**
 * A daily reward ladder of its own for each new player: every rung is the standard amount moved up or
 * down by up to 40%, rounded to a tidy figure, and never lower than the rung before it.
 */
export function makeLadder(rand: () => number = Math.random): number[] {
  const out: number[] = [];
  for (const usd of GAME.dailyRewardUsd) {
    const raw = usd * (0.6 + rand() * 0.8);
    const step = 10 ** Math.floor(Math.log10(raw)) / 2;
    out.push(Math.max(out.at(-1) ?? 0, Math.round(raw / step) * step));
  }
  return out;
}

/** Where the daily reward stands today: the streak it would make and what it pays. */
export function dailyState(d: Daily | null | undefined, today: string) {
  const claimedToday = d?.last === today;
  const streakNow = !d ? 0 : d.last === today || d.last === prevDay(today) ? d.streak : 0;
  const nextStreak = claimedToday ? streakNow : streakNow + 1;
  const table = d?.ladder?.length ? d.ladder : GAME.dailyRewardUsd;
  const rewardUsd = table[Math.min(nextStreak, table.length) - 1] ?? table[0];
  return { claimedToday, streak: streakNow, nextStreak, rewardUsd };
}
