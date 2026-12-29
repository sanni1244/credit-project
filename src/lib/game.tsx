"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, type ReactNode } from "react";
import { GAME } from "@/config/game";
import type { Item } from "./catalogue-types";
import type { Currency } from "./format";

export type BlockReason = "signup" | "signup-gate" | "owned" | "cap" | "funds" | "group" | "adult";

export type HistoryEntry = { id: number; qty: number; usd: number; kind: "buy" | "sell"; at: number };

type State = {
  balance: number;
  owned: Record<number, number>;
  today: { day: string; counts: Record<number, number> };
  history: HistoryEntry[];
  signedUp: boolean;
  ageVerified: boolean;
  currency: Currency;
  step: 1 | 10 | 100;
};

type Action =
  | { type: "buy"; item: Item; qty: number }
  | { type: "sell"; item: Item; qty: number }
  | { type: "reset" }
  | { type: "devSignUp" }
  | { type: "currency"; currency: Currency }
  | { type: "step"; step: State["step"] }
  | { type: "hydrate"; state: State };

const STORAGE_KEY = "spend-game:v1";
const dayKey = () => new Date().toISOString().slice(0, 10);

const initial = (): State => ({
  balance: GAME.fortuneUsd,
  owned: {},
  today: { day: dayKey(), counts: {} },
  history: [],
  signedUp: false,
  ageVerified: false,
  currency: "USD",
  step: 1,
});

export const spentOf = (s: Pick<State, "balance">) => GAME.fortuneUsd - s.balance;

/** How many of `item` the player can buy right now (up to `want`), and why not more. */
export function buyLimit(
  s: State,
  item: Item,
  want: number,
  ownedGroups: Set<string>,
): { qty: number; reason?: BlockReason } {
  if (item.a && !(GAME.adultCategoryEnabled && s.signedUp && s.ageVerified)) return { qty: 0, reason: "adult" };
  if (item.l && !s.signedUp) return { qty: 0, reason: "signup" };
  const have = s.owned[item.i] ?? 0;
  if (item.o && have === 0 && ownedGroups.has(item.o)) return { qty: 0, reason: "group" };

  let qty = want;
  let reason: BlockReason | undefined;
  const cap = (n: number, r: BlockReason) => {
    if (n < qty) {
      qty = Math.max(0, n);
      reason = r;
    }
  };

  if (item.u) cap(1 - have, "owned");
  if (item.d) {
    const boughtToday = s.today.day === dayKey() ? (s.today.counts[item.i] ?? 0) : 0;
    cap(item.d - boughtToday, "cap");
  }
  cap(Math.floor(s.balance / item.p), "funds");
  if (!s.signedUp) {
    const room = GAME.signupGateUsd - spentOf(s);
    cap(Math.floor(room / item.p), "signup-gate");
  }
  return { qty, reason: qty < want ? reason : undefined };
}

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case "hydrate":
      return a.state;
    case "reset":
      return { ...initial(), signedUp: s.signedUp, ageVerified: s.ageVerified, currency: s.currency, step: s.step };
    case "devSignUp":
      return { ...s, signedUp: true };
    case "currency":
      return { ...s, currency: a.currency };
    case "step":
      return { ...s, step: a.step };
    case "buy": {
      if (a.qty <= 0) return s;
      const usd = a.item.p * a.qty;
      const today = s.today.day === dayKey() ? s.today : { day: dayKey(), counts: {} };
      return {
        ...s,
        balance: s.balance - usd,
        owned: { ...s.owned, [a.item.i]: (s.owned[a.item.i] ?? 0) + a.qty },
        today: { ...today, counts: { ...today.counts, [a.item.i]: (today.counts[a.item.i] ?? 0) + a.qty } },
        history: [{ id: a.item.i, qty: a.qty, usd, kind: "buy" as const, at: Date.now() }, ...s.history].slice(0, 200),
      };
    }
    case "sell": {
      const have = s.owned[a.item.i] ?? 0;
      const qty = Math.min(have, a.qty);
      if (qty <= 0) return s;
      const usd = a.item.p * qty;
      const owned = { ...s.owned, [a.item.i]: have - qty };
      if (owned[a.item.i] === 0) delete owned[a.item.i];
      return {
        ...s,
        balance: s.balance + usd,
        owned,
        history: [{ id: a.item.i, qty, usd, kind: "sell" as const, at: Date.now() }, ...s.history].slice(0, 200),
      };
    }
  }
}

type GameApi = {
  state: State;
  spent: number;
  ownedGroups: Set<string>;
  buy: (item: Item, want: number) => { qty: number; reason?: BlockReason };
  sell: (item: Item, qty: number) => void;
  dispatch: React.Dispatch<Action>;
};

const GameContext = createContext<GameApi | null>(null);

export function GameProvider({ items, children }: { items: Map<number, Item>; children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, initial);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) dispatch({ type: "hydrate", state: { ...initial(), ...JSON.parse(raw) } });
    } catch {
      /* ignore broken saves */
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const ownedGroups = useMemo(() => {
    const g = new Set<string>();
    for (const id of Object.keys(state.owned)) {
      const o = items.get(Number(id))?.o;
      if (o) g.add(o);
    }
    return g;
  }, [state.owned, items]);

  const buy = useCallback(
    (item: Item, want: number) => {
      const res = buyLimit(state, item, want, ownedGroups);
      if (res.qty > 0) dispatch({ type: "buy", item, qty: res.qty });
      return res;
    },
    [state, ownedGroups],
  );

  const sell = useCallback((item: Item, qty: number) => dispatch({ type: "sell", item, qty }), []);

  const api = useMemo(
    () => ({ state, spent: spentOf(state), ownedGroups, buy, sell, dispatch }),
    [state, ownedGroups, buy, sell],
  );
  return <GameContext.Provider value={api}>{children}</GameContext.Provider>;
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame must be used inside GameProvider");
  return ctx;
}
