"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { SiteHeader, SiteFooter } from "@/components/marketing/site-chrome";
import { Reveal, CountUp } from "@/components/marketing/reveal";
import {
  Scale,
  CalendarClock,
  FileStack,
  Landmark,
  ShieldCheck,
  Fingerprint,
  History,
  Building2,
  ArrowRight,
} from "lucide-react";

const IMG = {
  hero: "/images/hero-library.svg",
  chambers: "/images/chambers-desk.png",
  signing: "/images/signing-counsel.svg",
};

/* ------------------------------ Rotating word ------------------------------ */
const ROTATING = ["clarity", "control", "confidence", "provenance"];

function RotatingWord() {
  const [i, setI] = useState(0);
  const [fading, setFading] = useState(false);
  useEffect(() => {
    const t = setInterval(() => {
      setFading(true);
      setTimeout(() => {
        setI((n) => (n + 1) % ROTATING.length);
        setFading(false);
      }, 350);
    }, 2600);
    return () => clearInterval(t);
  }, []);
  return (
    <span
      className={`text-[var(--brass-300)] transition-opacity duration-300 ${
        fading ? "opacity-0" : "opacity-100"
      }`}
    >
      {ROTATING[i]}
    </span>
  );
}

/* --------------------------- Live Matter Pulse card ------------------------ */
const ATTENTION_ITEMS = [
  "Directions deadline needs confirmation",
  "Bundle generation completed for Reyes v Halton",
  "Client account transfer awaiting cashier review",
  "Counsel note extracted, 2 dates to verify",
];

function MatterPulseCard() {
  const [item, setItem] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setItem((n) => (n + 1) % ATTENTION_ITEMS.length), 3400);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="w-full max-w-md rounded-[var(--radius-card)] border border-white/15 bg-[var(--ink-950)]/80 p-6 text-white shadow-[var(--shadow-deep)] backdrop-blur-xl">
      <div className="flex items-center justify-between">
        <h3 className="text-xl">Matter Pulse</h3>
        <span className="flex items-center gap-2 rounded-full border border-[var(--brass-500)]/50 px-3 py-1 text-xs text-[var(--brass-300)]">
          <span className="pulse-dot size-2 rounded-full bg-[var(--brass-300)]" />
          Live
        </span>
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 text-sm">
        <div>
          <dt className="font-data text-[11px] uppercase tracking-[.14em] text-white/50">Next deadline</dt>
          <dd className="mt-1.5 font-medium">Fri 14 Aug, 4:00pm</dd>
        </div>
        <div>
          <dt className="font-data text-[11px] uppercase tracking-[.14em] text-white/50">Open tasks</dt>
          <dd className="mt-1.5 font-medium">6</dd>
        </div>
        <div>
          <dt className="font-data text-[11px] uppercase tracking-[.14em] text-white/50">Client signal</dt>
          <dd className="mt-1.5 font-medium text-[var(--brass-300)]">Needs attention</dd>
        </div>
        <div>
          <dt className="font-data text-[11px] uppercase tracking-[.14em] text-white/50">Unbilled WIP</dt>
          <dd className="mt-1.5 font-data font-medium">£18,450</dd>
        </div>
      </dl>

      <div className="mt-6 border-t border-white/10 pt-4">
        <p className="font-data text-[11px] uppercase tracking-[.14em] text-white/50">Attention</p>
        <p key={item} className="reveal is-visible mt-2 text-sm text-white/85">
          {ATTENTION_ITEMS[item]}
        </p>
      </div>
    </div>
  );
}

/* --------------------------------- Sections -------------------------------- */

const FEATURES = [
  {
    icon: Scale,
    title: "Matter command",
    body: "Every matter as a governed workspace. Parties, directions, documents, chronology and status in one place, with nothing hidden in inboxes.",
  },
  {
    icon: CalendarClock,
    title: "Deadline intelligence",
    body: "Court and contractual dates captured, validated and monitored, with provenance beside every extracted date and escalation before anything slips.",
  },
  {
    icon: FileStack,
    title: "Documents and bundles",
    body: "Secure document handling with versioning, and asynchronous court bundle generation that paginates, indexes and leaves a clear audit trail.",
  },
  {
    icon: Landmark,
    title: "Financial visibility",
    body: "Time, WIP and billing surfaced to authorised roles only. Legal accounting is designed as a separately reviewed, double entry subsystem.",
  },
];

const SECURITY_POINTS = [
  { icon: Fingerprint, label: "Role-based access controls" },
  { icon: Building2, label: "Per-firm tenant isolation" },
  { icon: History, label: "Auditable action history" },
  { icon: ShieldCheck, label: "Deadline provenance and escalation" },
];

