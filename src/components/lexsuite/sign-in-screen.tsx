"use client";

import Link from "next/link";
import { useState } from "react";
import { Scale, Users } from "lucide-react";
import { useAuth } from "@/providers/auth-provider";

const IMG_PANEL = "/images/hero-library.svg";
type Audience = "team" | "client";

// Demo logins for this showcase environment. A one-click fill avoids typos and
// browser autofill overriding the intended account during a live demo.
const DEMO_LOGINS: Record<Audience, { email: string; password: string }> = {
  team: { email: "admin@demo-legal.co.uk", password: "Admin123!" },
  client: { email: "client@enluka.demo", password: "Client1234!" },
};

export function SignInScreen() {
  const { login } = useAuth();
  const [audience, setAudience] = useState<Audience>("team");
  const [show, setShow] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function useDemoLogin() {
    setError(null);
    setEmail(DEMO_LOGINS[audience].email);
    setPassword(DEMO_LOGINS[audience].password);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(email, password);
    } catch {
      // Generic message, never discloses whether the account exists.
      setError("Those details don't match our records. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen bg-[var(--paper)] lg:grid-cols-[1.05fr_.95fr]">
      {/* Brand panel */}
      <section className="relative hidden overflow-hidden bg-[var(--ink-950)] text-white lg:flex lg:flex-col lg:justify-between lg:p-14">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={IMG_PANEL} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" />
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--ink-950)] via-[var(--ink-950)]/60 to-[var(--ink-950)]/30" />

        <Link href="/" className="relative flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-lg bg-[var(--brass-500)] font-semibold text-[var(--ink-950)]">EL</span>
          <span className="font-semibold">Enluka LexSuite</span>
        </Link>

        <div className="relative max-w-xl">
          <p className="font-data text-xs uppercase tracking-[.24em] text-[var(--brass-300)]">
            Calm control for complex legal work
          </p>
          <div className="docket-rule mt-4" />
          <h1 className="mt-6 text-5xl leading-tight text-white">
            Your matters. Your clients. One trustworthy workspace.
          </h1>
          <p className="mt-6 leading-7 text-white/65">
            Move from reactive administration to governed legal operations with
            deadline intelligence, secure collaboration and clear financial
            visibility.
          </p>
        </div>

        <p className="font-data relative text-xs text-white/40">
          Security monitored · UK GDPR-minded · Full audit history
        </p>
      </section>

      {/* Form panel */}
      <section className="grid place-items-center px-6 py-12">
        <div className="w-full max-w-md">
          <Link href="/" className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="grid size-9 place-items-center rounded-lg bg-[var(--ink-950)] font-semibold text-[var(--brass-300)]">EL</span>
            <span className="font-semibold">Enluka LexSuite</span>
          </Link>

          {/* Audience switch */}
          <div className="mb-6 grid grid-cols-2 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] p-1">
            {(
              [
                ["team", "Practice team", Scale],
                ["client", "Client portal", Users],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setAudience(key)}
                aria-pressed={audience === key}
                className={`flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition ${
                  audience === key
                    ? "bg-[var(--ink-950)] text-white shadow"
                    : "text-[var(--ink-800)]/70 hover:text-[var(--ink-950)]"
                }`}
              >
                <Icon className="size-4" />
                {label}
              </button>
            ))}
          </div>

          <form onSubmit={onSubmit} className="rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)] p-8 shadow-[var(--shadow-soft)]">
            <div className="mb-8">
              <p className="font-data text-xs uppercase tracking-[.18em] text-[var(--brand-700)]">
                Welcome back
              </p>
              <h1 className="mt-2 text-3xl">
                {audience === "team" ? "Sign in to your practice" : "Sign in to your client portal"}
              </h1>
              <p className="mt-2 text-sm text-[var(--ink-800)]/60">
                {audience === "team"
                  ? "Use your firm work email. Your role sets what you can see and do."
                  : "Use the email address your solicitor invited you with."}
              </p>
            </div>

            {error ? (
              <p className="mb-5 rounded-[var(--radius-control)] border border-[var(--danger-600)]/30 bg-[var(--danger-600)]/5 px-4 py-3 text-sm text-[var(--danger-600)]">
                {error}
              </p>
            ) : null}

            <label className="block text-sm font-medium">
              {audience === "team" ? "Work email" : "Email address"}
              <input
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-white px-4 py-3 outline-none transition focus:border-[var(--brand-700)] focus:ring-2 focus:ring-[var(--brand-500)]/30"
              />
            </label>

            {/* The label is associated by htmlFor so the input's accessible name is
                exactly "Password" — the show/hide toggle is NOT inside the label,
                so it does not pollute the field's accessible name (a11y). */}
            <div className="mt-5">
              <label htmlFor="signin-password" className="block text-sm font-medium">
                Password
              </label>
              <div className="relative">
                <input
                  id="signin-password"
                  type={show ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="mt-2 w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-white px-4 py-3 pr-16 outline-none transition focus:border-[var(--brand-700)] focus:ring-2 focus:ring-[var(--brand-500)]/30"
                />
                <button
                  type="button"
                  onClick={() => setShow(!show)}
                  aria-label={show ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 mt-1 -translate-y-1/2 text-xs font-medium text-[var(--brand-700)]"
                >
                  {show ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" className="accent-[var(--brand-700)]" />
                Keep me signed in
              </label>
              <Link href="/login" className="font-medium text-[var(--brand-700)] hover:underline">
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={busy}
              aria-busy={busy}
              className="mt-7 w-full rounded-[var(--radius-control)] bg-[var(--brand-700)] py-3.5 font-semibold text-white transition hover:bg-[var(--brand-500)] disabled:opacity-60"
            >
              {busy ? "Signing in" : "Sign in"}
            </button>

            <button
              type="button"
              onClick={useDemoLogin}
              className="mt-4 w-full text-center text-xs font-medium text-[var(--brand-700)] hover:underline"
            >
              Use demo {audience === "client" ? "client" : "practice"} login
            </button>

            <p className="mt-6 text-center text-xs text-[var(--ink-800)]/55">
              Protected by your firm&apos;s access and data policies. Multi-factor
              authentication applies where your firm requires it.
            </p>
          </form>

          {audience === "team" && (
            <p className="mt-6 text-center text-sm text-[var(--ink-800)]/70">
              New firm?{" "}
              <Link href="/register" className="font-semibold text-[var(--brand-700)] hover:underline">
                Create your firm account
              </Link>
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
