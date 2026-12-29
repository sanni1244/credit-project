"use client";

import { Tooltip } from "./ui/Tooltip";
import { CategoryIcon } from "./CategoryIcon";
import { AnimatePresence, m } from "motion/react";
import { memo } from "react";
import type { Item } from "@/lib/catalogue-types";
import { money, type Currency } from "@/lib/format";
import type { BlockReason } from "@/lib/game";
import { useHold } from "@/lib/use-hold";

// Short words on the frosted lock; the full sentence is the tooltip.
const lockText: Record<BlockReason, [short: string, long: string]> = {
  signup: ["Sign up", "Sign up to unlock this item"],
  "signup-gate": ["Sign up", "Sign up to spend past the $10B guest limit"],
  owned: ["Owned", "There's only one, and it's yours"],
  cap: ["Limit today", "You've reached today's limit for this item"],
  funds: ["Too pricey", "Not enough money left"],
  group: ["Have one", "You can own one of these at a time"],
  adult: ["18+", "Adults only"],
  requires: ["Locked", "Needs another item first"],
  notoriety: ["Locked", "Needs Notoriety (coming soon)"],
  unavailable: ["Sold out", "No longer for sale"],
  restricted: ["Coming soon", "Items over $50B aren't for sale yet"],
  "one-each": ["Owned", "Items over $1B are one per player"],
};

function LockIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden className="h-3.5 w-3.5" fill="currentColor">
      <path d="M10 2a4 4 0 0 0-4 4v2H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1h-1V6a4 4 0 0 0-4-4Zm-2 6V6a2 2 0 1 1 4 0v2H8Z" />
    </svg>
  );
}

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

const short = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.floor(n / 1e3)}K` : String(n));

export const ItemCard = memo(function ItemCard({ item, owned, currency, canBuy, reason, step, onBuy, onSell, onLocked }: Props) {
  const blocked = canBuy === 0;
  const buyHold = useHold((mult) => onBuy(item, step * mult));
  const sellHold = useHold((mult) => onSell(item, step * mult));
  const btn = "w-full touch-manipulation select-none rounded-lg py-1.5 text-sm font-semibold transition-colors disabled:opacity-40";
  const lock = blocked && reason ? lockText[reason] : null;

  return (
    <m.article
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      whileHover={{ y: -2 }}
      className={`group flex h-full flex-col justify-between rounded-xl border bg-white p-3 shadow-sm transition-shadow hover:shadow-md dark:bg-zinc-900 ${
        owned > 0 ? "border-emerald-500/40" : "border-black/10 dark:border-white/10"
      }`}
    >
      <div className="min-w-0">
        <div className="mb-1.5 flex items-center gap-2">
          <CategoryIcon name={item.category} />
          <p className="min-w-0 truncate text-[11px] uppercase tracking-wide text-zinc-500">{item.category}</p>
        </div>
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug">
          {item.n}
        </h3>
        <p className="mt-1 font-mono text-base font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
          {money(item.p, currency)}
        </p>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <m.button whileTap={{ scale: 0.94 }} type="button" {...sellHold} disabled={owned === 0} className={`${btn} flex-1 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800`} aria-label={`Sell ${item.n}. Hold to sell faster.`}>
          Sell
        </m.button>
        <span className="relative h-5 w-12 overflow-hidden text-center font-mono text-sm tabular-nums">
          <span className="sr-only">{`You own ${owned.toLocaleString()}`}</span>
          <AnimatePresence initial={false} mode="popLayout">
            <m.span
              key={owned}
              aria-hidden
              className="absolute inset-0"
              initial={{ y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -12, opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              {short(owned)}
            </m.span>
          </AnimatePresence>
        </span>
        <Tooltip text={lock?.[1]} className="flex flex-1">
        <div className="relative flex-1">
          <m.button whileTap={{ scale: 0.94 }} type="button" {...buyHold} disabled={blocked} className={`${btn} bg-emerald-600 text-white hover:bg-emerald-500`} aria-label={`Buy ${item.n}. Hold to buy faster.`}>
            Buy{step > 1 ? ` x${step}` : ""}
          </m.button>
          <AnimatePresence>
            {lock && (
              <m.button
                type="button"
                key="lock"
                aria-label={`${lock[0]}: ${lock[1]}`}
                onClick={() => reason && onLocked(reason)}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.18 }}
                className="absolute inset-0 flex items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-white/60 px-1 text-[11px] font-semibold text-zinc-600 ring-1 ring-black/5 backdrop-blur-md dark:bg-zinc-900/60 dark:text-zinc-300 dark:ring-white/10"
              >
                <LockIcon />
                {lock[0]}
              </m.button>
            )}
          </AnimatePresence>
        </div>
        </Tooltip>
      </div>
    </m.article>
  );
});
