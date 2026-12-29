"use client";

import { Select } from "./ui/Select";
import { CategoryIcon } from "./CategoryIcon";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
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

const ROW_HEIGHT = 228;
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
  const searchRef = useRef<HTMLInputElement>(null);
  const catRef = useRef<HTMLElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  const measureEdges = useCallback(() => {
    const el = catRef.current;
    if (!el) return;
    const left = el.scrollLeft > 4;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setEdges((e) => (e.left === left && e.right === right ? e : { left, right }));
  }, []);
  const scrollCats = (dir: number) => catRef.current?.scrollBy({ left: dir * catRef.current.clientWidth * 0.7, behavior: "smooth" });
  const anyFilter = !!query || !!category || band !== "all" || sort !== "price-asc" || ownedOnly || affordableOnly;
  const clearAll = () => {
    setQuery("");
    setCategory(undefined);
    setBand("all");
    setSort("price-asc");
    setOwnedOnly(false);
    setAffordableOnly(false);
  };

  // "/" jumps to the search box, like most shops.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !t.closest("input, textarea, [contenteditable], [role=dialog], [role=alertdialog]")) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const categories = useCategories(state.adultAllowed);
  const priceBand = PRICE_BANDS.find((b) => b.id === band)!;
  const affordMax = affordableOnly ? roundDown(balance) : undefined;
  const filters: ItemFilters = {
    q: q || undefined,
    category,
    sort,
    min: priceBand.min,
    max: priceBand.max !== undefined && affordMax !== undefined ? Math.min(priceBand.max, affordMax) : (priceBand.max ?? affordMax),
  };
  const pages = useItemPages(filters, !ownedOnly, state.adultAllowed);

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
  const searching = query.trim().toLowerCase() !== q || (pages.isFetching && !pages.isFetchingNextPage);

  useEffect(() => {
    measureEdges();
    const el = catRef.current;
    if (!el) return;
    const ro = new ResizeObserver(measureEdges);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measureEdges, categories.data]);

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
      <div className="sticky top-[var(--bar-h,96px)] z-10 -mx-4 bg-gradient-to-b from-zinc-50 from-70% to-zinc-50/0 px-4 pb-4 pt-3 dark:from-zinc-950 dark:to-zinc-950/0">
        <div
          role="search"
          aria-label="Find items"
          className="rounded-3xl border border-black/5 bg-white/80 p-2 shadow-[0_8px_30px_-12px_rgb(0_0_0/0.18)] backdrop-blur-xl dark:border-white/10 dark:bg-zinc-900/80"
        >
          {/* Search plus sort and price, in one bar */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="group relative flex min-w-0 flex-1 items-center rounded-2xl bg-zinc-100/80 transition-colors focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-500/40 dark:bg-white/5 dark:focus-within:bg-zinc-900">
              <svg aria-hidden viewBox="0 0 20 20" className="pointer-events-none ml-4 h-[18px] w-[18px] shrink-0 text-zinc-400 transition-colors group-focus-within:text-emerald-600">
                <circle cx="9" cy="9" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
                <path d="m13.2 13.2 3.3 3.3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              <label htmlFor="shop-search" className="sr-only">
                Search items
              </label>
              <input
                id="shop-search"
                ref={searchRef}
                type="search"
                enterKeyHint="search"
                autoComplete="off"
                spellCheck={false}
                value={query}
                maxLength={60}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Escape" && query && (e.stopPropagation(), setQuery(""))}
                placeholder="Search 5,000 things to buy"
                className="h-12 min-w-0 flex-1 bg-transparent px-3 text-[15px] outline-none placeholder:text-zinc-400 focus-visible:outline-none"
              />
              <div className="mr-2 flex shrink-0 items-center gap-1">
                {searching && <Spinner className="h-4 w-4 text-emerald-600" label="Searching" />}
                <AnimatePresence initial={false}>
                  {query ? (
                    <m.button
                      key="clear"
                      type="button"
                      onClick={() => {
                        setQuery("");
                        searchRef.current?.focus();
                      }}
                      aria-label="Clear search"
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      className="grid h-8 w-8 place-items-center rounded-full text-zinc-500 hover:bg-black/5 hover:text-zinc-900 dark:hover:bg-white/10 dark:hover:text-white"
                    >
                      <svg aria-hidden viewBox="0 0 20 20" className="h-3.5 w-3.5">
                        <path d="M5 5l10 10M15 5 5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                      </svg>
                    </m.button>
                  ) : (
                    <m.kbd
                      key="kbd"
                      aria-hidden
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="hidden rounded-md border border-black/10 bg-white px-1.5 py-0.5 font-sans text-[11px] text-zinc-500 sm:block dark:border-white/10 dark:bg-zinc-800"
                    >
                      /
                    </m.kbd>
                  )}
                </AnimatePresence>
              </div>
            </div>
            <div className="flex gap-2">
              <Select
                label="Price range"
                value={band}
                onChange={setBand}
                options={PRICE_BANDS.map((b) => ({ value: b.id, label: b.label }))}
                className="flex-1 sm:w-40 sm:flex-none [&_.field]:h-12 [&_.field]:rounded-2xl [&_.field]:border-transparent [&_.field]:bg-zinc-100/80 [&_.field]:shadow-none dark:[&_.field]:bg-white/5"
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
                className="flex-1 sm:w-40 sm:flex-none [&_.field]:h-12 [&_.field]:rounded-2xl [&_.field]:border-transparent [&_.field]:bg-zinc-100/80 [&_.field]:shadow-none dark:[&_.field]:bg-white/5"
              />
            </div>
          </div>

          {/* Quick toggles and result count */}
          <div className="mt-2 flex flex-wrap items-center gap-2 px-1">
            <Toggle on={affordableOnly} onChange={setAffordableOnly}>
              I can afford it
            </Toggle>
            <Toggle on={ownedOnly} onChange={setOwnedOnly}>
              Things I own
            </Toggle>
            <AnimatePresence initial={false}>
              {anyFilter && (
                <m.button
                  key="reset"
                  type="button"
                  onClick={clearAll}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -6 }}
                  className="rounded-full px-2.5 py-1 text-xs font-medium text-zinc-500 underline-offset-4 hover:text-zinc-900 hover:underline dark:hover:text-white"
                >
                  Clear all
                </m.button>
              )}
            </AnimatePresence>
            <span className="ml-auto text-xs text-zinc-500" aria-live="polite">
              {firstLoad ? (
                <Skeleton className="h-4 w-16" />
              ) : (
                <>
                  <span className="font-semibold tabular-nums text-zinc-800 dark:text-zinc-100">
                    {total !== null ? total.toLocaleString() : `${listed.length.toLocaleString()}+`}
                  </span>{" "}
                  {total === 1 ? "item" : "items"}
                </>
              )}
            </span>
          </div>

          {/* Categories: a scroller with fading edges and arrow buttons */}
          <div className="relative mt-2">
            <AnimatePresence>
              {edges.left && (
                <m.button
                  key="l"
                  type="button"
                  aria-label="Scroll categories left"
                  onClick={() => scrollCats(-1)}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute left-0 top-1/2 z-10 hidden h-8 w-8 -translate-y-1/2 place-items-center rounded-full bg-white text-zinc-600 shadow-md ring-1 ring-black/5 hover:text-emerald-700 sm:grid dark:bg-zinc-800 dark:text-zinc-300 dark:ring-white/10"
                >
                  <svg aria-hidden viewBox="0 0 20 20" className="h-4 w-4"><path d="M12.5 5 7.5 10l5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </m.button>
              )}
              {edges.right && (
                <m.button
                  key="r"
                  type="button"
                  aria-label="Scroll categories right"
                  onClick={() => scrollCats(1)}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute right-0 top-1/2 z-10 hidden h-8 w-8 -translate-y-1/2 place-items-center rounded-full bg-white text-zinc-600 shadow-md ring-1 ring-black/5 hover:text-emerald-700 sm:grid dark:bg-zinc-800 dark:text-zinc-300 dark:ring-white/10"
                >
                  <svg aria-hidden viewBox="0 0 20 20" className="h-4 w-4"><path d="m7.5 5 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </m.button>
              )}
            </AnimatePresence>
            <nav
              ref={catRef}
              onScroll={measureEdges}
              aria-label="Categories"
              className="no-scrollbar flex gap-1.5 overflow-x-auto scroll-smooth px-1 py-1"
              style={{
                maskImage: `linear-gradient(to right, ${edges.left ? "transparent" : "#000"} 0, #000 48px, #000 calc(100% - 48px), ${edges.right ? "transparent" : "#000"} 100%)`,
              }}
            >
              <CategoryChip active={!category} onClick={() => setCategory(undefined)} label="All" />
              {categories.isPending
                ? Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-8 w-28 shrink-0 rounded-full" />)
                : categories.data?.map(({ name, count }) => (
                    <CategoryChip key={name} active={category === name} onClick={() => setCategory(name)} label={name} count={count} />
                  ))}
            </nav>
          </div>
        </div>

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

