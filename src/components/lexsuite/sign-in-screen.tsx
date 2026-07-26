"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { ShieldCheck, Scale } from "lucide-react";
import { loginSchema, type LoginInput } from "@/lib/validators/auth";
import { useAuth } from "@/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "./password-input";
import { InlineAlert } from "./inline-alert";

/**
 * Restyled sign-in (Milestone 2A, Part E). Presentation only — the
 * authentication endpoint, cookie/token handling, validation and redirect are
 * unchanged (same `loginSchema` + `useAuth().login`). Errors are generic so the
 * page never reveals whether a specific account exists.
 */
const GENERIC_AUTH_ERROR =
  "Those details don't match our records. Please check your work email and password.";

export function SignInScreen() {
  const { login } = useAuth();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (data: LoginInput) => {
    setError(null);
    try {
      await login(data.email, data.password);
    } catch {
      // Deliberately generic — do not disclose account existence.
      setError(GENERIC_AUTH_ERROR);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Editorial brand panel (desktop only) */}
      <aside className="relative hidden flex-col justify-between bg-[var(--ink-950)] p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-[var(--radius-control)] bg-brand font-semibold">
            EL
          </div>
          <span className="font-serif text-lg">Enluka LexSuite</span>
        </div>
        <div>
          <h2 className="max-w-sm font-serif text-3xl leading-tight">
            A calm, auditable workspace for every matter.
          </h2>
          <p className="mt-4 max-w-sm text-white/70">
            Matters, court deadlines, documents and financial control — governed
            by role-based access and per-firm tenant isolation.
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm text-white/60">
          <ShieldCheck className="size-4" aria-hidden />
          UK GDPR-minded · designed for auditable legal operations
        </div>
      </aside>

      {/* Form */}
      <main className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <div className="mb-3 grid size-11 place-items-center rounded-[var(--radius-control)] bg-brand text-white">
              <Scale className="size-6" aria-hidden />
            </div>
            <div className="font-serif text-xl text-ink">Enluka LexSuite</div>
          </div>

          <h1 className="font-serif text-2xl text-ink">Sign in</h1>
          <p className="mt-1 text-sm text-muted-ink">
            Use your work email to access your firm&apos;s workspace.
          </p>

          <form
            onSubmit={handleSubmit(onSubmit)}
            className="mt-6 space-y-4"
            noValidate
          >
            {error ? (
              <InlineAlert variant="danger" title="Unable to sign in">
                {error}
              </InlineAlert>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="email">Work email</Label>
              <Input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="username"
                aria-invalid={errors.email ? true : undefined}
                aria-describedby={errors.email ? "email-error" : undefined}
                placeholder="you@yourfirm.co.uk"
                {...register("email")}
              />
              {errors.email ? (
                <p id="email-error" className="text-sm text-danger">
                  {errors.email.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <PasswordInput
                id="password"
                autoComplete="current-password"
                aria-invalid={errors.password ? true : undefined}
                aria-describedby={errors.password ? "password-error" : undefined}
                placeholder="Your password"
                {...register("password")}
              />
              {errors.password ? (
                <p id="password-error" className="text-sm text-danger">
                  {errors.password.message}
                </p>
              ) : null}
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
            >
              {isSubmitting ? "Signing in…" : "Sign in"}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-ink">
            Don&apos;t have an account?{" "}
            <Link href="/register" className="text-brand-700 hover:underline">
              Register your firm
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
