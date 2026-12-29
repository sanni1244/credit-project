"use client";

import { m } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { GAME } from "@/config/game";
import { moneyParts, moneyWords } from "@/lib/format";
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

export function BalanceBar({ onReceipt, onAccount }: { onReceipt: () => void; onAccount: () => void }) {
  const { state, balance, spent, user, ready, syncing, dispatch } = useGame();
  const pct = Math.min(100, (spent / GAME.fortuneUsd) * 100);
  const owned = Object.keys(state.owned).length;
  const cur = state.currency;
  const bar = useRef<HTMLElement>(null);

  // The filter panel sticks right under this bar, whatever height it wraps to.
  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    const set = () => document.documentElement.style.setProperty("--bar-h", `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <header ref={bar} className="sticky top-0 z-20 bg-gradient-to-b from-emerald-800 to-emerald-700 text-white shadow-[0_10px_30px_-15px_rgb(0_0_0/0.5)]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-200">Money left</p>
          {ready ? (
            <div className="flex items-baseline gap-2">
              <span aria-hidden className="truncate text-3xl font-extrabold tracking-tight tabular-nums sm:text-[2.1rem]">
                <AnimatedNumber value={balance} format={(n) => {
                  const p = moneyParts(n, cur, "words");
                  return `${p.symbol}${p.number}${p.unit ? ` ${p.unit}` : ""}`;
                }} />
              </span>
              <SpokenBalance text={moneyWords(Math.round(balance), cur)} />
              {syncing && <Spinner className="h-4 w-4 text-emerald-200" label="Saving" />}
            </div>
          ) : (
            <div className="mt-1 h-9 w-64 max-w-full rounded-lg bg-white/20 motion-safe:animate-pulse" role="status">
              <span className="sr-only">Loading your balance</span>
            </div>
          )}
          <div className="mt-2 flex items-center gap-3">
            <div className="h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-black/25" aria-hidden>
              <m.div className="h-full rounded-full bg-gradient-to-r from-amber-300 to-yellow-200" initial={false} animate={{ width: `${pct}%` }} transition={{ type: "spring", stiffness: 140, damping: 26 }} />
            </div>
            <p className="shrink-0 text-xs text-emerald-100">
              <span className="sr-only">Spent </span>
              <Money usd={spent} currency={cur} className="font-semibold text-amber-200" />
              <span>{` spent, ${pct < 0.1 && pct > 0 ? "<0.1" : pct.toFixed(1)}%`}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            id="cur"
            label="Currency"
            value={cur}
            onChange={(c) => dispatch({ type: "currency", currency: c })}
            options={[
              { value: "USD", label: "$ USD", title: "Show prices in US dollars" },
              { value: "NGN", label: "₦ NGN", title: "Show prices in naira" },
            ]}
          />
          <Segmented
            id="step"
            label="Buy amount"
            value={state.step}
            onChange={(n) => dispatch({ type: "step", step: n as 1 | 10 | 100 })}
            options={[1, 10, 100].map((n) => ({ value: n, label: `×${n}`, title: `Buy or sell ${n} at a time` }))}
          />
          <button
            type="button"
            onClick={onAccount}
            className="flex h-9 max-w-40 items-center gap-2 rounded-full bg-white/10 pl-1 pr-3 text-xs font-semibold ring-1 ring-white/15 transition-colors hover:bg-white/20"
          >
            <span aria-hidden className="grid h-7 w-7 place-items-center rounded-full bg-amber-300 text-[13px] font-bold text-emerald-900">
              {user ? user.name.slice(0, 1).toUpperCase() : "?"}
            </span>
            {!ready ? <span className="block h-3 w-12 rounded bg-white/30 motion-safe:animate-pulse" /> : <span className="truncate">{user ? user.name : "Log in"}</span>}
          </button>
          <button
            type="button"
            onClick={onReceipt}
            className="flex h-9 items-center gap-2 rounded-full bg-white px-4 text-xs font-bold text-emerald-800 shadow transition-colors hover:bg-emerald-50"
          >
            Receipt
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