function CategoryChip({ active, onClick, label, count }: { active: boolean; onClick: () => void; label: string; count?: number }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`relative flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-xs font-medium transition-colors ${
        active ? "text-white" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/5 dark:hover:text-white"
      }`}
    >
      {active && (
        <m.span
          layoutId="category-pill"
          className="absolute inset-0 rounded-full bg-gradient-to-b from-emerald-500 to-emerald-700 shadow-[0_4px_12px_-4px_rgb(4_120_87/0.6)]"
          transition={{ type: "spring", stiffness: 500, damping: 38 }}
        />
      )}
      {count !== undefined && (
        <span className="relative">
          <CategoryIcon name={label} plain />
        </span>
      )}
      <span className="relative">{label}</span>
      {count !== undefined && (
        <span
          className={`relative rounded-full px-1.5 py-px text-[10px] tabular-nums ${
            active ? "bg-white/20 text-white" : "bg-zinc-100 text-zinc-500 dark:bg-white/10 dark:text-zinc-400"
          }`}
        >
          {count.toLocaleString()}
        </span>
      )}
    </button>
  );
}

function Toggle({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={`flex h-8 items-center gap-2 rounded-full pl-1.5 pr-3 text-xs font-medium ring-1 transition-colors ${
        on
          ? "bg-emerald-50 text-emerald-800 ring-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200"
          : "text-zinc-600 ring-black/10 hover:ring-emerald-500/40 dark:text-zinc-300 dark:ring-white/10"
      }`}
    >
      <span className={`relative h-5 w-9 rounded-full transition-colors ${on ? "bg-emerald-600" : "bg-zinc-300 dark:bg-zinc-600"}`}>
        <m.span
          aria-hidden
          className="absolute top-0.5 h-4 w-4 rounded-full bg-white shadow"
          animate={{ left: on ? 18 : 2 }}
          transition={{ type: "spring", stiffness: 600, damping: 34 }}
        />
      </span>
      {children}
    </button>
  );
}
