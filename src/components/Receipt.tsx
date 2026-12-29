"use client";

import { itemStore, useItemStoreVersion } from "@/lib/catalogue";
import { Skeleton } from "./Skeleton";
import { Modal } from "./Motion";
import { money } from "@/lib/format";
import { useGame } from "@/lib/game";

export default function Receipt({ onClose }: { onClose: () => void }) {
  const { state, spent, reset } = useGame();
  useItemStoreVersion();
  const entries = Object.entries(state.owned);
  const loading = entries.filter(([id]) => !itemStore.get(Number(id))).length;
  const lines = entries
    .map(([id, qty]) => ({ item: itemStore.get(Number(id))!, qty }))
    .filter((l) => l.item)
    .sort((a, b) => b.item.p * b.qty - a.item.p * a.qty);

  return (
    <Modal onClose={onClose} labelledBy="receipt-title" side="right">
        <div className="flex items-center justify-between border-b border-black/10 p-4 dark:border-white/10">
          <h2 id="receipt-title" className="text-lg font-bold">Your receipt</h2>
          <button type="button" onClick={onClose} className="rounded px-2 py-1 hover:bg-black/5" aria-label="Close">
            ✕
          </button>
        </div>
        <ul className="flex-1 divide-y divide-black/5 overflow-y-auto px-4 font-mono text-sm dark:divide-white/5">
          {entries.length === 0 && <li className="py-8 text-center font-sans text-zinc-500">Nothing bought yet.</li>}
          {lines.map(({ item, qty }) => (
            <li key={item.i} className="flex justify-between gap-2 py-2">
              <span className="min-w-0 truncate">
                {item.n} <span className="text-zinc-500">x{qty}</span>
              </span>
              <span className="tabular-nums">{money(item.p * qty, state.currency)}</span>
            </li>
          ))}
          {Array.from({ length: Math.min(loading, 6) }, (_, k) => (
            <li key={`s${k}`} className="flex justify-between gap-2 py-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-4 w-16" />
            </li>
          ))}
        </ul>
        <div className="space-y-2 border-t border-black/10 p-4 dark:border-white/10">
          <p className="flex justify-between font-bold">
            <span>Total spent</span>
            <span className="font-mono tabular-nums">{money(spent, state.currency)}</span>
          </p>
          <button
            type="button"
            onClick={() => {
              if (confirm("Start over with the full fortune?")) reset();
            }}
            className="w-full rounded-lg border border-rose-300 py-2 text-sm text-rose-700 hover:bg-rose-50"
          >
            Start over
          </button>
        </div>
    </Modal>
  );
}
