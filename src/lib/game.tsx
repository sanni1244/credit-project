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
import { GAME } from "@/config/game";
import type { Item, RuleItem } from "./catalogue-types";
import { itemStore, lookupItems, useItemStoreVersion } from "./catalogue";
import type { Currency } from "./format";
import { api, type CompanyRequest, type CountryRequest, type GameEvent, type PublicPlayer, type PublicUser } from "./api";
import { conductOf, levelOf, type Points } from "./conduct";
import { buyLimit, dayKey, fortuneCents, moneyOf, ownedGroupsOf, priceCents, sellCents, type BlockReason, type RuleState } from "./rules";
import { STAGES, STAGE_HOW, countrySlots, stageOf, type Stage } from "./progress";

export type { BlockReason };

type Extra = {
  earnOn: boolean;
  incomePerHourCents: number;
  companies: PublicPlayer["companies"];
  countries: PublicPlayer["countries"];
  events: GameEvent[];
  streak: number;
  extraPoints: Points;
  daily: PublicPlayer["daily"] | null;
};

type State = RuleState &
  Extra & {
    currency: Currency;
    step: 1 | 10 | 100;
  };

type Action =
  | { type: "buy"; item: RuleItem; qty: number }
  | { type: "sell"; item: RuleItem; qty: number }
  | { type: "reset" }
  | { type: "currency"; currency: Currency }
  | { type: "step"; step: State["step"] }
  | { type: "load"; game: Partial<RuleState & Extra> }
  | { type: "hydrate"; state: State }
  | { type: "guest-event"; event: GameEvent }
  | { type: "event-read"; at: number };

const GUEST_KEY = "bdm:guest:v2";
const PREFS_KEY = "bdm:prefs:v1";

const freshGame = (): RuleState & Extra => ({
  balanceCents: fortuneCents,
  owned: {},
  today: { day: dayKey(), counts: {} },
  signedUp: false,
  adultAllowed: false,
  incomeCents: 0,
  earnOn: false,
  incomePerHourCents: 0,
  companies: { small: null, mega: null },
  countries: [],
  events: [],
  streak: 0,
  extraPoints: { good: 0, bad: 0 },
  daily: null,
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
    case "guest-event": {
      const balanceCents = s.balanceCents + a.event.amountCents;
      const gained = Math.max(0, a.event.amountCents);
      return {
        ...s,
        balanceCents,
        incomeCents: (s.incomeCents ?? 0) + gained,
        events: [...s.events, a.event].slice(-GAME.events.maxWaiting),
      };
    }
    case "event-read":
      return { ...s, events: s.events.filter((e) => e.at !== a.at) };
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
      return { ...s, balanceCents: s.balanceCents + sellCents(a.item) * qty, owned };
    }
  }
}

const fromServer = (p: PublicPlayer, user: PublicUser): Partial<RuleState & Extra> => ({
  balanceCents: p.balanceCents,
  incomeCents: p.incomeCents ?? Math.max(0, p.balanceCents - fortuneCents),
  owned: p.owned,
  today: p.today,
  signedUp: true,
  adultAllowed: user.adultOk,
  earnOn: p.earnOn ?? false,
  incomePerHourCents: p.incomePerHourCents ?? 0,
  companies: p.companies ?? { small: null, mega: null },
  countries: p.countries ?? [],
  events: p.events ?? [],
  streak: p.streak ?? 0,
  extraPoints: p.extraPoints ?? { good: 0, bad: 0 },
  daily: p.daily ?? null,
});

/** Rule state with the Villain level, the stage and the play streak filled in. */
const withConduct = (s: State) => {
  const map = itemStore.map();
  const pts = conductOf(s.owned, map, s.extraPoints);
  const progress = { stage: stageOf(s.owned, map, moneyOf(s).spentCents), streak: s.streak };
  return { ...s, notoriety: levelOf(pts.bad), saint: levelOf(pts.good), progress };
};

export type ProgressView = {
  stage: Stage;
  stageName: string;
  /** What to do to reach the next stage, or null at the top. */
  next: string | null;
  streak: number;
  countrySlots: number;
};

type Pending = { buy: number; sell: number };

