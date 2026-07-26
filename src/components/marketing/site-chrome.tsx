"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

/* ---------------------------------- Header --------------------------------- */

export function SiteHeader({ dark = false }: { dark?: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const overHero = dark && !scrolled;

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
        overHero
          ? "bg-transparent"
          : "border-b border-[var(--line)] bg-[var(--paper)]/90 backdrop-blur-md"
      }`}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <Link href="/" className="flex items-center gap-3">
          <span
            className={`grid size-9 place-items-center rounded-lg font-semibold ${
              overHero ? "bg-[var(--brass-500)] text-[var(--ink-950)]" : "bg-[var(--ink-950)] text-[var(--brass-300)]"
            }`}
          >
            EL
          </span>
          <span className={`font-semibold tracking-tight ${overHero ? "text-white" : "text-[var(--ink-950)]"}`}>
            Enluka LexSuite
          </span>
        </Link>

        <nav
          className={`hidden items-center gap-8 text-sm md:flex ${
            overHero ? "text-white/80" : "text-[var(--ink-800)]"
          }`}
        >
          <Link href="/#platform" className="transition hover:opacity-70">Platform</Link>
          <Link href="/#security" className="transition hover:opacity-70">Trust</Link>
          <Link href="/request-demo" className="transition hover:opacity-70">Book a demo</Link>
        </nav>

        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className={`hidden rounded-[var(--radius-control)] px-4 py-2 text-sm font-medium transition sm:block ${
              overHero
                ? "text-white hover:bg-white/10"
                : "text-[var(--ink-950)] hover:bg-[var(--ink-950)]/5"
            }`}
          >
            Sign in
          </Link>
          <Link
            href="/request-demo"
            className={`rounded-[var(--radius-control)] px-4 py-2 text-sm font-semibold transition ${
              overHero
                ? "bg-[var(--brass-500)] text-[var(--ink-950)] hover:bg-[var(--brass-300)]"
                : "bg-[var(--brand-700)] text-white hover:bg-[var(--brand-500)]"
            }`}
          >
            Request a demo
          </Link>
        </div>
      </div>
    </header>
  );
}

/* ---------------------------------- Footer --------------------------------- */

const footerColumns: { heading: string; links: [string, string][] }[] = [
  {
    heading: "Product",
    links: [
      ["Platform", "/#platform"],
      ["Security", "/#security"],
      ["Request a demo", "/request-demo"],
      ["Sign in", "/login"],
      ["Register your firm", "/register"],
    ],
  },
  {
    heading: "Legal",
    links: [
      ["Privacy notice", "/privacy"],
      ["Terms of service", "/terms"],
      ["Accessibility", "/accessibility"],
    ],
  },
];

export function SiteFooter() {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  return (
    <footer className="bg-[var(--ink-950)] text-white">
      {/* Newsletter band */}
      <div className="border-b border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-6 py-12 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="font-data text-xs uppercase tracking-[.22em] text-[var(--brass-300)]">
              The LexSuite brief
            </p>
            <h3 className="mt-2 text-2xl text-white">
              Practice management insight, once a month. No noise.
            </h3>
          </div>
          {subscribed ? (
            <p className="text-sm text-[var(--brass-300)]">
              Subscribed. The next brief lands in your inbox soon.
            </p>
          ) : (
            <div className="flex w-full max-w-md gap-3">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Work email"
                aria-label="Work email"
                className="w-full rounded-[var(--radius-control)] border border-white/20 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-white/40 outline-none transition focus:border-[var(--brass-300)]"
              />
              <button
                onClick={() => email.includes("@") && setSubscribed(true)}
                className="whitespace-nowrap rounded-[var(--radius-control)] bg-[var(--brass-500)] px-5 py-3 text-sm font-semibold text-[var(--ink-950)] transition hover:bg-[var(--brass-300)]"
              >
                Subscribe
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Link columns */}
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1.2fr]">
        <div>
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-lg bg-[var(--brass-500)] font-semibold text-[var(--ink-950)]">
              EL
            </span>
            <span className="text-lg font-semibold">Enluka LexSuite</span>
          </div>
          <p className="mt-4 max-w-xs text-sm leading-6 text-white/60">
            The operating system for UK legal practice. Matters, deadlines,
            documents, clients and money in one governed workspace.
          </p>
          <div className="mt-6 flex gap-3">
            {["LinkedIn", "X", "YouTube"].map((s) => (
              <a
                key={s}
                href="#"
                aria-label={s}
                className="grid size-9 place-items-center rounded-full border border-white/15 text-xs text-white/70 transition hover:border-[var(--brass-300)] hover:text-[var(--brass-300)]"
              >
                {s[0]}
              </a>
            ))}
          </div>
        </div>

        {footerColumns.map((col) => (
          <div key={col.heading}>
            <h4 className="font-data text-xs uppercase tracking-[.18em] text-white/50">
              {col.heading}
            </h4>
            <ul className="mt-4 space-y-3 text-sm">
              {col.links.map(([label, href]) => (
                <li key={label}>
                  <Link href={href} className="text-white/75 transition hover:text-[var(--brass-300)]">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div>
          <h4 className="font-data text-xs uppercase tracking-[.18em] text-white/50">Contact</h4>
          <ul className="mt-4 space-y-3 text-sm text-white/75">
            <li><a href="mailto:admin@enluka.org.uk" className="transition hover:text-[var(--brass-300)]">admin@enluka.org.uk</a></li>
            <li>+44 (0)20 3695 0000</li>
            <li className="not-italic leading-6 text-white/60">
              Enluka Consultancy Services Ltd<br />
              86 to 90 Paul Street<br />
              London EC2A 4NE<br />
              United Kingdom
            </li>
          </ul>
        </div>
      </div>

      {/* Compliance strip */}
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-6 py-6 text-xs text-white/45 md:flex-row md:items-center md:justify-between">
          <p>&copy; {new Date().getFullYear()} Enluka Consultancy Services Ltd. All rights reserved.</p>
          <p className="font-data">
            UK GDPR-minded · Role-based access · Per-firm tenant isolation · Auditable by design
          </p>
        </div>
      </div>
    </footer>
  );
}
