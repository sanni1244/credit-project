import type { MetadataRoute } from "next";
import { SITE } from "@/config/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE.url, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE.url}/terms`, changeFrequency: "monthly", priority: 0.3 },
    { url: `${SITE.url}/privacy`, changeFrequency: "monthly", priority: 0.3 },
  ];
}
