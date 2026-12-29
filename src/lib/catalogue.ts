"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import type { CategoryCount, Item, ItemPage, ItemQuery } from "./catalogue-types";

// ---------- a small shared store of every item the browser has seen ----------

const known = new Map<number, Item>();
const listeners = new Set<() => void>();
let version = 0;

export const itemStore = {
  get: (id: number) => known.get(id),
  map: () => known,
  add(items: Item[]) {
    if (!items.length) return;
    for (const it of items) known.set(it.i, it);
    version++;
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

/** Re-renders when new items arrive in the store. */
export function useItemStoreVersion() {
  return useSyncExternalStore(itemStore.subscribe, () => version, () => 0);
}

// ---------- fetching ----------

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json() as Promise<T>;
}

export function useCategories(adult = false) {
  return useQuery({
    queryKey: ["categories", adult],
    queryFn: () => getJson<{ categories: CategoryCount[] }>(adult ? "/api/categories?adult=1" : "/api/categories").then((r) => r.categories),
    staleTime: 5 * 60_000,
  });
}

export type ItemFilters = Omit<ItemQuery, "cursor" | "limit">;

export function useItemPages(filters: ItemFilters, enabled = true, adult = false) {
  return useInfiniteQuery({
    queryKey: ["items", filters, adult],
    enabled,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const params = new URLSearchParams({ sort: filters.sort, limit: "40" });
      if (filters.q) params.set("q", filters.q);
      if (filters.category) params.set("category", filters.category);
      if (filters.min !== undefined) params.set("min", String(filters.min));
      if (filters.max !== undefined) params.set("max", String(filters.max));
      if (pageParam) params.set("cursor", pageParam);
      if (adult) params.set("adult", "1");
      const page = await getJson<ItemPage>(`/api/items?${params}`, { signal });
      itemStore.add(page.items);
      return page;
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    staleTime: 60_000,
    gcTime: 10 * 60_000,
    placeholderData: (prev) => prev,
  });
}

/** Fetches details for ids the store doesn't have yet (for example, items a player owns). */
export async function lookupItems(ids: number[]) {
  const missing = [...new Set(ids)].filter((id) => !known.has(id));
  for (let k = 0; k < missing.length; k += 1000) {
    const { items } = await getJson<{ items: Item[] }>("/api/items/lookup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: missing.slice(k, k + 1000) }),
    });
    itemStore.add(items);
  }
}
