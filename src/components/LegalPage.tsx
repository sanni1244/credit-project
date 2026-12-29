import Link from "next/link";
import type { ReactNode } from "react";
import { TERMS_UPDATED, TERMS_VERSION } from "@/config/legal";
import { SITE } from "@/config/site";

export function LegalPage({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <main id="main" tabIndex={-1} className="min-h-screen bg-zinc-50 px-4 py-10 text-zinc-900 outline-none dark:bg-zinc-950 dark:text-zinc-100">
      <article className="mx-auto max-w-2xl rounded-3xl bg-white p-6 shadow-sm ring-1 ring-black/5 sm:p-10 dark:bg-zinc-900 dark:ring-white/10">
        <Link href="/" className="text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-400">
          {`Back to ${SITE.name}`}
        </Link>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-zinc-500">{`Version ${TERMS_VERSION}, last updated ${TERMS_UPDATED}`}</p>
        <p className="mt-4 text-zinc-700 dark:text-zinc-300">{intro}</p>
        <div className="legal mt-6 space-y-6 text-[15px] leading-relaxed text-zinc-700 dark:text-zinc-300 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-zinc-900 dark:[&_h2]:text-white [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1">
          {children}
        </div>
        <p className="mt-10 border-t border-black/5 pt-4 text-sm text-zinc-500 dark:border-white/10">
          {SITE.contactEmail ? (
            <>
              Questions? Email <a className="text-emerald-700 underline dark:text-emerald-400" href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>.
            </>
          ) : (
            "A contact email for questions will be added here soon."
          )}
        </p>
      </article>
    </main>
  );
}
