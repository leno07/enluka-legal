"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useApi } from "@/hooks/use-api";
import { createContactSchema, type CreateContactInput } from "@/lib/validators/contact";
import { PageHeading } from "../page-heading";
import { InlineAlert } from "../inline-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Create / edit contact form (Milestone 2C1). Reuses the shared Zod validator;
 * submits to the existing APIs; tenant identity is never sent from the client.
 */
export function ClientForm({
  mode,
  contactId,
  initial,
}: {
  mode: "create" | "edit";
  contactId?: string;
  initial?: Partial<CreateContactInput>;
}) {
  const router = useRouter();
  const { apiFetch } = useApi();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<CreateContactInput>({
    resolver: zodResolver(createContactSchema),
    defaultValues: {
      type: initial?.type ?? "PERSON",
      displayName: initial?.displayName ?? "",
      firstName: initial?.firstName ?? "",
      lastName: initial?.lastName ?? "",
      organisationName: initial?.organisationName ?? "",
      email: initial?.email ?? undefined,
      phone: initial?.phone ?? "",
    },
  });

  const type = useWatch({ control, name: "type" });

  const onSubmit = async (data: CreateContactInput) => {
    setError(null);
    const payload = {
      ...data,
      email: data.email?.trim() ? data.email : undefined,
    };
    try {
      if (mode === "create") {
        const created = await apiFetch("/api/clients", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        router.push(`/clients/${created.id}`);
      } else {
        await apiFetch(`/api/clients/${contactId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        router.push(`/clients/${contactId}`);
      }
    } catch {
      setError("Unable to save the client. Please check the details and try again.");
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-6 p-[var(--space-page)]">
      <PageHeading
        eyebrow="Clients"
        title={mode === "create" ? "New client" : "Edit client"}
      />

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {error ? <InlineAlert variant="danger" title="Could not save">{error}</InlineAlert> : null}

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-ink">Client type</legend>
          <div className="flex gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input type="radio" value="PERSON" {...register("type")} /> Person
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" value="ORGANISATION" {...register("type")} /> Organisation
            </label>
          </div>
        </fieldset>

        <div className="space-y-1.5">
          <Label htmlFor="displayName">Display name</Label>
          <Input
            id="displayName"
            aria-invalid={errors.displayName ? true : undefined}
            aria-describedby={errors.displayName ? "displayName-error" : undefined}
            {...register("displayName")}
          />
          {errors.displayName ? (
            <p id="displayName-error" className="text-sm text-danger">{errors.displayName.message}</p>
          ) : null}
        </div>

        {type === "ORGANISATION" ? (
          <div className="space-y-1.5">
            <Label htmlFor="organisationName">Organisation name</Label>
            <Input id="organisationName" {...register("organisationName")} />
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="firstName">First name</Label>
              <Input id="firstName" autoComplete="given-name" {...register("firstName")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lastName">Last name</Label>
              <Input id="lastName" autoComplete="family-name" {...register("lastName")} />
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={errors.email ? "email-error" : undefined}
              {...register("email")}
            />
            {errors.email ? (
              <p id="email-error" className="text-sm text-danger">{errors.email.message}</p>
            ) : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone">Telephone</Label>
            <Input id="phone" type="tel" autoComplete="tel" {...register("phone")} />
          </div>
        </div>

        <div className="flex gap-2">
          <Button type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>
            {isSubmitting ? "Saving…" : mode === "create" ? "Create client" : "Save changes"}
          </Button>
          <Button asChild variant="outline">
            <Link href={mode === "edit" && contactId ? `/clients/${contactId}` : "/clients"}>Cancel</Link>
          </Button>
        </div>
      </form>
    </div>
  );
}
