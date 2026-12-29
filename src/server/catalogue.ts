import "server-only";
import data from "@/generated/catalogue.json";
import type { CatalogueFile, RawItem } from "@/lib/catalogue-types";

const file = data as CatalogueFile;
export const serverItems = new Map<number, RawItem>(file.items.map((it) => [it.i, it]));
