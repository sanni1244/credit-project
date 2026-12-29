import "server-only";
import { createHash } from "node:crypto";
import { connection } from "next/server";
import { z } from "zod";

export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message?: string,
  ) {
    super(message ?? code);
  }
}

export const json = (body: unknown, status = 200, headers?: HeadersInit) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "unknown").trim().slice(0, 64);
}

const secret = process.env.APP_SECRET ?? process.env.MONGODB_URI ?? process.env.MYKEY_MONGODB_URI ?? "dev";
/** One-way hash so raw IPs and emails are never stored in rate-limit keys. */
export const hashKey = (value: string) => createHash("sha256").update(`${secret}|${value}`).digest("hex");

/** Blocks cross-site form posts: state-changing requests must come from this site. */
export function assertSameOrigin(req: Request) {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") throw new HttpError(403, "bad_origin");
  const origin = req.headers.get("origin");
  if (origin) {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    if (!host || new URL(origin).host !== host) throw new HttpError(403, "bad_origin");
  } else if (!site) {
    throw new HttpError(403, "bad_origin");
  }
}

/** Reads a small JSON body and validates it. Rejects big or malformed bodies. */
export async function readJson<T extends z.ZodType>(req: Request, schema: T, maxBytes = 8_192): Promise<z.infer<T>> {
  const type = req.headers.get("content-type") ?? "";
  if (!type.includes("application/json")) throw new HttpError(415, "json_required");
  const text = await req.text();
  if (text.length > maxBytes) throw new HttpError(413, "too_large");
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new HttpError(400, "bad_json");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new HttpError(400, "invalid_input", parsed.error.issues[0]?.message);
  return parsed.data;
}

export function handle(fn: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    // Every API route reads the request, so never prerender one at build time.
    await connection();
    try {
      return await fn(req);
    } catch (e) {
      if (e instanceof HttpError) {
        const headers = e.status === 429 ? { "Retry-After": "60" } : undefined;
        return json({ ok: false, error: e.code, message: e.message }, e.status, headers);
      }
      console.error(e);
      return json({ ok: false, error: "server_error" }, 500);
    }
  };
}
