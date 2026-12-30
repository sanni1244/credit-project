"use client";

import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Skeleton, Spinner } from "./Skeleton";
import { Checkbox } from "./ui/Checkbox";

type AdminItem = { _id: number; n: string; category: string; p: number; d?: number; u?: 1; l?: 1; h?: 1 };

async function call<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) throw new Error(data.message ?? "Something went wrong.");
  return data as T;
}

const input = "field field-sm";
const num = (v: string) => (v.trim() === "" ? NaN : Number(v.replace(/,/g, "")));

export function ItemEditor() {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<AdminItem[] | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setItems(null);
      call<{ items: AdminItem[]; total: number }>(`/api/admin/items?q=${encodeURIComponent(q)}`)
        .then((r) => {
          setItems(r.items);
          setTotal(r.total);
          setError(null);
        })
        .catch((e: Error) => {
          setError(e.message);
          toast.error("Couldn't load items", { id: "items", description: e.message });
        });
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <section className="mt-6 rounded-3xl bg-white p-4 shadow-[0_10px_30px_-18px_rgb(0_0_0/0.35)] ring-1 ring-black/5 sm:p-6 dark:bg-zinc-900 dark:ring-white/10">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">Items</h2>
          <p className="text-sm text-zinc-500">Changes show in the game within about a minute.</p>
        </div>
        {total !== null && (
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-300">
            {`${total.toLocaleString()} in the database`}
          </span>
        )}
      </div>
      <label htmlFor="admin-search" className="sr-only">
        Search items
      </label>
      <input
        id="admin-search"
        type="search"
        autoComplete="off"
        value={q}
        maxLength={60}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search by name or category"
        className="field mt-4 h-11"
      />
      <div className="mt-3 hidden grid-cols-[2fr_1.2fr_1fr_0.7fr_auto] gap-2 px-3 text-[11px] font-semibold uppercase tracking-wide text-zinc-400 sm:grid" aria-hidden>
        <span>Name</span>
        <span>Category</span>
        <span>Price ($)</span>
        <span>Daily limit</span>
        <span className="w-64">Options</span>
      </div>
      <div className="mt-1 divide-y divide-black/5 overflow-hidden rounded-2xl ring-1 ring-black/5 dark:divide-white/5 dark:ring-white/10">
        {!items &&
          !error &&
          Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex gap-2 p-3">
              <Skeleton className="h-7 flex-1" />
              <Skeleton className="h-7 w-28" />
              <Skeleton className="h-7 w-16" />
            </div>
          ))}
        {items?.map((it) => <ItemRow key={it._id} item={it} />)}
        {items?.length === 0 && <p className="p-4 text-sm text-zinc-500">No items match.</p>}
      </div>
      {items && items.length === 50 && <p className="mt-2 text-xs text-zinc-500">Showing the first 50. Search to narrow it down.</p>}
      <NewItem />
    </section>
  );
}

