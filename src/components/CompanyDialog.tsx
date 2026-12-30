"use client";

import { AnimatePresence, m } from "motion/react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { GAME } from "@/config/game";
import { COMPANY_TYPES, OWN_SALARY, WAGES, monthOf, type CompanyType, type OwnSalary, type WageLevel } from "@/lib/conduct";
import { useGame } from "@/lib/game";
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

function StaffField({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const max = GAME.company.maxStaff;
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

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-zinc-50 px-3 py-2 dark:bg-white/5">
      <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">{label}</p>
      <div className="mt-0.5 text-sm font-bold text-zinc-900 dark:text-zinc-50">{children}</div>
    </div>
  );
}

const points = (n: number) => Math.round(n).toLocaleString();

export default function CompanyDialog({ onClose }: { onClose: () => void }) {
  const { state, runCompany } = useGame();
  const cur = state.currency;
  const company = state.company;
  const [name, setName] = useState("");
  const [type, setType] = useState<CompanyType>(company?.type ?? "tech");
  const [staff, setStaff] = useState(company?.staff ?? 100);
  const [wage, setWage] = useState<WageLevel>(company?.wage ?? "fair");
  const [salary, setSalary] = useState<OwnSalary>(company?.salary ?? "modest");
  const [busy, setBusy] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  const plan = monthOf({ type, staff, wage, salary });
  const changed = company && (company.staff !== staff || company.wage !== wage || company.salary !== salary);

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
    act(() => runCompany({ action: "create", name: name.trim(), type, staff, wage, salary }), `${name.trim()} is open for business`);
  const save = () => act(() => runCompany({ action: "update", staff, wage, salary }), "Changes saved");
  const run = (months: number) =>
    act(async () => {
      if (changed) await runCompany({ action: "update", staff, wage, salary });
      return runCompany({ action: "run", months });
    }, months === 1 ? "Ran your company for a month" : `Ran your company for ${months} months`);

  const nameOk = /^[\p{L}\p{N} .,&'!-]{2,40}$/u.test(name.trim());

  return (
    <Modal onClose={onClose} labelledBy="company-title" bare>
      <div className="bg-gradient-to-br from-emerald-700 to-emerald-900 px-5 pb-4 pt-5 text-white">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-200">Your company</p>
            <h2 id="company-title" className="mt-1 truncate text-xl font-extrabold">
              {company ? company.name : "Start a company"}
            </h2>
            <p className="mt-1 text-xs text-emerald-100/90">
              {company
                ? `${COMPANY_TYPES[company.type].label} · open for ${company.months} months`
                : "Pay people from your fortune. How you treat them moves your Saint and Villain levels."}
            </p>
          </div>
          <CloseButton onClick={onClose} />
        </div>
      </div>

      <div className="max-h-[70vh] space-y-4 overflow-y-auto px-5 py-4">
        {company && (
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Spent so far">
              <Money usd={company.spentCents / 100} currency={cur} />
            </Stat>
            <Stat label="Saint points">{points(company.good)}</Stat>
            <Stat label="Villain points">{points(company.bad)}</Stat>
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
              {(COMPANY_TYPES[type].bad > 0 || COMPANY_TYPES[type].good > 0) && (
                <p className={`mt-1.5 text-[11px] ${COMPANY_TYPES[type].bad ? "text-rose-700 dark:text-rose-300" : "text-sky-700 dark:text-sky-300"}`}>
                  {COMPANY_TYPES[type].bad ? "This kind of company adds Villain points for every person on staff." : "This kind of company adds Saint points for every person on staff."}
                </p>
              )}
            </div>
          </>
        )}

        <StaffField value={staff} onChange={setStaff} />
        <Choice label="Staff pay" value={wage} onChange={setWage} options={(Object.keys(WAGES) as WageLevel[]).map((k) => ({ value: k, label: WAGES[k].label }))} />
        <Choice label="Your own salary" value={salary} onChange={setSalary} options={(Object.keys(OWN_SALARY) as OwnSalary[]).map((k) => ({ value: k, label: OWN_SALARY[k].label }))} />

        <div className="rounded-xl ring-1 ring-black/[0.07] dark:ring-white/10">
          <p className="border-b border-black/[0.06] px-3 py-2 text-xs font-semibold text-zinc-700 dark:border-white/10 dark:text-zinc-300">Each month</p>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 px-3 py-2.5 text-xs">
            <dt className="text-zinc-500">Pay and running costs</dt>
            <dd className="text-right font-semibold tabular-nums">
              <Money usd={plan.costCents / 100} currency={cur} />
            </dd>
            <dt className="text-zinc-500">Sales</dt>
            <dd className="text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              <Money usd={plan.revenueCents / 100} currency={cur} />
            </dd>
            <dt className="font-semibold text-zinc-800 dark:text-zinc-200">{plan.netCents >= 0 ? "Comes out of your fortune" : "Goes into your fortune"}</dt>
            <dd className="text-right font-bold tabular-nums">
              <Money usd={Math.abs(plan.netCents) / 100} currency={cur} />
            </dd>
            <dt className="text-sky-700 dark:text-sky-300">Saint points</dt>
            <dd className="text-right font-semibold tabular-nums text-sky-700 dark:text-sky-300">{`+${points(plan.good)}`}</dd>
            <dt className="text-rose-700 dark:text-rose-300">Villain points</dt>
            <dd className="text-right font-semibold tabular-nums text-rose-700 dark:text-rose-300">{`+${points(plan.bad)}`}</dd>
          </dl>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-black/[0.06] px-5 py-4 dark:border-white/10">
        {company ? (
          <>
            <button type="button" disabled={busy} onClick={() => run(1)} className="btn flex-1 bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50">
              Run 1 month
            </button>
            <button type="button" disabled={busy} onClick={() => run(GAME.company.maxMonthsPerRun)} className="btn flex-1 bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50">
              {`Run ${GAME.company.maxMonthsPerRun} months`}
            </button>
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
          <button type="button" disabled={busy || !nameOk} onClick={create} className="btn w-full bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50">
            <span>Start it for </span>
            <Money usd={GAME.company.setupUsd} currency={cur} />
          </button>
        )}
      </div>

      <AnimatePresence>
        {confirmClose && (
          <ConfirmDialog
            key="close"
            title="Close the company?"
            body="Everyone is let go and the company is gone. You keep the Saint and Villain points it earned, and the money it cost isn't refunded."
            confirmLabel="Close it"
            onCancel={() => setConfirmClose(false)}
            onConfirm={() => {
              setConfirmClose(false);
              act(() => runCompany({ action: "close" }), "Company closed").then(onClose);
            }}
          />
        )}
      </AnimatePresence>
    </Modal>
  );
}
