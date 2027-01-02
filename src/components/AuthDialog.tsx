"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { useGame } from "@/lib/game";
import { Spinner } from "./Skeleton";
import { Checkbox } from "./ui/Checkbox";
import { MIN_AGE } from "@/config/legal";
import { toast } from "sonner";
import { track } from "@/lib/track";
import { CloseButton, Modal } from "./Motion";
import { Money } from "./Money";
import { AnimatePresence, m } from "motion/react";
import { Eye, EyeOff, Lock, LogOut, Mail, ShieldCheck, User } from "lucide-react";
import { GAME } from "@/config/game";
import { percent } from "@/lib/format";
import { SAINT_TITLES, VILLAIN_TITLES } from "@/lib/conduct";

type Mode = "signup" | "login";

export default function AuthDialog({ initialMode, onClose }: { initialMode: Mode; onClose: () => void }) {
  const { user, dbReady, signedIn, logout, state, balance, spentShare, conduct } = useGame();
  const [showPw, setShowPw] = useState(false);
  const [pw, setPw] = useState("");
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
      track(mode === "signup" ? "signup" : "login", { method: "email" });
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

  const bad = (n: string) => (invalid === n ? true : undefined);
  const strength = Math.min(4, [pw.length >= 8, pw.length >= 12, /[A-Z]/.test(pw) && /[a-z]/.test(pw), /\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)].filter(Boolean).length);
  const strengthText = ["Too short", "Weak", "Okay", "Good", "Strong"][pw.length < 8 ? 0 : strength];

  const header = (title: string, sub: string) => (
    <div className="relative overflow-hidden bg-gradient-to-br from-emerald-900 via-emerald-800 to-emerald-600 px-6 pb-6 pt-5 text-white">
      <div aria-hidden className="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full bg-amber-300/25 blur-2xl" />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgb(255_255_255/0.08)_1px,transparent_0)] [background-size:18px_18px]" />
      <div className="relative flex items-start justify-between">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="" width={44} height={44} className="h-11 w-11 rounded-2xl shadow-lg ring-1 ring-white/20" />
        <span className="[&>button]:text-white/80 [&>button:hover]:bg-white/15 [&>button:hover]:text-white">
          <CloseButton onClick={onClose} />
        </span>
      </div>
      <h2 id="auth-title" className="relative mt-4 text-2xl font-extrabold tracking-tight">
        {title}
      </h2>
      <p className="relative mt-1 text-sm text-emerald-100/90">{sub}</p>
    </div>
  );

  // The label points at its input by id, so a button or hint beside the input isn't read as part of its name.
  const field = (id: string, icon: React.ReactNode, el: React.ReactNode, label: string, hint?: React.ReactNode) => (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">
        {label}
      </label>
      <div className="relative">
        <span aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 [&>svg]:h-4 [&>svg]:w-4">
          {icon}
        </span>
        {el}
      </div>
      {hint}
    </div>
  );
  const input = "field h-11 pl-10";

  if (user) {
    const items = Object.keys(state.owned).length;
    return (
      <Modal onClose={onClose} labelledBy="auth-title" bare>
        {header(user.name, user.email)}
        <div className="space-y-4 p-6">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-zinc-50 p-3 dark:bg-white/5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Money left</p>
              <Money usd={balance} currency={state.currency} mode="words" className="mt-0.5 text-lg font-bold" />
            </div>
            <div className="rounded-2xl bg-zinc-50 p-3 dark:bg-white/5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Spent</p>
              <p className="mt-0.5 text-lg font-bold">
                {percent(spentShare)}
                <span className="ml-1 text-xs font-medium text-zinc-500">{`· ${items.toLocaleString()} items`}</span>
              </p>
            </div>
          </div>
          <ConductRecord saint={conduct.saint} villain={conduct.villain} />
          <p className="flex items-center gap-2 rounded-2xl bg-emerald-50 px-3 py-2.5 text-sm text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-100">
            <ShieldCheck aria-hidden className="h-4 w-4 shrink-0" />
            Your purchases save to your account.
          </p>
          {user.isAdmin && (
            <Link
              href="/admin"
              className="btn w-full bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100"
            >
              Open the admin dashboard
            </Link>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await logout();
              setBusy(false);
              toast.success("Logged out", { description: "You're playing as a guest now." });
              onClose();
            }}
            className="btn w-full bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-white/10 dark:text-zinc-200 dark:hover:bg-white/15"
          >
            {busy ? <Spinner /> : <LogOut aria-hidden className="h-4 w-4" />}
            {busy ? "Logging out…" : "Log out"}
          </button>
        </div>
      </Modal>
    );
  }

  if (!dbReady) {
    return (
      <Modal onClose={onClose} labelledBy="auth-title" bare>
        {header("Accounts are resting", "Your game is still saved on this device.")}
        <div className="p-6">
          <button type="button" onClick={onClose} className="btn w-full bg-emerald-600 text-white hover:bg-emerald-500">
            Keep playing
          </button>
        </div>
      </Modal>
    );
  }

  const signup = mode === "signup";
  return (
    <Modal onClose={onClose} labelledBy="auth-title" bare>
      {header(signup ? "Join Billion Dollar Man" : "Welcome back", signup ? "Save your spending and unlock everything." : "Log in to pick up where you left off.")}
      <form onSubmit={submit} noValidate className="p-6">
        <div role="tablist" aria-label="Account" className="relative mb-5 grid grid-cols-2 rounded-full bg-zinc-100 p-1 dark:bg-white/5">
          {(["login", "signup"] as const).map((md) => (
            <button
              key={md}
              type="button"
              role="tab"
              aria-selected={mode === md}
              onClick={() => {
                setMode(md);
                setInvalid(null);
              }}
              className={`relative h-9 rounded-full text-sm font-semibold transition-colors ${mode === md ? "text-zinc-900 dark:text-white" : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"}`}
            >
              {mode === md && <m.span layoutId="auth-tab" className="absolute inset-0 rounded-full bg-white shadow dark:bg-zinc-800" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
              <span className="relative">{md === "login" ? "Log in" : "Sign up"}</span>
            </button>
          ))}
        </div>

        <div className="space-y-3.5">
          <AnimatePresence initial={false}>
            {signup && (
              <m.div key="name" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                {field(
                  "auth-name",
                  <User />,
                  <input id="auth-name" name="name" required aria-invalid={bad("name")} minLength={2} maxLength={24} autoComplete="nickname" placeholder="What should we call you?" className={input} />,
                  "Name shown in the game",
                )}
              </m.div>
            )}
          </AnimatePresence>
          {field(
            "auth-email",
            <Mail />,
            <input id="auth-email" name="email" type="email" inputMode="email" required aria-invalid={bad("email")} maxLength={254} autoComplete="email" placeholder="you@example.com" className={input} />,
            "Email",
          )}
          {field(
            "auth-password",
            <Lock />,
            <>
              <input
                id="auth-password"
                name="password"
                type={showPw ? "text" : "password"}
                required
                value={pw}
                onChange={(e) => setPw(e.target.value)}
                aria-invalid={bad("password")}
                aria-describedby={signup ? "pw-hint" : undefined}
                minLength={signup ? 8 : 1}
                maxLength={128}
                autoComplete={signup ? "new-password" : "current-password"}
                placeholder={signup ? "At least 8 characters" : "Your password"}
                className={`${input} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? "Hide password" : "Show password"}
                aria-pressed={showPw}
                className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-zinc-400 hover:bg-black/5 hover:text-zinc-700 dark:hover:bg-white/10 dark:hover:text-zinc-200"
              >
                {showPw ? <EyeOff aria-hidden className="h-4 w-4" /> : <Eye aria-hidden className="h-4 w-4" />}
              </button>
            </>,
            "Password",
            signup && (
              <span id="pw-hint" className="mt-2 flex items-center gap-2" aria-live="polite">
                <span aria-hidden className="grid flex-1 grid-cols-4 gap-1">
                  {[1, 2, 3, 4].map((n) => (
                    <span
                      key={n}
                      className={`h-1 rounded-full transition-colors ${
                        pw.length >= 8 && strength >= n ? (strength >= 3 ? "bg-emerald-500" : "bg-amber-400") : "bg-zinc-200 dark:bg-white/10"
                      }`}
                    />
                  ))}
                </span>
                <span className="shrink-0 whitespace-nowrap text-right text-[11px] font-medium text-zinc-500">{pw ? strengthText : "8+ characters"}</span>
              </span>
            ),
          )}
        </div>

        <AnimatePresence initial={false}>
          {signup && (
            <m.div key="boxes" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <div className="mt-4 space-y-2.5 rounded-2xl bg-zinc-50 p-3.5 dark:bg-white/5">
                <Checkbox name="over18" required aria-invalid={bad("over18")} className="items-start">
                  {`I'm ${MIN_AGE} or older`}
                </Checkbox>
                <Checkbox name="acceptTerms" required aria-invalid={bad("acceptTerms")} className="items-start">
                  <span>
                    I agree to the{" "}
                    <Link href="/terms" target="_blank" className="font-semibold text-emerald-700 underline underline-offset-2 dark:text-emerald-400">
                      Terms
                    </Link>{" "}
                    and{" "}
                    <Link href="/privacy" target="_blank" className="font-semibold text-emerald-700 underline underline-offset-2 dark:text-emerald-400">
                      Privacy notice
                    </Link>
                    <span className="sr-only"> (opens in a new tab)</span>
                  </span>
                </Checkbox>
              </div>
            </m.div>
          )}
        </AnimatePresence>

        <button
          type="submit"
          disabled={busy}
          aria-busy={busy}
          className="btn mt-5 h-11 w-full bg-gradient-to-b from-emerald-500 to-emerald-700 text-white shadow-[0_10px_20px_-10px_rgb(4_120_87/0.9)] hover:brightness-110"
        >
          {busy && <Spinner />}
          {busy ? (signup ? "Creating your account…" : "Logging in…") : signup ? "Create account" : "Log in"}
        </button>
        <p className="mt-4 text-center text-xs text-zinc-500">
          {signup ? "Already playing? " : "New here? "}
          <button
            type="button"
            onClick={() => {
              setMode(signup ? "login" : "signup");
              setInvalid(null);
            }}
            className="font-semibold text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400"
          >
            {signup ? "Log in" : "Create an account"}
          </button>
        </p>
      </form>
    </Modal>
  );
}

/** Saint and Villain standing, kept quiet: only here in the account window. */
function ConductRecord({ saint, villain }: { saint: number; villain: number }) {
  const max = GAME.conduct.maxLevel;
  const row = (name: string, level: number, title: string, bar: string) => (
    <div>
      <div className="flex items-baseline justify-between text-xs">
        <span className="font-semibold text-zinc-700 dark:text-zinc-200">{`${name}: ${title}`}</span>
        <span className="tabular-nums text-zinc-500">{`${level}/${max}`}</span>
      </div>
      <div role="meter" aria-label={`${name} level ${level} of ${max}, ${title}`} aria-valuemin={0} aria-valuemax={max} aria-valuenow={level} className="mt-1 h-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-white/10">
        <div className={`h-full rounded-full ${bar}`} style={{ width: `${(level / max) * 100}%` }} />
      </div>
    </div>
  );
  return (
    <div className="space-y-2 rounded-2xl bg-zinc-50 p-3 dark:bg-white/5">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Your record</p>
      {row("Saint", saint, SAINT_TITLES[saint], "bg-sky-500")}
      {row("Villain", villain, VILLAIN_TITLES[villain], "bg-rose-500")}
    </div>
  );
}
