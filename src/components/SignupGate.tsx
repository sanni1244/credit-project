"use client";

import { GAME } from "@/config/game";
import { money } from "@/lib/format";
import { useGame } from "@/lib/game";
import { Modal } from "./Motion";

export default function SignupGate({ onClose, onSignUp }: { onClose: () => void; onSignUp: () => void }) {
  const { state } = useGame();
  return (
    <Modal onClose={onClose} labelledBy="gate-title">
      <div className="text-center">
        <h2 id="gate-title" className="text-xl font-bold">
          You&apos;ve spent {money(GAME.signupGateUsd, state.currency)}
        </h2>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
          Sign up to keep spending, unlock locked items and save your receipt. What you bought comes with you.
        </p>
        <button type="button" onClick={onSignUp} data-autofocus className="btn mt-5 w-full bg-emerald-600 text-white hover:bg-emerald-500">
          Sign up
        </button>
        <button type="button" onClick={onClose} className="btn mt-2 w-full text-zinc-600 hover:bg-black/5 dark:text-zinc-300 dark:hover:bg-white/10">
          Not now
        </button>
      </div>
    </Modal>
  );
}
