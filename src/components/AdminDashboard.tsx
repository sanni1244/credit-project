"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, type VisitorStats } from "@/lib/api";
import { ItemEditor } from "./ItemEditor";
import { Spinner, StatTilesSkeleton } from "./Skeleton";

const tiles: [keyof VisitorStats, string][] = [
  ["now", "On the site now"],
  ["today", "Today"],
  ["week", "Last 7 days"],
  ["month", "Last 30 days"],
  ["allTime", "All time"],
  ["players", "Accounts"],
];

export function AdminDashboard() {
  const [stats, setStats] = useState<VisitorStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api
      .adminStats()
      .then((r) => {
        setStats(r.stats);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 15_000);
    return () => clearInterval(t);
  }, [load]);

  async function toggle() {
    if (!stats) return;
    setBusy(true);
    try {
      setStats((await api.adminSettings(!stats.countingEnabled)).stats);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Visitor dashboard</h1>
        <Link href="/" className="text-sm text-emerald-700 dark:text-emerald-400">
          Back to the game
        </Link>
      </div>
      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-rose-100 p-3 text-sm text-rose-900">
          {error === "Please log in." ? "Log in with an admin account to see this page." : error}
        </p>
      )}
      {!stats && !error && <StatTilesSkeleton />}
      {stats && (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {tiles.map(([key, label]) => (
              <div key={key} className="rounded-xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-zinc-900">
                <p className="text-xs uppercase tracking-wide text-zinc-500">{label}</p>
                <p className="mt-1 font-mono text-3xl font-bold tabular-nums">{Number(stats[key]).toLocaleString()}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 flex items-center justify-between rounded-xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-zinc-900">
            <div>
              <p className="font-semibold">Count visitors</p>
              <p className="text-sm text-zinc-500">Visitors get an anonymous id. No names, emails or IP addresses are stored.</p>
            </div>
            {busy && <Spinner className="mr-3 h-4 w-4 text-emerald-600" label="Saving" />}
            <button
              type="button"
              role="switch"
              aria-checked={stats.countingEnabled}
              disabled={busy}
              onClick={toggle}
              className={`h-7 w-12 shrink-0 rounded-full p-1 transition ${stats.countingEnabled ? "bg-emerald-600" : "bg-zinc-300"}`}
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white transition ${stats.countingEnabled ? "translate-x-5" : ""}`}
              />
            </button>
          </div>
          <p className="mt-3 text-xs text-zinc-500">Updates every 15 seconds. &ldquo;Now&rdquo; means seen in the last 75 seconds.</p>
          <ItemEditor />
        </>
      )}
    </div>
  );
}
