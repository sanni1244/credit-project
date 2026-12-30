"use client";

import { m } from "motion/react";
import { useState } from "react";
import { toast } from "sonner";
import { GAME } from "@/config/game";
import { COMPANY_SIZES, COMPANY_TYPES, type CompanySize } from "@/lib/conduct";
import { useGame } from "@/lib/game";
import { Money } from "./Money";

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

const label = "text-[11px] font-semibold uppercase tracking-[0.14em]";
const smallBtn = "h-8 rounded-lg px-3 text-xs font-semibold transition-colors disabled:opacity-50";

export function EmpirePanel({ onCompany, onCountry, onSignUp }: { onCompany: (size: CompanySize) => void; onCountry: () => void; onSignUp: () => void }) {
  const { state, user, setEarning, claimDaily, ready } = useGame();
  const [claiming, setClaiming] = useState(false);
  const cur = state.currency;
  const perHour = state.incomePerHourCents / 100;
  const daily = state.daily;

  const toggleEarning = (on: boolean) =>
    setEarning(on)
      .then(() => toast.success(on ? "Earning is on" : "Earning is off", { description: on ? "Your schools and the Presidency now pay you." : undefined }))
      .catch((e: Error) => toast.error("Couldn't change earning", { description: e.message }));

  const claim = async () => {
    setClaiming(true);
    try {
      const r = await claimDaily();
      toast.success("Daily reward collected", { description: `Day ${r.streak} in a row. Come back tomorrow for more.` });
    } catch (e) {
      toast.error("Couldn't collect the reward", { description: (e as Error).message });
    } finally {
      setClaiming(false);
    }
  };

  if (!ready) return null;

  return (
    <section aria-label="Earning, rewards and companies" className="mx-auto max-w-6xl px-4 pt-4">
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card-tile">
          <p className={`${label} text-amber-700 dark:text-amber-300`}>Daily reward</p>
          {!user ? (
            <SignUpNote text="Sign up to collect free money every day." onSignUp={onSignUp} />
          ) : daily?.claimedToday ? (
            <>
              <p className="mt-1 text-base font-bold text-zinc-900 dark:text-zinc-50">{`Day ${daily.streak} collected`}</p>
              <p className="mt-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">Come back tomorrow to keep your streak going.</p>
            </>
          ) : (
            <>
              <p className="mt-1 flex items-baseline gap-1 text-base font-bold text-zinc-900 dark:text-zinc-50">
                <Money usd={daily?.rewardUsd ?? GAME.dailyRewardUsd[0]} currency={cur} />
                <span className="text-xs font-medium text-zinc-500">{`day ${daily?.nextStreak ?? 1}`}</span>
              </p>
              <button type="button" disabled={claiming} onClick={claim} className={`${smallBtn} mt-2 w-full bg-amber-400 text-amber-950 hover:bg-amber-300`}>
                {claiming ? "Collecting…" : "Collect"}
              </button>
            </>
          )}
        </div>

        <div className="card-tile">
          <div className="flex items-center justify-between gap-2">
            <p className={`${label} text-amber-700 dark:text-amber-300`}>Earning</p>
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
          <p className={`${label} text-emerald-700 dark:text-emerald-300`}>Your companies</p>
          {!user ? (
            <SignUpNote text="Sign up to start a small company and a mega company." onSignUp={onSignUp} />
          ) : (
            <ul className="mt-1.5 space-y-1.5">
              {COMPANY_SIZES.map((size) => {
                const c = state.companies[size];
                const spec = GAME.company.sizes[size];
                return (
                  <li key={size} className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50">{c ? c.name : spec.label}</p>
                      <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                        {c ? `${COMPANY_TYPES[c.type].label} · ${c.staff.toLocaleString()} staff · ${c.paused ? "paused" : "running"}` : <StartCost usd={spec.setupUsd} />}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onCompany(size)}
                      className={`${smallBtn} shrink-0 ${c ? "bg-zinc-100 text-zinc-800 hover:bg-zinc-200 dark:bg-white/10 dark:text-zinc-100" : "bg-emerald-600 text-white hover:bg-emerald-500"}`}
                    >
                      {c ? "Manage" : "Start"}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="card-tile">
          <p className={`${label} text-sky-700 dark:text-sky-300`}>Your country</p>
          {!user ? (
            <SignUpNote text="Sign up to run a country you own." onSignUp={onSignUp} />
          ) : state.country ? (
            <>
              <p className="mt-1 truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50">{state.country.name}</p>
              <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">{`${state.country.months.toLocaleString()} months · ${state.country.paused ? "paused" : "running"}`}</p>
              <button type="button" onClick={onCountry} className={`${smallBtn} mt-2 w-full bg-zinc-100 text-zinc-800 hover:bg-zinc-200 dark:bg-white/10 dark:text-zinc-100`}>
                Manage
              </button>
            </>
          ) : (
            <>
              <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">Own the Presidency and a country, then set its taxes and run it.</p>
              <button type="button" onClick={onCountry} className={`${smallBtn} mt-2 w-full bg-sky-600 text-white hover:bg-sky-500`}>
                Run a country
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );

  function StartCost({ usd }: { usd: number }) {
    return (
      <>
        <span>Costs </span>
        <Money usd={usd} currency={cur} />
        <span> to start</span>
      </>
    );
  }
}

function SignUpNote({ text, onSignUp }: { text: string; onSignUp: () => void }) {
  return (
    <>
      <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">{text}</p>
      <button type="button" onClick={onSignUp} className={`${smallBtn} mt-2 w-full bg-amber-400 text-amber-950 hover:bg-amber-300`}>
        Sign up
      </button>
    </>
  );
}
