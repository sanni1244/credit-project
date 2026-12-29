export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`shimmer rounded-md bg-zinc-200 dark:bg-zinc-800 ${className}`} />;
}

export function Spinner({ className = "h-4 w-4", label }: { className?: string; label?: string }) {
  return (
    <span role={label ? "status" : undefined} className="inline-flex items-center">
      <svg aria-hidden viewBox="0 0 24 24" className={`motion-safe:animate-spin ${className}`} fill="none">
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
        <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}

export function ItemCardSkeleton() {
  return (
    <div className="flex h-[228px] flex-col justify-between rounded-2xl border border-black/10 bg-white p-3 dark:border-white/10 dark:bg-zinc-900">
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-9 rounded-xl" />
          <Skeleton className="h-2.5 w-20" />
        </div>
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-2/3" />
        <Skeleton className="mt-1 h-4 w-16 bg-emerald-100 dark:bg-emerald-950" />
      </div>
      <div className="flex items-center gap-2">
        <Skeleton className="h-8 flex-1 rounded-lg" />
        <Skeleton className="h-4 w-8" />
        <Skeleton className="h-8 flex-1 rounded-lg bg-emerald-100 dark:bg-emerald-950" />
      </div>
    </div>
  );
}

export function BalanceBarSkeleton() {
  return (
    <div className="sticky top-0 z-20 border-b border-white/10 bg-emerald-700 shadow-lg">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="h-2.5 w-20 rounded bg-white/30 motion-safe:animate-pulse" />
          <div className="h-7 w-72 max-w-full rounded bg-white/30 motion-safe:animate-pulse" />
        </div>
        <div className="flex gap-2">
          {[64, 110, 72, 76].map((w, i) => (
            <div key={i} className="h-7 rounded-full bg-white/25 motion-safe:animate-pulse" style={{ width: w }} />
          ))}
        </div>
      </div>
      <div className="h-1.5 bg-emerald-900/50" />
    </div>
  );
}

export function ShopSkeleton() {
  return (
    <div role="status" aria-label="Loading the shop">
      <BalanceBarSkeleton />
      <div className="mx-auto w-full max-w-6xl space-y-2 px-4 py-3">
        <div className="flex gap-2">
          <Skeleton className="h-9 flex-1 rounded-lg" />
          <Skeleton className="h-9 w-28 rounded-lg" />
          <Skeleton className="h-9 w-32 rounded-lg" />
        </div>
        <Skeleton className="h-4 w-56" />
        <div className="flex gap-2 overflow-hidden">
          {Array.from({ length: 9 }, (_, i) => (
            <Skeleton key={i} className="h-6 w-24 shrink-0 rounded-full" />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {Array.from({ length: 15 }, (_, i) => (
            <ItemCardSkeleton key={i} />
          ))}
        </div>
      </div>
      <span className="sr-only">Loading the shop…</span>
    </div>
  );
}

export function StatTilesSkeleton() {
  return (
    <div role="status" aria-label="Loading visitor numbers" className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="space-y-3 rounded-xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-zinc-900">
          <Skeleton className="h-2.5 w-24" />
          <Skeleton className="h-8 w-16" />
        </div>
      ))}
    </div>
  );
}
