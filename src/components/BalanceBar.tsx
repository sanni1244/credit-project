"use client";

import { GAME } from "@/config/game";
import { money, moneyFull } from "@/lib/format";
import { useGame } from "@/lib/game";
import { m } from "motion/react";
import { useEffect, useState } from "react";
import { Spinner } from "./Skeleton";
import { AnimatedNumber } from "./Motion";

export function BalanceBar({ onReceipt, onAccount }: { onReceipt: () => void; onAccount: () => void }) {
  const { state, balance, spent, user, ready, syncing, dispatch } = useGame();
  const pct = Math.min(100, (spent / GAME.fortuneUsd) * 100);

  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-emerald-700 text-white shadow-lg">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs uppercase tracking-wide text-emerald-100">Money left</p>
          {ready ? (
            <p className="flex items-center gap-2 truncate font-mono text-2xl font-bold tabular-nums sm:text-3xl">
              <span aria-hidden>
                <AnimatedNumber value={balance} format={(n) => moneyFull(Math.round(n), state.currency)} />
              </span>
              <SpokenBalance text={moneyFull(Math.round(balance), state.currency)} />
              {syncing && <Spinner className="h-4 w-4 text-emerald-200" label="Saving" />}
            </p>
          ) : (
            <div className="mt-1 h-8 w-72 max-w-full rounded bg-white/30 motion-safe:animate-pulse" role="status">
              <span className="sr-only">Loading your balance</span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 text-sm">
          <div className="flex overflow-hidden rounded-full border border-white/30" role="group" aria-label="Currency">
            {(["USD", "NGN"] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => dispatch({ type: "currency", currency: c })}
                aria-pressed={state.currency === c}
                className={`px-3 py-1 ${state.currency === c ? "bg-white text-emerald-800" : "hover:bg-white/10"}`}
              >
                {c === "USD" ? "$" : "₦"}
              </button>
            ))}
          </div>
          <div className="flex overflow-hidden rounded-full border border-white/30" role="group" aria-label="Buy amount">
            {([1, 10, 100] as const).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => dispatch({ type: "step", step: n })}
                aria-pressed={state.step === n}
                className={`px-3 py-1 ${state.step === n ? "bg-white text-emerald-800" : "hover:bg-white/10"}`}
              >
                x{n}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onAccount}
            className="max-w-32 truncate rounded-full border border-white/30 px-3 py-1 hover:bg-white/10"
          >
            {!ready ? <span className="block h-4 w-12 rounded bg-white/30 motion-safe:animate-pulse" /> : user ? user.name : "Log in"}
          </button>
          <button
            type="button"
            onClick={onReceipt}
            className="rounded-full bg-white px-3 py-1 font-semibold text-emerald-800 hover:bg-emerald-50"
          >
            Receipt
          </button>
        </div>
      </div>
      <div className="h-1.5 bg-emerald-900/50" aria-hidden>
        <m.div className="h-full bg-amber-300" initial={false} animate={{ width: `${pct}%` }} transition={{ type: "spring", stiffness: 140, damping: 26 }} />
      </div>
      <p className="sr-only">
        Spent {money(spent, state.currency)}, {pct.toFixed(4)} percent of the fortune
      </p>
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
