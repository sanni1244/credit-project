"use client";

import type { InputHTMLAttributes, ReactNode } from "react";

/** A styled checkbox. The real checkbox stays in the page (visually hidden) for keyboards and screen readers. */
export function Checkbox({ children, className = "", ...props }: InputHTMLAttributes<HTMLInputElement> & { children: ReactNode }) {
  return (
    <label className={`inline-flex select-none items-center gap-2 text-sm ${className}`}>
      <input type="checkbox" className="peer sr-only" {...props} />
      <span
        aria-hidden
        className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-md border border-black/20 bg-white peer-aria-[invalid=true]:border-amber-500 peer-aria-[invalid=true]:ring-2 peer-aria-[invalid=true]:ring-amber-400/40 transition-colors peer-checked:border-emerald-600 peer-checked:bg-emerald-600 peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-500 peer-focus-visible:ring-offset-2 dark:border-white/25 dark:bg-zinc-900 [&>svg]:opacity-0 peer-checked:[&>svg]:opacity-100"
      >
        <svg viewBox="0 0 20 20" className="h-3 w-3 text-white transition-opacity">
          <path d="m4.5 10.5 3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      {children}
    </label>
  );
}
