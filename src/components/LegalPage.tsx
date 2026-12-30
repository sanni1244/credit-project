import { ArrowLeft, FileText } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { TERMS_UPDATED, TERMS_VERSION } from "@/config/legal";
import { SITE } from "@/config/site";

export function LegalPage({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <main id="main" tabIndex={-1} className="min-h-screen bg-zinc-50 text-zinc-900 outline-none dark:bg-zinc-950 dark:text-zinc-100">
      <header className="relative overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-700 px-4 pb-20 pt-6 text-white">
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-amber-300/15 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgb(255_255_255/0.06)_1px,transparent_0)] [background-size:22px_22px]" />
        <div className="relative mx-auto max-w-3xl">
          <Link href="/" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/10 px-4 text-xs font-semibold ring-1 ring-white/15 hover:bg-white/20">
            <ArrowLeft aria-hidden className="h-4 w-4" />
            {`Back to ${SITE.name}`}
          </Link>
          <div className="mt-8 flex items-center gap-3">
            <span aria-hidden className="grid h-11 w-11 place-items-center rounded-2xl bg-white/10 ring-1 ring-white/15">
              <FileText className="h-5 w-5 text-amber-200" />
            </span>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
          </div>
          <p className="mt-3 inline-flex rounded-full bg-black/20 px-3 py-1 text-xs text-emerald-100 ring-1 ring-white/10">
            {`Version ${TERMS_VERSION} · Updated ${TERMS_UPDATED}`}
          </p>
        </div>
      </header>

      <article className="relative mx-auto -mt-12 max-w-3xl px-4 pb-16">
        <div className="rounded-3xl bg-white p-6 shadow-[0_20px_50px_-25px_rgb(0_0_0/0.35)] ring-1 ring-black/5 sm:p-10 dark:bg-zinc-900 dark:ring-white/10">
          <p className="text-lg leading-relaxed text-zinc-700 dark:text-zinc-300">{intro}</p>
          <div
            className="legal mt-8 space-y-8 text-[15px] leading-7 text-zinc-700 dark:text-zinc-300
              [&_h2]:mb-3 [&_h2]:flex [&_h2]:items-center [&_h2]:gap-2 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-zinc-900 dark:[&_h2]:text-white
              [&_section]:border-t [&_section]:border-black/5 [&_section]:pt-6 dark:[&_section]:border-white/10
              [&_li]:relative [&_li]:pl-5 [&_li]:before:absolute [&_li]:before:left-0 [&_li]:before:top-[0.7em] [&_li]:before:h-1.5 [&_li]:before:w-1.5 [&_li]:before:rounded-full [&_li]:before:bg-emerald-500 [&_ul]:space-y-2
              [&_a]:font-semibold [&_a]:text-emerald-700 [&_a]:underline [&_a]:underline-offset-2 dark:[&_a]:text-emerald-400"
          >
            {children}
          </div>
          <p className="mt-10 rounded-2xl bg-zinc-50 p-4 text-sm text-zinc-500 dark:bg-white/5">
            {SITE.contactEmail ? (
              <>
                Questions? Email <a className="font-semibold text-emerald-700 underline dark:text-emerald-400" href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>.
              </>
            ) : (
              "A contact email for questions will be added here soon."
            )}
          </p>
        </div>
        <nav aria-label="Legal" className="mt-6 flex justify-center gap-4 text-sm text-zinc-500">
          <Link href="/terms" className="hover:text-zinc-900 hover:underline dark:hover:text-white">Terms</Link>
          <Link href="/privacy" className="hover:text-zinc-900 hover:underline dark:hover:text-white">Privacy</Link>
        </nav>
      </article>
    </main>
  );
}
