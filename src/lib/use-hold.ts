"use client";

import { useCallback, useEffect, useRef, type MouseEvent, type PointerEvent } from "react";

const FIRST_DELAY = 400;
const TICK_MS = 70;
const TICKS_PER_DOUBLE = 5;
const MAX_MULTIPLIER = 1_000_000;

/**
 * Press once to act once. Keep holding to repeat, with the amount doubling every few
 * repeats, until `fire` returns 0 (a limit was reached) or the button is released.
 */
export function useHold(fire: (multiplier: number) => number) {
  const fireRef = useRef(fire);
  useEffect(() => {
    fireRef.current = fire;
  }, [fire]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ticks = useRef(0);

  const stop = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const schedule = useCallback(
    (delay: number) => {
      const run = () => {
        ticks.current++;
        const mult = Math.min(MAX_MULTIPLIER, 2 ** Math.floor(ticks.current / TICKS_PER_DOUBLE));
        if (fireRef.current(mult) <= 0) return stop();
        timer.current = setTimeout(run, TICK_MS);
      };
      timer.current = setTimeout(run, delay);
    },
    [stop],
  );

  useEffect(() => stop, [stop]);

  return {
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0) return;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* some browsers refuse capture; holding still works */
      }
      stop();
      ticks.current = 0;
      if (fireRef.current(1) > 0) schedule(FIRST_DELAY);
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onLostPointerCapture: stop,
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
    // Keyboard presses arrive as clicks with no pointer; pointer clicks were already handled.
    onClick: (e: MouseEvent) => {
      if (e.detail === 0) fireRef.current(1);
    },
  };
}
