import { describe, it, expect } from "vitest";
import type { AuthUser } from "@/lib/auth-middleware";
import {
  createTenantContext,
  tryCreateTenantContext,
  TenantContextError,
} from "@/lib/tenant-context";

const authUser: AuthUser = {
  id: "user-1",
  firmId: "firm-a",
  email: "u@firm.test",
  role: "SOLICITOR",
  firstName: "A",
  lastName: "B",
};

describe("createTenantContext", () => {
  it("builds a context from trusted authentication", () => {
    const ctx = createTenantContext(authUser);
    expect(ctx).toEqual({ firmId: "firm-a", userId: "user-1", role: "SOLICITOR" });
  });

  it("preserves the project Role type", () => {
    const ctx = createTenantContext({ ...authUser, role: "ADMIN" });
    expect(ctx.role).toBe("ADMIN");
  });

  it("rejects a missing firmId (fails closed)", () => {
    expect(() =>
      createTenantContext({ ...authUser, firmId: undefined as unknown as string }),
    ).toThrow(TenantContextError);
  });

  it("rejects an empty / whitespace firmId", () => {
    expect(() => createTenantContext({ ...authUser, firmId: "" })).toThrow(
      TenantContextError,
    );
    expect(() => createTenantContext({ ...authUser, firmId: "   " })).toThrow(
      TenantContextError,
    );
  });

  it("rejects a missing userId", () => {
    expect(() => createTenantContext({ ...authUser, id: "" })).toThrow(
      TenantContextError,
    );
  });
});

describe("tryCreateTenantContext", () => {
  it("returns a context for a valid user", () => {
    expect(tryCreateTenantContext(authUser)?.firmId).toBe("firm-a");
  });

  it("returns null instead of throwing for invalid/absent input", () => {
    expect(tryCreateTenantContext(null)).toBeNull();
    expect(tryCreateTenantContext({ ...authUser, firmId: "" })).toBeNull();
  });
});
