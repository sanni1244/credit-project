import { categoryCounts } from "@/server/catalogue";
import { publicCache } from "@/server/cache";
import { handle } from "@/server/http";

export const GET = handle(async () => Response.json({ categories: await categoryCounts(false) }, { headers: publicCache }));
