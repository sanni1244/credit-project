import "server-only";
import { MongoClient, type Db } from "mongodb";

// Vercel's MongoDB integration sets MYKEY_MONGODB_URI; MONGODB_URI also works. Never commit either.
const uri = process.env.MONGODB_URI ?? process.env.MYKEY_MONGODB_URI;
const dbName = process.env.MONGODB_DB ?? "billion_dollar_man";

const g = globalThis as unknown as { _mongo?: Promise<MongoClient>; _indexes?: Promise<void> };

export function hasDb() {
  return Boolean(uri);
}

async function ensureIndexes(db: Db) {
  await Promise.all([
    db.collection("users").createIndex({ email: 1 }, { unique: true }),
    db.collection("sessions").createIndex({ tokenHash: 1 }, { unique: true }),
    db.collection("sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("trades").createIndex({ userId: 1, at: -1 }),
    db.collection("visitors").createIndex({ lastSeen: -1 }),
    db.collection("visitorDays").createIndex({ v: 1, d: 1 }, { unique: true }),
    db.collection("visitorDays").createIndex({ d: 1 }),
    db.collection("rateLimits").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("messages").createIndex({ ch: 1, at: -1 }),
    db.collection("messages").createIndex({ pair: 1, at: -1 }),
    db.collection("blocks").createIndex({ by: 1, who: 1 }, { unique: true }),
    db.collection("players").createIndex({ balanceCents: -1 }),
    db.collection("players").createIndex({ lastSeenAt: -1 }),
  ]);
}

export async function getDb(): Promise<Db> {
  if (!uri) throw new Error("Database is not configured");
  g._mongo ??= new MongoClient(uri, { maxPoolSize: 10, serverSelectionTimeoutMS: 8000 }).connect().catch((e) => {
    g._mongo = undefined;
    throw e;
  });
  const db = (await g._mongo).db(dbName);
  g._indexes ??= ensureIndexes(db).catch((e) => {
    g._indexes = undefined;
    throw e;
  });
  await g._indexes;
  return db;
}
