"use client";

import { m } from "motion/react";
import { useEffect, useState } from "react";
import { chatApi, type Boards, type Ranked } from "@/lib/chat";
import { useGame } from "@/lib/game";
import { money } from "@/lib/format";
import { CloseButton, Modal } from "./Motion";
import { Money } from "./Money";

type Board = "richest" | "poorest";

/** Richest players (only above $5 trillion) and poorest players (only below zero). */
export default function LeaderboardDialog({ onClose }: { onClose: () => void }) {
  const { state } = useGame();
  const [board, setBoard] = useState<Board>("richest");
  const [data, setData] = useState<Boards | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    chatApi.boards().then(setData, (e: Error) => setError(e.message));
  }, []);

  const rows: Ranked[] = data ? data[board] : [];
  const empty =
    board === "richest"
      ? `Nobody has more than ${money(data?.richMinUsd ?? 5e12, state.currency)} yet. Get there and you'll be on this list.`
      : "Nobody has gone below zero yet. Bad luck, a costly country or a company that ran out of money can get you here.";

  return (
    <Modal onClose={onClose} labelledBy="board-title" side="right">
      <div className="border-b border-black/5 px-4 pb-3 pt-4 dark:border-white/10">
        <div className="flex items-center justify-between gap-2">
          <h2 id="board-title" className="text-lg font-extrabold text-zinc-900 dark:text-zinc-50">
            Leaderboards
          </h2>
          <CloseButton onClick={onClose} />
        </div>
        <div role="tablist" aria-label="Leaderboards" className="mt-2 grid grid-cols-2 gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-white/5">
          {(["richest", "poorest"] as const).map((b) => {
            const on = board === b;
            return (
              <button
                key={b}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setBoard(b)}
                className={`relative h-8 rounded-lg text-xs font-semibold transition-colors ${on ? "text-emerald-900 dark:text-emerald-50" : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"}`}
              >
                {on && <m.span layoutId="board-tab" className="absolute inset-0 rounded-lg bg-white shadow-sm dark:bg-emerald-600/40" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
                <span className="relative">{b === "richest" ? "Richest" : "Poorest"}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] text-zinc-500 dark:text-zinc-400">
          {board === "richest" ? `Players holding more than ${money(data?.richMinUsd ?? 5e12, state.currency)}.` : "Players whose money has gone below zero."}
        </p>
      </div>
      <ol className="flex-1 overflow-y-auto overscroll-contain px-2 py-2">
        {!data && !error && <li className="px-2 py-4 text-sm text-zinc-500">Loading…</li>}
        {error && <li className="px-2 py-4 text-sm text-zinc-500">{error}</li>}
        {data && rows.length === 0 && <li className="px-2 py-4 text-sm text-zinc-500 dark:text-zinc-400">{empty}</li>}
        {rows.map((r) => (
          <li key={r.id} className="flex items-center gap-3 rounded-xl px-2 py-2">
            <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold tabular-nums ${r.rank <= 3 ? "bg-amber-300 text-amber-950" : "bg-zinc-100 text-zinc-600 dark:bg-white/10 dark:text-zinc-300"}`}>
              {r.rank}
            </span>
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50">{r.name}</span>
            <span className={`text-sm font-bold tabular-nums ${r.balanceCents < 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-400"}`}>
              <Money usd={r.balanceCents / 100} currency={state.currency} />
            </span>
          </li>
        ))}
      </ol>
    </Modal>
  );
}
