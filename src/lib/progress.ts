// Progression: everything big is locked behind something to do first. Shared by the browser and the server.
import { GAME } from "@/config/game";
import type { RuleItem } from "./catalogue-types";

/** Stages a player climbs, in order. */
export const STAGES = ["Citizen", "Homeowner", "Billionaire", "Club owner", "President", "Head of State"] as const;
export type Stage = 0 | 1 | 2 | 3 | 4 | 5;

export type Progress = {
  stage: Stage;
  /** Days in a row with play. */
  streak: number;
};

/** What each category needs before you can buy from it. Anything not listed is open from the start. */
const CATEGORY_STAGE: Record<string, Stage> = {
  "Sports teams": 1,
  Yachts: 1,
  Aviation: 1,
  Companies: 2,
  "Buildings & infrastructure": 2,
  "Schools & hospitals": 2,
  "Black market (satire)": 2,
  "Politics (satire)": 3,
  Military: 4,
  "Countries (estimate)": 4,
  "Planets (estimate)": 5,
};

/** Days in a row needed, by category (items can ask for more on their own). */
const CATEGORY_STREAK: Record<string, number> = {
  Companies: 3,
  "Countries (estimate)": 20,
};

type Owned = Record<string, number>;
type ItemInfo = Pick<RuleItem, "p" | "o"> & { n: string; category?: string };

const BILLION_CENTS = 1_000_000_000 * 100;

/** Works out the stage a player has reached from what they own and what they've spent. */
export function stageOf(owned: Owned, byId: Map<number, ItemInfo>, spentCents: number): Stage {
  const cats = new Set<string>();
  let president = false;
  for (const [id, qty] of Object.entries(owned)) {
    if (qty <= 0) continue;
    const it = byId.get(Number(id));
    if (!it) continue;
    if (it.category) cats.add(it.category);
    if (it.n === GAME.country.presidencyItem) president = true;
  }
  const home = cats.has("Real estate");
  const billionaire = home && spentCents >= BILLION_CENTS;
  const club = billionaire && cats.has("Sports teams");
  if (club && president && cats.has("Countries (estimate)")) return 5;
  if (club && president) return 4;
  if (club) return 3;
  if (billionaire) return 2;
  if (home) return 1;
  return 0;
}

/** How to reach a stage, in a few words. */
export const STAGE_HOW: Record<Stage, string> = {
  0: "",
  1: "Own a home first (any real estate)",
  2: "Spend $1 billion in total first",
  3: "Own a sports team first",
  4: "Own the Presidency first",
  5: "Own a country first",
};

/** Items above these prices need a stage, whatever their category. */
const PRICE_STAGE: [usd: number, stage: Stage][] = [
  [1_000_000_000, 2],
  [50_000_000, 1],
];

export type Lock = { kind: "stage"; stage: Stage; text: string } | { kind: "streak"; days: number; text: string };

/** The first thing standing between a player and an item, if anything. */
export function lockOf(item: Pick<RuleItem, "p" | "k" | "o"> & { category?: string }, pr: Progress): Lock | null {
  const cat = item.category ?? "";
  const need = Math.max(CATEGORY_STAGE[cat] ?? 0, PRICE_STAGE.find(([usd]) => item.p > usd)?.[1] ?? 0) as Stage;
  if (pr.stage < need) return { kind: "stage", stage: need, text: STAGE_HOW[need] };
  const days = Math.max(item.k ?? 0, CATEGORY_STREAK[cat] ?? 0, item.o === "mega" ? 7 : 0);
  if (pr.streak < days) return { kind: "streak", days, text: `Needs a ${days}-day play streak (you have ${pr.streak})` };
  return null;
}

/** How many countries you can run at once: one, plus one for every 30 days in a row. */
export const countrySlots = (streak: number) => 1 + Math.floor(streak / GAME.country.streakPerExtra);

// ---------- streak ----------

export type Streak = { last: string; days: number };

const prevDay = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

/** Counts today as a day played, keeping the run going if yesterday was played too. */
export function bumpStreak(s: Streak | undefined, today: string): Streak {
  if (!s) return { last: today, days: 1 };
  if (s.last === today) return s;
  return { last: today, days: s.last === prevDay(today) ? s.days + 1 : 1 };
}

/** The streak as it stands today (a missed day means it has ended). */
export const streakNow = (s: Streak | undefined, today: string) =>
  !s ? 0 : s.last === today || s.last === prevDay(today) ? s.days : 0;

// ---------- time away ----------

/** How many hours of work count after this many hours away: full pace, then calm, then nothing. */
export function awayHours(hours: number) {
  const { fullHours, calmHours, calmPace } = GAME.away;
  const h = Math.max(0, hours);
  return Math.min(h, fullHours) + Math.max(0, Math.min(h, calmHours) - fullHours) * calmPace;
}
