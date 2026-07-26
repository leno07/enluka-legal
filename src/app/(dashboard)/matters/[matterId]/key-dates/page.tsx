"use client";

import { use } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { MatterKeyDates } from "@/components/matters/matter-key-dates";

export default function MatterKeyDatesPage({
  params,
}: {
  params: Promise<{ matterId: string }>;
}) {
  const { matterId } = use(params);
  const { apiFetch } = useApi();

  const { data: matter } = useQuery({
    queryKey: ["matter", matterId],
    queryFn: () => apiFetch(`/api/matters/${matterId}`),
  });

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/matters/${matterId}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to matter
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">Key dates</h1>
        <p className="text-sm text-muted-foreground">
          Deadlines and hearings for {matter?.title ?? "this matter"}.
        </p>
      </div>
      <MatterKeyDates matterId={matterId} matter={matter} />
    </div>
  );
}
