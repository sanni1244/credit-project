"use client";

import { AnimatePresence, m } from "motion/react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { GAME } from "@/config/game";
import {
  COMPANY_TYPES, DEFAULT_POLICIES, POLICIES, POLICY_KEYS, monthOf, withPolicies,
  type CompanySize, type CompanyType, type Policies, type PolicyKey,
} from "@/lib/conduct";
import { useGame } from "@/lib/game";
import { money, type Currency } from "@/lib/format";
import { CloseButton, Modal } from "./Motion";
import { Money } from "./Money";
import { ConfirmDialog } from "./ui/ConfirmDialog";
import { Select } from "./ui/Select";

const typeOptions = (Object.keys(COMPANY_TYPES) as CompanyType[]).map((k) => ({ value: k, label: COMPANY_TYPES[k].label }));

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  const id = useId();
  return (
    <div>
      <p id={id} className="mb-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
        {label}
      </p>
      <div role="radiogroup" aria-labelledby={id} className="grid grid-cols-3 gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-white/5">
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(o.value)}
              className={`relative h-9 rounded-lg px-2 text-xs font-semibold transition-colors ${on ? "text-emerald-900 dark:text-emerald-50" : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"}`}
            >
              {on && <m.span layoutId={`choice-${id}`} className="absolute inset-0 rounded-lg bg-white shadow-sm dark:bg-emerald-600/40" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
              <span className="relative">{o.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function StaffField({ value, max, onChange }: { value: number; max: number; onChange: (n: number) => void }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <label htmlFor="company-staff" className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
          Staff
        </label>
        <input
          type="number"
          min={1}
          max={max}
          value={value}
          aria-label="Number of staff"
          onChange={(e) => onChange(Math.max(1, Math.min(max, Math.floor(Number(e.target.value) || 1))))}
          className="field h-8 w-24 py-0 text-right text-sm tabular-nums"
        />
      </div>
      <input
        id="company-staff"
        type="range"
        min={1}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-emerald-600"
      />
    </div>
  );
}

function Line({ label, cents, cur }: { label: string; cents: number; cur: Currency }) {
  if (cents <= 0) return null;
  return (
    <>
      <dt className="text-zinc-500">{label}</dt>
      <dd className="text-right font-semibold tabular-nums">
        <Money usd={cents / 100} currency={cur} />
      </dd>
    </>
  );
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-zinc-50 px-3 py-2 dark:bg-white/5">
      <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">{label}</p>
      <div className="mt-0.5 text-sm font-bold text-zinc-900 dark:text-zinc-50">{children}</div>
    </div>
  );
}

const moneyShort = (usd: number, cur: Currency) => money(usd, cur);

