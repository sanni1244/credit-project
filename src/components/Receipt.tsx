"use client";

import type { Catalogue } from "@/lib/catalogue";
import { money } from "@/lib/format";
import { useGame } from "@/lib/game";

export function Receipt({ catalogue, open, onClose }: { catalogue: Catalogue; open: boolean; onClose: () => void }) {
  const { state, spent, reset } = useGame();
  if (!open) return null;
  const lines = Object.entries(state.owned)
    .map(([id, qty]) => ({ item: catalogue.byId.get(Number(id))!, qty }))
    .filter((l) => l.item)
    .sort((a, b) => b.item.p * b.qty - a.item.p * a.qty);

  return (
    <div className="fixed inset-0 z-30 flex justify-end bg-black/40" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Your receipt"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-sm flex-col bg-white shadow-xl dark:bg-zinc-900"
      >
        <div className="flex items-center justify-between border-b border-black/10 p-4 dark:border-white/10">
          <h2 className="text-lg font-bold">Your receipt</h2>
          <button type="button" onClick={onClose} className="rounded px-2 py-1 hover:bg-black/5" aria-label="Close">
            ✕
          </button>
        </div>
        <ul className="flex-1 divide-y divide-black/5 overflow-y-auto px-4 font-mono text-sm dark:divide-white/5">
          {lines.length === 0 && <li className="py-8 text-center font-sans text-zinc-500">Nothing bought yet.</li>}
          {lines.map(({ item, qty }) => (
            <li key={item.i} className="flex justify-between gap-2 py-2">
              <span className="min-w-0 truncate">
                {item.n} <span className="text-zinc-500">x{qty}</span>
              </span>
              <span className="tabular-nums">{money(item.p * qty, state.currency)}</span>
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
      </aside>
    </div>
  );
}
