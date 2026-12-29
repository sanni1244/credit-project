"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Item, RuleItem } from "./catalogue-types";
import { itemStore, lookupItems, useItemStoreVersion } from "./catalogue";
import type { Currency } from "./format";
import { api, type PublicPlayer, type PublicUser } from "./api";
import { buyLimit, dayKey, fortuneCents, ownedGroupsOf, priceCents, type BlockReason, type RuleState } from "./rules";

export type { BlockReason };

type State = RuleState & {
  currency: Currency;
  step: 1 | 10 | 100;
};

type Action =
  | { type: "buy"; item: RuleItem; qty: number }
  | { type: "sell"; item: RuleItem; qty: number }
  | { type: "reset" }
  | { type: "currency"; currency: Currency }
  | { type: "step"; step: State["step"] }
  | { type: "load"; game: Partial<RuleState> }
  | { type: "hydrate"; state: State };

const GUEST_KEY = "bdm:guest:v2";
const PREFS_KEY = "bdm:prefs:v1";

const freshGame = (): RuleState => ({
  balanceCents: fortuneCents,
  owned: {},
  today: { day: dayKey(), counts: {} },
  signedUp: false,
  adultAllowed: false,
});

const initial = (): State => ({ ...freshGame(), currency: "USD", step: 1 });

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case "hydrate":
      return a.state;
    case "load":
      return { ...s, ...a.game };
    case "reset":
      return { ...s, ...freshGame(), signedUp: s.signedUp, adultAllowed: s.adultAllowed };
    case "currency":
      return { ...s, currency: a.currency };
    case "step":
      return { ...s, step: a.step };
    case "buy": {
      if (a.qty <= 0) return s;
      const key = String(a.item.i);
      const today = s.today.day === dayKey() ? s.today : { day: dayKey(), counts: {} };
      return {
        ...s,
        balanceCents: s.balanceCents - priceCents(a.item) * a.qty,
        owned: { ...s.owned, [key]: (s.owned[key] ?? 0) + a.qty },
        today: { ...today, counts: { ...today.counts, [key]: (today.counts[key] ?? 0) + a.qty } },
      };
    }
    case "sell": {
      const key = String(a.item.i);
      const have = s.owned[key] ?? 0;
      const qty = Math.min(have, a.qty);
      if (qty <= 0) return s;
      const owned = { ...s.owned };
      if (have - qty > 0) owned[key] = have - qty;
      else delete owned[key];
      return { ...s, balanceCents: s.balanceCents + priceCents(a.item) * qty, owned };
    }
  }
}

const fromServer = (p: PublicPlayer, user: PublicUser): Partial<RuleState> => ({
  balanceCents: p.balanceCents,
  owned: p.owned,
  today: p.today,
  signedUp: true,
  adultAllowed: user.adultOk,
});

type Pending = { buy: number; sell: number };

type GameApi = {
  state: State;
  balance: number;
  spent: number;
  user: PublicUser | null;
  dbReady: boolean;
  ready: boolean;
  syncing: boolean;
  syncError: string | null;
  ownedGroups: Set<string>;
  limitFor: (item: Item, want: number) => { qty: number; reason?: BlockReason };
  buy: (item: Item, want: number) => { qty: number; reason?: BlockReason };
  sell: (item: Item, want: number) => number;
  reset: () => void;
  signedIn: (user: PublicUser, player: PublicPlayer | null) => Promise<void>;
  logout: () => Promise<void>;
  dispatch: React.Dispatch<Action>;
};

