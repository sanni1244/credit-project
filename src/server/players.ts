import "server-only";
import { ObjectId, type Db } from "mongodb";
import { GAME } from "@/config/game";
import { buyLimit, dayKey, fortuneCents, gateCents, ownedGroupsOf, priceCents, type BlockReason } from "@/lib/rules";
import { getItems } from "./catalogue";
import { HttpError } from "./http";

export type PlayerDoc = {
  _id: ObjectId; // same as the user's id
  balanceCents: number;
  owned: Record<string, number>;
  today: { day: string; counts: Record<string, number> };
  version: number;
  importedGuest: boolean;
  createdAt: Date;
  updatedAt: Date;
};

const fresh = (userId: ObjectId): PlayerDoc => ({
  _id: userId,
  balanceCents: fortuneCents,
  owned: {},
  today: { day: dayKey(), counts: {} },
  version: 0,
  importedGuest: false,
  createdAt: new Date(),
  updatedAt: new Date(),
});

export const publicPlayer = (p: PlayerDoc) => ({
  balanceCents: p.balanceCents,
  owned: p.owned,
  today: p.today,
  version: p.version,
  importedGuest: p.importedGuest,
});

export async function loadPlayer(db: Db, userId: ObjectId): Promise<PlayerDoc> {
  const col = db.collection<PlayerDoc>("players");
  const found = await col.findOne({ _id: userId });
  if (found) return found;
  const p = fresh(userId);
  await col.updateOne({ _id: userId }, { $setOnInsert: p }, { upsert: true });
  return (await col.findOne({ _id: userId }))!;
}

type Changed = {
  next: Partial<Pick<PlayerDoc, "balanceCents" | "owned" | "today" | "importedGuest">>;
  result: unknown;
};
type Change = (p: PlayerDoc) => Changed | Promise<Changed>;

/** Applies a change with optimistic locking, retrying if another request changed the player first. */
async function mutate(db: Db, userId: ObjectId, change: Change) {
  const col = db.collection<PlayerDoc>("players");
  for (let attempt = 0; attempt < 5; attempt++) {
    const p = await loadPlayer(db, userId);
    const { next, result } = await change(p);
    const res = await col.findOneAndUpdate(
      { _id: userId, version: p.version },
      { $set: { ...next, updatedAt: new Date() }, $inc: { version: 1 } },
      { returnDocument: "after" },
    );
    if (res) return { player: res, result };
  }
  throw new HttpError(409, "busy", "Too many changes at once. Try again.");
}

function rollDay(p: PlayerDoc) {
  return p.today.day === dayKey() ? p.today : { day: dayKey(), counts: {} };
}

export async function trade(
  db: Db,
  userId: ObjectId,
  adultOk: boolean,
  itemId: number,
  side: "buy" | "sell",
  want: number,
) {
  const item = (await getItems([itemId])).get(itemId);
  if (!item) throw new HttpError(404, "unknown_item");
  const cost = priceCents(item);

  const out = await mutate(db, userId, async (p) => {
    const items = await getItems([itemId, ...Object.keys(p.owned).map(Number)]);
    const today = rollDay(p);
    const key = String(item.i);
    const have = p.owned[key] ?? 0;
    let qty: number;
    let reason: BlockReason | undefined;
    let balanceCents = p.balanceCents;
    const owned = { ...p.owned };
    const counts = { ...today.counts };

    if (side === "buy") {
      const lim = buyLimit(
        { balanceCents, owned, today, signedUp: true, adultAllowed: adultOk },
        item,
        want,
        ownedGroupsOf(owned, items),
      );
      qty = lim.qty;
      reason = lim.reason;
      balanceCents -= cost * qty;
      if (qty > 0) {
        owned[key] = have + qty;
        counts[key] = (counts[key] ?? 0) + qty;
      }
    } else {
      qty = Math.min(have, want);
      balanceCents += cost * qty;
      if (have - qty > 0) owned[key] = have - qty;
      else delete owned[key];
    }
    if (balanceCents < 0 || balanceCents > fortuneCents) throw new HttpError(409, "bad_balance");
    return {
      next: { balanceCents, owned, today: { day: today.day, counts } },
      result: { qty, reason },
    };
  });

  const { qty } = out.result as { qty: number };
  if (qty > 0) {
    await db.collection("trades").insertOne({ userId, itemId, side, qty, cents: cost * qty, at: new Date() });
  }
  return out;
}

export async function resetPlayer(db: Db, userId: ObjectId) {
  return mutate(db, userId, () => ({
    next: publicPlayerFresh(),
    result: null,
  }));
}

function publicPlayerFresh() {
  return { balanceCents: fortuneCents, owned: {}, today: { day: dayKey(), counts: {} } };
}

/** Moves a guest's local purchases into a new account once, re-checking every item and the guest limit. */
export async function importGuest(
  db: Db,
  userId: ObjectId,
  adultOk: boolean,
  guestOwned: Record<string, number>,
) {
  const wanted = Object.keys(guestOwned).slice(0, 6000).map(Number);
  return mutate(db, userId, async (p) => {
    const items = await getItems([...wanted, ...Object.keys(p.owned).map(Number)]);
    if (p.importedGuest || Object.keys(p.owned).length > 0) {
      return { next: { importedGuest: true }, result: { imported: 0 } };
    }
    let balanceCents = p.balanceCents;
    const owned: Record<string, number> = {};
    const today = rollDay(p);
    const counts: Record<string, number> = { ...today.counts };
    let imported = 0;
    for (const [id, n] of Object.entries(guestOwned)) {
      const item = items.get(Number(id));
      if (!item) continue;
      const lim = buyLimit(
        { balanceCents, owned, today: { day: today.day, counts }, signedUp: false, adultAllowed: adultOk },
        item,
        n,
        ownedGroupsOf(owned, items),
      );
      if (lim.qty <= 0) continue;
      balanceCents -= priceCents(item) * lim.qty;
      owned[id] = lim.qty;
      counts[id] = (counts[id] ?? 0) + lim.qty;
      imported += lim.qty;
    }
    if (fortuneCents - balanceCents > gateCents) throw new HttpError(400, "guest_limit");
    return { next: { balanceCents, owned, today: { day: today.day, counts }, importedGuest: true }, result: { imported } };
  });
}

export const maxQty = GAME.maxQtyPerRequest;
