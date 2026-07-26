"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { InlineAlert } from "@/components/lexsuite/inline-alert";

export function RequestDemoForm() {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const payload = {
      name: String(fd.get("name") || "").trim(),
      firm: String(fd.get("firm") || "").trim() || undefined,
      email: String(fd.get("email") || "").trim(),
      phone: String(fd.get("phone") || "").trim() || undefined,
      message: String(fd.get("message") || "").trim() || undefined,
    };
    if (!payload.name || !payload.email) return setError("Please provide your name and email.");
    setBusy(true);
    try {
      const res = await fetch("/api/demo-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("failed");
      setDone(true);
    } catch {
      setError("Unable to submit right now. Please email admin@enluka.org.uk.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="space-y-3 text-center">
        <CheckCircle2 className="mx-auto size-10 text-success" aria-hidden />
        <h2 className="font-serif text-xl text-ink">Thank you</h2>
        <p className="text-sm text-muted-ink">
          We&apos;ve received your request and will be in touch shortly to arrange your demonstration.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <h2 className="font-serif text-xl text-ink">Request your demonstration</h2>
      {error ? <InlineAlert variant="danger" title="Could not submit">{error}</InlineAlert> : null}
      <div className="space-y-1.5">
        <Label htmlFor="rd-name">Full name</Label>
        <Input id="rd-name" name="name" autoComplete="name" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="rd-firm">Firm / organisation</Label>
        <Input id="rd-firm" name="firm" autoComplete="organization" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="rd-email">Work email</Label>
          <Input id="rd-email" name="email" type="email" autoComplete="email" required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="rd-phone">Phone (optional)</Label>
          <Input id="rd-phone" name="phone" type="tel" autoComplete="tel" />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="rd-message">Anything you&apos;d like us to focus on?</Label>
        <Textarea id="rd-message" name="message" rows={3} />
      </div>
      <Button type="submit" disabled={busy} aria-busy={busy} className="w-full">
        {busy ? "Submitting…" : "Request demonstration"}
      </Button>
      <p className="text-xs text-muted-ink">
        By submitting, you agree we may contact you about your request. We handle your details in
        line with UK GDPR.
      </p>
    </form>
  );
}
