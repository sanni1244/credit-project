"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { MIN_AGE, TERMS_UPDATED } from "@/config/legal";
import { api } from "@/lib/api";
import { useGame } from "@/lib/game";
import { Modal } from "./Motion";
import { Spinner } from "./Skeleton";
import { Checkbox } from "./ui/Checkbox";

/** Shown to signed-in players whose accepted Terms are older than the current version. */
export default function TermsGate({ onLater }: { onLater: () => void }) {
  const { signedIn, logout } = useGame();
  const [busy, setBusy] = useState(false);
  const [invalid, setInvalid] = useState<string | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const missing = f.get("over18") !== "on" ? "over18" : f.get("acceptTerms") !== "on" ? "acceptTerms" : null;
    if (missing) {
      setInvalid(missing);
      e.currentTarget.querySelector<HTMLInputElement>(`[name="${missing}"]`)?.focus();
      toast.error(missing === "over18" ? `Accounts are for players ${MIN_AGE} or older.` : "Please accept the Terms to keep playing.", { id: "terms" });
      return;
    }
    setBusy(true);
    try {
      const { user } = await api.acceptTerms();
      await signedIn(user, null);
      toast.success("Thanks, you're all set", { id: "terms" });
    } catch (err) {
      toast.error((err as Error).message, { id: "terms" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal onClose={onLater} labelledBy="terms-title" describedBy="terms-body">
      <form onSubmit={submit} noValidate>
        <h2 id="terms-title" className="text-xl font-bold">
          We&apos;ve updated our Terms
        </h2>
        <p id="terms-body" className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
          {`The Terms changed on ${TERMS_UPDATED}. Please read and accept them to keep saving to your account.`}
        </p>
        <div className="mt-4 space-y-2.5 rounded-xl bg-zinc-50 p-3 dark:bg-white/5">
          <Checkbox name="over18" aria-invalid={invalid === "over18" || undefined} className="items-start">
            {`I'm ${MIN_AGE} or older`}
          </Checkbox>
          <Checkbox name="acceptTerms" aria-invalid={invalid === "acceptTerms" || undefined} className="items-start">
            <span>
              I agree to the{" "}
              <Link href="/terms" target="_blank" className="font-medium text-emerald-700 underline underline-offset-2 dark:text-emerald-400">
                Terms
              </Link>{" "}
              and{" "}
              <Link href="/privacy" target="_blank" className="font-medium text-emerald-700 underline underline-offset-2 dark:text-emerald-400">
                Privacy notice
              </Link>
              <span className="sr-only"> (opens in a new tab)</span>
            </span>
          </Checkbox>
        </div>
        <button type="submit" disabled={busy} aria-busy={busy} className="btn mt-5 w-full bg-emerald-600 text-white hover:bg-emerald-500">
          {busy && <Spinner />}
          Accept and continue
        </button>
        <button type="button" onClick={() => void logout().then(onLater)} className="btn mt-2 w-full text-zinc-600 hover:bg-black/5 dark:text-zinc-300 dark:hover:bg-white/10">
          Log out instead
        </button>
      </form>
    </Modal>
  );
}
