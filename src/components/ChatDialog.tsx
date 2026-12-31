"use client";

import { ArrowLeft, Ban, Crown, Flag, Megaphone, MessageCircle, Send, Trash2, Users } from "lucide-react";
import { m } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { chatApi, markSeen, seenAt, type ChannelId, type ChatMessage, type Inbox, type Person, type Where } from "@/lib/chat";
import { useGame } from "@/lib/game";
import { CloseButton, Modal } from "./Motion";

type Tab = ChannelId | "dms";
const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: "all", label: "Everyone", icon: <Users aria-hidden className="h-3.5 w-3.5" /> },
  { id: "news", label: "News", icon: <Megaphone aria-hidden className="h-3.5 w-3.5" /> },
  { id: "president", label: "President", icon: <Crown aria-hidden className="h-3.5 w-3.5" /> },
  { id: "dms", label: "Messages", icon: <MessageCircle aria-hidden className="h-3.5 w-3.5" /> },
];

const seenKey = (w: Where) => ("ch" in w ? w.ch : `dm:${w.dm}`);
const time = (at: number) => {
  const d = new Date(at);
  const today = new Date().toDateString() === d.toDateString();
  return today ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : d.toLocaleDateString([], { month: "short", day: "numeric" });
};

/** Chat: announcements, everyone, the President's channel and direct messages with other players. */
export default function ChatDialog({ onClose }: { onClose: () => void }) {
  const { user } = useGame();
  const [tab, setTab] = useState<Tab>("all");
  const [dm, setDm] = useState<Person | null>(null);
  const [inbox, setInbox] = useState<Inbox | null>(null);

  const loadInbox = useCallback(() => chatApi.inbox().then(setInbox, () => undefined), []);
  useEffect(() => {
    loadInbox();
    const id = setInterval(loadInbox, 20_000);
    return () => clearInterval(id);
  }, [loadInbox]);

  const where: Where | null = tab === "dms" ? (dm ? { dm: dm.id } : null) : { ch: tab };
  const openDm = (p: Person) => {
    setTab("dms");
    setDm(p);
  };

  return (
    <Modal onClose={onClose} labelledBy="chat-title" side="right">
      <div className="border-b border-black/5 px-4 pb-3 pt-4 dark:border-white/10">
        <div className="flex items-center justify-between gap-2">
          <h2 id="chat-title" className="text-lg font-extrabold text-zinc-900 dark:text-zinc-50">
            Chat
          </h2>
          <CloseButton onClick={onClose} />
        </div>
        <div role="tablist" aria-label="Chat channels" className="mt-2 grid grid-cols-4 gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-white/5">
          {TABS.map((t) => {
            const on = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => {
                  setTab(t.id);
                  if (t.id !== "dms") setDm(null);
                }}
                className={`relative flex h-8 items-center justify-center gap-1 rounded-lg text-[11px] font-semibold transition-colors ${on ? "text-emerald-900 dark:text-emerald-50" : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"}`}
              >
                {on && <m.span layoutId="chat-tab" className="absolute inset-0 rounded-lg bg-white shadow-sm dark:bg-emerald-600/40" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
                <span className="relative flex items-center gap-1">
                  {t.icon}
                  {t.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {where ? (
        <Thread
          key={seenKey(where)}
          where={where}
          person={dm}
          admin={Boolean(user?.isAdmin)}
          canPost={tab === "news" ? Boolean(inbox?.canAnnounce) : tab === "president" ? Boolean(inbox?.isPresident) : true}
          lockedNote={tab === "news" ? "Announcements come from the game team." : tab === "president" ? "Only players who hold the Presidency can speak here. Everyone can read." : null}
          onBack={tab === "dms" ? () => setDm(null) : undefined}
          onMessage={openDm}
          onChanged={loadInbox}
          blocked={new Set(inbox?.blocked.map((b) => b.id))}
        />
      ) : (
        <People inbox={inbox} onOpen={openDm} onChanged={loadInbox} />
      )}
    </Modal>
  );
}

function People({ inbox, onOpen, onChanged }: { inbox: Inbox | null; onOpen: (p: Person) => void; onChanged: () => void }) {
  if (!inbox) return <p className="px-4 py-6 text-sm text-zinc-500">Loading…</p>;
  const talked = new Set(inbox.conversations.map((c) => c.id));
  const online = inbox.online.filter((p) => !talked.has(p.id));
  return (
    <div className="flex-1 overflow-y-auto overscroll-contain px-2 py-3">
      <Section title="Conversations">
        {inbox.conversations.length === 0 && <Empty text="No messages yet. Pick someone who's online to say hello." />}
        {inbox.conversations.map((c) => (
          <PersonRow key={c.id} p={c} onClick={() => onOpen(c)} note={c.lastFromMe ? "You wrote last" : "New message"} fresh={!c.lastFromMe} at={c.at} />
        ))}
      </Section>
      <Section title={`Online now (${inbox.online.length})`}>
        {online.length === 0 && <Empty text="Nobody else is online right now." />}
        {online.map((p) => (
          <PersonRow key={p.id} p={p} onClick={() => onOpen(p)} note="Online" />
        ))}
      </Section>
      {inbox.blocked.length > 0 && (
        <Section title="Blocked">
          {inbox.blocked.map((p) => (
            <div key={p.id} className="flex items-center justify-between rounded-xl px-2 py-2">
              <span className="truncate text-sm text-zinc-700 dark:text-zinc-300">{p.name}</span>
              <button
                type="button"
                className="btn h-7 bg-zinc-100 px-3 text-[11px] text-zinc-800 hover:bg-zinc-200 dark:bg-white/10 dark:text-zinc-100"
                onClick={() =>
                  chatApi.block(p.id, false).then(
                    () => {
                      toast.success(`${p.name} is unblocked`);
                      onChanged();
                    },
                    (e: Error) => toast.error("Couldn't unblock", { description: e.message }),
                  )
                }
              >
                Unblock
              </button>
            </div>
          ))}
        </Section>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-3">
      <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500">{title}</p>
      {children}
    </div>
  );
}

const Empty = ({ text }: { text: string }) => <p className="px-2 py-1 text-xs text-zinc-500 dark:text-zinc-400">{text}</p>;

function PersonRow({ p, onClick, note, fresh, at }: { p: Person; onClick: () => void; note: string; fresh?: boolean; at?: number }) {
  const unread = fresh && at !== undefined && at > seenAt(`dm:${p.id}`);
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-zinc-100 dark:hover:bg-white/5">
      <span className="relative grid h-8 w-8 shrink-0 place-items-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-100">
        {p.name.slice(0, 1).toUpperCase()}
        {p.online && <span aria-hidden className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-zinc-900" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50">{p.name}</span>
        <span className="block truncate text-[11px] text-zinc-500 dark:text-zinc-400">{unread ? "New message" : note === "New message" ? "They wrote last" : note}</span>
      </span>
      {unread && <span aria-label="Unread" className="h-2 w-2 rounded-full bg-amber-500" />}
    </button>
  );
}

function Thread({
  where,
  person,
  admin,
  canPost,
  lockedNote,
  onBack,
  onMessage,
  onChanged,
  blocked,
}: {
  where: Where;
  person: Person | null;
  admin: boolean;
  canPost: boolean;
  lockedNote: string | null;
  onBack?: () => void;
  onMessage: (p: Person) => void;
  onChanged: () => void;
  blocked: Set<string>;
}) {
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const latest = useRef(0);
  const key = seenKey(where);
  const isBlocked = person ? blocked.has(person.id) : false;

  const merge = useCallback(
    (incoming: ChatMessage[]) => {
      if (!incoming.length) return;
      latest.current = Math.max(latest.current, ...incoming.map((x) => x.at));
      markSeen(key, latest.current);
      setMessages((old) => {
        const seen = new Set((old ?? []).map((x) => x.id));
        return [...(old ?? []), ...incoming.filter((x) => !seen.has(x.id))].slice(-200);
      });
    },
    [key],
  );

  useEffect(() => {
    let live = true;
    chatApi.list(where).then(
      (r) => {
        if (!live) return;
        setMessages([]);
        merge(r.messages);
      },
      (e: Error) => live && (setMessages([]), toast.error("Couldn't load chat", { description: e.message })),
    );
    const id = setInterval(() => {
      if (document.visibilityState === "visible") chatApi.list(where, latest.current || undefined).then((r) => live && merge(r.messages), () => undefined);
    }, 5_000);
    return () => {
      live = false;
      clearInterval(id);
    };
    // where is rebuilt each render; key stands for it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, merge]);

  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages?.length]);

  async function send() {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const r = await chatApi.send(where, body);
      merge([r.message]);
      setText("");
      if ("dm" in where) onChanged();
    } catch (e) {
      toast.error("Not sent", { description: (e as Error).message });
    } finally {
      setSending(false);
    }
  }

  const act = (run: () => Promise<unknown>, ok: string, after?: () => void) =>
    run().then(
      () => {
        toast.success(ok);
        after?.();
      },
      (e: Error) => toast.error("That didn't work", { description: e.message }),
    );

  const hide = (id: string) => setMessages((old) => (old ?? []).filter((x) => x.id !== id));
  const shown = useMemo(() => (messages ?? []).filter((x) => !blocked.has(x.from)), [messages, blocked]);

  return (
    <>
      {person && (
        <div className="flex items-center gap-2 border-b border-black/5 px-3 py-2 dark:border-white/10">
          {onBack && (
            <button type="button" onClick={onBack} aria-label="Back to messages" className="grid h-8 w-8 place-items-center rounded-full text-zinc-600 hover:bg-black/5 dark:text-zinc-300 dark:hover:bg-white/10">
              <ArrowLeft aria-hidden className="h-4 w-4" />
            </button>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50">{person.name}</p>
            <p className="text-[11px] text-zinc-500">{person.online ? "Online now" : "Not online"}</p>
          </div>
          <button
            type="button"
            onClick={() => act(() => chatApi.block(person.id, !isBlocked), isBlocked ? `${person.name} is unblocked` : `${person.name} is blocked`, onChanged)}
            className="btn h-8 gap-1 bg-zinc-100 px-3 text-[11px] text-zinc-800 hover:bg-zinc-200 dark:bg-white/10 dark:text-zinc-100"
          >
            <Ban aria-hidden className="h-3.5 w-3.5" />
            {isBlocked ? "Unblock" : "Block"}
          </button>
        </div>
      )}

      <div ref={list} aria-live="polite" className="flex-1 space-y-2.5 overflow-y-auto overscroll-contain px-4 py-3">
        {messages === null && <p className="text-sm text-zinc-500">Loading…</p>}
        {messages !== null && shown.length === 0 && (
          <p className="pt-6 text-center text-sm text-zinc-500 dark:text-zinc-400">{person ? `Say hello to ${person.name}.` : "No messages here yet."}</p>
        )}
        {shown.map((msg) => (
          <div key={msg.id} className={`group flex flex-col ${msg.mine ? "items-end" : "items-start"}`}>
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
              {!msg.mine && !person && (
                <button type="button" onClick={() => onMessage({ id: msg.from, name: msg.name, online: false })} className="font-semibold text-zinc-700 hover:underline dark:text-zinc-200">
                  {msg.name}
                </button>
              )}
              <span>{time(msg.at)}</span>
              {admin && (msg.reports ?? 0) > 0 && <span className="rounded-full bg-amber-100 px-1.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">{`${msg.reports} reports`}</span>}
            </div>
            <p
              className={`mt-0.5 max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm leading-5 ${
                msg.mine ? "rounded-br-md bg-emerald-600 text-white" : "rounded-bl-md bg-zinc-100 text-zinc-900 dark:bg-white/10 dark:text-zinc-50"
              }`}
            >
              {msg.body}
            </p>
            <div className="mt-0.5 flex gap-2 text-[11px] text-zinc-400 opacity-100 sm:opacity-0 sm:transition-opacity sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
              {!msg.mine && (
                <button type="button" className="flex items-center gap-1 hover:text-zinc-700 dark:hover:text-zinc-200" onClick={() => act(() => chatApi.report(msg.id), "Reported. Thanks for telling us.")}>
                  <Flag aria-hidden className="h-3 w-3" />
                  Report
                </button>
              )}
              {!msg.mine && !person && (
                <button
                  type="button"
                  className="flex items-center gap-1 hover:text-zinc-700 dark:hover:text-zinc-200"
                  onClick={() => act(() => chatApi.block(msg.from, true), `${msg.name} is blocked`, onChanged)}
                >
                  <Ban aria-hidden className="h-3 w-3" />
                  Block
                </button>
              )}
              {admin && (
                <>
                  <button type="button" className="flex items-center gap-1 hover:text-rose-600" onClick={() => act(() => chatApi.moderate(msg.id, "delete"), "Message removed", () => hide(msg.id))}>
                    <Trash2 aria-hidden className="h-3 w-3" />
                    Delete
                  </button>
                  {(msg.reports ?? 0) > 0 && (
                    <button type="button" className="hover:text-zinc-700 dark:hover:text-zinc-200" onClick={() => act(() => chatApi.moderate(msg.id, "clear"), "Reports cleared")}>
                      Clear reports
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="border-t border-black/5 px-3 py-3 dark:border-white/10">
        {canPost && !isBlocked ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="flex items-end gap-2"
          >
            <label htmlFor="chat-input" className="sr-only">
              Message
            </label>
            <textarea
              id="chat-input"
              value={text}
              maxLength={500}
              rows={1}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder={person ? `Message ${person.name}` : "Write a message"}
              className="field max-h-28 min-h-10 flex-1 resize-none py-2.5"
            />
            <button type="submit" disabled={sending || !text.trim()} aria-label="Send" className="btn h-10 w-10 shrink-0 bg-emerald-600 p-0 text-white hover:bg-emerald-500 disabled:opacity-50">
              <Send aria-hidden className="h-4 w-4" />
            </button>
          </form>
        ) : (
          <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">{isBlocked ? "You've blocked this player." : lockedNote}</p>
        )}
        <p className="mt-2 text-center text-[10px] text-zinc-400">Be kind. No links or personal details. Report anything that breaks the rules.</p>
      </div>
    </>
  );
}
