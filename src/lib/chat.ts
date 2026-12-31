"use client";

import { useCallback, useEffect, useState } from "react";

export type ChannelId = "news" | "all" | "president";
export type ChatMessage = { id: string; ch: ChannelId | "dm"; from: string; name: string; body: string; at: number; mine: boolean; reports?: number };
export type Person = { id: string; name: string; online: boolean; blocked?: boolean };
export type Inbox = {
  conversations: (Person & { at: number; lastFromMe: boolean })[];
  online: Person[];
  blocked: Person[];
  latest: Record<ChannelId, number>;
  canAnnounce: boolean;
  isPresident: boolean;
};
export type Ranked = { rank: number; id: string; name: string; balanceCents: number };
export type Boards = { richest: Ranked[]; poorest: Ranked[]; richMinUsd: number; at: number };

async function call<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "same-origin",
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) throw new Error(data.message ?? "Something went wrong. Try again.");
  return data as T;
}

export type Where = { ch: ChannelId } | { dm: string };
const query = (w: Where, since?: number) =>
  new URLSearchParams({ ...("ch" in w ? { ch: w.ch } : { dm: w.dm }), ...(since ? { since: String(since) } : {}) }).toString();

export const chatApi = {
  list: (w: Where, since?: number) => call<{ messages: ChatMessage[] }>(`/api/chat?${query(w, since)}`),
  send: (w: Where, body: string) => call<{ message: ChatMessage }>("/api/chat", { ...w, body }),
  inbox: () => call<Inbox>("/api/chat/inbox"),
  report: (id: string) => call<object>("/api/chat/report", { id }),
  block: (id: string, on: boolean) => call<object>("/api/chat/block", { id, on }),
  moderate: (id: string, action: "delete" | "clear") => call<object>("/api/chat/moderate", { id, action }),
  boards: () => call<Boards>("/api/leaderboard"),
};

const SEEN_KEY = "bdm:chat-seen:v1";
type Seen = Partial<Record<string, number>>;
const readSeen = (): Seen => {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? "{}") as Seen;
  } catch {
    return {};
  }
};

/** Remembers, in this browser, the newest message you've seen in each channel and conversation. */
export function markSeen(key: string, at: number) {
  const seen = readSeen();
  if ((seen[key] ?? 0) >= at) return;
  seen[key] = at;
  localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
  window.dispatchEvent(new Event("bdm:chat-seen"));
}

export const seenAt = (key: string) => readSeen()[key] ?? 0;

/** Whether anything new is waiting: a new announcement or a message to you. Checks once a minute. */
export function useChatDot(enabled: boolean) {
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [, bump] = useState(0);
  const refresh = useCallback(() => {
    if (document.visibilityState === "visible") chatApi.inbox().then(setInbox, () => undefined);
  }, []);
  useEffect(() => {
    if (!enabled) return;
    refresh();
    const id = setInterval(refresh, 60_000);
    const onSeen = () => bump((n) => n + 1);
    window.addEventListener("bdm:chat-seen", onSeen);
    return () => {
      clearInterval(id);
      window.removeEventListener("bdm:chat-seen", onSeen);
    };
  }, [enabled, refresh]);
  if (!enabled || !inbox) return false;
  const newsNew = inbox.latest.news > seenAt("news");
  const dmNew = inbox.conversations.some((c) => !c.lastFromMe && c.at > seenAt(`dm:${c.id}`));
  return newsNew || dmNew;
}
