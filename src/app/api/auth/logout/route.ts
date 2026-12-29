import { endSession } from "@/server/auth";
import { assertSameOrigin, handle, json } from "@/server/http";

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  await endSession();
  return json({ ok: true });
});