export function Landing() {
  return (
    <main className="min-h-screen bg-[var(--paper)]">
      <SiteHeader dark />

      {/* ================================ HERO =============================== */}
      <section className="relative flex min-h-[92vh] items-center overflow-hidden bg-[var(--ink-950)]">
        <div className="absolute inset-0 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={IMG.hero}
            alt=""
            className="hero-photo h-full w-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[var(--ink-950)] via-[var(--ink-950)]/75 to-[var(--ink-950)]/30" />
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[var(--ink-950)] to-transparent" />
        </div>

        <div className="relative mx-auto grid w-full max-w-7xl items-center gap-14 px-6 pb-20 pt-32 lg:grid-cols-[1.1fr_.9fr]">
          <div>
            <Reveal>
              <p className="font-data text-xs uppercase tracking-[.24em] text-[var(--brass-300)]">
                UK legal-practice operating system
              </p>
              <div className="docket-rule mt-4" />
            </Reveal>
            <Reveal delay={1}>
              <h1 className="mt-7 max-w-2xl text-5xl leading-[1.06] text-white sm:text-6xl lg:text-7xl">
                Run every matter with <RotatingWord />.
              </h1>
            </Reveal>
            <Reveal delay={2}>
              <p className="mt-7 max-w-xl text-lg leading-8 text-white/70">
                Enluka LexSuite brings matters, court deadlines, documents,
                client communication and financial control into one calm,
                auditable workspace built for litigation-led practice.
              </p>
            </Reveal>
            <Reveal delay={3}>
              <div className="mt-9 flex flex-wrap gap-4">
                <Link
                  href="/request-demo"
                  className="group inline-flex items-center gap-2 rounded-[var(--radius-control)] bg-[var(--brass-500)] px-6 py-3.5 font-semibold text-[var(--ink-950)] transition hover:bg-[var(--brass-300)]"
                >
                  Request a demonstration
                  <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
                </Link>
                <Link
                  href="/login"
                  className="rounded-[var(--radius-control)] border border-white/25 px-6 py-3.5 font-medium text-white transition hover:border-[var(--brass-300)] hover:text-[var(--brass-300)]"
                >
                  Sign in
                </Link>
              </div>
              <p className="mt-6 text-sm text-white/45">
                Built with role-based access and tenant controls. UK GDPR-minded
                and designed to support auditable legal operations.
              </p>
            </Reveal>
          </div>

          <Reveal delay={2} className="hidden justify-self-end lg:block">
            <MatterPulseCard />
          </Reveal>
        </div>
      </section>

      {/* ============================ STATS BAND ============================= */}
      <section className="border-b border-[var(--line)] bg-[var(--surface)]">
        <div className="mx-auto grid max-w-7xl gap-8 px-6 py-14 sm:grid-cols-3">
          {[
            { end: 12000, suffix: "+", label: "Deadlines monitored with provenance" },
            { end: 98, suffix: "%", label: "Bundles generated without manual repagination" },
            { end: 40, suffix: "%", label: "Less time lost to matter administration" },
          ].map((s, i) => (
            <Reveal key={s.label} delay={(i % 3) as 0 | 1 | 2}>
              <div className="border-l-2 border-[var(--brass-500)] pl-5">
                <div className="font-data text-4xl font-medium text-[var(--ink-950)]">
                  <CountUp end={s.end} suffix={s.suffix} />
                </div>
                <p className="mt-2 text-sm text-[var(--ink-800)]/70">{s.label}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <p className="mx-auto max-w-7xl px-6 pb-6 text-xs text-[var(--ink-800)]/40">
          Illustrative programme metrics. Replace with verified figures before launch.
        </p>
      </section>

      {/* ============================== PLATFORM ============================= */}
      <section id="platform" className="mx-auto max-w-7xl px-6 py-24">
        <Reveal>
          <p className="font-data text-xs uppercase tracking-[.24em] text-[var(--brand-700)]">Platform</p>
          <div className="docket-rule mt-4" />
          <h2 className="mt-6 max-w-2xl text-4xl leading-tight sm:text-5xl">
            One workspace for litigation-led practice
          </h2>
        </Reveal>

        <div className="mt-14 grid gap-6 md:grid-cols-2">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={(i % 2) as 0 | 1}>
              <div className="group h-full rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)] p-8 transition duration-300 hover:-translate-y-1 hover:border-[var(--brass-500)]/50 hover:shadow-[var(--shadow-soft)]">
                <div className="grid size-12 place-items-center rounded-xl bg-[var(--ink-950)] text-[var(--brass-300)] transition group-hover:bg-[var(--mahogany-700)]">
                  <f.icon className="size-5" />
                </div>
                <h3 className="mt-6 text-2xl">{f.title}</h3>
                <p className="mt-3 leading-7 text-[var(--ink-800)]/75">{f.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ======================= EDITORIAL IMAGE SPLIT ======================= */}
      <section className="bg-[var(--ink-950)] text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-14 px-6 py-24 lg:grid-cols-2">
          <Reveal>
            <div className="relative">
              <div className="relative aspect-[4/5] overflow-hidden rounded-[var(--radius-card)]">
                <Image
                  src={IMG.chambers}
                  alt="A legal team reviewing a matter at a desk, with scales of justice, law books and a laptop"
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover transition duration-700 hover:scale-105"
                />
              </div>
              <div className="absolute -bottom-4 -right-4 -z-10 h-full w-full rounded-[var(--radius-card)] border border-[var(--brass-500)]/60" />
            </div>
          </Reveal>
          <Reveal delay={1}>
            <p className="font-data text-xs uppercase tracking-[.24em] text-[var(--brass-300)]">
              Built for how practice actually works
            </p>
            <div className="docket-rule mt-4" />
            <h2 className="mt-6 text-4xl leading-tight text-white sm:text-5xl">
              The rigour of chambers. The pace of modern operations.
            </h2>
            <p className="mt-6 max-w-lg leading-8 text-white/70">
              LexSuite shows priorities, not merely totals. Complex legal detail
              appears when it is needed, provenance sits beside every extracted
              fact, and status is stated in plain language rather than colour
              alone. Destructive and financial actions stay reviewable, and
              reversible where the law permits.
            </p>
            <ul className="mt-8 space-y-4 text-white/85">
              {[
                "Role-based Today view with a governed work queue",
                "Deadline validation studio with escalation tiers",
                "Client 360 timeline with consent centre",
              ].map((x) => (
                <li key={x} className="flex items-start gap-3">
                  <span className="mt-2 size-1.5 rounded-full bg-[var(--brass-300)]" />
                  <span>{x}</span>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      {/* ============================== SECURITY ============================= */}
      <section id="security" className="mx-auto max-w-7xl px-6 py-24">
        <div className="grid items-start gap-14 lg:grid-cols-[1fr_1.1fr]">
          <Reveal>
            <p className="font-data text-xs uppercase tracking-[.24em] text-[var(--brand-700)]">Trust</p>
            <div className="docket-rule mt-4" />
            <h2 className="mt-6 text-4xl leading-tight sm:text-5xl">Security and audit, by design</h2>
            <p className="mt-6 max-w-md leading-8 text-[var(--ink-800)]/75">
              Every material action can be recorded in an immutable audit trail.
              Access is governed by role-based permissions and per-firm tenant
              isolation. Legal accounting, AML and KYC and SRA controls require
              specialist review and configuration before live use.
            </p>
          </Reveal>
          <Reveal delay={1}>
            <div className="grid gap-4 sm:grid-cols-2">
              {SECURITY_POINTS.map((p) => (
                <div
                  key={p.label}
                  className="flex items-center gap-4 rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)] p-5"
                >
                  <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-[var(--brand-700)]/10 text-[var(--brand-700)]">
                    <p.icon className="size-5" />
                  </div>
                  <span className="font-medium">{p.label}</span>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* =============================== QUOTE =============================== */}
      <section className="border-y border-[var(--line)] bg-[var(--surface)]">
        <div className="mx-auto max-w-4xl px-6 py-20 text-center">
          <Reveal>
            <div className="docket-rule mx-auto" />
            <blockquote className="mt-8 text-3xl leading-snug sm:text-4xl">
              &ldquo;We stopped chasing deadlines across spreadsheets and inboxes.
              LexSuite tells us what needs attention before it becomes urgent.&rdquo;
            </blockquote>
            <p className="font-data mt-6 text-sm uppercase tracking-[.18em] text-[var(--ink-800)]/60">
              Practice director, pilot firm · illustrative quote for demonstration
            </p>
          </Reveal>
        </div>
      </section>

      {/* ============================= FINAL CTA ============================= */}
      <section className="relative overflow-hidden bg-[var(--mahogany-900)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={IMG.signing} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />
        <div className="absolute inset-0 bg-gradient-to-b from-[var(--mahogany-900)]/60 to-[var(--ink-950)]/90" />
        <div className="relative mx-auto max-w-4xl px-6 py-24 text-center text-white">
          <Reveal>
            <h2 className="text-4xl leading-tight sm:text-5xl">
              Bring order to every matter.
            </h2>
            <p className="mx-auto mt-5 max-w-xl leading-7 text-white/70">
              See LexSuite against your own workflows in a 30 minute
              demonstration, shaped around your practice areas.
            </p>
            <div className="mt-9 flex flex-wrap justify-center gap-4">
              <Link
                href="/request-demo"
                className="rounded-[var(--radius-control)] bg-[var(--brass-500)] px-7 py-3.5 font-semibold text-[var(--ink-950)] transition hover:bg-[var(--brass-300)]"
              >
                Request a demonstration
              </Link>
              <Link
                href="/register"
                className="rounded-[var(--radius-control)] border border-white/30 px-7 py-3.5 font-medium text-white transition hover:border-[var(--brass-300)] hover:text-[var(--brass-300)]"
              >
                Create your firm account
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
