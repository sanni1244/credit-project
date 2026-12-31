"use client";

import type { Company, CompanySize, CompanyType, Country, CountryPolicies, Policies, Points } from "./conduct";

export type PublicUser = { name: string; email: string; adultOk: boolean; needsTerms: boolean; isAdmin: boolean };
export type PublicPlayer = {
  balanceCents: number;
  owned: Record<string, number>;
  today: { day: string; counts: Record<string, number> };
  version: number;
  importedGuest: boolean;
  earnOn: boolean;
  incomePerHourCents: number;
  companies: { small: Company | null; mega: Company | null };
  countries: Country[];
  events: GameEvent[];
  streak: number;
  countrySlots: number;
  incomeCents: number;
  extraPoints: Points;
  daily: { claimedToday: boolean; streak: number; nextStreak: number; rewardUsd: number };
};
export type CompanyRequest =
  | ({ action: "create"; size: CompanySize; name: string; type: CompanyType; staff: number } & Policies)
  | ({ action: "update"; size: CompanySize; staff?: number } & Partial<Policies>)
  | { action: "pause"; size: CompanySize }
  | { action: "resume"; size: CompanySize }
  | { action: "close"; size: CompanySize };
export type GameEvent = { id: number; at: number; title: string; body: string; amountCents: number; away?: boolean };
export type CountryRequest =
  | ({ action: "start"; itemId: number } & CountryPolicies)
  | ({ action: "update"; itemId: number } & Partial<CountryPolicies>)
  | { action: "pause"; itemId: number }
  | { action: "resume"; itemId: number }
  | { action: "stop"; itemId: number };
export type VisitorStats = {
  now: number;
  today: number;
  week: number;
  month: number;
  allTime: number;
  players: number;
  countingEnabled: boolean;
};

async function call<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "same-origin",
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) throw new Error(data.message ?? "Something went wrong. Try again.");
  return data as T;
}

export const api = {
  me: () => call<{ user: PublicUser | null; player: PublicPlayer | null; db: boolean }>("/api/me"),
  signup: (b: { email: string; password: string; name: string; over18: boolean; acceptTerms: boolean }) =>
    call<{ user: PublicUser }>("/api/auth/signup", b),
  acceptTerms: () => call<{ user: PublicUser }>("/api/auth/accept-terms", { over18: true, acceptTerms: true }),
  login: (b: { email: string; password: string }) => call<{ user: PublicUser }>("/api/auth/login", b),
  logout: () => call<object>("/api/auth/logout", {}),
  trade: (itemId: number, side: "buy" | "sell", qty: number) =>
    call<{ qty: number; player: PublicPlayer }>("/api/game/trade", { itemId, side, qty }),
  reset: () => call<{ player: PublicPlayer }>("/api/game/reset", {}),
  earn: (on?: boolean) => call<{ player: PublicPlayer }>("/api/game/earn", on === undefined ? {} : { on }),
  company: (b: CompanyRequest) =>
    call<{ player: PublicPlayer; result: { netCents?: number } | null }>("/api/game/company", b),
  country: (b: CountryRequest) => call<{ player: PublicPlayer; result: null }>("/api/game/country", b),
  dismissEvent: (at: number) => call<{ player: PublicPlayer }>("/api/game/events", { at }),
  guestEvent: (balanceCents: number, owned: Record<string, number>) =>
    call<{ event: GameEvent | null }>("/api/game/guest-event", { balanceCents, owned }),
  daily: () => call<{ player: PublicPlayer; result: { rewardCents: number; streak: number } }>("/api/game/daily", {}),
  importGuest: (owned: Record<string, number>) => call<{ player: PublicPlayer }>("/api/game/import", { owned }),
  heartbeat: (visitorId: string) => call<object>("/api/heartbeat", { visitorId }),
  adminStats: () => call<{ stats: VisitorStats }>("/api/admin/stats"),
  adminSettings: (countingEnabled: boolean) => call<{ stats: VisitorStats }>("/api/admin/settings", { countingEnabled }),
};
