import { requireUser, termsCurrent } from "@/server/auth";
import { getDb } from "@/server/db";
import { HttpError, handle, json } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { inbox } from "@/server/social";

export const GET = handle(async () => {
  const user = await requireUser();
  if (!termsCurrent(user)) throw new HttpError(403, "terms", "Please accept the updated Terms to use chat.");
  await rateLimit("chat-inbox", user._id.toHexString(), 60, 60);
  return json({ ok: true, ...(await inbox(await getDb(), user)) });
});
