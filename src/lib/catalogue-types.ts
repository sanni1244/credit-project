// Compact item shape (short keys keep 5,000 items small). Used by the seed file and the API.
export type RawItem = {
  i: number; // id
  n: string; // name
  c: number; // category index
  p: number; // price in USD
  s: number; // source index
  u?: 1; // unique: only one can exist
  l?: 1; // locked until sign-up
  a?: number; // age gate (18 = adults only)
  d?: number; // daily cap (buys per day)
  k?: number; // streak days needed
  f?: string; // confidence when not "verified"
  t?: string; // tag
  m?: string; // impact (oil, coal, plastic, clean ...)
  o?: string; // own group (club, mega, company)
  r?: string; // requires (item name)
  q?: number; // requires (item id)
  g?: number; // good points per $1,000
  b?: number; // bad points per $1,000
  y?: number; // minimum notoriety
  e?: 1; // earns money while owned (see GAME.earning)
  x?: string; // note
  h?: 1; // hidden: can't be bought, can still be sold
};

export type CatalogueFile = {
  v: 1;
  builtFrom: "full" | "sample";
  builtAt: string;
  categories: string[];
  sources: [title: string, url: string, date: string][];
  items: RawItem[];
};

/** The fields the buy rules need. */
export type RuleItem = Pick<RawItem, "i" | "p" | "u" | "l" | "a" | "d" | "o" | "q" | "y" | "h" | "g" | "b" | "e" | "k">;

/** One item as the API returns it: the category is a name and the source is inline. */
export type Item = Omit<RawItem, "c" | "s"> & {
  category: string;
  src?: { title: string; url: string; date: string };
};

export type ItemPage = { items: Item[]; nextCursor: string | null; total: number | null };
export type CategoryCount = { name: string; count: number };

export type ItemSort = "price-asc" | "price-desc" | "name";
export type ItemQuery = {
  q?: string;
  category?: string;
  min?: number;
  max?: number;
  sort: ItemSort;
  cursor?: string;
  limit: number;
};
