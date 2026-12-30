"use client";

import { toast } from "sonner";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, type VisitorStats } from "@/lib/api";
import dynamic from "next/dynamic";
import { m } from "motion/react";
import { AnimatedNumber } from "./Motion";
import { Skeleton, Spinner, StatTilesSkeleton } from "./Skeleton";
import { Activity, ArrowLeft, CalendarDays, CalendarRange, Clock, Infinity as InfinityIcon, Lock, UserRound, type LucideIcon } from "lucide-react";

const ItemEditor = dynamic(() => import("./ItemEditor").then((mod) => mod.ItemEditor), {
  ssr: false,
  loading: () => <Skeleton className="mt-10 h-64 w-full rounded-xl" />,
});

const tiles: [keyof VisitorStats, string, LucideIcon][] = [
  ["now", "On the site now", Activity],
  ["today", "Today", Clock],
  ["week", "Last 7 days", CalendarDays],
  ["month", "Last 30 days", CalendarRange],
  ["allTime", "All time", InfinityIcon],
  ["players", "Accounts", UserRound],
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
      toast.success("Visitor counting updated");
    } catch (e) {
      toast.error("Couldn't change visitor counting", { description: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="relative overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-700 px-4 pb-16 pt-6 text-white">
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-amber-300/15 blur-3xl" />
        <div className="relative mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="" width={40} height={40} className="h-10 w-10 rounded-xl ring-1 ring-white/20" />
            <div>
              <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">Admin dashboard</h1>
              <p className="flex items-center gap-1.5 text-xs text-emerald-100">
                <span aria-hidden className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-60 motion-reduce:animate-none" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-300" />
                </span>
                Live, updates every 15 seconds
              </p>
            </div>
          </div>
          <Link href="/" className="flex h-9 items-center gap-1.5 rounded-full bg-white/10 px-4 text-xs font-semibold ring-1 ring-white/15 hover:bg-white/20">
            <ArrowLeft aria-hidden className="h-4 w-4" />
            Back to the game
          </Link>
        </div>
      </div>

      <div className="relative mx-auto -mt-10 max-w-5xl px-4 pb-16">
        {error && (
          <div role="alert" className="mx-auto max-w-md rounded-3xl bg-white p-8 text-center shadow-xl ring-1 ring-black/5 dark:bg-zinc-900 dark:ring-white/10">
            <span aria-hidden className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-zinc-100 text-zinc-500 dark:bg-white/10">
              <Lock className="h-5 w-5" />
            </span>
            <h2 className="mt-4 text-lg font-bold">Admins only</h2>
            <p className="mt-1 text-sm text-zinc-500">
              {error === "Please log in." || error.includes("not_admin") || error.includes("Something")
                ? "Log in with an admin account to see this page."
                : error}
            </p>
            <Link href="/" className="btn mt-5 bg-emerald-600 text-white hover:bg-emerald-500">
              Back to the game
            </Link>
          </div>
        )}
        {!stats && !error && <StatTilesSkeleton />}
        {stats && (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {tiles.map(([key, label, Icon], idx) => (
                <m.div
                  key={key}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05, duration: 0.3 }}
                  className={`rounded-2xl p-4 shadow-[0_10px_30px_-18px_rgb(0_0_0/0.35)] ring-1 ${
                    key === "now"
                      ? "bg-gradient-to-br from-amber-300 to-yellow-200 text-amber-950 ring-amber-400/40"
                      : "bg-white ring-black/5 dark:bg-zinc-900 dark:ring-white/10"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <p className={`text-[11px] font-semibold uppercase tracking-wide ${key === "now" ? "text-amber-900/80" : "text-zinc-500"}`}>{label}</p>
                    <Icon aria-hidden className={`h-4 w-4 ${key === "now" ? "text-amber-800" : "text-emerald-600"}`} />
                  </div>
                  <p className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums">
                    <AnimatedNumber value={Number(stats[key])} format={(n) => Math.round(n).toLocaleString()} />
                  </p>
                </m.div>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between gap-4 rounded-2xl bg-white p-4 shadow-[0_10px_30px_-18px_rgb(0_0_0/0.35)] ring-1 ring-black/5 dark:bg-zinc-900 dark:ring-white/10">
              <div>
                <p id="count-label" className="font-semibold">Count visitors</p>
                <p className="text-sm text-zinc-500">Visitors get an anonymous id. No names, emails or IP addresses are stored. &ldquo;Now&rdquo; means seen in the last 75 seconds.</p>
              </div>
              <div className="flex items-center gap-2">
                {busy && <Spinner className="h-4 w-4 text-emerald-600" label="Saving" />}
                <button
                  type="button"
                  role="switch"
                  aria-checked={stats.countingEnabled}
                  aria-labelledby="count-label"
                  disabled={busy}
                  onClick={toggle}
                  className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${stats.countingEnabled ? "bg-emerald-600" : "bg-zinc-300 dark:bg-zinc-600"}`}
                >
                  <m.span
                    aria-hidden
                    className="absolute top-1 h-5 w-5 rounded-full bg-white shadow"
                    animate={{ left: stats.countingEnabled ? 24 : 4 }}
                    transition={{ type: "spring", stiffness: 600, damping: 35 }}
                  />
                </button>
              </div>
            </div>
            <ItemEditor />
          </>
        )}
      </div>
    </div>
  );
}