const GameContext = createContext<GameApi | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, initial);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [dbReady, setDbReady] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const stateRef = useRef(state);
  const userRef = useRef(user);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  useEffect(() => {
    userRef.current = user;
  }, [user]);
  const queue = useRef(new Map<number, Pending>());
  const inFlight = useRef(0);
  const latest = useRef<PublicPlayer | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load prefs, the guest save, and the signed-in player.
  useEffect(() => {
    let live = true;
    let guest: Partial<RuleState> = {};
    try {
      const prefs = JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}");
      if (prefs.currency) dispatch({ type: "currency", currency: prefs.currency });
      if (prefs.step) dispatch({ type: "step", step: prefs.step });
      guest = JSON.parse(localStorage.getItem(GUEST_KEY) ?? "{}");
    } catch {
      /* ignore broken saves */
    }
    api
      .me()
      .then((res) => {
        if (!live) return;
        setDbReady(res.db);
        if (res.user && res.player) {
          setUser(res.user);
          dispatch({ type: "load", game: fromServer(res.player, res.user) });
        } else if (guest.balanceCents) {
          dispatch({ type: "load", game: { ...guest, signedUp: false, adultAllowed: false } });
        }
      })
      .catch(() => {
        if (live && guest.balanceCents) dispatch({ type: "load", game: { ...guest, signedUp: false } });
      })
      .finally(() => live && setLoaded(true));
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    localStorage.setItem(PREFS_KEY, JSON.stringify({ currency: state.currency, step: state.step }));
    if (!user) {
      const { balanceCents, owned, today } = state;
      localStorage.setItem(GUEST_KEY, JSON.stringify({ balanceCents, owned, today }));
    }
  }, [state, user, loaded]);

  const settle = useCallback(() => {
    const u = userRef.current;
    if (inFlight.current === 0 && queue.current.size === 0) {
      setSyncing(false);
      if (latest.current && u) dispatch({ type: "load", game: fromServer(latest.current, u) });
    }
  }, []);

  const flush = useCallback(() => {
    timer.current = null;
    const batch = [...queue.current.entries()];
    queue.current.clear();
    for (const [itemId, p] of batch) {
      for (const side of ["buy", "sell"] as const) {
        if (p[side] <= 0) continue;
        inFlight.current++;
        api
          .trade(itemId, side, p[side])
          .then((res) => {
            if (!latest.current || res.player.version > latest.current.version) latest.current = res.player;
            setSyncError(null);
          })
          .catch((e: Error) => {
            setSyncError(e.message);
            return api.me().then((r) => {
              if (r.player) latest.current = r.player;
            });
          })
          .catch(() => undefined)
          .finally(() => {
            inFlight.current--;
            settle();
          });
      }
    }
  }, [settle]);

  const enqueue = useCallback(
    (itemId: number, side: "buy" | "sell", qty: number) => {
      const p = queue.current.get(itemId) ?? { buy: 0, sell: 0 };
      p[side] += qty;
      queue.current.set(itemId, p);
      setSyncing(true);
      timer.current ??= setTimeout(flush, 250);
    },
    [flush],
  );

  const storeVersion = useItemStoreVersion();
  const ownedKey = Object.keys(state.owned).join(",");
  // Make sure details for everything the player owns are loaded, for the receipt and the group limits.
  useEffect(() => {
    if (ownedKey) lookupItems(ownedKey.split(",").map(Number)).catch(() => undefined);
  }, [ownedKey]);
  const ownedGroups = useMemo(
    () => ownedGroupsOf(state.owned, itemStore.map()),
    // storeVersion changes whenever new item details arrive
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.owned, storeVersion],
  );

  const limitFor = useCallback(
    (item: Item, want: number) => buyLimit(state, item, want, ownedGroups),
    [state, ownedGroups],
  );

  const buy = useCallback(
    (item: Item, want: number) => {
      const s = stateRef.current;
      const res = buyLimit(s, item, want, ownedGroupsOf(s.owned, itemStore.map()));
      if (res.qty > 0) {
        // Keep the ref current so held buttons see the new balance before React re-renders.
        stateRef.current = reducer(s, { type: "buy", item, qty: res.qty });
        dispatch({ type: "buy", item, qty: res.qty });
        if (userRef.current) enqueue(item.i, "buy", res.qty);
      }
      return res;
    },
    [enqueue],
  );

  const sell = useCallback(
    (item: Item, want: number) => {
      const s = stateRef.current;
      const qty = Math.min(s.owned[item.i] ?? 0, want);
      if (qty > 0) {
        stateRef.current = reducer(s, { type: "sell", item, qty });
        dispatch({ type: "sell", item, qty });
        if (userRef.current) enqueue(item.i, "sell", qty);
      }
      return qty;
    },
    [enqueue],
  );

  const reset = useCallback(() => {
    dispatch({ type: "reset" });
    if (userRef.current) {
      setSyncing(true);
      inFlight.current++;
      api
        .reset()
        .then((res) => {
          latest.current = res.player;
        })
        .catch((e: Error) => setSyncError(e.message))
        .finally(() => {
          inFlight.current--;
          settle();
        });
    }
  }, [settle]);

  const signedIn = useCallback(async (u: PublicUser, player: PublicPlayer | null) => {
    const guest = stateRef.current;
    setUser(u);
    userRef.current = u;
    let p = player ?? (await api.me()).player;
    if (p && Object.keys(p.owned).length === 0 && !p.importedGuest && Object.keys(guest.owned).length > 0) {
      try {
        p = (await api.importGuest(guest.owned)).player;
      } catch {
        /* keep the fresh account if the guest save can't be moved */
      }
    }
    localStorage.removeItem(GUEST_KEY);
    if (p) {
      latest.current = p;
      dispatch({ type: "load", game: fromServer(p, u) });
    }
  }, []);

  const logout = useCallback(async () => {
    await api.logout().catch(() => undefined);
    setUser(null);
    userRef.current = null;
    latest.current = null;
    dispatch({ type: "load", game: freshGame() });
  }, []);

  const value = useMemo<GameApi>(
    () => ({
      state,
      balance: state.balanceCents / 100,
      spent: (fortuneCents - state.balanceCents) / 100,
      user,
      dbReady,
      ready: loaded,
      syncing,
      syncError,
      ownedGroups,
      limitFor,
      buy,
      sell,
      reset,
      signedIn,
      logout,
      dispatch,
    }),
    [state, user, dbReady, loaded, syncing, syncError, ownedGroups, limitFor, buy, sell, reset, signedIn, logout],
  );
  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame must be used inside GameProvider");
  return ctx;
}
