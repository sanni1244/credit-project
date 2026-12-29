"use client";

import { m, useSpring, useTransform } from "motion/react";
import { useEffect, type ReactNode } from "react";

export const spring = { type: "spring", stiffness: 420, damping: 34, mass: 0.8 } as const;

/** Frosted backdrop plus a panel that scales in from the centre (or slides from the right for drawers). */
export function Modal({
  onClose,
  children,
  labelledBy,
  side = "center",
}: {
  onClose: () => void;
  children: ReactNode;
  labelledBy: string;
  side?: "center" | "right";
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <m.div
      className={`fixed inset-0 z-40 flex bg-black/30 backdrop-blur-sm ${side === "right" ? "justify-end" : "items-center justify-center p-4"}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={onClose}
    >
      <m.div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        onClick={(e) => e.stopPropagation()}
        initial={side === "right" ? { x: "100%" } : { opacity: 0, scale: 0.94, y: 12 }}
        animate={side === "right" ? { x: 0 } : { opacity: 1, scale: 1, y: 0 }}
        exit={side === "right" ? { x: "100%" } : { opacity: 0, scale: 0.96, y: 8 }}
        transition={spring}
        className={
          side === "right"
            ? "flex h-full w-full max-w-sm flex-col bg-white shadow-2xl dark:bg-zinc-900"
            : "w-full max-w-sm rounded-2xl bg-white/95 p-6 shadow-2xl ring-1 ring-black/5 backdrop-blur dark:bg-zinc-900/95 dark:ring-white/10"
        }
      >
        {children}
      </m.div>
    </m.div>
  );
}

/** A number that glides to its new value instead of jumping. */
export function AnimatedNumber({ value, format }: { value: number; format: (n: number) => string }) {
  const sv = useSpring(value, { stiffness: 120, damping: 24, mass: 0.6 });
  useEffect(() => {
    sv.set(value);
  }, [sv, value]);
  const text = useTransform(sv, (v) => format(v));
  return <m.span className="tabular-nums">{text}</m.span>;
}
