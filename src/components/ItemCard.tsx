"use client";

import { AnimatePresence, m } from "motion/react";
import { memo } from "react";
import type { Item } from "@/lib/catalogue-types";
import type { Currency } from "@/lib/format";
import type { BlockReason } from "@/lib/game";
import { useHold } from "@/lib/use-hold";
import { CategoryIcon } from "./CategoryIcon";
import { Money } from "./Money";

// Why Buy is off, in a few calm words.
const lockText: Record<BlockReason, string> = {
  signup: "Sign up to unlock",
  "signup-gate": "Sign up to keep spending",
  owned: "One of a kind, and it's yours",
  cap: "Daily limit reached",
  funds: "Not enough money left",
  group: "You can own one of these at a time",
  adult: "Adults only",
  requires: "Needs another item first",
  notoriety: "Needs a higher Villain level",
  unavailable: "No longer for sale",
  restricted: "Over $50B: not for sale yet",
  "one-each": "One per player, and it's yours",
};
const opensSignup = (r?: BlockReason) => r === "signup" || r === "signup-gate";

type Props = {
  item: Item;
  owned: number;
  currency: Currency;
  canBuy: number;
  reason?: BlockReason;
  step: number;
  onBuy: (item: Item, qty: number) => number;
  onSell: (item: Item, qty: number) => number;
  onLocked: (reason: BlockReason) => void;
};

const compactCount = (n: number) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.floor(n / 1e3)}K` : n.toLocaleString());

export const ItemCard = memo(function ItemCard({ item, owned, currency, canBuy, reason, step, onBuy, onSell, onLocked }: Props) {
  const blocked = canBuy === 0;
  const buyHold = useHold((mult) => onBuy(item, step * mult));
  const sellHold = useHold((mult) => onSell(item, step * mult));
  const note = !blocked || !reason
    ? null
    : reason === "notoriety" && item.y
      ? `Needs Villain level ${item.y}`
      : reason === "requires" && item.r
        ? `Needs ${item.r.replace(/ \(satire\)$/, "")} first`
        : lockText[reason];
  const signup = blocked && opensSignup(reason);

  return (
    <m.article
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className={`group relative flex h-full flex-col rounded-2xl bg-white p-3.5 ring-1 transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_30px_-14px_rgb(0_0_0/0.3)] dark:bg-zinc-900 ${
        owned > 0 ? "ring-emerald-500/40" : "ring-black/[0.07] dark:ring-white/10"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <CategoryIcon name={item.category} />
        <AnimatePresence initial={false}>
          {owned > 0 && (
            <m.span
              key="owned"
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-300"
            >
              {`Own ${compactCount(owned)}`}
            </m.span>
          )}
        </AnimatePresence>
      </div>

      <div className="mt-2 flex min-w-0 items-center gap-1.5">
        <p className="min-w-0 truncate text-[11px] font-medium uppercase tracking-wide text-zinc-400">{item.category}</p>
        {item.e ? <Tag tone="earn" label="Earns" title="Earns 1% of its price every 5 minutes while earning is on, and sells back for 90%" /> : null}
        {item.g ? <Tag tone="good" label="Saint" title="Adds to your Saint level" /> : null}
        {item.b ? <Tag tone="bad" label="Villain" title="Adds to your Villain level" /> : null}
      </div>
      <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-5 text-zinc-900 dark:text-zinc-50">{item.n}</h3>
      <Money usd={item.p} currency={currency} className="mt-1 text-lg font-bold text-emerald-700 dark:text-emerald-400" />

      <div className="mt-auto pt-2">
        <p className={`mb-1.5 flex h-4 items-center gap-1 truncate text-[11px] font-medium ${note ? "text-amber-700 dark:text-amber-300" : "text-transparent"}`}>
          {note && (
            <>
              <svg viewBox="0 0 20 20" aria-hidden className="h-3 w-3 shrink-0" fill="currentColor">
                <path d="M10 2a4 4 0 0 0-4 4v2H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1h-1V6a4 4 0 0 0-4-4Zm-2 6V6a2 2 0 1 1 4 0v2H8Z" />
              </svg>
              {note}
            </>
          )}
        </p>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            {...sellHold}
            disabled={owned === 0}
            aria-label={`Sell ${item.n}. Hold to sell faster.`}
            className="h-9 flex-1 touch-manipulation select-none rounded-xl bg-zinc-100 text-sm font-semibold text-zinc-700 transition-[background-color,transform] hover:bg-zinc-200 active:scale-95 disabled:pointer-events-none disabled:opacity-35 dark:bg-white/10 dark:text-zinc-200 dark:hover:bg-white/15"
          >
            Sell
          </button>
          {signup ? (
            <button
              type="button"
              onClick={() => reason && onLocked(reason)}
              className="h-9 flex-[1.4] rounded-xl bg-amber-400 text-sm font-semibold text-amber-950 transition-[background-color,transform] hover:bg-amber-300 active:scale-95"
            >
              Sign up
            </button>
          ) : (
            <button
              type="button"
              {...buyHold}
              disabled={blocked}
              aria-label={`Buy ${item.n}${step > 1 ? `, ${step} at a time` : ""}. Hold to buy faster.`}
              className="h-9 flex-[1.4] touch-manipulation select-none rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-700 text-sm font-semibold text-white shadow-[0_6px_14px_-8px_rgb(4_120_87/0.9)] transition-[filter,transform] hover:brightness-110 active:scale-95 disabled:pointer-events-none disabled:from-zinc-200 disabled:to-zinc-200 disabled:text-zinc-400 disabled:shadow-none dark:disabled:from-white/10 dark:disabled:to-white/10"
            >
              {step > 1 ? `Buy ×${step}` : "Buy"}
            </button>
          )}
        </div>
      </div>
    </m.article>
  );
});

const tagTone = {
  earn: "bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-400/10 dark:text-amber-200",
  good: "bg-sky-50 text-sky-800 ring-sky-600/20 dark:bg-sky-400/10 dark:text-sky-200",
  bad: "bg-rose-50 text-rose-800 ring-rose-600/20 dark:bg-rose-400/10 dark:text-rose-200",
};

function Tag({ tone, label, title }: { tone: keyof typeof tagTone; label: string; title: string }) {
  return (
    <span title={title} className={`shrink-0 rounded-full px-1.5 py-px text-[10px] font-semibold ring-1 ${tagTone[tone]}`}>
      {label}
      <span className="sr-only">{`: ${title}`}</span>
    </span>
  );
}
