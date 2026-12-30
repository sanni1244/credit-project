"use client";

import { Sparkles } from "lucide-react";
import { GAME } from "@/config/game";
import { useGame } from "@/lib/game";
import { CloseButton, Modal } from "./Motion";
import { Money } from "./Money";

export default function SignupGate({ onClose, onSignUp }: { onClose: () => void; onSignUp: () => void }) {
  const { state } = useGame();
  return (
    <Modal onClose={onClose} labelledBy="gate-title" describedBy="gate-body" bare>
      <div className="relative overflow-hidden bg-gradient-to-br from-amber-300 via-amber-200 to-yellow-100 px-6 pb-6 pt-5 text-amber-950">
        <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/50 blur-2xl" />
        <div className="relative flex items-start justify-between">
          <span aria-hidden className="grid h-11 w-11 place-items-center rounded-2xl bg-white/70 shadow">
            <Sparkles className="h-5 w-5 text-amber-600" />
          </span>
          <CloseButton onClick={onClose} />
        </div>
        <h2 id="gate-title" className="relative mt-4 text-2xl font-extrabold tracking-tight">
          You&apos;ve spent <Money usd={GAME.signupGateUsd} currency={state.currency} mode="words" />
        </h2>
        <p id="gate-body" className="relative mt-1 text-sm text-amber-900/80">
          That&apos;s the guest limit. Sign up free to keep spending, unlock every item and save your receipt.
        </p>
      </div>
      <div className="space-y-2 p-6">
        <ul className="mb-4 space-y-1.5 text-sm text-zinc-600 dark:text-zinc-300">
          <li>Everything you bought comes with you.</li>
          <li>Planets, countries and signed-in items open up.</li>
        </ul>
        <button
          type="button"
          onClick={onSignUp}
          data-autofocus
          className="btn h-11 w-full bg-gradient-to-b from-emerald-500 to-emerald-700 text-white shadow-[0_10px_20px_-10px_rgb(4_120_87/0.9)] hover:brightness-110"
        >
          Sign up free
        </button>
        <button type="button" onClick={onClose} className="btn w-full text-zinc-600 hover:bg-black/5 dark:text-zinc-300 dark:hover:bg-white/10">
          Not now
        </button>
      </div>
    </Modal>
  );
}
