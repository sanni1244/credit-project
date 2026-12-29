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
      <section className="bg-emerald-950 px-4 py-6 text-center text-white">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          Billion <span className="text-amber-300">Dollar Man</span>
        </h1>
        <p className="mx-auto mt-2 max-w-xl text-sm text-emerald-100 sm:text-base">
          You have ${(GAME.fortuneUsd / 1e9).toFixed(0)} billion, the fortune of the world&apos;s richest man. Spend
          it on real things at real prices, from a Big Mac to superyachts, jets, companies and whole countries.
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
