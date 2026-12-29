"use client";

import { useEffect } from "react";
import { api } from "./api";

const KEY = "bdm:visitor";
const EVERY_MS = 30_000;

/** Sends an anonymous "still here" ping every 30 seconds while the tab is visible. */
export function useHeartbeat(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    let id = localStorage.getItem(KEY);
    if (!id || !/^[0-9a-f-]{36}$/i.test(id)) {
      id = crypto.randomUUID();
      localStorage.setItem(KEY, id);
    }
    const visitorId = id;
    const beat = () => {
      if (document.visibilityState === "visible") api.heartbeat(visitorId).catch(() => undefined);
    };
    beat();
    const t = setInterval(beat, EVERY_MS);
    document.addEventListener("visibilitychange", beat);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", beat);
    };
  }, [enabled]);
}
