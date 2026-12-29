"use client";

import { memo } from "react";
import type { Item } from "@/lib/catalogue-types";
import { money, type Currency } from "@/lib/format";
import type { BlockReason } from "@/lib/game";

const reasonText: Record<BlockReason, string> = {
  signup: "Sign up to unlock",
  "signup-gate": "Sign up to keep spending",
  owned: "You own the only one",
  cap: "Daily limit reached",
  funds: "Not enough money",
  group: "You already own one of these",
  adult: "18+ only",
};

type Props = {
  item: Item;
  owned: number;
  currency: Currency;
  canBuy: number;
  reason?: BlockReason;
  step: number;
  onBuy: (item: Item) => void;
  onSell: (item: Item) => void;
};

export const ItemCard = memo(function ItemCard({ item, owned, currency, canBuy, reason, step, onBuy, onSell }: Props) {
  const blocked = canBuy === 0;
  return (
    <article className="flex h-full flex-col justify-between rounded-xl border border-black/10 bg-white p-3 shadow-sm dark:border-white/10 dark:bg-zinc-900">
      <div className="min-w-0">
        <p className="truncate text-[11px] uppercase tracking-wide text-zinc-500">{item.category}</p>
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug" title={item.n}>
          {item.n}
        </h3>
        <p className="mt-1 font-mono text-base font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
          {money(item.p, currency)}
          {item.f && <span className="ml-1 align-middle text-[10px] font-normal text-amber-600">({item.f})</span>}
        </p>
      </div>
      <div className="mt-2">
        {blocked && reason && <p className="mb-1 text-[11px] text-rose-600">{reasonText[reason]}</p>}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSell(item)}
            disabled={owned === 0}
            className="flex-1 rounded-lg bg-zinc-200 py-1.5 text-sm font-semibold disabled:opacity-40 dark:bg-zinc-700"
            aria-label={`Sell ${item.n}`}
          >
            Sell
          </button>
          <span className="w-10 text-center font-mono text-sm tabular-nums" aria-label="Owned">
            {owned}
          </span>
          <button
            type="button"
            onClick={() => onBuy(item)}
            disabled={blocked}
            className="flex-1 rounded-lg bg-emerald-600 py-1.5 text-sm font-semibold text-white disabled:opacity-40"
            aria-label={`Buy ${step > 1 ? step + " " : ""}${item.n}`}
          >
            Buy{step > 1 ? ` x${step}` : ""}
          </button>
        </div>
      </div>
    </article>
  );
});
