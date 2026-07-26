"use client";

import { useState } from "react";
import { SiteHeader, SiteFooter } from "@/components/marketing/site-chrome";
import { Reveal } from "@/components/marketing/reveal";
import { CalendarClock, MonitorPlay, Users, Check } from "lucide-react";

const INTERESTS = [
  "Matter management",
  "Deadline intelligence",
  "Court bundles",
  "Client portal",
  "Time and billing",
  "Migration from another system",
];

export function RequestDemoView() {
  const [interests, setInterests] = useState<string[]>([]);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = (x: string) =>
    setInterests((xs) => (xs.includes(x) ? xs.filter((i) => i !== x) : [...xs, x]));

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const first = String(fd.get("first") || "").trim();
    const last = String(fd.get("last") || "").trim();
    const email = String(fd.get("email") || "").trim();
    const firm = String(fd.get("firm") || "").trim();
    const role = String(fd.get("role") || "").trim();
    const note = String(fd.get("note") || "").trim();
    if (!first || !email) return setError("Please provide your name and work email.");
    const messageParts = [
      role ? `Role: ${role}.` : "",
      interests.length ? `Interested in: ${interests.join(", ")}.` : "",
      note,
    ].filter(Boolean);
    setBusy(true);
    try {
      const res = await fetch("/api/demo-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: `${first} ${last}`.trim(),
          firm: firm || undefined,
          email,
          message: messageParts.join(" ") || undefined,
        }),
      });
      if (!res.ok) throw new Error("failed");
      setSent(true);
    } catch {
      setError("We could not submit this right now. Please email admin@enluka.org.uk.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[var(--paper)]">
      <SiteHeader />

      <section className="mx-auto grid max-w-7xl gap-16 px-6 pb-24 pt-36 lg:grid-cols-[1fr_1.1fr]">
        {/* Left: what to expect */}
        <Reveal>
          <p className="font-data text-xs uppercase tracking-[.24em] text-[var(--brand-700)]">
            Request a demonstration
          </p>
          <div className="docket-rule mt-4" />
          <h1 className="mt-6 text-4xl leading-tight sm:text-5xl">
            See LexSuite against your own workflows.
          </h1>
          <p className="mt-6 max-w-md leading-8 text-[var(--ink-800)]/75">
            A 30 minute walkthrough with a product specialist, shaped around
            your practice areas and the parts of the platform you care about
            most.
          </p>

          <div className="mt-10 space-y-6">
            {[
              {
                icon: CalendarClock,
                title: "30 minutes, at your convenience",
                body: "We work around court commitments. Early and late slots available.",
              },
              {
                icon: MonitorPlay,
                title: "Live product, not slides",
                body: "You will see real workflows in a demonstration tenant with realistic legal data.",
              },
              {
                icon: Users,
                title: "Bring your team",
                body: "Fee earners, cashiers and practice managers each see the platform differently. All are welcome.",
              },
            ].map((x) => (
              <div key={x.title} className="flex gap-4">
                <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--ink-950)] text-[var(--brass-300)]">
                  <x.icon className="size-5" />
                </div>
                <div>
                  <h3 className="font-semibold">{x.title}</h3>
                  <p className="mt-1 text-sm leading-6 text-[var(--ink-800)]/70">{x.body}</p>
                </div>
              </div>
            ))}
          </div>
        </Reveal>

        {/* Right: the form */}
        <Reveal delay={1}>
          {sent ? (
            <div className="grid place-items-center rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)] p-12 text-center shadow-[var(--shadow-soft)]">
              <span className="grid size-14 place-items-center rounded-full bg-[var(--success-600)]/10 text-[var(--success-600)]">
                <Check className="size-7" />
              </span>
              <h2 className="mt-6 text-3xl">Request received</h2>
              <p className="mt-3 max-w-sm leading-7 text-[var(--ink-800)]/70">
                A product specialist will be in touch within one working day to
                arrange a time that suits you.
              </p>
            </div>
          ) : (
            <form onSubmit={submit} className="rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)] p-8 shadow-[var(--shadow-soft)] sm:p-10">
              {error ? (
                <p className="mb-6 rounded-[var(--radius-control)] border border-[var(--danger-600)]/30 bg-[var(--danger-600)]/5 px-4 py-3 text-sm text-[var(--danger-600)]">
                  {error}
                </p>
              ) : null}
              <div className="grid gap-5 sm:grid-cols-2">
                <label className="block text-sm font-medium">
                  First name
                  <input name="first" required className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-white px-4 py-3 outline-none transition focus:border-[var(--brand-700)] focus:ring-2 focus:ring-[var(--brand-500)]/30" />
                </label>
                <label className="block text-sm font-medium">
                  Last name
                  <input name="last" className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-white px-4 py-3 outline-none transition focus:border-[var(--brand-700)] focus:ring-2 focus:ring-[var(--brand-500)]/30" />
                </label>
              </div>

              <label className="mt-5 block text-sm font-medium">
                Work email
                <input name="email" type="email" required className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-white px-4 py-3 outline-none transition focus:border-[var(--brand-700)] focus:ring-2 focus:ring-[var(--brand-500)]/30" />
              </label>

              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <label className="block text-sm font-medium">
                  Firm name
                  <input name="firm" className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-white px-4 py-3 outline-none transition focus:border-[var(--brand-700)] focus:ring-2 focus:ring-[var(--brand-500)]/30" />
                </label>
                <label className="block text-sm font-medium">
                  Your role
                  <select name="role" className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-white px-4 py-3 outline-none transition focus:border-[var(--brand-700)] focus:ring-2 focus:ring-[var(--brand-500)]/30">
                    <option>Partner or director</option>
                    <option>Practice manager</option>
                    <option>Fee earner</option>
                    <option>Legal cashier or finance</option>
                    <option>IT or operations</option>
                    <option>Other</option>
                  </select>
                </label>
              </div>

              <fieldset className="mt-6">
                <legend className="text-sm font-medium">What would you like to see?</legend>
                <div className="mt-3 flex flex-wrap gap-2">
                  {INTERESTS.map((x) => (
                    <button
                      key={x}
                      type="button"
                      onClick={() => toggle(x)}
                      aria-pressed={interests.includes(x)}
                      className={`rounded-full border px-4 py-2 text-sm transition ${
                        interests.includes(x)
                          ? "border-[var(--brand-700)] bg-[var(--brand-700)] text-white"
                          : "border-[var(--line)] bg-white hover:border-[var(--brand-700)]"
                      }`}
                    >
                      {x}
                    </button>
                  ))}
                </div>
              </fieldset>

              <label className="mt-6 block text-sm font-medium">
                Anything else we should know?
                <textarea
                  name="note"
                  rows={3}
                  placeholder="Current system, timescales, team size"
                  className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-white px-4 py-3 outline-none transition placeholder:text-[var(--ink-800)]/35 focus:border-[var(--brand-700)] focus:ring-2 focus:ring-[var(--brand-500)]/30"
                />
              </label>

              <button
                type="submit"
                disabled={busy}
                aria-busy={busy}
                className="mt-7 w-full rounded-[var(--radius-control)] bg-[var(--brand-700)] py-3.5 font-semibold text-white transition hover:bg-[var(--brand-500)] disabled:opacity-60"
              >
                {busy ? "Submitting" : "Request my demonstration"}
              </button>

              <p className="mt-5 text-center text-xs text-[var(--ink-800)]/55">
                We use these details only to arrange your demonstration. See the
                privacy notice for how we handle personal data.
              </p>
            </form>
          )}
        </Reveal>
      </section>

      <SiteFooter />
    </main>
  );
}
