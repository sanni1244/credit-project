import { connection } from "next/server";
import { getDb, hasDb } from "@/server/db";
import { json } from "@/server/http";

export async function GET() {
  await connection();
  if (!hasDb()) return json({ ok: true, mongo: "not configured" });
  try {
    const db = await getDb();
    await db.command({ ping: 1 });
    return json({ ok: true, mongo: "connected" });
  } catch {
    return json({ ok: false, mongo: "error" }, 503);
  }
}
