import Link from "next/link";
import type { ReactNode } from "react";

/** Shared shell for public legal/info pages (privacy, terms, accessibility). */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-[var(--space-page)] py-5">
        <Link href="/" className="flex items-center gap-3">
          <div className="grid size-9 place-items-center rounded-[var(--radius-control)] bg-ink font-semibold text-white">EL</div>
          <span className="font-serif text-lg">Enluka LexSuite</span>
        </Link>
        <Link href="/request-demo" className="rounded-[var(--radius-control)] border border-line px-4 py-2 text-sm font-medium hover:bg-surface">Request a demo</Link>
      </header>
      <main className="mx-auto max-w-3xl px-[var(--space-page)] py-8">
        <h1 className="font-serif text-3xl">{title}</h1>
        <p className="mt-2 text-sm text-muted-ink">Last updated {updated}</p>
        <div className="prose-sm mt-8 space-y-4 text-ink [&_h2]:mt-8 [&_h2]:font-serif [&_h2]:text-xl [&_p]:text-muted-ink">
          {children}
        </div>
        <p className="mt-10 text-sm text-muted-ink">
          Questions? Contact <a href="mailto:admin@enluka.org.uk" className="text-brand-700 hover:underline">admin@enluka.org.uk</a>.
        </p>
      </main>
    </div>
  );
}
