// Compact shape of public/catalogue.json (short keys keep 5,000 items small).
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
  x?: string; // note
};

export type CatalogueFile = {
  v: 1;
  builtFrom: "full" | "sample";
  builtAt: string;
  categories: string[];
  sources: [title: string, url: string, date: string][];
  items: RawItem[];
};

export type Item = RawItem & { category: string; search: string };
