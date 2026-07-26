import Link from "next/link";
import {
  ShieldCheck,
  Scale,
  CalendarClock,
  FileStack,
  ScrollText,
  Landmark,
} from "lucide-react";
import { MatterPulse } from "./matter-pulse";

/**
 * Public landing page (Milestone 2A, Part D). Server-rendered and usable without
 * JavaScript. Wording is deliberately careful — no unsupported certification or
 * regulatory-approval claims. The product preview is an original interface
 * composition (Matter Pulse), not stock photography.
 */
const capabilities = [
  { icon: Scale, title: "Matter command", body: "Every matter as a governed workspace — parties, directions, documents and status in one place." },
  { icon: CalendarClock, title: "Deadline intelligence", body: "Court and contractual dates captured, validated and monitored, with provenance and escalation." },
  { icon: FileStack, title: "Documents & bundles", body: "Secure document handling and asynchronous court-bundle generation with a clear audit trail." },
  { icon: Landmark, title: "Financial visibility", body: "Time, WIP and billing surfaced to authorised roles. Legal accounting requires specialist review." },
];

export function Landing() {
  return (
    <div className="min-h-screen bg-paper text-ink">
      {/* Top bar */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-[var(--space-page)] py-5">
        <div className="flex items-center gap-3">
          <div className="grid size-9 place-items-center rounded-[var(--radius-control)] bg-ink font-semibold text-white">
            EL
          </div>
          <span className="font-serif text-lg">Enluka LexSuite</span>
        </div>
        <Link
          href="/login"
          className="rounded-[var(--radius-control)] border border-line px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          Sign in
        </Link>
      </header>

      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-[var(--space-page)] py-12 lg:grid-cols-[1.1fr_0.9fr] lg:py-20">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">
            UK legal-practice operating system
          </p>
          <h1 className="mt-3 max-w-xl font-serif text-4xl leading-tight tracking-tight sm:text-5xl">
            Run every matter with clarity, control and confidence.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-ink">
            Enluka LexSuite brings matters, court deadlines, documents, client
            communication and financial control into one calm, auditable workspace.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/login"
              className="rounded-[var(--radius-control)] bg-brand px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Sign in
            </Link>
            <Link
              href="/request-demo"
              className="rounded-[var(--radius-control)] border border-line px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Request a demonstration
            </Link>
          </div>
          <p className="mt-6 max-w-md text-sm text-muted-ink">
            Built with role-based access and tenant controls. UK GDPR-minded and
            designed to support auditable legal operations.
          </p>
        </div>

        {/* Original interface preview */}
        <div className="lg:justify-self-end">
          <MatterPulse
            urgency="high"
            nextDeadline="Fri 14 Aug, 4:00pm"
            openTasks={6}
            clientSentiment="attention"
            wipPounds={18450}
            canViewFinancials
            unresolvedApprovals={2}
            riskFlags={["Directions deadline unconfirmed", "Bundle generation failed"]}
          />
        </div>
      </section>

      {/* Platform overview */}
      <section className="mx-auto max-w-6xl px-[var(--space-page)] py-12" aria-labelledby="overview-heading">
        <h2 id="overview-heading" className="font-serif text-2xl">
          One workspace for litigation-led practice
        </h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {capabilities.map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.title} className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
                <Icon className="size-5 text-brand" aria-hidden />
                <h3 className="mt-3 font-medium text-ink">{c.title}</h3>
                <p className="mt-1 text-sm text-muted-ink">{c.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Trust & compliance */}
      <section className="border-y border-line bg-surface" aria-labelledby="trust-heading">
        <div className="mx-auto max-w-6xl px-[var(--space-page)] py-12">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 size-6 text-success" aria-hidden />
            <div>
              <h2 id="trust-heading" className="font-serif text-2xl">
                Security and audit, by design
              </h2>
              <p className="mt-3 max-w-3xl text-muted-ink">
                Every material action can be recorded in an immutable audit trail.
                Access is governed by role-based permissions and per-firm tenant
                isolation. Enluka LexSuite is designed to support auditable legal
                operations; legal accounting, AML/KYC and SRA controls require
                specialist review and configuration before live use.
              </p>
              <ul className="mt-4 grid gap-2 text-sm text-ink sm:grid-cols-2">
                <li className="flex items-center gap-2"><ScrollText className="size-4 text-brand" aria-hidden /> Role-based access controls</li>
                <li className="flex items-center gap-2"><ShieldCheck className="size-4 text-brand" aria-hidden /> Per-firm tenant isolation</li>
                <li className="flex items-center gap-2"><ScrollText className="size-4 text-brand" aria-hidden /> Auditable action history</li>
                <li className="flex items-center gap-2"><CalendarClock className="size-4 text-brand" aria-hidden /> Deadline provenance and escalation</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-line bg-surface text-sm text-muted-ink">
        <div className="mx-auto grid max-w-6xl gap-8 px-[var(--space-page)] py-12 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2 text-ink">
              <div className="grid size-7 place-items-center rounded-[var(--radius-control)] bg-ink text-xs font-semibold text-white">EL</div>
              <span className="font-serif">Enluka LexSuite</span>
            </div>
            <p className="mt-3 max-w-xs">
              A UK legal-practice operating system for litigation-led firms — matters, deadlines,
              documents and client care in one auditable workspace.
            </p>
          </div>
          <div>
            <h3 className="font-medium text-ink">Product</h3>
            <ul className="mt-3 space-y-2">
              <li><Link href="/request-demo" className="hover:text-ink">Request a demonstration</Link></li>
              <li><Link href="/login" className="hover:text-ink">Sign in</Link></li>
              <li><Link href="/register" className="hover:text-ink">Register your firm</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="font-medium text-ink">Company</h3>
            <ul className="mt-3 space-y-2">
              <li><Link href="/privacy" className="hover:text-ink">Privacy</Link></li>
              <li><Link href="/terms" className="hover:text-ink">Terms</Link></li>
              <li><Link href="/accessibility" className="hover:text-ink">Accessibility</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="font-medium text-ink">Contact</h3>
            <ul className="mt-3 space-y-2">
              <li><a href="mailto:admin@enluka.org.uk" className="hover:text-ink">admin@enluka.org.uk</a></li>
              <li>+44 (0)20 3695 0000</li>
              <li className="not-italic">
                Enluka Ltd<br />
                86–90 Paul Street<br />
                London EC2A 4NE<br />
                United Kingdom
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-line">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-[var(--space-page)] py-5 sm:flex-row sm:items-center">
            <span>&copy; {new Date().getFullYear()} Enluka Ltd. All rights reserved.</span>
            <span>Registered in England &amp; Wales. UK GDPR-minded, audit-ready.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
