"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Skeleton, Spinner } from "./Skeleton";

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

const input = "w-full rounded border border-black/15 bg-white px-2 py-1 text-sm dark:border-white/15 dark:bg-zinc-800";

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
        .catch((e: Error) => setError(e.message));
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <section className="mt-10">
      <h2 className="text-xl font-bold">Items</h2>
      <p className="text-sm text-zinc-500">
        {total !== null ? `${total.toLocaleString()} items in the database. ` : ""}Changes show in the game within about a minute.
      </p>
      <input
        type="search"
        value={q}
        maxLength={60}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search by name or category"
        className="mt-3 w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm dark:border-white/15 dark:bg-zinc-900"
      />
      {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
      <div className="mt-3 divide-y divide-black/5 rounded-xl border border-black/10 bg-white dark:divide-white/5 dark:border-white/10 dark:bg-zinc-900">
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
  const [draft, setDraft] = useState({ n: item.n, category: item.category, p: item.p, d: item.d ?? 100, u: !!item.u, l: !!item.l, h: !!item.h });
  const [state, setState] = useState<"idle" | "saving" | "saved" | string>("idle");
  const changed =
    draft.n !== item.n ||
    draft.category !== item.category ||
    draft.p !== item.p ||
    draft.d !== (item.d ?? 100) ||
    draft.u !== !!item.u ||
    draft.l !== !!item.l ||
    draft.h !== !!item.h;

  async function save() {
    setState("saving");
    try {
      await call("/api/admin/items", { update: { id: item._id, changes: draft } });
      Object.assign(item, { ...draft, u: draft.u ? 1 : undefined, l: draft.l ? 1 : undefined, h: draft.h ? 1 : undefined });
      setState("saved");
    } catch (e) {
      setState((e as Error).message);
    }
  }

  return (
    <div className={`grid grid-cols-2 items-center gap-2 p-3 sm:grid-cols-[2fr_1.2fr_1fr_0.7fr_auto] ${draft.h ? "opacity-60" : ""}`}>
      <input aria-label="Name" className={input} value={draft.n} maxLength={120} onChange={(e) => setDraft({ ...draft, n: e.target.value })} />
      <input aria-label="Category" className={input} value={draft.category} maxLength={60} onChange={(e) => setDraft({ ...draft, category: e.target.value })} />
      <input aria-label="Price in dollars" type="number" min={0.01} step="any" className={input} value={draft.p} onChange={(e) => setDraft({ ...draft, p: Number(e.target.value) })} />
      <input aria-label="Daily limit" type="number" min={1} step={1} className={input} value={draft.d} onChange={(e) => setDraft({ ...draft, d: Math.floor(Number(e.target.value)) })} />
      <div className="col-span-2 flex flex-wrap items-center gap-3 text-xs sm:col-span-1">
        <label className="flex items-center gap-1"><input type="checkbox" checked={draft.u} onChange={(e) => setDraft({ ...draft, u: e.target.checked })} />One only</label>
        <label className="flex items-center gap-1"><input type="checkbox" checked={draft.l} onChange={(e) => setDraft({ ...draft, l: e.target.checked })} />Sign-up</label>
        <label className="flex items-center gap-1"><input type="checkbox" checked={draft.h} onChange={(e) => setDraft({ ...draft, h: e.target.checked })} />Hidden</label>
        <button
          type="button"
          disabled={!changed || state === "saving"}
          onClick={save}
          className="flex items-center gap-1 rounded bg-emerald-600 px-3 py-1 font-semibold text-white disabled:opacity-40"
        >
          {state === "saving" && <Spinner className="h-3 w-3" />}Save
        </button>
        {state === "saved" && !changed && <span className="text-emerald-700">Saved</span>}
        {state !== "idle" && state !== "saving" && state !== "saved" && <span className="text-rose-600">{state}</span>}
      </div>
    </div>
  );
}

function NewItem() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setBusy(true);
    setMsg(null);
    try {
      await call("/api/admin/items", {
        create: {
          n: String(f.get("n")),
          category: String(f.get("category")),
          p: Number(f.get("p")),
          d: Number(f.get("d") || 100),
          u: f.get("u") === "on",
          sourceTitle: String(f.get("sourceTitle") || "Added by admin"),
          sourceUrl: String(f.get("sourceUrl") || ""),
        },
      });
      form.reset();
      setMsg("Item added.");
    } catch (err) {
      setMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-2 rounded-xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-zinc-900">
      <h3 className="font-semibold">Add an item</h3>
      <div className="grid gap-2 sm:grid-cols-2">
        <input name="n" required maxLength={120} placeholder="Name" className={input} />
        <input name="category" required maxLength={60} placeholder="Category" className={input} />
        <input name="p" required type="number" min={0.01} step="any" placeholder="Price in dollars" className={input} />
        <input name="d" type="number" min={1} step={1} placeholder="Daily limit (100)" className={input} />
        <input name="sourceTitle" maxLength={120} placeholder="Price source (optional)" className={input} />
        <input name="sourceUrl" type="url" maxLength={500} placeholder="https:// source link (optional)" className={input} />
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="u" />Only one can exist</label>
      <button type="submit" disabled={busy} className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
        {busy && <Spinner />}Add item
      </button>
      {msg && <p className="text-sm">{msg}</p>}
    </form>
  );
}
