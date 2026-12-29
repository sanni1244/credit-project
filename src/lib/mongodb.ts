import "server-only";
import { MongoClient } from "mongodb";

// Set MONGODB_URI (or Vercel's MYKEY_MONGODB_URI) in .env.local (never commit it). Without it, the game runs on local storage only.
const uri = process.env.MONGODB_URI ?? process.env.MYKEY_MONGODB_URI;
const globalForMongo = globalThis as unknown as { _mongo?: Promise<MongoClient> };

export function getMongo(): Promise<MongoClient> | null {
  if (!uri) return null;
  globalForMongo._mongo ??= new MongoClient(uri).connect();
  return globalForMongo._mongo;
}

export async function getDb() {
  const client = await getMongo();
  return client?.db(process.env.MONGODB_DB ?? "spend_game") ?? null;
}
