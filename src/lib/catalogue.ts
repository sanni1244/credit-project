"use client";

import { useEffect, useState } from "react";
import type { CatalogueFile, Item } from "./catalogue-types";

export type Catalogue = {
  file: CatalogueFile;
  items: Item[];
  byId: Map<number, Item>;
  categoryCounts: number[];
};

let cache: Promise<Catalogue> | null = null;

function load(): Promise<Catalogue> {
  cache ??= fetch("/catalogue.json")
    .then((r) => {
      if (!r.ok) throw new Error(`catalogue ${r.status}`);
      return r.json() as Promise<CatalogueFile>;
    })
    .then((file) => {
      const counts = new Array(file.categories.length).fill(0);
      const items = file.items.map((raw) => {
        counts[raw.c]++;
        const category = file.categories[raw.c];
        return { ...raw, category, search: `${raw.n} ${category} ${raw.t ?? ""}`.toLowerCase() };
      });
      return { file, items, byId: new Map(items.map((it) => [it.i, it])), categoryCounts: counts };
    });
  return cache;
}

export function useCatalogue() {
  const [state, setState] = useState<{ data?: Catalogue; error?: string }>({});
  useEffect(() => {
    let live = true;
    load()
      .then((data) => live && setState({ data }))
      .catch((e: Error) => live && setState({ error: e.message }));
    return () => {
      live = false;
    };
  }, []);
  return state;
}
