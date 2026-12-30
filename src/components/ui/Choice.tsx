"use client";

import { m } from "motion/react";
import { useId } from "react";

/** Three or so options in a row, picked like radio buttons, with a sliding highlight. */
export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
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
