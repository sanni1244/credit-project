"use client";

import { useEffect, useRef } from "react";
import { Toaster } from "sonner";

/** Things every page shares: the styled toaster and the custom cursor ring. */
export function AppChrome() {
  return (
    <>
      <Toaster
        position="bottom-center"
        closeButton
        visibleToasts={3}
        gap={10}
        offset={24}
        containerAriaLabel="Messages"
        toastOptions={{
          unstyled: true,
          duration: 4500,
          classNames: {
            toast:
              "bdm-toast group flex w-[min(92vw,380px)] items-start gap-3 rounded-2xl border border-white/10 bg-zinc-900/90 px-4 py-3 text-sm text-white shadow-2xl backdrop-blur-md dark:border-black/10 dark:bg-white/90 dark:text-zinc-900",
            title: "font-semibold leading-snug",
            description: "mt-0.5 text-white/75 dark:text-zinc-600",
            icon: "mt-0.5 shrink-0",
            success: "[&_[data-icon]]:text-emerald-400 dark:[&_[data-icon]]:text-emerald-600",
            error: "[&_[data-icon]]:text-amber-300 dark:[&_[data-icon]]:text-amber-600",
            info: "[&_[data-icon]]:text-sky-300 dark:[&_[data-icon]]:text-sky-600",
            actionButton: "ml-auto shrink-0 rounded-full bg-emerald-500 px-3 py-1 text-xs font-semibold text-white",
            closeButton:
              "!left-auto !right-1 !top-1 !translate-x-0 !translate-y-0 !border-0 !bg-transparent !text-current opacity-60 hover:opacity-100",
          },
        }}
      />
      <CursorRing />
    </>
  );
}

/** A soft ring that trails the pointer and grows over things you can press. Mouse only; off for reduced motion. */
function CursorRing() {
  const ring = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)");
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const el = ring.current;
    if (!el || !fine.matches || calm.matches) return;

    let x = -100,
      y = -100,
      rx = x,
      ry = y,
      frame = 0;
    const tick = () => {
      rx += (x - rx) * 0.22;
      ry += (y - ry) * 0.22;
      el.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%)`;
      frame = Math.abs(x - rx) + Math.abs(y - ry) > 0.2 ? requestAnimationFrame(tick) : 0;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x = e.clientX;
      y = e.clientY;
      el.dataset.on = "1";
      const t = e.target as Element | null;
      el.dataset.hover = t?.closest("button:not(:disabled), a, [role='option'], [role='button'], label, summary") ? "1" : "";
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const leave = () => (el.dataset.on = "");
    const down = () => (el.dataset.down = "1");
    const up = () => (el.dataset.down = "");
    document.documentElement.classList.add("bdm-cursor");
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    return () => {
      cancelAnimationFrame(frame);
      document.documentElement.classList.remove("bdm-cursor");
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
    };
  }, []);

  return <div ref={ring} aria-hidden className="bdm-ring" />;
}
