import type { Metadata } from "next";
import Link from "next/link";
import { RequestDemoForm } from "./request-demo-form";

export const metadata: Metadata = {
  title: "Request a demonstration — Enluka LexSuite",
  description: "See how Enluka LexSuite runs matters, deadlines, documents and client care in one auditable workspace.",
};

export default function RequestDemoPage() {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-[var(--space-page)] py-5">
        <Link href="/" className="flex items-center gap-3">
          <div className="grid size-9 place-items-center rounded-[var(--radius-control)] bg-ink font-semibold text-white">EL</div>
          <span className="font-serif text-lg">Enluka LexSuite</span>
        </Link>
        <Link href="/login" className="rounded-[var(--radius-control)] border border-line px-4 py-2 text-sm font-medium hover:bg-surface">Sign in</Link>
      </header>

      <main className="mx-auto grid max-w-5xl items-start gap-10 px-[var(--space-page)] py-10 lg:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">Book a demonstration</p>
          <h1 className="mt-3 font-serif text-3xl leading-tight sm:text-4xl">See Enluka LexSuite in action</h1>
          <p className="mt-4 max-w-md text-muted-ink">
            Tell us a little about your firm and we&apos;ll arrange a tailored walkthrough of matters,
            court-deadline intelligence, document workflows and client care — with your questions in mind.
          </p>
          <ul className="mt-6 space-y-2 text-sm text-ink">
            <li>• A guided tour of the workspace</li>
            <li>• How deadlines, bundles and audit trails work</li>
            <li>• Security, tenant isolation and UK GDPR posture</li>
          </ul>
          <p className="mt-8 text-sm text-muted-ink">
            Prefer email? <a href="mailto:admin@enluka.org.uk" className="text-brand-700 hover:underline">admin@enluka.org.uk</a>
          </p>
        </div>

        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6">
          <RequestDemoForm />
        </div>
      </main>
    </div>
  );
}
