import { describe, it, expect } from "vitest";
import { registeredProviders } from "@/lib/legal-research/providers";
import { buildProviderAccess } from "@/lib/legal-research/provider-access";
import type { LegalResearchContext } from "@/lib/legal-research/contracts";

const ctx = (over: Partial<LegalResearchContext> = {}): LegalResearchContext => ({
  firmId: "f", userId: "u", role: "SOLICITOR", matterId: null,
  entitlements: { firmEntitlements: [], userEntitlements: [] }, ...over,
});

describe("provider access model (s.10)", () => {
  it("maps each provider to a page status without exposing credentials", () => {
    const rows = buildProviderAccess(registeredProviders(), ctx());
    const byKey = Object.fromEntries(rows.map((r) => [r.providerKey, r]));

    expect(byKey["find-case-law"].status).toBe("AVAILABLE");
    expect(byKey["find-case-law"].sourceLabel).toBe("FIXTURE");
    expect(byKey["bailii"].status).toBe("LIMITED");
    expect(byKey["bailii"].sourceLabel).toBe("LINK_OUT");
    // Commercial providers without entitlement require entitlement.
    expect(byKey["lexis-uk"].status).toBe("ENTITLEMENT_REQUIRED");
    expect(byKey["westlaw-uk"].status).toBe("ENTITLEMENT_REQUIRED");
    // No credentials leak into the row.
    expect(JSON.stringify(rows)).not.toMatch(/apiKey|token|secret|password/i);
  });

  it("an entitled-but-unconfigured commercial provider requires configuration", () => {
    const rows = buildProviderAccess(registeredProviders(), ctx({ entitlements: { firmEntitlements: ["lexis-uk"], userEntitlements: ["lexis-uk"] } }));
    const lexis = rows.find((r) => r.providerKey === "lexis-uk")!;
    expect(lexis.status).toBe("CONFIGURATION_REQUIRED");
    expect(lexis.firmEntitled).toBe(true);
    expect(lexis.userEntitled).toBe(true);
  });
});
