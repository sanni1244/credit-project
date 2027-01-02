// Sends an event to the SEO tracker (https://sanni-seo-tracker.vercel.app). Never pass emails or names.
export function track(name: string, props?: Record<string, string | number | boolean>) {
  if (typeof window === "undefined") return;
  (window as unknown as { seoTrack?: (n: string, p?: Record<string, string | number | boolean>) => void }).seoTrack?.(name, props);
}
