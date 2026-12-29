"use client";

import { AnimatePresence, m } from "motion/react";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { useGame } from "@/lib/game";
import { Spinner } from "./Skeleton";
import { Modal } from "./Motion";

type Mode = "signup" | "login";

export default function AuthDialog({ initialMode, onClose }: { initialMode: Mode; onClose: () => void }) {
  const { user, dbReady, signedIn, logout } = useGame();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "").trim();
    setBusy(true);
    setError(null);
    try {
      const res = mode === "signup" ? await api.signup({ email, password, name }) : await api.login({ email, password });
      await signedIn(res.user, null);
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const input =
    "mt-1 w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm dark:border-white/15 dark:bg-zinc-800";

  return (
    <Modal onClose={onClose} labelledBy="auth-title">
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
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-zinc-200 py-2 text-sm font-semibold disabled:opacity-60 dark:bg-zinc-700"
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
          <form onSubmit={submit} noValidate={false}>
            <h2 id="auth-title" className="text-center text-xl font-bold">
              {mode === "signup" ? "Sign up to keep spending" : "Log in"}
            </h2>
            {mode === "signup" && (
              <label className="mt-4 block text-sm">
                Name shown in the game
                <input name="name" required minLength={2} maxLength={24} autoComplete="nickname" className={input} />
              </label>
            )}
            <label className="mt-3 block text-sm">
              Email
              <input name="email" type="email" required maxLength={254} autoComplete="email" className={input} />
            </label>
            <label className="mt-3 block text-sm">
              Password
              <input
                name="password"
                type="password"
                required
                minLength={mode === "signup" ? 8 : 1}
                maxLength={128}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                className={input}
              />
            </label>
            <AnimatePresence>
              {error && (
                <m.p
                  role="alert"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-3 overflow-hidden rounded-lg bg-zinc-100 px-3 py-2 text-sm text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                >
                  {error}
                </m.p>
              )}
            </AnimatePresence>
            <button
              type="submit"
              disabled={busy}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 py-2 font-semibold text-white disabled:opacity-60"
            >
              {busy && <Spinner />}
              {busy ? (mode === "signup" ? "Creating account…" : "Logging in…") : mode === "signup" ? "Create account" : "Log in"}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode(mode === "signup" ? "login" : "signup");
                setError(null);
              }}
              className="mt-3 w-full py-1 text-sm text-emerald-700 dark:text-emerald-400"
            >
              {mode === "signup" ? "I already have an account" : "I need an account"}
            </button>
          </form>
        )}
    </Modal>
  );
}
