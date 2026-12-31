import "server-only";
import { ObjectId, type Db } from "mongodb";
import { GAME } from "@/config/game";
import { isAdmin, type UserDoc } from "./auth";
import { HttpError } from "./http";
import { rateLimit } from "./rate-limit";
import type { PlayerDoc } from "./players";

// ---------- chat ----------

/** news: announcements from the game (admins only). all: every player. president: players who own the Presidency. dm: two players. */
export type Channel = "news" | "all" | "president" | "dm";
export const CHANNELS = ["news", "all", "president"] as const;

type MessageDoc = {
  _id: ObjectId;
  ch: Channel;
  from: ObjectId;
  name: string;
  body: string;
  at: Date;
  /** For direct messages: the two ids, sorted and joined, so a conversation is one index lookup. */
  pair?: string;
  to?: ObjectId;
  deleted?: boolean;
  reportedBy?: ObjectId[];
};

export type ChatMessage = {
  id: string;
  ch: Channel;
  from: string;
  name: string;
  body: string;
  at: number;
  mine: boolean;
  /** Reports so far, shown to admins only. */
  reports?: number;
};

const ONLINE_MS = 3 * 60_000;
/** Messages with this many reports are hidden from everyone but admins until an admin looks. */
const HIDE_AT_REPORTS = 3;
const PAGE = 60;

const pairOf = (a: ObjectId, b: ObjectId) => [a.toHexString(), b.toHexString()].sort().join(":");

export function parseId(id: string) {
  if (!/^[a-f0-9]{24}$/.test(id)) throw new HttpError(400, "bad_id", "That player or message doesn't exist.");
  return new ObjectId(id);
}

async function blockedBy(db: Db, me: ObjectId) {
  const rows = await db.collection<{ by: ObjectId; who: ObjectId }>("blocks").find({ by: me }).project<{ who: ObjectId }>({ who: 1 }).toArray();
  return rows.map((r) => r.who);
}

function view(m: MessageDoc, me: ObjectId, admin: boolean): ChatMessage {
  return {
    id: m._id.toHexString(),
    ch: m.ch,
    from: m.from.toHexString(),
    name: m.name,
    body: m.body,
    at: m.at.getTime(),
    mine: m.from.equals(me),
    ...(admin ? { reports: m.reportedBy?.length ?? 0 } : {}),
  };
}

/** The latest messages in a channel, or in a conversation with one player, oldest first. */
export async function listMessages(db: Db, user: UserDoc, where: { ch: (typeof CHANNELS)[number] } | { dm: ObjectId }, sinceMs?: number) {
  const admin = isAdmin(user);
  const blocked = await blockedBy(db, user._id);
  const filter: Record<string, unknown> =
    "ch" in where ? { ch: where.ch } : { ch: "dm", pair: pairOf(user._id, where.dm) };
  if (!admin) {
    filter.deleted = { $ne: true };
    filter[`reportedBy.${HIDE_AT_REPORTS - 1}`] = { $exists: false };
  }
  if (blocked.length) filter.from = { $nin: blocked };
  if (sinceMs) filter.at = { $gt: new Date(sinceMs) };
  const rows = await db.collection<MessageDoc>("messages").find(filter).sort({ at: -1 }).limit(PAGE).toArray();
  return rows.reverse().map((m) => view(m, user._id, admin));
}

