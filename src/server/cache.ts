import "server-only";

/** Shared on Vercel's network for a minute, then served stale while it refreshes. */
export const publicCache = { "Cache-Control": "public, max-age=30, s-maxage=60, stale-while-revalidate=600" };
export const privateCache = { "Cache-Control": "private, max-age=30" };
