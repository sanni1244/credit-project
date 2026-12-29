import type { ReactNode } from "react";

/** A small styled tooltip shown on hover and keyboard focus (in place of the browser's own title bubble). */
export function Tooltip({ text, children, className = "" }: { text?: string | null; children: ReactNode; className?: string }) {
  if (!text) return <span className={className}>{children}</span>;
  return (
    <span className={`group/tt relative ${className}`}>
      {children}
      <span
        role="tooltip"
        aria-hidden
        className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 w-max max-w-56 -translate-x-1/2 translate-y-1 rounded-lg bg-zinc-900/95 px-2.5 py-1.5 text-center text-xs font-medium leading-snug text-white opacity-0 shadow-lg backdrop-blur transition duration-150 group-hover/tt:translate-y-0 group-hover/tt:opacity-100 group-focus-within/tt:translate-y-0 group-focus-within/tt:opacity-100 dark:bg-white/95 dark:text-zinc-900"
      >
        {text}
      </span>
    </span>
  );
}