const LINK = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|ng|co|app|xyz|link|me|gg|ru|cn)\b)/i;
// Control characters and the invisible ones used to hide text.
const HIDDEN = /[\u0000-\u0008\u000B-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g;

export function cleanBody(raw: string) {
  const body = raw.replace(HIDDEN, "").replace(/\n{3,}/g, "\n\n").trim();
  if (!body) throw new HttpError(400, "empty", "Write something first.");
  if (body.length > 500) throw new HttpError(400, "too_long", "Keep messages to 500 characters.");
  if (LINK.test(body)) throw new HttpError(400, "no_links", "Links aren't allowed in chat, to keep everyone safe.");
  return body;
}

async function ownsPresidency(db: Db, userId: ObjectId) {
  const item = await db.collection<{ i: number; n: string }>("items").findOne({ n: GAME.country.presidencyItem }, { projection: { i: 1 } });
  if (!item) return false;
  const p = await db.collection<PlayerDoc>("players").findOne({ _id: userId }, { projection: { [`owned.${item.i}`]: 1 } });
  return (p?.owned?.[String(item.i)] ?? 0) > 0;
}

const isOnline = (p: Pick<PlayerDoc, "lastSeenAt"> | null) => Boolean(p?.lastSeenAt && Date.now() - p.lastSeenAt < ONLINE_MS);

export async function postMessage(db: Db, user: UserDoc, to: { ch: (typeof CHANNELS)[number] } | { dm: ObjectId }, raw: string) {
  const me = user._id.toHexString();
  await rateLimit("chat-burst", me, 5, 15);
  await rateLimit("chat-hour", me, 120, 3600);
  const body = cleanBody(raw);
  const doc: Omit<MessageDoc, "_id"> = { ch: "all", from: user._id, name: user.name, body, at: new Date() };
  if ("ch" in to) {
    if (to.ch === "news" && !isAdmin(user)) throw new HttpError(403, "not_admin", "Only the game team posts announcements.");
    if (to.ch === "president" && !(await ownsPresidency(db, user._id))) {
      throw new HttpError(403, "not_president", "Only players who hold the Presidency can speak here.");
    }
    doc.ch = to.ch;
  } else {
    if (to.dm.equals(user._id)) throw new HttpError(400, "self", "You can't message yourself.");
    const [target, theyBlocked, iBlocked, talked] = await Promise.all([
      db.collection<PlayerDoc>("players").findOne({ _id: to.dm }, { projection: { lastSeenAt: 1 } }),
      db.collection("blocks").findOne({ by: to.dm, who: user._id }),
      db.collection("blocks").findOne({ by: user._id, who: to.dm }),
      db.collection<MessageDoc>("messages").findOne({ ch: "dm", pair: pairOf(user._id, to.dm), from: to.dm }),
    ]);
    if (!target) throw new HttpError(404, "no_player", "That player doesn't exist.");
    if (iBlocked) throw new HttpError(403, "you_blocked", "You've blocked this player. Unblock them to send a message.");
    if (theyBlocked) throw new HttpError(403, "blocked", "This player isn't taking messages from you.");
    // You can start a conversation with someone who is online now; once they've written back, any time.
    if (!talked && !isOnline(target)) throw new HttpError(409, "offline", "You can start a chat with players who are online right now.");
    Object.assign(doc, { ch: "dm", to: to.dm, pair: pairOf(user._id, to.dm) });
  }
  const res = await db.collection<Omit<MessageDoc, "_id">>("messages").insertOne(doc);
  return view({ ...doc, _id: res.insertedId }, user._id, isAdmin(user));
}

export async function reportMessage(db: Db, user: UserDoc, id: ObjectId) {
  await rateLimit("chat-report", user._id.toHexString(), 20, 3600);
  const res = await db.collection<MessageDoc>("messages").updateOne({ _id: id, from: { $ne: user._id } }, { $addToSet: { reportedBy: user._id } });
  if (!res.matchedCount) throw new HttpError(404, "no_message", "That message isn't there any more.");
}

/** Admins: hide a message for everyone, or clear its reports. */
export async function moderateMessage(db: Db, id: ObjectId, action: "delete" | "clear") {
  const col = db.collection<MessageDoc>("messages");
  const res = action === "delete" ? await col.updateOne({ _id: id }, { $set: { deleted: true } }) : await col.updateOne({ _id: id }, { $unset: { reportedBy: true } });
  if (!res.matchedCount) throw new HttpError(404, "no_message", "That message isn't there any more.");
}

export async function setBlock(db: Db, user: UserDoc, who: ObjectId, on: boolean) {
  if (who.equals(user._id)) throw new HttpError(400, "self", "You can't block yourself.");
  const col = db.collection("blocks");
  if (on) await col.updateOne({ by: user._id, who }, { $setOnInsert: { by: user._id, who, at: new Date() } }, { upsert: true });
  else await col.deleteOne({ by: user._id, who });
}

async function namesOf(db: Db, ids: ObjectId[]) {
  const users = await db
    .collection<UserDoc>("users")
    .find({ _id: { $in: ids } })
    .project<{ _id: ObjectId; name: string }>({ name: 1 })
    .toArray();
  return new Map(users.map((u) => [u._id.toHexString(), u.name]));
}

export type Person = { id: string; name: string; online: boolean; blocked?: boolean };

/** People you've talked to (newest first), who is online now, who you've blocked, and the newest message in each channel. */
export async function inbox(db: Db, user: UserDoc) {
  const me = user._id;
  const blocked = await blockedBy(db, me);
  const blockedSet = new Set(blocked.map((b) => b.toHexString()));
  const [talks, online, latest] = await Promise.all([
    db
      .collection<MessageDoc>("messages")
      .aggregate<{ _id: string; at: Date; from: ObjectId }>([
        { $match: { ch: "dm", $or: [{ from: me }, { to: me }], deleted: { $ne: true } } },
        { $sort: { at: -1 } },
        { $group: { _id: "$pair", at: { $first: "$at" }, from: { $first: "$from" } } },
        { $sort: { at: -1 } },
        { $limit: 30 },
      ])
      .toArray(),
    db
      .collection<PlayerDoc>("players")
      .find({ lastSeenAt: { $gt: Date.now() - ONLINE_MS }, _id: { $ne: me } })
      .sort({ lastSeenAt: -1 })
      .limit(40)
      .project<{ _id: ObjectId; lastSeenAt: number }>({ lastSeenAt: 1 })
      .toArray(),
    Promise.all(
      CHANNELS.map((ch) =>
        db.collection<MessageDoc>("messages").findOne({ ch, deleted: { $ne: true } }, { sort: { at: -1 }, projection: { at: 1 } }),
      ),
    ),
  ]);
  const others = talks.map((t) => new ObjectId(t._id.split(":").find((x) => x !== me.toHexString()) ?? me.toHexString()));
  const onlineIds = new Set(online.map((o) => o._id.toHexString()));
  const names = await namesOf(db, [...others, ...online.map((o) => o._id), ...blocked]);
  const person = (id: string): Person => ({ id, name: names.get(id) ?? "Player", online: onlineIds.has(id), ...(blockedSet.has(id) ? { blocked: true } : {}) });
  return {
    conversations: talks.map((t, i) => ({ ...person(others[i].toHexString()), at: t.at.getTime(), lastFromMe: t.from.equals(me) })),
    online: online.map((o) => person(o._id.toHexString())).filter((p) => !p.blocked),
    blocked: blocked.map((b) => person(b.toHexString())),
    latest: Object.fromEntries(CHANNELS.map((ch, i) => [ch, latest[i]?.at.getTime() ?? 0])) as Record<(typeof CHANNELS)[number], number>,
    canAnnounce: isAdmin(user),
    isPresident: await ownsPresidency(db, me),
  };
}

// ---------- leaderboards ----------

export type Ranked = { rank: number; id: string; name: string; balanceCents: number };

/** Richest players above $5 trillion, and poorest players below zero. */
export async function leaderboards(db: Db) {
  const players = db.collection<PlayerDoc>("players");
  const { richMinUsd, size } = GAME.leaderboard;
  const proj = { balanceCents: 1 } as const;
  const [rich, poor] = await Promise.all([
    players.find({ balanceCents: { $gt: richMinUsd * 100 } }).sort({ balanceCents: -1 }).limit(size).project<{ _id: ObjectId; balanceCents: number }>(proj).toArray(),
    players.find({ balanceCents: { $lt: 0 } }).sort({ balanceCents: 1 }).limit(size).project<{ _id: ObjectId; balanceCents: number }>(proj).toArray(),
  ]);
  const names = await namesOf(db, [...rich, ...poor].map((p) => p._id));
  const rank = (list: typeof rich): Ranked[] =>
    list.map((p, i) => ({ rank: i + 1, id: p._id.toHexString(), name: names.get(p._id.toHexString()) ?? "Player", balanceCents: p.balanceCents }));
  return { richest: rank(rich), poorest: rank(poor), richMinUsd, at: Date.now() };
}
