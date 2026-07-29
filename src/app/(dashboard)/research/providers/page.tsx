"use client";

import { useQuery } from "@tanstack/react-query";
import { useApi } from "@/hooks/use-api";
import { Spinner } from "@/components/lexsuite/loading";
import { InlineAlert } from "@/components/lexsuite/inline-alert";
import { SectionHeading } from "@/components/lexsuite/section-heading";
import { ProviderAccessList, type ProviderAccessRowData } from "@/components/lexsuite/research/provider-access-list";
import { LoadErrorState } from "@/components/lexsuite/research/research-states";

export default function ProviderAccessPage() {
  const { apiFetch } = useApi();
  const { data, isLoading, isError, error } = useQuery<{ providers: ProviderAccessRowData[] }>({
    queryKey: ["research", "providers"],
    queryFn: () => apiFetch("/api/research/providers"),
  });

  return (
    <div className="space-y-4">
      <SectionHeading title="Provider access" description="Which research sources your firm and you are entitled to use. A feature flag never creates an entitlement." />
      <InlineAlert variant="info" title="No commercial provider is connected.">
        Find Case Law is fixture data; BAILII is link-out only; Lexis+ UK and Westlaw UK require approved commercial access and configuration.
      </InlineAlert>
      {isLoading ? <Spinner label="Loading provider access" /> : null}
      {isError ? <LoadErrorState message={(error as Error)?.message} /> : null}
      {data ? <ProviderAccessList providers={data.providers} /> : null}
    </div>
  );
}
