"use client";

import { GAME } from "@/config/game";
import { money } from "@/lib/format";
import { useGame } from "@/lib/game";

export function SignupGate({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { dispatch, state } = useGame();
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-black/50 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gate-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl dark:bg-zinc-900"
      >
        <h2 id="gate-title" className="text-xl font-bold">
          You&apos;ve spent {money(GAME.signupGateUsd, state.currency)}
        </h2>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
          Sign up to keep spending, unlock locked items and save your receipt.
        </p>
        {/* Placeholder until real auth is wired up. */}
        <button
          type="button"
          onClick={() => {
            dispatch({ type: "devSignUp" });
            onClose();
          }}
          className="mt-5 w-full rounded-lg bg-emerald-600 py-2 font-semibold text-white"
        >
          Sign up (test only)
        </button>
        <button type="button" onClick={onClose} className="mt-2 w-full py-2 text-sm text-zinc-500">
          Not now
        </button>
      </div>
    </div>
  );
}
