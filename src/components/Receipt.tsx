"use client";

import { AnimatePresence, m } from "motion/react";
import { useState } from "react";
import { toast } from "sonner";
import { GAME } from "@/config/game";
import { itemStore, useItemStoreVersion } from "@/lib/catalogue";
import { money } from "@/lib/format";
import { useGame } from "@/lib/game";
import { CloseButton, Modal } from "./Motion";
import { Skeleton } from "./Skeleton";
import { ConfirmDialog } from "./ui/ConfirmDialog";

export default function Receipt({ onClose }: { onClose: () => void }) {
  const { state, spent, reset } = useGame();
  const [confirming, setConfirming] = useState(false);
  useItemStoreVersion();
  const entries = Object.entries(state.owned);
  const loading = entries.filter(([id]) => !itemStore.get(Number(id))).length;
  const lines = entries
    .map(([id, qty]) => ({ item: itemStore.get(Number(id))!, qty }))
    .filter((l) => l.item)
    .sort((a, b) => b.item.p * b.qty - a.item.p * a.qty);
  const pct = Math.min(100, (spent / GAME.fortuneUsd) * 100);
  const units = lines.reduce((n, l) => n + l.qty, 0);

  return (
    <Modal onClose={onClose} labelledBy="receipt-title" side="right">
      {/* Summary */}
      <div className="relative overflow-hidden bg-gradient-to-br from-emerald-800 via-emerald-700 to-emerald-600 px-5 pb-5 pt-4 text-white">
        <div aria-hidden className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-amber-300/20 blur-2xl" />
        <div className="relative flex items-center justify-between">
          <h2 id="receipt-title" className="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-100">
            Your receipt
          </h2>
          <span className="[&>button]:text-white/80 [&>button:hover]:bg-white/15 [&>button:hover]:text-white">
            <CloseButton onClick={onClose} label="Close receipt" />
          </span>
        </div>
        <p className="relative mt-3 text-xs text-emerald-100">Total spent</p>
        <p className="relative font-mono text-3xl font-bold tabular-nums text-amber-300">{money(spent, state.currency)}</p>
        <div className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-black/20" aria-hidden>
          <m.div className="h-full rounded-full bg-amber-300" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ type: "spring", stiffness: 120, damping: 22 }} />
        </div>
        <p className="relative mt-2 flex justify-between text-xs text-emerald-100">
          <span>{`${pct < 0.01 && pct > 0 ? "<0.01" : pct.toFixed(pct < 10 ? 2 : 1)}% of the fortune`}</span>
          <span>{`${lines.length.toLocaleString()} ${lines.length === 1 ? "item" : "items"}, ${units.toLocaleString()} bought`}</span>
        </p>
      </div>

      {/* Lines: the drawer's only scroll area */}
      <ul aria-label="Items you bought" className="receipt-scroll min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-3 py-3">
        {entries.length === 0 && (
          <li className="flex flex-col items-center gap-2 py-16 text-center text-sm text-zinc-500">
            <span aria-hidden className="grid h-12 w-12 place-items-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10">
              <svg viewBox="0 0 24 24" className="h-6 w-6">
                <path d="M6 8h12l-1 12H7zM9 8V6a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
              </svg>
            </span>
            Nothing bought yet. Go spend some billions.
          </li>
        )}
        {lines.map(({ item, qty }, i) => {
          const total = item.p * qty;
          const share = spent > 0 ? (total / spent) * 100 : 0;
          return (
            <m.li
              key={item.i}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i, 12) * 0.025 }}
              className="group rounded-2xl px-3 py-2.5 transition-colors hover:bg-zinc-100/80 dark:hover:bg-white/5"
            >
              <div className="flex items-start gap-3">
                <span aria-hidden className="mt-0.5 w-5 shrink-0 text-right font-mono text-xs text-zinc-400">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-medium leading-snug">{item.n}</p>
                  <p className="mt-0.5 flex items-center gap-2 text-xs text-zinc-500">
                    <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-mono tabular-nums text-zinc-600 dark:bg-white/10 dark:text-zinc-300">
                      {`x${qty.toLocaleString()}`}
                    </span>
                    <span className="truncate">{item.category}</span>
                  </p>
                </div>
                <span className="shrink-0 font-mono text-sm font-semibold tabular-nums">{money(total, state.currency)}</span>
              </div>
              <div className="ml-8 mt-2 h-1 overflow-hidden rounded-full bg-zinc-100 dark:bg-white/10" aria-hidden>
                <div className="h-full rounded-full bg-emerald-500/70" style={{ width: `${Math.max(share, 1)}%` }} />
              </div>
            </m.li>
          );
        })}
        {Array.from({ length: Math.min(loading, 6) }, (_, k) => (
          <li key={`s${k}`} className="flex items-center gap-3 px-3 py-2.5">
            <Skeleton className="h-4 w-5" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-14" />
          </li>
        ))}
      </ul>

      <div className="border-t border-black/5 bg-zinc-50/80 p-4 dark:border-white/10 dark:bg-white/[0.03]">
        <button
          type="button"
          onClick={() => setConfirming(true)}
          disabled={entries.length === 0}
          className="btn w-full text-rose-600 ring-1 ring-rose-200 hover:bg-rose-50 dark:text-rose-300 dark:ring-rose-500/30 dark:hover:bg-rose-500/10"
        >
          <svg aria-hidden viewBox="0 0 20 20" className="h-4 w-4">
            <path d="M4 10a6 6 0 1 0 1.8-4.3M4 4v3.5h3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Start over
        </button>
      </div>

      <AnimatePresence>
        {confirming && (
          <ConfirmDialog
            key="confirm"
            title="Start over?"
            body={`This sells everything and puts your fortune back to the full amount. You spent ${money(spent, state.currency)}.`}
            confirmLabel="Start over"
            onCancel={() => setConfirming(false)}
            onConfirm={() => {
              setConfirming(false);
              reset();
              toast.success("Fresh start", { description: "Your full fortune is back." });
            }}
          />
        )}
      </AnimatePresence>
    </Modal>
  );
}
