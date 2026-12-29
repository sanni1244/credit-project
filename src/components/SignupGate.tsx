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
        <button type="button" onClick={onSignUp} className="mt-5 w-full rounded-lg bg-emerald-600 py-2 font-semibold text-white">
          Sign up
        </button>
        <button type="button" onClick={onClose} className="mt-2 w-full py-2 text-sm text-zinc-500">
          Not now
        </button>
      </div>
    </Modal>
  );
}
