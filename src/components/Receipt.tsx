"use client";

import { AnimatePresence, m } from "motion/react";
import { useState } from "react";
import { toast } from "sonner";
import { itemStore, useItemStoreVersion } from "@/lib/catalogue";
import { money, percent, type Currency } from "@/lib/format";
import type { Item } from "@/lib/catalogue-types";
import { useHold } from "@/lib/use-hold";
import { CategoryIcon } from "./CategoryIcon";
import { Money } from "./Money";
import { useGame } from "@/lib/game";
import { CloseButton, Modal } from "./Motion";
import { Skeleton } from "./Skeleton";
import { ConfirmDialog } from "./ui/ConfirmDialog";

export default function Receipt({ onClose }: { onClose: () => void }) {
  const { state, spent, income, total, spentShare, reset } = useGame();
  const [confirming, setConfirming] = useState(false);
  useItemStoreVersion();
  const entries = Object.entries(state.owned);
  const loading = entries.filter(([id]) => !itemStore.get(Number(id))).length;
  const lines = entries
    .map(([id, qty]) => ({ item: itemStore.get(Number(id))!, qty }))
    .filter((l) => l.item)
    .sort((a, b) => b.item.p * b.qty - a.item.p * a.qty);
  const pct = spentShare * 100;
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
        <Money usd={spent} currency={state.currency} mode="words" className="relative text-3xl font-extrabold tracking-tight text-amber-300" />
        <div className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-black/20" aria-hidden>
          <m.div className="h-full rounded-full bg-amber-300" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ type: "spring", stiffness: 120, damping: 22 }} />
        </div>
        <p className="relative mt-2 flex justify-between text-xs text-emerald-100">
          <span>{income >= 0.5 ? `${percent(spentShare)} of the ${money(total, state.currency)} you've had` : `${percent(spentShare)} of the fortune`}</span>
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
        <AnimatePresence initial={false}>
          {lines.map(({ item, qty }, i) => (
            <ReceiptLine key={item.i} item={item} qty={qty} rank={i + 1} spent={spent} currency={state.currency} />
          ))}
        </AnimatePresence>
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

function ReceiptLine({ item, qty, rank, spent, currency }: { item: Item; qty: number; rank: number; spent: number; currency: Currency }) {
  const { sell, state } = useGame();
  const step = Math.min(state.step, qty);
  const hold = useHold((mult) => sell(item, step * mult));
  const total = item.p * qty;
  const share = spent > 0 ? (total / spent) * 100 : 0;
  return (
    <m.li
      layout="position"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 24 }}
      transition={{ delay: Math.min(rank - 1, 12) * 0.025 }}
      className="group rounded-2xl px-2.5 py-2.5 transition-colors hover:bg-zinc-100/80 dark:hover:bg-white/5"
    >
      <div className="flex items-start gap-3">
        <div className="relative">
          <CategoryIcon name={item.category} />
          <span aria-hidden className="absolute -left-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-white px-1 text-[9px] font-bold text-zinc-500 shadow ring-1 ring-black/5 dark:bg-zinc-800">
            {rank}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-sm font-medium leading-snug">{item.n}</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-500">
            <span className="font-semibold tabular-nums text-zinc-700 dark:text-zinc-300">{`×${qty.toLocaleString()}`}</span>
            <span aria-hidden>·</span>
            <span className="truncate">{item.category}</span>
          </p>
        </div>
        <Money usd={total} currency={currency} className="shrink-0 text-sm font-bold" />
      </div>
      <div className="ml-12 mt-2 flex items-center gap-2">
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-zinc-100 dark:bg-white/10" aria-hidden>
          <div className="h-full rounded-full bg-emerald-500/70" style={{ width: `${Math.max(share, 1)}%` }} />
        </div>
        <button
          type="button"
          {...hold}
          aria-label={`Sell ${step} ${item.n}. Hold to sell faster.`}
          className="h-7 touch-manipulation select-none rounded-full bg-zinc-100 px-3 text-xs font-semibold text-zinc-700 transition-[background-color,transform] hover:bg-zinc-200 active:scale-95 dark:bg-white/10 dark:text-zinc-200 dark:hover:bg-white/15"
        >
          {step > 1 ? `Sell ×${step}` : "Sell"}
        </button>
        {qty > 1 && (
          <button
            type="button"
            onClick={() => sell(item, qty)}
            aria-label={`Sell all ${qty.toLocaleString()} ${item.n}`}
            className="h-7 rounded-full px-3 text-xs font-semibold text-rose-600 ring-1 ring-rose-200 transition-colors hover:bg-rose-50 dark:text-rose-300 dark:ring-rose-500/30 dark:hover:bg-rose-500/10"
          >
            Sell all
          </button>
        )}
      </div>
    </m.li>
  );
}
