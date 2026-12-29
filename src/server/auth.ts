import "server-only";
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { getDb } from "./db";
import { HttpError } from "./http";
import { TERMS_VERSION } from "@/config/legal";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number, opts: object) => Promise<Buffer>;
const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const COOKIE = "bdm_session";
const SESSION_DAYS = 30;

export type UserDoc = {
  _id: ObjectId;
  email: string;
  name: string;
  passwordHash: string;
  /** The player confirmed they are 18 or older. */
  adultOk: boolean;
  adultConfirmedAt?: Date;
  /** Which version of the Terms the player last accepted. */
  termsVersion?: string;
  termsAcceptedAt?: Date;
  createdAt: Date;
};
type SessionDoc = { _id?: ObjectId; tokenHash: string; userId: ObjectId; createdAt: Date; expiresAt: Date };

export const emailSchema = z.string().trim().toLowerCase().max(254).email("Enter a valid email");
export const passwordSchema = z
  .string()
  .min(8, "Password needs at least 8 characters")
  .max(128, "Password is too long");
export const nameSchema = z
  .string()
  .trim()
  .min(2, "Name needs at least 2 characters")
  .max(24, "Name is too long")
  .regex(/^[\p{L}\p{N} _.-]+$/u, "Use letters, numbers, spaces, dots, dashes or underscores");

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await scrypt(password.normalize("NFKC"), salt, 64, SCRYPT);
  return `scrypt$${salt.toString("base64")}$${key.toString("base64")}`;
}

// Used when the email is unknown, so a wrong email takes as long as a wrong password.
const DUMMY = "scrypt$AAAAAAAAAAAAAAAAAAAAAA==$" + Buffer.alloc(64).toString("base64");

export async function verifyPassword(password: string, stored: string | undefined) {
  const [scheme, saltB64, keyB64] = (stored ?? DUMMY).split("$");
  if (scheme !== "scrypt" || !saltB64 || !keyB64) return false;
  const expected = Buffer.from(keyB64, "base64");
  const actual = await scrypt(password.normalize("NFKC"), Buffer.from(saltB64, "base64"), expected.length, SCRYPT);
  return stored !== undefined && timingSafeEqual(actual, expected);
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export async function startSession(userId: ObjectId) {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_DAYS * 86_400_000);
  const db = await getDb();
  await db.collection<SessionDoc>("sessions").insertOne({ tokenHash: sha256(token), userId, createdAt: now, expiresAt });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.collection("sessions").deleteOne({ tokenHash: sha256(token) });
  }
  jar.delete(COOKIE);
}

export async function currentUser(): Promise<UserDoc | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const db = await getDb();
  const session = await db
    .collection<SessionDoc>("sessions")
    .findOne({ tokenHash: sha256(token), expiresAt: { $gt: new Date() } });
  if (!session) return null;
  return db.collection<UserDoc>("users").findOne({ _id: session.userId });
}

export async function requireUser() {
  const user = await currentUser();
  if (!user) throw new HttpError(401, "signed_out", "Please log in.");
  return user;
}

const adminEmails = () =>
  new Set(
    (process.env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );

export const isAdmin = (user: Pick<UserDoc, "email"> | null) => Boolean(user && adminEmails().has(user.email));

export async function requireAdmin() {
  const user = await requireUser();
  if (!isAdmin(user)) throw new HttpError(403, "not_admin");
  return user;
}

export const termsCurrent = (u: Pick<UserDoc, "termsVersion">) => u.termsVersion === TERMS_VERSION;

/** 18+ items only for players who confirmed their age and accepted the current Terms. */
export const adultAllowed = (u: UserDoc | null) => Boolean(u && u.adultOk && termsCurrent(u));

export const publicUser = (u: UserDoc) => ({
  name: u.name,
  email: u.email,
  adultOk: adultAllowed(u),
  needsTerms: !termsCurrent(u),
  isAdmin: isAdmin(u),
});
