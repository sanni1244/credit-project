import Link from "next/link";
import { Game } from "@/components/Game";
import { GAME } from "@/config/game";
import { SITE } from "@/config/site";

const jsonLd = {
  "@context": "https://schema.org",
  "@type": ["VideoGame", "WebApplication"],
  name: SITE.name,
  url: SITE.url,
  description: SITE.description,
  image: `${SITE.url}/opengraph-image.png`,
  applicationCategory: "GameApplication",
  genre: ["Simulation", "Casual"],
  gamePlatform: "Web browser",
  operatingSystem: "Any",
  inLanguage: "en",
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

export default function Home() {
  return (
    <main id="main" tabIndex={-1} className="min-h-screen bg-zinc-50 text-zinc-900 outline-none dark:bg-zinc-950 dark:text-zinc-100">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <section className="relative overflow-hidden bg-emerald-950 px-4 pb-6 pt-6 text-center text-white sm:pb-8 sm:pt-9">
        <div aria-hidden className="pointer-events-none absolute -top-24 left-1/2 h-64 w-[42rem] -translate-x-1/2 rounded-full bg-amber-300/15 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgb(255_255_255/0.07)_1px,transparent_0)] [background-size:22px_22px]" />
        <p className="relative mx-auto mb-3 w-fit rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-100 ring-1 ring-white/10">
          A free money game
        </p>
        <h1 className="relative text-3xl font-extrabold tracking-tight sm:text-5xl">
          Billion <span className="bg-gradient-to-b from-yellow-200 to-amber-400 bg-clip-text text-transparent">Dollar Man</span>
        </h1>
        <p className="relative mx-auto mt-3 max-w-xl text-sm text-emerald-100/90 sm:text-base">
          You have ${(GAME.fortuneUsd / 1e9).toFixed(0)} billion, the fortune of the world&apos;s richest man. Spend it on real
          things at real prices, from a Big Mac to superyachts, jets, companies and whole countries.
        </p>
      </section>
      <Game />
      <footer className="border-t border-black/5 px-4 py-8 text-center text-xs text-zinc-500 dark:border-white/10">
        <p>A parody game. Not linked to Elon Musk or any company named. Prices are estimates.</p>
        <nav aria-label="Legal" className="mt-2 flex justify-center gap-4">
          <Link href="/terms" className="hover:text-zinc-900 hover:underline dark:hover:text-white">
            Terms
          </Link>
          <Link href="/privacy" className="hover:text-zinc-900 hover:underline dark:hover:text-white">
            Privacy
          </Link>
        </nav>
      </footer>
    </main>
  );
}