function ItemRow({ item }: { item: AdminItem }) {
  const [draft, setDraft] = useState({ n: item.n, category: item.category, p: String(item.p), d: String(item.d ?? 100), u: !!item.u, l: !!item.l, h: !!item.h });
  const [saving, setSaving] = useState(false);
  const price = num(draft.p);
  const limit = num(draft.d);
  const priceBad = !(price >= 0.01);
  const limitBad = !(Number.isInteger(limit) && limit >= 1);
  const changed =
    draft.n !== item.n ||
    draft.category !== item.category ||
    price !== item.p ||
    limit !== (item.d ?? 100) ||
    draft.u !== !!item.u ||
    draft.l !== !!item.l ||
    draft.h !== !!item.h;

  async function save() {
    if (priceBad || limitBad || draft.n.trim().length < 2) {
      toast.error("Check this row", { description: "Name needs 2+ characters, price at least $0.01, and the daily limit a whole number." });
      return;
    }
    setSaving(true);
    const changes = { ...draft, p: price, d: limit };
    try {
      await call("/api/admin/items", { update: { id: item._id, changes } });
      Object.assign(item, { ...changes, u: draft.u ? 1 : undefined, l: draft.l ? 1 : undefined, h: draft.h ? 1 : undefined });
      toast.success(`Saved ${draft.n}`);
    } catch (e) {
      toast.error(`Couldn't save ${draft.n}`, { description: (e as Error).message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={`grid grid-cols-2 items-center gap-2 bg-white p-3 transition-colors hover:bg-zinc-50 sm:grid-cols-[2fr_1.2fr_1fr_0.7fr_auto] dark:bg-zinc-900 dark:hover:bg-white/5 ${draft.h ? "opacity-60" : ""}`}>
      <input aria-label={`Name for ${item.n}`} className={input} value={draft.n} maxLength={120} onChange={(e) => setDraft({ ...draft, n: e.target.value })} />
      <input aria-label={`Category for ${item.n}`} className={input} value={draft.category} maxLength={60} onChange={(e) => setDraft({ ...draft, category: e.target.value })} />
      <input aria-label={`Price in dollars for ${item.n}`} inputMode="decimal" aria-invalid={priceBad || undefined} className={input} value={draft.p} onChange={(e) => setDraft({ ...draft, p: e.target.value })} />
      <input aria-label={`Daily limit for ${item.n}`} inputMode="numeric" aria-invalid={limitBad || undefined} className={input} value={draft.d} onChange={(e) => setDraft({ ...draft, d: e.target.value })} />
      <div className="col-span-2 flex flex-wrap items-center gap-3 text-xs sm:col-span-1">
        <Checkbox className="!text-xs" checked={draft.u} onChange={(e) => setDraft({ ...draft, u: e.target.checked })}>
          One only
        </Checkbox>
        <Checkbox className="!text-xs" checked={draft.l} onChange={(e) => setDraft({ ...draft, l: e.target.checked })}>
          Sign-up
        </Checkbox>
        <Checkbox className="!text-xs" checked={draft.h} onChange={(e) => setDraft({ ...draft, h: e.target.checked })}>
          Hidden
        </Checkbox>
        <button
          type="button"
          disabled={!changed || saving}
          onClick={save}
          aria-label={`Save ${item.n}`}
          className="btn !px-3 !py-1 bg-emerald-600 text-white hover:bg-emerald-500"
        >
          {saving && <Spinner className="h-3 w-3" />}Save
        </button>
      </div>
    </div>
  );
}

function NewItem() {
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const n = String(f.get("n") ?? "").trim();
    const category = String(f.get("category") ?? "").trim();
    const p = num(String(f.get("p") ?? ""));
    const d = String(f.get("d") ?? "").trim() === "" ? 100 : num(String(f.get("d")));
    const url = String(f.get("sourceUrl") ?? "").trim();
    const problem =
      n.length < 2 ? "Add a name of at least 2 characters."
      : category.length < 2 ? "Add a category."
      : !(p >= 0.01) ? "Price must be at least $0.01."
      : !(Number.isInteger(d) && d >= 1) ? "The daily limit must be a whole number of 1 or more."
      : url && !/^https:\/\//.test(url) ? "The source link must start with https://."
      : null;
    if (problem) {
      toast.error("Check the new item", { description: problem });
      return;
    }
    setBusy(true);
    try {
      await call("/api/admin/items", {
        create: {
          n,
          category,
          p,
          d,
          u: f.get("u") === "on",
          sourceTitle: String(f.get("sourceTitle") || "Added by admin"),
          sourceUrl: url,
        },
      });
      form.reset();
      toast.success(`Added ${n}`, { description: "It shows in the game within about a minute." });
    } catch (err) {
      toast.error("Couldn't add the item", { description: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate aria-labelledby="new-item-title" className="mt-6 space-y-3 rounded-2xl bg-zinc-50 p-4 ring-1 ring-black/5 dark:bg-white/5 dark:ring-white/10">
      <h3 id="new-item-title" className="font-semibold">Add an item</h3>
      <div className="grid gap-2 sm:grid-cols-2">
        <input name="n" aria-label="Name" maxLength={120} placeholder="Name" className={input} />
        <input name="category" aria-label="Category" maxLength={60} placeholder="Category" className={input} />
        <input name="p" aria-label="Price in dollars" inputMode="decimal" placeholder="Price in dollars" className={input} />
        <input name="d" aria-label="Daily limit" inputMode="numeric" placeholder="Daily limit (100)" className={input} />
        <input name="sourceTitle" aria-label="Price source" maxLength={120} placeholder="Price source (optional)" className={input} />
        <input name="sourceUrl" aria-label="Source link" inputMode="url" maxLength={500} placeholder="https:// source link (optional)" className={input} />
      </div>
      <Checkbox name="u">Only one can exist</Checkbox>
      <div>
        <button type="submit" disabled={busy} aria-busy={busy} className="btn bg-emerald-600 text-white hover:bg-emerald-500">
          {busy && <Spinner />}Add item
        </button>
      </div>
    </form>
  );
}
