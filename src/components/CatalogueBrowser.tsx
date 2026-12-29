"use client";

import { Checkbox } from "./ui/Checkbox";
import { Select } from "./ui/Select";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { AnimatePresence, m } from "motion/react";
import { GAME } from "@/config/game";
import { money } from "@/lib/format";
import { itemStore, useCategories, useItemPages, useItemStoreVersion, type ItemFilters } from "@/lib/catalogue";
import type { Item, ItemSort } from "@/lib/catalogue-types";
import { useGame, type BlockReason } from "@/lib/game";
import { ItemCard } from "./ItemCard";
import { ItemCardSkeleton, Skeleton, Spinner } from "./Skeleton";

const PRICE_BANDS = [
  { id: "all", label: "Any price", min: undefined, max: undefined },
  { id: "k", label: "Under $1K", min: undefined, max: 1e3 },
  { id: "m", label: "$1K to $1M", min: 1e3, max: 1e6 },
  { id: "b", label: "$1M to $1B", min: 1e6, max: 1e9 },
  { id: "t", label: "Over $1B", min: 1e9, max: undefined },
] as const;

const ROW_HEIGHT = 176;
const GAP = 12;

function useListLayout(el: HTMLDivElement | null) {
  const [layout, setLayout] = useState({ cols: 2, offsetTop: 0 });
  useEffect(() => {
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const w = entry.contentRect.width;
      const cols = w >= 1024 ? 5 : w >= 800 ? 4 : w >= 560 ? 3 : 2;
      const offsetTop = el.getBoundingClientRect().top + window.scrollY;
      setLayout((l) => (l.cols === cols && l.offsetTop === offsetTop ? l : { cols, offsetTop }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return layout;
}

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Rounds a balance down to two significant figures, so "I can afford it" reuses cached pages. */
function roundDown(n: number) {
  if (n <= 0) return 0;
  const mag = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1);
  return Math.floor(n / mag) * mag;
}

export function CatalogueBrowser({ onBlocked }: { onBlocked: (r: string) => void }) {
  const game = useGame();
  const { state, balance, spent, limitFor, buy, sell } = game;
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | undefined>();
  const [band, setBand] = useState<(typeof PRICE_BANDS)[number]["id"]>("all");
  const [sort, setSort] = useState<ItemSort>("price-asc");
  const [ownedOnly, setOwnedOnly] = useState(false);
  const [affordableOnly, setAffordableOnly] = useState(false);
  const q = useDebounced(query.trim().toLowerCase(), 300);

  const categories = useCategories();
  const priceBand = PRICE_BANDS.find((b) => b.id === band)!;
  const affordMax = affordableOnly ? roundDown(balance) : undefined;
  const filters: ItemFilters = {
    q: q || undefined,
    category,
    sort,
    min: priceBand.min,
    max: priceBand.max !== undefined && affordMax !== undefined ? Math.min(priceBand.max, affordMax) : (priceBand.max ?? affordMax),
  };
  const pages = useItemPages(filters, !ownedOnly);

  // "Things I own" is filtered in the browser from the player's own items.
  const storeVersion = useItemStoreVersion();
  const ownedItems = useMemo(() => {
    if (!ownedOnly) return [];
    const words = q.split(/\s+/).filter(Boolean);
    const out: Item[] = [];
    for (const id of Object.keys(state.owned)) {
      const it = itemStore.get(Number(id));
      if (!it) continue;
      const text = `${it.n} ${it.category}`.toLowerCase();
      if (category && it.category !== category) continue;
      if (filters.min !== undefined && it.p < filters.min) continue;
      if (filters.max !== undefined && it.p > filters.max) continue;
      if (!words.every((w) => text.includes(w))) continue;
      out.push(it);
    }
    out.sort((a, b) => (sort === "name" ? a.n.localeCompare(b.n) : sort === "price-asc" ? a.p - b.p : b.p - a.p));
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownedOnly, state.owned, storeVersion, q, category, filters.min, filters.max, sort]);

  const listed = useMemo(
    () => (ownedOnly ? ownedItems : (pages.data?.pages.flatMap((p) => p.items) ?? [])),
    [ownedOnly, ownedItems, pages.data],
  );
  const total = ownedOnly ? ownedItems.length : (pages.data?.pages[0]?.total ?? null);
  const firstLoad = !ownedOnly && pages.isPending;

  const [listEl, setListEl] = useState<HTMLDivElement | null>(null);
  const { cols, offsetTop } = useListLayout(listEl);
  const rows = Math.ceil(listed.length / cols);
  const virtualizer = useWindowVirtualizer({
    count: rows,
    estimateSize: () => ROW_HEIGHT + GAP,
    overscan: 4,
    scrollMargin: offsetTop,
  });
  const virtualRows = virtualizer.getVirtualItems();
  const lastRow = virtualRows[virtualRows.length - 1]?.index ?? 0;

  // Load the next page when the player scrolls near the end of what's loaded.
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = pages;
  useEffect(() => {
    if (!ownedOnly && hasNextPage && !isFetchingNextPage && lastRow >= rows - 3) fetchNextPage();
  }, [ownedOnly, hasNextPage, isFetchingNextPage, lastRow, rows, fetchNextPage]);

  const onBuy = useCallback(
    (item: Item, qty: number) => {
      const res = buy(item, qty);
      if (res.qty === 0 && (res.reason === "signup-gate" || res.reason === "signup")) onBlocked("signup");
      return res.qty;
    },
    [buy, onBlocked],
  );
  const onSell = useCallback((item: Item, qty: number) => sell(item, qty), [sell]);
  const onLocked = useCallback(
    (reason: BlockReason) => {
      if (reason === "signup" || reason === "signup-gate") onBlocked("signup");
    },
    [onBlocked],
  );
  const guestShare = state.signedUp ? 0 : spent / GAME.signupGateUsd;

  return (
    <section className="mx-auto w-full max-w-6xl px-4 pb-24">
      <div className="sticky top-[76px] z-10 -mx-4 space-y-2 bg-zinc-50/95 px-4 py-3 backdrop-blur dark:bg-zinc-950/95">
        <div className="flex flex-wrap gap-2">
          <label className="relative min-w-48 flex-1">
            <span className="sr-only">Search items</span>
            <svg aria-hidden viewBox="0 0 20 20" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400">
              <circle cx="9" cy="9" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <path d="m13.2 13.2 3.3 3.3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              role="searchbox"
              enterKeyHint="search"
              autoComplete="off"
              spellCheck={false}
              value={query}
              maxLength={60}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search thousands of items"
              className="field pl-9 pr-9"
            />
            {(query.trim().toLowerCase() !== q || (pages.isFetching && !isFetchingNextPage)) && (
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400">
                <Spinner className="h-4 w-4" label="Searching" />
              </span>
            )}
          </label>
          <Select
            label="Price range"
            value={band}
            onChange={setBand}
            options={PRICE_BANDS.map((b) => ({ value: b.id, label: b.label }))}
            className="min-w-36"
          />
          <Select<ItemSort>
            label="Sort"
            value={sort}
            onChange={setSort}
            options={[
              { value: "price-asc", label: "Cheapest first" },
              { value: "price-desc", label: "Priciest first" },
              { value: "name", label: "A to Z" },
            ]}
            className="min-w-36"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <Checkbox checked={affordableOnly} onChange={(e) => setAffordableOnly(e.target.checked)}>
            I can afford it
          </Checkbox>
          <Checkbox checked={ownedOnly} onChange={(e) => setOwnedOnly(e.target.checked)}>
            Things I own
          </Checkbox>
          <span className="ml-auto text-zinc-500">
            {firstLoad ? <Skeleton className="h-4 w-20" /> : total !== null ? `${total.toLocaleString()} items` : `${listed.length.toLocaleString()}+ items`}
          </span>
        </div>
        <nav aria-label="Categories" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          <CategoryChip active={!category} onClick={() => setCategory(undefined)} label="All" />
          {categories.isPending
            ? Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-6 w-24 shrink-0 rounded-full" />)
            : categories.data?.map(({ name, count }) => (
                <CategoryChip key={name} active={category === name} onClick={() => setCategory(name)} label={`${name} ${count}`} />
              ))}
        </nav>
        <AnimatePresence initial={false}>
          {guestShare >= 0.5 && (
            <m.div
              key="guest"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="flex items-center gap-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900 ring-1 ring-emerald-600/15 dark:bg-emerald-950/60 dark:text-emerald-100">
                <div className="min-w-0 flex-1">
                  <p className="truncate">
                    {guestShare >= 1
                      ? `You've used your ${money(GAME.signupGateUsd, state.currency)} guest limit.`
                      : `${money(Math.max(0, GAME.signupGateUsd - spent), state.currency)} left before sign-up.`}
                  </p>
                  <div className="mt-1 h-1 overflow-hidden rounded-full bg-emerald-600/15">
                    <m.div className="h-full rounded-full bg-emerald-600" animate={{ width: `${Math.min(100, guestShare * 100)}%` }} />
                  </div>
                </div>
                <button type="button" onClick={() => onBlocked("signup")} className="shrink-0 rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white">
                  Sign up
                </button>
              </div>
            </m.div>
          )}
        </AnimatePresence>
      </div>

      {firstLoad ? (
        <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5" aria-label="Loading items">
          {Array.from({ length: 15 }, (_, i) => (
            <ItemCardSkeleton key={i} />
          ))}
        </div>
      ) : (
        <div
          ref={setListEl}
          className={`relative mt-2 transition-[opacity,filter] duration-300 ${pages.isPlaceholderData ? "opacity-60 blur-[1px]" : ""}`}
          style={{ height: virtualizer.getTotalSize() }}
        >
          {virtualRows.map((row) => (
            <div
              key={row.key}
              className="absolute left-0 right-0 grid"
              style={{
                top: row.start - virtualizer.options.scrollMargin,
                height: ROW_HEIGHT,
                gap: GAP,
                gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
              }}
            >
              {listed.slice(row.index * cols, row.index * cols + cols).map((item) => {
                const lim = limitFor(item, state.step);
                return (
                  <ItemCard
                    key={item.i}
                    item={item}
                    owned={state.owned[item.i] ?? 0}
                    currency={state.currency}
                    canBuy={lim.qty}
                    reason={lim.reason}
                    step={state.step}
                    onBuy={onBuy}
                    onSell={onSell}
                    onLocked={onLocked}
                  />
                );
              })}
            </div>
          ))}
        </div>
      )}
      {isFetchingNextPage && (
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {Array.from({ length: cols }, (_, i) => (
            <ItemCardSkeleton key={i} />
          ))}
        </div>
      )}
      {pages.isError && !ownedOnly && (
        <p className="py-8 text-center text-zinc-500">
          The shop didn&apos;t load this time.{" "}
          <button type="button" className="underline" onClick={() => pages.refetch()}>
            Try again
          </button>
        </p>
      )}
      {!firstLoad && listed.length === 0 && !pages.isError && (
        <p className="py-16 text-center text-zinc-500">Nothing matches. Try another word.</p>
      )}
    </section>
  );
}

function CategoryChip({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`relative shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs transition-colors ${
        active
          ? "border-transparent text-white"
          : "border-black/15 bg-white hover:border-emerald-600 dark:border-white/15 dark:bg-zinc-900"
      }`}
    >
      {active && <m.span layoutId="category-pill" className="absolute inset-0 rounded-full bg-emerald-600" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
      <span className="relative">{label}</span>
    </button>
  );
}
