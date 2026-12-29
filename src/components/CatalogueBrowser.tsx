"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import type { Catalogue } from "@/lib/catalogue";
import type { Item } from "@/lib/catalogue-types";
import { buyLimit, useGame } from "@/lib/game";
import { GAME } from "@/config/game";
import { ItemCard } from "./ItemCard";

const PRICE_BANDS = [
  { id: "all", label: "Any price", min: 0, max: Infinity },
  { id: "k", label: "Under $1K", min: 0, max: 1e3 },
  { id: "m", label: "$1K to $1M", min: 1e3, max: 1e6 },
  { id: "b", label: "$1M to $1B", min: 1e6, max: 1e9 },
  { id: "t", label: "Over $1B", min: 1e9, max: Infinity },
] as const;

type Sort = "price-asc" | "price-desc" | "name";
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

export function CatalogueBrowser({ catalogue, onBlocked }: { catalogue: Catalogue; onBlocked: (r: string) => void }) {
  const game = useGame();
  const { state, ownedGroups } = game;
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(-1);
  const [band, setBand] = useState<(typeof PRICE_BANDS)[number]["id"]>("all");
  const [sort, setSort] = useState<Sort>("price-asc");
  const [ownedOnly, setOwnedOnly] = useState(false);
  const [affordableOnly, setAffordableOnly] = useState(false);
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());

  const showAdult = GAME.adultCategoryEnabled && state.signedUp && state.ageVerified;

  const visibleCategories = useMemo(
    () =>
      catalogue.file.categories
        .map((name, idx) => ({ name, idx, count: catalogue.categoryCounts[idx] }))
        .filter(({ idx }) => showAdult || !catalogue.items.some((it) => it.c === idx && it.a)),
    [catalogue, showAdult],
  );

  const filtered = useMemo(() => {
    const words = deferredQuery.split(/\s+/).filter(Boolean);
    const { min, max } = PRICE_BANDS.find((b) => b.id === band)!;
    const out = catalogue.items.filter(
      (it) =>
        (showAdult || !it.a) &&
        (category < 0 || it.c === category) &&
        it.p >= min &&
        it.p < max &&
        (!ownedOnly || (state.owned[it.i] ?? 0) > 0) &&
        (!affordableOnly || it.p <= state.balance) &&
        words.every((w) => it.search.includes(w)),
    );
    out.sort((a, b) => (sort === "name" ? a.n.localeCompare(b.n) : sort === "price-asc" ? a.p - b.p : b.p - a.p));
    return out;
  }, [catalogue, deferredQuery, category, band, sort, ownedOnly, affordableOnly, showAdult, state.owned, state.balance]);

  const [listEl, setListEl] = useState<HTMLDivElement | null>(null);
  const { cols, offsetTop } = useListLayout(listEl);
  const rows = Math.ceil(filtered.length / cols);
  const virtualizer = useWindowVirtualizer({
    count: rows,
    estimateSize: () => ROW_HEIGHT + GAP,
    overscan: 4,
    scrollMargin: offsetTop,
  });

  const onBuy = useCallback(
    (item: Item) => {
      const res = game.buy(item, state.step);
      if (res.reason === "signup-gate" || res.reason === "signup") onBlocked("signup");
    },
    [game, state.step, onBlocked],
  );
  const onSell = useCallback((item: Item) => game.sell(item, state.step), [game, state.step]);

  return (
    <section className="mx-auto w-full max-w-6xl px-4 pb-24">
      <div className="sticky top-[76px] z-10 -mx-4 space-y-2 bg-zinc-50/95 px-4 py-3 backdrop-blur dark:bg-zinc-950/95">
        <div className="flex flex-wrap gap-2">
          <label className="min-w-48 flex-1">
            <span className="sr-only">Search items</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${catalogue.items.length.toLocaleString()} items`}
              className="w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm dark:border-white/15 dark:bg-zinc-900"
            />
          </label>
          <select
            aria-label="Price range"
            value={band}
            onChange={(e) => setBand(e.target.value as typeof band)}
            className="rounded-lg border border-black/15 bg-white px-2 py-2 text-sm dark:border-white/15 dark:bg-zinc-900"
          >
            {PRICE_BANDS.map((b) => (
              <option key={b.id} value={b.id}>
                {b.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            className="rounded-lg border border-black/15 bg-white px-2 py-2 text-sm dark:border-white/15 dark:bg-zinc-900"
          >
            <option value="price-asc">Cheapest first</option>
            <option value="price-desc">Priciest first</option>
            <option value="name">A to Z</option>
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={affordableOnly} onChange={(e) => setAffordableOnly(e.target.checked)} />
            I can afford it
          </label>
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={ownedOnly} onChange={(e) => setOwnedOnly(e.target.checked)} />
            Things I own
          </label>
          <span className="ml-auto text-zinc-500">{filtered.length.toLocaleString()} shown</span>
        </div>
        <nav aria-label="Categories" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          <CategoryChip active={category < 0} onClick={() => setCategory(-1)} label="All" />
          {visibleCategories.map(({ name, idx, count }) => (
            <CategoryChip
              key={idx}
              active={category === idx}
              onClick={() => setCategory(idx)}
              label={`${name} ${count}`}
            />
          ))}
        </nav>
      </div>

      <div ref={setListEl} className="relative mt-2" style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map((row) => (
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
            {filtered.slice(row.index * cols, row.index * cols + cols).map((item) => {
              const lim = buyLimit(state, item, state.step, ownedGroups);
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
                />
              );
            })}
          </div>
        ))}
      </div>
      {filtered.length === 0 && <p className="py-16 text-center text-zinc-500">Nothing matches. Try another word.</p>}
    </section>
  );
}

function CategoryChip({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs ${
        active
          ? "border-emerald-600 bg-emerald-600 text-white"
          : "border-black/15 bg-white hover:border-emerald-600 dark:border-white/15 dark:bg-zinc-900"
      }`}
    >
      {label}
    </button>
  );
}
