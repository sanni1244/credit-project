"use client";

import { m } from "motion/react";
import { toast } from "sonner";
import { GAME } from "@/config/game";
import { COMPANY_TYPES, SAINT_TITLES, VILLAIN_TITLES, pointsFor } from "@/lib/conduct";
import { useGame } from "@/lib/game";
import { Money } from "./Money";

const compact = (n: number) =>
  n >= 1e12 ? `${+(n / 1e12).toFixed(1)}T` : n >= 1e9 ? `${+(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${+(n / 1e3).toFixed(1)}K` : Math.floor(n).toString();

function Meter({ kind, points, level }: { kind: "saint" | "villain"; points: number; level: number }) {
  const max = GAME.conduct.maxLevel;
  const from = pointsFor(level);
  const to = pointsFor(level + 1);
  const share = level >= max ? 1 : Math.max(0, Math.min(1, (points - from) / (to - from)));
  const saint = kind === "saint";
  const title = (saint ? SAINT_TITLES : VILLAIN_TITLES)[level];
  const name = saint ? "Saint" : "Villain";
  return (
    <div className="card-tile">
      <div className="flex items-center justify-between gap-2">
        <p className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${saint ? "text-sky-700 dark:text-sky-300" : "text-rose-700 dark:text-rose-300"}`}>{name}</p>
        <p className="text-xs font-semibold tabular-nums text-zinc-500 dark:text-zinc-400">{`Level ${level}/${max}`}</p>
      </div>
      <p className="mt-1 truncate text-base font-bold text-zinc-900 dark:text-zinc-50">{title}</p>
      <div
        role="meter"
        aria-label={`${name} level ${level} of ${max}, ${title}`}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={level}
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-white/10"
      >
        <m.div
          className={`h-full rounded-full ${saint ? "bg-gradient-to-r from-sky-400 to-sky-600" : "bg-gradient-to-r from-rose-400 to-rose-600"}`}
          initial={false}
          animate={{ width: `${share * 100}%` }}
          transition={{ type: "spring", stiffness: 140, damping: 26 }}
        />
      </div>
      <p className="mt-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
        {level >= max ? `${compact(points)} points, top level` : `${compact(points)} of ${compact(to)} points for level ${level + 1}`}
      </p>
    </div>
  );
}

function Switch({ on, disabled, onChange, label }: { on: boolean; disabled?: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-40 ${on ? "bg-emerald-600" : "bg-zinc-300 dark:bg-zinc-600"}`}
    >
      <m.span
        aria-hidden
        className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow"
        animate={{ left: on ? 22 : 2 }}
        transition={{ type: "spring", stiffness: 600, damping: 34 }}
      />
    </button>
  );
}

export function EmpirePanel({ onCompany, onSignUp }: { onCompany: () => void; onSignUp: () => void }) {
  const { state, user, conduct, setEarning, ready } = useGame();
  const cur = state.currency;
  const perHour = state.incomePerHourCents / 100;
  const company = state.company;

  const toggleEarning = (on: boolean) =>
    setEarning(on)
      .then(() => toast.success(on ? "Earning is on" : "Earning is off", { description: on ? "Your schools and the Presidency now pay you." : undefined }))
      .catch((e: Error) => toast.error("Couldn't change earning", { description: e.message }));

  if (!ready) return null;

  return (
    <section aria-label="Your empire" className="mx-auto max-w-6xl px-4 pt-4">
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Meter kind="saint" points={conduct.good} level={conduct.saint} />
        <Meter kind="villain" points={conduct.bad} level={conduct.villain} />

        <div className="card-tile">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-300">Earning</p>
            {user && <Switch on={state.earnOn} disabled={perHour <= 0} onChange={toggleEarning} label="Earning" />}
          </div>
          {user ? (
            <>
              <p className="mt-1 flex items-baseline gap-1 text-base font-bold text-zinc-900 dark:text-zinc-50">
                <Money usd={perHour} currency={cur} />
                <span className="text-xs font-medium text-zinc-500">an hour</span>
              </p>
              <p className="mt-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                {perHour <= 0
                  ? "Buy a school or the Presidency to start earning."
                  : state.earnOn
                    ? `Paid in every minute, up to ${GAME.earning.maxOfflineHours} hours while you're away.`
                    : "Turn this on to get paid."}
              </p>
            </>
          ) : (
            <SignUpNote text="Sign up to earn from schools and the Presidency." onSignUp={onSignUp} />
          )}
        </div>

        <div className="card-tile">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700 dark:text-emerald-300">Your company</p>
          {!user ? (
            <SignUpNote text="Sign up to start and run your own company." onSignUp={onSignUp} />
          ) : company ? (
            <>
              <p className="mt-1 truncate text-base font-bold text-zinc-900 dark:text-zinc-50">{company.name}</p>
              <p className="mt-0.5 truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                {`${COMPANY_TYPES[company.type].label} · ${company.staff.toLocaleString()} staff · ${company.months} months`}
              </p>
              <button type="button" onClick={onCompany} className="mt-2 h-8 w-full rounded-lg bg-emerald-600 text-xs font-semibold text-white transition-colors hover:bg-emerald-500">
                Manage
              </button>
            </>
          ) : (
            <>
              <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">Hire up to {GAME.company.maxStaff.toLocaleString()} people and pay them from your fortune.</p>
              <button type="button" onClick={onCompany} className="mt-2 h-8 w-full rounded-lg bg-emerald-600 text-xs font-semibold text-white transition-colors hover:bg-emerald-500">
                Start a company
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function SignUpNote({ text, onSignUp }: { text: string; onSignUp: () => void }) {
  return (
    <>
      <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">{text}</p>
      <button type="button" onClick={onSignUp} className="mt-2 h-8 w-full rounded-lg bg-amber-400 text-xs font-semibold text-amber-950 transition-colors hover:bg-amber-300">
        Sign up
      </button>
    </>
  );
}
