"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { GAME } from "@/config/game";
import { itemStore } from "@/lib/catalogue";
import {
  COUNTRY_POLICIES, COUNTRY_POLICY_KEYS, DEFAULT_COUNTRY, countryMonthOf, withCountryPolicies,
  type CountryPolicies, type CountryPolicyKey,
} from "@/lib/conduct";
import type { Currency } from "@/lib/format";
import { useGame } from "@/lib/game";
import { CloseButton, Modal } from "./Motion";
import { Money } from "./Money";
import { Choice } from "./ui/Choice";
import { ConfirmDialog } from "./ui/ConfirmDialog";
import { Select } from "./ui/Select";
import { AnimatePresence } from "motion/react";

function Line({ label, cents, cur, tone }: { label: string; cents: number; cur: Currency; tone?: "in" }) {
  if (cents <= 0) return null;
  return (
    <>
      <dt className="text-zinc-500">{label}</dt>
      <dd className={`text-right font-semibold tabular-nums ${tone === "in" ? "text-emerald-700 dark:text-emerald-400" : ""}`}>
        <Money usd={cents / 100} currency={cur} />
      </dd>
    </>
  );
}

/** Manages the country with this item id, or starts a new one when it's null. */
export default function CountryDialog({ itemId, onClose }: { itemId: number | null; onClose: () => void }) {
  const { state, runCountry, progress } = useGame();
  const cur = state.currency;
  const [currentId, setCurrentId] = useState(itemId);
  const country = state.countries.find((c) => c.itemId === currentId) ?? null;
  const running = new Set(state.countries.map((c) => c.itemId));
  const slotsFull = !country && state.countries.length >= progress.countrySlots;

  // Countries the player owns, from the item details already loaded for the receipt.
  const owned = useMemo(() => {
    const map = itemStore.map();
    return Object.keys(state.owned)
      .map((id) => map.get(Number(id)))
      .filter((it): it is NonNullable<typeof it> => Boolean(it && state.owned[it.i] > 0 && it.category === GAME.country.category && !running.has(it.i)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.owned, state.countries]);
  const isPresident = useMemo(() => {
    const map = itemStore.map();
    return Object.keys(state.owned).some((id) => state.owned[id] > 0 && map.get(Number(id))?.n === GAME.country.presidencyItem);
  }, [state.owned]);

  const [pick, setPick] = useState<string>(owned[0] ? String(owned[0].i) : "");
  const [policies, setPolicies] = useState<CountryPolicies>(() => (country ? withCountryPolicies(country) : DEFAULT_COUNTRY));
  const [busy, setBusy] = useState(false);
  const [confirmStop, setConfirmStop] = useState(false);
  const setPolicy = <K extends CountryPolicyKey>(k: K, v: CountryPolicies[K]) => setPolicies((p) => ({ ...p, [k]: v }));

  const picked = owned.find((it) => String(it.i) === pick);
  const gdpUsd = country?.gdpUsd ?? picked?.p ?? 0;
  const plan = countryMonthOf({ gdpUsd, ...policies });
  const changed = country && COUNTRY_POLICY_KEYS.some((k) => country[k] !== policies[k]);
  const live = country ? countryMonthOf(country) : null;

  async function act(run: () => Promise<unknown>, ok: string) {
    setBusy(true);
    try {
      await run();
      toast.success(ok);
    } catch (e) {
      toast.error("That didn't work", { description: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  const ready = isPresident && owned.length > 0 && !slotsFull;
  const nextSlotDays = progress.countrySlots * GAME.country.streakPerExtra;
  const name = country?.name ?? picked?.n.replace(/^Buy /, "") ?? "";

  return (
    <Modal onClose={onClose} labelledBy="country-title" bare>
      <div className="bg-gradient-to-br from-sky-800 to-emerald-900 px-5 pb-4 pt-5 text-white">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-sky-200">Your country</p>
            <h2 id="country-title" className="mt-1 truncate text-xl font-extrabold">
              {country ? `Running ${country.name}` : "Run a country"}
            </h2>
            <p className="mt-1 text-xs text-sky-100/90">
              {country
                ? `In charge for ${country.months.toLocaleString()} months`
                : "Set taxes, services and the rest. It runs by itself, one month every real minute."}
            </p>
          </div>
          <CloseButton onClick={onClose} />
        </div>
      </div>

      {slotsFull ? (
        <div className="space-y-2 px-5 py-5 text-sm text-zinc-600 dark:text-zinc-300">
          <p>{`You're running ${state.countries.length === 1 ? "a country" : `${state.countries.length} countries`}, which is all you can run for now.`}</p>
          <p>{`A ${nextSlotDays}-day play streak lets you run one more. Your streak is ${progress.streak} ${progress.streak === 1 ? "day" : "days"}.`}</p>
        </div>
      ) : !country && !ready ? (
        <div className="space-y-2 px-5 py-5 text-sm text-zinc-600 dark:text-zinc-300">
          <p>To run a country you need two things:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li className={isPresident ? "text-emerald-700 dark:text-emerald-400" : ""}>{isPresident ? "The Presidency: you have it" : "The Presidency item"}</li>
            <li className={owned.length ? "text-emerald-700 dark:text-emerald-400" : ""}>{owned.length ? "A country: you own one" : "A country of your own, from the Countries shelf"}</li>
          </ul>
        </div>
      ) : (
        <>
          <div className="space-y-4 px-5 py-4">
            {!country && (
              <div>
                <p className="mb-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">Which country</p>
                <Select
                  label="Which country to run"
                  value={pick}
                  options={owned.map((it) => ({ value: String(it.i), label: it.n.replace(/^Buy /, "") }))}
                  onChange={setPick}
                />
              </div>
            )}
            {COUNTRY_POLICY_KEYS.map((k) => (
              <Choice
                key={k}
                label={COUNTRY_POLICIES[k].label}
                value={policies[k] as string}
                onChange={(v) => setPolicy(k, v as CountryPolicies[typeof k])}
                options={Object.entries(COUNTRY_POLICIES[k].options).map(([value, o]) => ({ value, label: o.label }))}
              />
            ))}

            <div className="rounded-xl ring-1 ring-black/[0.07] dark:ring-white/10">
              <div className="flex items-center justify-between border-b border-black/[0.06] px-3 py-2 dark:border-white/10">
                <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Each month (one real minute)</p>
                <p className="text-[11px] font-semibold text-zinc-500">{`People: ${plan.moodLabel}`}</p>
              </div>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 px-3 py-2.5 text-xs">
                <Line label="Taxes collected" cents={plan.taxesCents} cur={cur} tone="in" />
                <Line label="Schools and hospitals" cents={plan.servicesCents} cur={cur} />
                <Line label="Army" cents={plan.armyCents} cur={cur} />
                <Line label="Saved in the treasury" cents={plan.savedCents} cur={cur} />
                <Line label="Your share of the surplus" cents={plan.dividendCents} cur={cur} tone="in" />
                <Line label="Your cut" cents={plan.cutCents} cur={cur} tone="in" />
                <dt className="font-semibold text-zinc-800 dark:text-zinc-200">{plan.netCents >= 0 ? "Comes out of your fortune" : "Goes into your fortune"}</dt>
                <dd className="text-right font-bold tabular-nums">
                  <Money usd={Math.abs(plan.netCents) / 100} currency={cur} />
                </dd>
              </dl>
              <p className="border-t border-black/[0.06] px-3 py-2 text-[11px] text-zinc-500 dark:border-white/10 dark:text-zinc-400">
                Happy people pay their taxes. Unhappy people strike or protest and stop paying. Most of any surplus stays in the treasury.
              </p>
            </div>
          </div>

          <div className="sticky bottom-0 flex flex-wrap gap-2 border-t border-black/[0.06] bg-white/95 px-5 py-4 backdrop-blur dark:border-white/10 dark:bg-zinc-900/95">
            {country ? (
              <>
                <div className="flex w-full items-center justify-between gap-3">
                  <p className="min-w-0 text-xs text-zinc-600 dark:text-zinc-300">
                    {country.paused ? (
                      country.outOfMoney ? "Paused: you ran out of money to cover the budget." : "Paused. Nothing is paid while it's paused."
                    ) : (
                      <span className="inline-flex flex-wrap items-baseline gap-1">
                        <span aria-hidden className="mr-1 inline-block h-2 w-2 rounded-full bg-emerald-500 motion-safe:animate-pulse" />
                        <span>{live && live.netCents >= 0 ? "Running. Costs you" : "Running. Makes you"}</span>
                        <Money usd={Math.abs(live?.netCents ?? 0) / 100} currency={cur} className="font-semibold" />
                        <span>a minute</span>
                      </span>
                    )}
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => act(() => runCountry({ action: country.paused ? "resume" : "pause", itemId: country.itemId }), country.paused ? `${name} is running again` : `${name} is paused`)}
                    className="btn shrink-0 bg-zinc-100 px-4 text-zinc-900 hover:bg-zinc-200 disabled:opacity-50 dark:bg-zinc-800 dark:text-zinc-100"
                  >
                    {country.paused ? "Resume" : "Pause"}
                  </button>
                </div>
                {changed && (
                  <button type="button" disabled={busy} onClick={() => act(() => runCountry({ action: "update", itemId: country.itemId, ...policies }), "Changes saved")} className="btn w-full bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50">
                    Save changes
                  </button>
                )}
                <button type="button" disabled={busy} onClick={() => setConfirmStop(true)} className="btn w-full bg-transparent text-rose-700 ring-1 ring-rose-600/30 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/10">
                  Stop running it
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={busy || !picked}
                onClick={() => picked && act(() => runCountry({ action: "start", itemId: picked.i, ...policies }), `You're running ${name}`).then(() => setCurrentId(picked.i))}
                className="btn w-full bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {name ? `Start running ${name}` : "Start running it"}
              </button>
            )}
          </div>
        </>
      )}

      <AnimatePresence>
        {confirmStop && (
          <ConfirmDialog
            key="stop"
            title={`Stop running ${name}?`}
            body="You keep the country, but it stops running and paying or costing you anything."
            confirmLabel="Stop running it"
            onCancel={() => setConfirmStop(false)}
            onConfirm={() => {
              setConfirmStop(false);
              if (country) act(() => runCountry({ action: "stop", itemId: country.itemId }), `You stopped running ${name}`).then(onClose);
            }}
          />
        )}
      </AnimatePresence>
    </Modal>
  );
}
