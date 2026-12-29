"use client";

import { AnimatePresence, m } from "motion/react";
import { useEffect } from "react";

/** A quiet message that slides up from the bottom and leaves on its own. */
export function Toast({ message, onDone }: { message: string | null; onDone: () => void }) {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onDone, 4000);
    return () => clearTimeout(t);
  }, [message, onDone]);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
      <AnimatePresence>
        {message && (
          <m.div
            role="status"
            key={message}
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className="pointer-events-auto max-w-md rounded-full bg-zinc-900/90 px-4 py-2 text-sm text-white shadow-xl backdrop-blur dark:bg-white/90 dark:text-zinc-900"
          >
            {message}
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