export default function CompanyDialog({ size, onClose }: { size: CompanySize; onClose: () => void }) {
  const { state, runCompany } = useGame();
  const cur = state.currency;
  const company = state.companies[size];
  const spec = GAME.company.sizes[size];
  const [name, setName] = useState("");
  const [type, setType] = useState<CompanyType>(company?.type ?? "tech");
  const [staff, setStaff] = useState(company?.staff ?? Math.min(100, spec.maxStaff));
  const [policies, setPolicies] = useState<Policies>(() => (company ? withPolicies(company) : DEFAULT_POLICIES));
  const setPolicy = <K extends PolicyKey>(k: K, v: Policies[K]) => setPolicies((p) => ({ ...p, [k]: v }));
  const [busy, setBusy] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  const plan = monthOf({ size, type, staff, ...policies });
  const canStart = state.balanceCents >= spec.setupUsd * 100;
  const changed = company && (company.staff !== staff || POLICY_KEYS.some((k) => company[k] !== policies[k]));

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

  const create = () =>
    act(() => runCompany({ action: "create", size, name: name.trim(), type, staff, ...policies }), `${name.trim()} is open for business`);
  const save = () => act(() => runCompany({ action: "update", size, staff, ...policies }), "Changes saved");
  const setRunning = (on: boolean) =>
    act(() => runCompany({ action: on ? "resume" : "pause", size }), on ? "Your company is running again" : "Your company is paused");
  const live = company ? monthOf(company) : null;

  const nameOk = /^[\p{L}\p{N} .,&'!-]{2,40}$/u.test(name.trim());

  return (
    <Modal onClose={onClose} labelledBy="company-title" bare>
      <div className="bg-gradient-to-br from-emerald-700 to-emerald-900 px-5 pb-4 pt-5 text-white">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-200">{spec.label}</p>
            <h2 id="company-title" className="mt-1 truncate text-xl font-extrabold">
              {company ? company.name : `Start a ${spec.label.toLowerCase()}`}
            </h2>
            <p className="mt-1 text-xs text-emerald-100/90">
              {company
                ? `${COMPANY_TYPES[company.type].label} · open for ${company.months} months`
                : `Up to ${spec.maxStaff.toLocaleString()} staff. It runs by itself, one month every real minute, paid from your fortune.`}
            </p>
          </div>
          <CloseButton onClick={onClose} />
        </div>
      </div>

      <div className="space-y-4 px-5 py-4">
        {company && (
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Spent so far">
              <Money usd={company.spentCents / 100} currency={cur} />
            </Stat>
            <Stat label="Months open">{company.months.toLocaleString()}</Stat>
          </div>
        )}

        {!company && (
          <>
            <div>
              <label htmlFor="company-name" className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Name
              </label>
              <input id="company-name" data-autofocus value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Ope Holdings" className="field" />
            </div>
            <div>
              <p className="mb-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">What it does</p>
              <Select label="What the company does" value={type} options={typeOptions} onChange={setType} />
            </div>
          </>
        )}

        <StaffField value={staff} max={spec.maxStaff} onChange={setStaff} />
        {POLICY_KEYS.map((k) => (
          <Choice
            key={k}
            label={k === "wage" ? `Staff pay · ${moneyShort(plan.wagePerStaffCents / 100, cur)} each a month` : k === "salary" ? `Your own salary · ${moneyShort(plan.salaryCents / 100, cur)} a month` : POLICIES[k].label}
            value={policies[k] as string}
            onChange={(v) => setPolicy(k, v as Policies[typeof k])}
            options={Object.entries(POLICIES[k].options).map(([value, o]) => ({ value, label: o.label }))}
          />
        ))}

        <div className="rounded-xl ring-1 ring-black/[0.07] dark:ring-white/10">
          <div className="flex items-center justify-between border-b border-black/[0.06] px-3 py-2 dark:border-white/10">
            <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Each month (one real minute)</p>
            <p className="text-[11px] font-semibold text-zinc-500">{`Staff mood: ${plan.moodLabel}`}</p>
          </div>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 px-3 py-2.5 text-xs">
            {[
              ["Wages", plan.wagesCents],
              ["Bonuses", plan.bonusesCents],
              ["Health and pension", plan.benefitsCents],
              ["Materials", plan.materialsCents],
              ["Office and running costs", plan.overheadCents],
            ].map(([k, v]) => (
              <Line key={k as string} label={k as string} cents={v as number} cur={cur} />
            ))}
            <dt className="text-zinc-500">Sales</dt>
            <dd className="text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              <Money usd={plan.revenueCents / 100} currency={cur} />
            </dd>
            <dt className="font-semibold text-zinc-800 dark:text-zinc-200">{plan.netCents >= 0 ? "Comes out of your fortune" : "Goes into your fortune"}</dt>
            <dd className="text-right font-bold tabular-nums">
              <Money usd={Math.abs(plan.netCents) / 100} currency={cur} />
            </dd>
          </dl>
          <p className="border-t border-black/[0.06] px-3 py-2 text-[11px] text-zinc-500 dark:border-white/10 dark:text-zinc-400">
            Happier staff sell more. Your salary is paid from sales and comes back to you, but a greedy one upsets staff.
          </p>
        </div>
      </div>

      <div className="sticky bottom-0 flex flex-wrap gap-2 border-t border-black/[0.06] bg-white/95 px-5 py-4 backdrop-blur dark:border-white/10 dark:bg-zinc-900/95">
        {company ? (
          <>
            <div className="flex w-full items-center justify-between gap-3">
              <p className="min-w-0 text-xs text-zinc-600 dark:text-zinc-300">
                {company.paused ? (
                  <span>{company.outOfMoney ? "Paused: you ran out of money to pay everyone." : "Paused. Nothing is paid while it's paused."}</span>
                ) : live && live.netCents >= 0 ? (
                  <span className="inline-flex flex-wrap items-baseline gap-1">
                    <span aria-hidden className="mr-1 inline-block h-2 w-2 rounded-full bg-emerald-500 motion-safe:animate-pulse" />
                    <span>Running. Costs you</span>
                    <Money usd={live.netCents / 100} currency={cur} className="font-semibold" />
                    <span>a minute</span>
                  </span>
                ) : (
                  <span className="inline-flex flex-wrap items-baseline gap-1">
                    <span aria-hidden className="mr-1 inline-block h-2 w-2 rounded-full bg-emerald-500 motion-safe:animate-pulse" />
                    <span>Running. Makes you</span>
                    <Money usd={-(live?.netCents ?? 0) / 100} currency={cur} className="font-semibold" />
                    <span>a minute</span>
                  </span>
                )}
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => setRunning(Boolean(company.paused))}
                className="btn shrink-0 bg-zinc-100 px-4 text-zinc-900 hover:bg-zinc-200 disabled:opacity-50 dark:bg-zinc-800 dark:text-zinc-100"
              >
                {company.paused ? "Resume" : "Pause"}
              </button>
            </div>
            <AnimatePresence initial={false}>
              {changed && (
                <m.button
                  key="save"
                  type="button"
                  disabled={busy}
                  onClick={save}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="btn flex-1 bg-zinc-100 text-zinc-900 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-100"
                >
                  Save changes
                </m.button>
              )}
            </AnimatePresence>
            <button type="button" disabled={busy} onClick={() => setConfirmClose(true)} className="btn w-full bg-transparent text-rose-700 ring-1 ring-rose-600/30 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/10">
              Close the company
            </button>
          </>
        ) : (
          <>
            <p className="w-full text-[11px] text-zinc-500 dark:text-zinc-400">
              {canStart ? "The start-up cost comes out of your fortune and isn't refunded." : "You don't have enough money left to start this company."}
            </p>
            <button type="button" disabled={busy || !nameOk || !canStart} onClick={create} className="btn w-full bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50">
              <span>Pay </span>
              <Money usd={spec.setupUsd} currency={cur} />
              <span> to start it</span>
            </button>
          </>
        )}
      </div>

      <AnimatePresence>
        {confirmClose && (
          <ConfirmDialog
            key="close"
            title="Close the company?"
            body="Everyone is let go and the company is gone. The money it cost isn't refunded."
            confirmLabel="Close it"
            onCancel={() => setConfirmClose(false)}
            onConfirm={() => {
              setConfirmClose(false);
              act(() => runCompany({ action: "close", size }), "Company closed").then(onClose);
            }}
          />
        )}
      </AnimatePresence>
    </Modal>
  );
}
