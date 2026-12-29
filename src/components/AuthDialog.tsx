"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { useGame } from "@/lib/game";
import { Spinner } from "./Skeleton";
import { Checkbox } from "./ui/Checkbox";
import { MIN_AGE } from "@/config/legal";
import { toast } from "sonner";
import { CloseButton, Modal } from "./Motion";

type Mode = "signup" | "login";

export default function AuthDialog({ initialMode, onClose }: { initialMode: Mode; onClose: () => void }) {
  const { user, dbReady, signedIn, logout } = useGame();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [busy, setBusy] = useState(false);
  const [invalid, setInvalid] = useState<string | null>(null);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "").trim();
    const over18 = form.get("over18") === "on";
    const acceptTerms = form.get("acceptTerms") === "on";
    const problem =
      mode === "signup" && name.length < 2
        ? ["name", "Add a name of at least 2 characters."]
        : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
          ? ["email", "That email doesn't look right."]
          : password.length < (mode === "signup" ? 8 : 1)
            ? ["password", mode === "signup" ? "Use a password of at least 8 characters." : "Enter your password."]
            : mode === "signup" && !over18
              ? ["over18", `You need to be ${MIN_AGE} or older to sign up.`]
              : mode === "signup" && !acceptTerms
                ? ["acceptTerms", "Please accept the Terms to sign up."]
                : null;
    if (problem) {
      setInvalid(problem[0]);
      e.currentTarget.querySelector<HTMLInputElement>(`[name="${problem[0]}"]`)?.focus();
      toast.error(problem[1], { id: "auth" });
      return;
    }
    setInvalid(null);
    setBusy(true);
    try {
      const res = mode === "signup" ? await api.signup({ email, password, name, over18, acceptTerms }) : await api.login({ email, password });
      await signedIn(res.user, null);
      toast.success(mode === "signup" ? `Welcome, ${res.user.name}` : `Welcome back, ${res.user.name}`, {
        id: "auth",
        description: "Your purchases now save to your account.",
      });
      onClose();
    } catch (err) {
      toast.error((err as Error).message, { id: "auth" });
    } finally {
      setBusy(false);
    }
  }

  const input = "field mt-1";
  const bad = (n: string) => (invalid === n ? true : undefined);

  return (
    <Modal onClose={onClose} labelledBy="auth-title">
        <div className="-mr-2 -mt-2 flex justify-end">
          <CloseButton onClick={onClose} />
        </div>
        {user ? (
          <div className="text-center">
            <h2 id="auth-title" className="text-xl font-bold">
              {user.name}
            </h2>
            <p className="mt-1 text-sm text-zinc-500">{user.email}</p>
            <p className="mt-3 text-sm">Your purchases are saved to your account.</p>
            {user.isAdmin && (
              <Link href="/admin" className="mt-4 block rounded-lg border border-emerald-600 py-2 text-sm font-semibold text-emerald-700">
                Visitor dashboard
              </Link>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await logout();
                setBusy(false);
                onClose();
              }}
              className="btn mt-3 w-full bg-zinc-200 hover:bg-zinc-300 dark:bg-zinc-700 dark:hover:bg-zinc-600"
            >
              {busy && <Spinner />}
              {busy ? "Logging out…" : "Log out"}
            </button>
          </div>
        ) : !dbReady ? (
          <p id="auth-title" className="text-center text-sm">
            Accounts aren&apos;t available right now. Your game is saved on this device.
          </p>
        ) : (
          <form onSubmit={submit} noValidate>
            <h2 id="auth-title" className="text-center text-xl font-bold">
              {mode === "signup" ? "Sign up to keep spending" : "Log in"}
            </h2>
            {mode === "signup" && (
              <label className="mt-4 block text-sm">
                Name shown in the game
                <input name="name" required aria-invalid={bad("name")} minLength={2} maxLength={24} autoComplete="nickname" className={input} />
              </label>
            )}
            <label className="mt-3 block text-sm">
              Email
              <input name="email" type="email" inputMode="email" required aria-invalid={bad("email")} maxLength={254} autoComplete="email" className={input} />
            </label>
            <label className="mt-3 block text-sm">
              Password
              <input
                name="password"
                type="password"
                required
                aria-invalid={bad("password")}
                aria-describedby={mode === "signup" ? "pw-hint" : undefined}
                minLength={mode === "signup" ? 8 : 1}
                maxLength={128}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                className={input}
              />
              {mode === "signup" && (
                <span id="pw-hint" className="mt-1 block text-xs text-zinc-500">
                  At least 8 characters.
                </span>
              )}
            </label>
            {mode === "signup" && (
              <div className="mt-4 space-y-2.5 rounded-xl bg-zinc-50 p-3 dark:bg-white/5">
                <Checkbox name="over18" required aria-invalid={bad("over18")} className="items-start">
                  {`I'm ${MIN_AGE} or older`}
                </Checkbox>
                <Checkbox name="acceptTerms" required aria-invalid={bad("acceptTerms")} className="items-start">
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
            )}
            <button
              type="submit"
              disabled={busy}
              aria-busy={busy}
              className="btn mt-5 w-full bg-emerald-600 text-white hover:bg-emerald-500"
            >
              {busy && <Spinner />}
              {busy ? (mode === "signup" ? "Creating account…" : "Logging in…") : mode === "signup" ? "Create account" : "Log in"}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode(mode === "signup" ? "login" : "signup");
                setInvalid(null);
              }}
              className="mt-3 w-full rounded-lg py-1 text-sm text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400"
            >
              {mode === "signup" ? "I already have an account" : "I need an account"}
            </button>
          </form>
        )}
    </Modal>
  );
}
