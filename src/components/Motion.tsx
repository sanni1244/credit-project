"use client";

import { m, useSpring, useTransform } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

export const spring = { type: "spring", stiffness: 420, damping: 34, mass: 0.8 } as const;

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Frosted backdrop plus a panel that scales in from the centre (or slides from the right for drawers).
 * Keyboard focus moves into the dialog, stays inside it, and goes back where it was on close.
 */
export function Modal({
  onClose,
  children,
  labelledBy,
  describedBy,
  role = "dialog",
  side = "center",
  bare = false,
}: {
  onClose: () => void;
  children: ReactNode;
  labelledBy: string;
  describedBy?: string;
  role?: "dialog" | "alertdialog";
  side?: "center" | "right";
  /** No padding, so a header band can run edge to edge. */
  bare?: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const el = panel.current;
    const first = el?.querySelector<HTMLElement>("[data-autofocus]") ?? el?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? el)?.focus({ preventScroll: true });
    // Lock the page behind the dialog so only the dialog scrolls (one scrollbar, no layout jump).
    const root = document.documentElement;
    const prev = root.dataset.locked;
    root.dataset.locked = "1";

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        closeRef.current();
        return;
      }
      if (e.key !== "Tab" || !el) return;
      e.stopPropagation();
      const items = Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((n) => n.offsetParent !== null);
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const a = items[0];
      const z = items[items.length - 1];
      if (e.shiftKey && document.activeElement === a) {
        e.preventDefault();
        z.focus();
      } else if (!e.shiftKey && document.activeElement === z) {
        e.preventDefault();
        a.focus();
      }
    };
    el?.addEventListener("keydown", onKey);
    return () => {
      el?.removeEventListener("keydown", onKey);
      if (prev) root.dataset.locked = prev;
      else delete root.dataset.locked;
      if (before && document.contains(before)) before.focus({ preventScroll: true });
    };
  }, []);

  // Rendered into <body> through a portal, so a dialog opened from inside another dialog (or any
  // transformed or scrolling box) still covers the whole screen, centred, with its own backdrop.
  if (typeof document === "undefined") return null;
  return createPortal(
    <m.div
      className={`fixed inset-0 z-40 flex bg-black/30 backdrop-blur-sm ${side === "right" ? "justify-end" : "items-center justify-center p-4"}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={onClose}
    >
      <m.div
        ref={panel}
        role={role}
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        initial={side === "right" ? { x: "105%" } : { opacity: 0, scale: 0.94, y: 12 }}
        animate={side === "right" ? { x: 0 } : { opacity: 1, scale: 1, y: 0 }}
        exit={side === "right" ? { x: "105%" } : { opacity: 0, scale: 0.96, y: 8 }}
        transition={spring}
        className={
          side === "right"
            ? "m-2 flex h-[calc(100%-1rem)] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-white shadow-2xl outline-none ring-1 ring-black/5 sm:m-3 sm:h-[calc(100%-1.5rem)] dark:bg-zinc-900 dark:ring-white/10"
            : `w-full max-w-sm rounded-3xl bg-white/95 shadow-2xl outline-none ring-1 ring-black/5 backdrop-blur dark:bg-zinc-900/95 dark:ring-white/10 ${
                bare ? "max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain" : "p-6"
              }`
        }
      >
        {children}
      </m.div>
    </m.div>,
    document.body,
  );
}

/** A round close button with an icon, labelled for screen readers. */
export function CloseButton({ onClick, label = "Close" }: { onClick: () => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="grid h-8 w-8 place-items-center rounded-full text-zinc-500 transition-colors hover:bg-black/5 hover:text-zinc-900 dark:hover:bg-white/10 dark:hover:text-white"
    >
      <svg aria-hidden viewBox="0 0 20 20" className="h-4 w-4">
        <path d="M5 5l10 10M15 5 5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </button>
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
