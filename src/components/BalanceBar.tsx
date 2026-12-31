"use client";

import { MessageCircle, Trophy } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { moneyParts, moneyWords, percent } from "@/lib/format";
import { useGame } from "@/lib/game";
import { AnimatedNumber } from "./Motion";
import { Money } from "./Money";
import { Spinner } from "./Skeleton";

function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
  id,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; title: string }[];
  onChange: (v: T) => void;
  id: string;
}) {
  return (
    <div role="group" aria-label={label} className="relative flex rounded-full bg-black/20 p-0.5 ring-1 ring-white/10">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            aria-pressed={on}
            aria-label={o.title}
            onClick={() => onChange(o.value)}
            className={`relative h-8 min-w-10 rounded-full px-3 text-xs font-semibold transition-colors ${on ? "text-emerald-900" : "text-emerald-50/80 hover:text-white"}`}
          >
            {on && <m.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-full bg-white shadow" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function BalanceBar({ onReceipt, onAccount, onChat, onBoards, chatDot }: { onReceipt: () => void; onAccount: () => void; onChat: () => void; onBoards: () => void; chatDot: boolean }) {
  const { state, balance, spent, income, spentShare, user, ready, syncing, dispatch } = useGame();
  const pct = Math.min(100, spentShare * 100);
  const owned = Object.keys(state.owned).length;
  const cur = state.currency;
  const bar = useRef<HTMLElement>(null);
  const [filtersAway, setFiltersAway] = useState(false);

  // Expose the bar's height (for scroll offsets) and show a Search button once the filters scroll out of view.
  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    const set = () => document.documentElement.style.setProperty("--bar-h", `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    let frame = 0;
    const check = () => {
      frame = 0;
      const panel = document.getElementById("shop-filters");
      setFiltersAway(Boolean(panel && panel.getBoundingClientRect().bottom < el.offsetHeight));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    check();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const jumpToSearch = () => {
    document.getElementById("shop-filters")?.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => document.getElementById("shop-search")?.focus({ preventScroll: true }), 450);
  };

  const controls = (where: string) => (
    <>
      <Segmented
        id={`cur-${where}`}
        label="Currency"
        value={cur}
        onChange={(c) => dispatch({ type: "currency", currency: c })}
        options={[
          { value: "USD", label: "$ USD", title: "Show prices in US dollars" },
          { value: "NGN", label: "₦ NGN", title: "Show prices in naira" },
        ]}
      />
      <Segmented
        id={`step-${where}`}
        label="Buy amount"
        value={state.step}
        onChange={(n) => dispatch({ type: "step", step: n as 1 | 10 | 100 })}
        options={[1, 10, 100].map((n) => ({ value: n, label: `×${n}`, title: `Buy or sell ${n} at a time` }))}
      />
    </>
  );

  return (
    <>
      <header ref={bar} className="sticky top-0 z-20 bg-gradient-to-b from-emerald-800 to-emerald-700 text-white shadow-[0_10px_30px_-15px_rgb(0_0_0/0.5)]">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2 sm:gap-5 sm:py-2.5">
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-2">
              <p className={`hidden text-[10px] font-semibold uppercase tracking-[0.16em] sm:block ${balance < 0 ? "text-rose-200" : "text-emerald-200"}`}>{balance < 0 ? "In debt" : "Money left"}</p>
              {syncing && <Spinner className="h-3 w-3 self-center text-emerald-200" label="Saving" />}
            </div>
            {ready ? (
              <span aria-hidden className="block truncate text-xl font-extrabold leading-tight tracking-tight tabular-nums sm:text-2xl">
                <AnimatedNumber
                  value={balance}
                  format={(n) => {
                    const p = moneyParts(n, cur, "words");
                    return `${p.neg ? "-" : ""}${p.symbol}${p.number}${p.unit ? ` ${p.unit}` : ""}`;
                  }}
                />
              </span>
            ) : (
              <div className="mt-0.5 h-7 w-48 max-w-full rounded-lg bg-white/20 motion-safe:animate-pulse" role="status">
                <span className="sr-only">Loading your balance</span>
              </div>
            )}
            <SpokenBalance text={moneyWords(Math.round(balance), cur)} />
            <div className="mt-1 flex items-center gap-2">
              <div className="h-1 w-full max-w-xs overflow-hidden rounded-full bg-black/25" aria-hidden>
                <m.div className="h-full rounded-full bg-gradient-to-r from-amber-300 to-yellow-200" initial={false} animate={{ width: `${pct}%` }} transition={{ type: "spring", stiffness: 140, damping: 26 }} />
              </div>
              <p className="shrink-0 text-[11px] text-emerald-100">
                <span className="sr-only">Spent </span>
                <Money usd={spent} currency={cur} className="font-semibold text-amber-200" />
                <span>{` · ${percent(spentShare)}`}</span>
                {income >= 0.5 && (
                  <span className="ml-1.5 hidden text-emerald-200/90 sm:inline">
                    <span>· +</span>
                    <Money usd={income} currency={cur} />
                    <span> earned</span>
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="hidden items-center gap-2 sm:flex">{controls("bar")}</div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <AnimatePresence initial={false}>
              {filtersAway && (
                <m.button
                  key="search"
                  type="button"
                  onClick={jumpToSearch}
                  aria-label="Search items"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  className="grid h-9 w-9 place-items-center rounded-full bg-white/10 ring-1 ring-white/15 transition-colors hover:bg-white/20"
                >
                  <svg aria-hidden viewBox="0 0 20 20" className="h-4 w-4">
                    <circle cx="9" cy="9" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.9" />
                    <path d="m13.2 13.2 3.3 3.3" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
                  </svg>
                </m.button>
              )}
            </AnimatePresence>
            <button
              type="button"
              onClick={onBoards}
              aria-label="Leaderboards"
              className="grid h-9 w-9 place-items-center rounded-full bg-white/10 ring-1 ring-white/15 transition-colors hover:bg-white/20"
            >
              <Trophy aria-hidden className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onChat}
              aria-label={chatDot ? "Chat, new messages" : "Chat"}
              className="relative grid h-9 w-9 place-items-center rounded-full bg-white/10 ring-1 ring-white/15 transition-colors hover:bg-white/20"
            >
              <MessageCircle aria-hidden className="h-4 w-4" />
              {chatDot && <span aria-hidden className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-emerald-900" />}
            </button>
            <button
              type="button"
              onClick={onAccount}
              aria-label={user ? `Account: ${user.name}` : "Log in"}
              className="flex h-9 max-w-40 items-center gap-2 rounded-full bg-white/10 p-1 text-xs font-semibold ring-1 ring-white/15 transition-colors hover:bg-white/20 md:pr-3"
            >
              <span aria-hidden className="grid h-7 w-7 place-items-center rounded-full bg-amber-300 text-[13px] font-bold text-emerald-900">
                {user ? user.name.slice(0, 1).toUpperCase() : "?"}
              </span>
              <span aria-hidden className="hidden truncate md:inline">
                {!ready ? "" : user ? user.name : "Log in"}
              </span>
            </button>
            <button
              type="button"
              onClick={onReceipt}
              className="flex h-9 items-center gap-1.5 rounded-full bg-white px-3 text-xs font-bold text-emerald-800 shadow transition-colors hover:bg-emerald-50 sm:px-4"
            >
              <svg aria-hidden viewBox="0 0 20 20" className="h-4 w-4 sm:hidden">
                <path d="M5 2.5h10v15l-2.5-1.5-2.5 1.5-2.5-1.5L5 17.5zM7.5 6.5h5M7.5 9.5h5M7.5 12.5h3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="sr-only sm:not-sr-only">Receipt</span>
              {owned > 0 && (
                <span className="rounded-full bg-emerald-600 px-1.5 py-px text-[10px] text-white tabular-nums">
                  <span className="sr-only">, </span>
                  {owned > 999 ? "999+" : owned}
                  <span className="sr-only"> items</span>
                </span>
              )}
            </button>
          </div>
        </div>
      </header>
      {/* On phones the currency and amount switches sit below the bar, so the sticky bar stays slim. */}
      <div className="flex flex-wrap items-center justify-center gap-2 bg-emerald-700 px-4 pb-3 pt-1 sm:hidden">{controls("phone")}</div>
    </>
  );
}

/** Screen readers hear the balance once it settles, not every frame of the animation or every tick of a held Buy. */
function SpokenBalance({ text }: { text: string }) {
  const [spoken, setSpoken] = useState(text);
  useEffect(() => {
    const t = setTimeout(() => setSpoken(text), 900);
    return () => clearTimeout(t);
  }, [text]);
  return (
    <span className="sr-only" role="status">
      {`Money left: ${spoken}`}
    </span>
  );
}
