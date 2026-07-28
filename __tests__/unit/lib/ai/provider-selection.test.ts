import { describe, it, expect } from "vitest";
import { resolveProviderMode } from "@/lib/ai/gateway-factory";

describe("resolveProviderMode", () => {
  it("defaults to fake with no configuration", () => {
    expect(resolveProviderMode({})).toBe("fake");
  });

  it("stays fake when only a key is present (no explicit opt-in)", () => {
    expect(resolveProviderMode({ ANTHROPIC_API_KEY: "x" })).toBe("fake");
  });

  it("stays fake when opt-in is set but no key is configured", () => {
    expect(resolveProviderMode({ AI_PROVIDER_MODE: "live" })).toBe("fake");
  });

  it("is live only when BOTH the explicit opt-in AND a key are present", () => {
    expect(resolveProviderMode({ AI_PROVIDER_MODE: "live", ANTHROPIC_API_KEY: "x" })).toBe("live");
  });

  it("ignores non-live opt-in values", () => {
    expect(resolveProviderMode({ AI_PROVIDER_MODE: "true", ANTHROPIC_API_KEY: "x" })).toBe("fake");
  });
});
