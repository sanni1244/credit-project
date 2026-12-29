"use client";

import { itemStore, useItemStoreVersion } from "@/lib/catalogue";
import { Skeleton } from "./Skeleton";
import { AnimatePresence } from "motion/react";
import { useState } from "react";
import { toast } from "sonner";
import { CloseButton, Modal } from "./Motion";
import { ConfirmDialog } from "./ui/ConfirmDialog";
import { money } from "@/lib/format";
import { useGame } from "@/lib/game";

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

  return (
    <Modal onClose={onClose} labelledBy="receipt-title" side="right">
        <div className="flex items-center justify-between border-b border-black/10 p-4 dark:border-white/10">
          <h2 id="receipt-title" className="text-lg font-bold">Your receipt</h2>
          <CloseButton onClick={onClose} label="Close receipt" />
        </div>
        <ul aria-label="Items you bought" className="flex-1 divide-y divide-black/5 overflow-y-auto px-4 font-mono text-sm dark:divide-white/5">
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
            onClick={() => setConfirming(true)}
            disabled={entries.length === 0}
            className="btn w-full border border-rose-300 text-rose-700 hover:bg-rose-50 dark:border-rose-500/40 dark:text-rose-300 dark:hover:bg-rose-500/10"
          >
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