type GameApi = {
  state: State;
  balance: number;
  /** Money spent so far, everything you've had (fortune plus income), money that came in, and the spent share. */
  spent: number;
  total: number;
  income: number;
  spentShare: number;
  user: PublicUser | null;
  dbReady: boolean;
  ready: boolean;
  syncing: boolean;
  syncError: string | null;
  ownedGroups: Set<string>;
  conduct: Points & { saint: number; villain: number };
  progress: ProgressView;
  setEarning: (on: boolean) => Promise<void>;
  runCompany: (req: CompanyRequest) => Promise<{ netCents?: number } | null>;
  claimDaily: () => Promise<{ rewardCents: number; streak: number }>;
  runCountry: (req: CountryRequest) => Promise<void>;
  readEvent: (at: number) => void;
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
    let guest: Partial<RuleState & Extra> = {};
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
          const { balanceCents, owned, today, incomeCents } = guest;
          dispatch({ type: "load", game: { balanceCents, owned, today, incomeCents, signedUp: false, adultAllowed: false } });
        }
      })
      .catch(() => {
        const { balanceCents, owned, today, incomeCents } = guest;
        if (live && balanceCents) dispatch({ type: "load", game: { balanceCents, owned, today, incomeCents, signedUp: false } });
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
      const { balanceCents, owned, today, incomeCents } = state;
      localStorage.setItem(GUEST_KEY, JSON.stringify({ balanceCents, owned, today, incomeCents }));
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

  const conduct = useMemo(() => {
    const pts = conductOf(state.owned, itemStore.map(), state.extraPoints);
    return { ...pts, saint: levelOf(pts.good), villain: levelOf(pts.bad) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.owned, state.extraPoints, storeVersion]);

  const money = useMemo(() => moneyOf(state), [state]);
  const progress = useMemo<ProgressView>(() => {
    const stage = stageOf(state.owned, itemStore.map(), money.spentCents);
    const nextStage = Math.min(stage + 1, STAGES.length - 1) as Stage;
    return {
      stage,
      stageName: STAGES[stage],
      next: stage < STAGES.length - 1 ? STAGE_HOW[nextStage] : null,
      streak: state.streak,
      countrySlots: countrySlots(state.streak),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.owned, state.streak, money.spentCents, storeVersion]);

  const limitFor = useCallback(
    (item: Item, want: number) =>
      buyLimit({ ...state, notoriety: conduct.villain, saint: conduct.saint, progress: { stage: progress.stage, streak: progress.streak } }, item, want, ownedGroups),
    [state, ownedGroups, conduct.villain, conduct.saint, progress.stage, progress.streak],
  );

  /** Runs a server change that returns the player, in step with any trades still on their way. */
  const serverChange = useCallback(
    async <T extends { player: PublicPlayer }>(run: () => Promise<T>) => {
      setSyncing(true);
      inFlight.current++;
      try {
        const res = await run();
        if (!latest.current || res.player.version > latest.current.version) latest.current = res.player;
        setSyncError(null);
        return res;
      } finally {
        inFlight.current--;
        settle();
      }
    },
    [settle],
  );

  const setEarning = useCallback(
    async (on: boolean) => {
      if (!userRef.current) return;
      dispatch({ type: "load", game: { earnOn: on } });
      await serverChange(() => api.earn(on)).catch((e: Error) => {
        dispatch({ type: "load", game: { earnOn: !on } });
        throw e;
      });
    },
    [serverChange],
  );

  const runCompany = useCallback(
    async (req: CompanyRequest) => (await serverChange(() => api.company(req))).result,
    [serverChange],
  );

  const runCountry = useCallback(
    async (req: CountryRequest) => {
      await serverChange(() => api.country(req));
    },
    [serverChange],
  );

  const claimDaily = useCallback(async () => (await serverChange(() => api.daily())).result, [serverChange]);

  // Signed in: bring the balance up to date every minute (earning, companies, the country and random events).
  useEffect(() => {
    if (!user) return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") serverChange(() => api.earn()).catch(() => undefined);
    }, GAME.company.secondsPerMonth * 1000);
    return () => clearInterval(id);
  }, [user, serverChange]);

  // Guests: a random event for every 6 minutes with the game open, applied to the save in this browser.
  useEffect(() => {
    if (user || !loaded) return;
    const stepMs = 15_000;
    let online = 0;
    const id = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      online += stepMs;
      if (online < GAME.events.onlineMinutes * 60_000) return;
      online = 0;
      const s = stateRef.current;
      if (s.events.length >= GAME.events.maxWaiting) return;
      const res = await api.guestEvent(s.balanceCents, s.owned).catch(() => null);
      if (res?.event && !userRef.current) dispatch({ type: "guest-event", event: res.event });
    }, stepMs);
    return () => clearInterval(id);
  }, [user, loaded]);

  const readEvent = useCallback(
    (at: number) => {
      dispatch({ type: "event-read", at });
      if (userRef.current) serverChange(() => api.dismissEvent(at)).catch(() => undefined);
    },
    [serverChange],
  );

  const buy = useCallback(
    (item: Item, want: number) => {
      const s = stateRef.current;
      const res = buyLimit(withConduct(s), item, want, ownedGroupsOf(s.owned, itemStore.map()));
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
      spent: money.spentCents / 100,
      total: money.totalCents / 100,
      income: money.incomeCents / 100,
      spentShare: money.share,
      user,
      dbReady,
      ready: loaded,
      syncing,
      syncError,
      ownedGroups,
      conduct,
      progress,
      setEarning,
      runCompany,
      claimDaily,
      runCountry,
      readEvent,
      limitFor,
      buy,
      sell,
      reset,
      signedIn,
      logout,
      dispatch,
    }),
    [state, money, user, dbReady, loaded, syncing, syncError, ownedGroups, conduct, progress, setEarning, runCompany, claimDaily, runCountry, readEvent, limitFor, buy, sell, reset, signedIn, logout],
  );
  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame must be used inside GameProvider");
  return ctx;
}
