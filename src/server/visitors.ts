import "server-only";
import type { Db } from "mongodb";
import { dayKey } from "@/lib/rules";

type Settings = { _id: "site"; countingEnabled: boolean };
const ONLINE_MS = 75_000;

export async function getSettings(db: Db): Promise<Settings> {
  const doc = await db.collection<Settings>("settings").findOne({ _id: "site" });
  return doc ?? { _id: "site", countingEnabled: true };
}

export async function setCounting(db: Db, countingEnabled: boolean) {
  await db.collection<Settings>("settings").updateOne({ _id: "site" }, { $set: { countingEnabled } }, { upsert: true });
}

/** Records one heartbeat from an anonymous visitor id. No IP or personal data is stored. */
export async function recordHeartbeat(db: Db, visitorId: string) {
  const now = new Date();
  await Promise.all([
    db
      .collection<{ _id: string; firstSeen: Date; lastSeen: Date }>("visitors")
      .updateOne({ _id: visitorId }, { $set: { lastSeen: now }, $setOnInsert: { firstSeen: now } }, { upsert: true }),
    db.collection("visitorDays").updateOne({ v: visitorId, d: dayKey(now) }, { $setOnInsert: { v: visitorId, d: dayKey(now) } }, { upsert: true }),
  ]);
}

const daysAgo = (n: number) => dayKey(new Date(Date.now() - n * 86_400_000));

async function uniqueSince(db: Db, fromDay: string) {
  const res = await db
    .collection("visitorDays")
    .aggregate<{ n: number }>([{ $match: { d: { $gte: fromDay } } }, { $group: { _id: "$v" } }, { $count: "n" }])
    .toArray();
  return res[0]?.n ?? 0;
}

export async function visitorStats(db: Db) {
  const [now, today, week, month, allTime, players, settings] = await Promise.all([
    db.collection("visitors").countDocuments({ lastSeen: { $gte: new Date(Date.now() - ONLINE_MS) } }),
    db.collection("visitorDays").countDocuments({ d: dayKey() }),
    uniqueSince(db, daysAgo(6)),
    uniqueSince(db, daysAgo(29)),
    db.collection("visitors").estimatedDocumentCount(),
    db.collection("users").estimatedDocumentCount(),
    getSettings(db),
  ]);
  return { now, today, week, month, allTime, players, countingEnabled: settings.countingEnabled };
}
