import { connection } from "next/server";
import { getDb } from "@/lib/mongodb";

export async function GET() {
  await connection();
  try {
    const db = await getDb();
    if (!db) return Response.json({ ok: true, mongo: "not configured" });
    await db.command({ ping: 1 });
    return Response.json({ ok: true, mongo: "connected" });
  } catch {
    return Response.json({ ok: false, mongo: "error" }, { status: 503 });
  }
}
