"use client";

import { TrendingDown, TrendingUp } from "lucide-react";
import type { GameEvent } from "@/lib/api";
import type { Currency } from "@/lib/format";
import { Modal } from "./Motion";
import { Money } from "./Money";

/** A card that explains a random event and what it did to your money. */
export default function EventCard({ event, waiting, currency, onDone }: { event: GameEvent; waiting: number; currency: Currency; onDone: () => void }) {
  const good = event.amountCents > 0;
  const usd = Math.abs(event.amountCents) / 100;
  const [before, after] = event.body.includes("{amount}") ? event.body.split("{amount}", 2) : [event.body, null];

  return (
    <Modal onClose={onDone} labelledBy="event-title" describedBy="event-body" bare>
      <div className={`px-6 pb-5 pt-6 text-white ${good ? "bg-gradient-to-br from-emerald-600 to-emerald-800" : "bg-gradient-to-br from-rose-600 to-rose-800"}`}>
        <div className="flex items-center justify-between">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/20">
            {good ? <TrendingUp aria-hidden className="h-5 w-5" /> : <TrendingDown aria-hidden className="h-5 w-5" />}
          </span>
          {waiting > 1 && <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold">{`1 of ${waiting}`}</span>}
        </div>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/75">{event.away ? "While you were away" : good ? "Good news" : "Bad news"}</p>
        <h2 id="event-title" className="mt-1 text-xl font-extrabold">
          {event.title}
        </h2>
      </div>
      <div className="space-y-4 px-6 py-5">
        <p id="event-body" className="text-sm leading-6 text-zinc-700 dark:text-zinc-200">
          {before}
          {after !== null && (
            <>
              <Money usd={usd} currency={currency} className="font-semibold" />
              {after}
            </>
          )}
        </p>
        <div className={`flex items-baseline justify-between rounded-2xl px-4 py-3 ${good ? "bg-emerald-50 dark:bg-emerald-500/10" : "bg-rose-50 dark:bg-rose-500/10"}`}>
          <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">{good ? "Added to your fortune" : "Taken from your fortune"}</span>
          <span className={`text-lg font-extrabold tabular-nums ${good ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}>
            {good ? "+" : "−"}
            <Money usd={usd} currency={currency} />
          </span>
        </div>
        <button
          type="button"
          data-autofocus
          onClick={onDone}
          className={`btn w-full text-white ${good ? "bg-emerald-600 hover:bg-emerald-500" : "bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:text-zinc-900"}`}
        >
          {waiting > 1 ? "Next" : good ? "Nice" : "OK"}
        </button>
      </div>
    </Modal>
  );
}
