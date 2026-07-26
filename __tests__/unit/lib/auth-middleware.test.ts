import { describe, it, expect } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import { signAccessToken, type TokenPayload } from "@/lib/auth";
import {
  getAuthUser,
  requireAuth,
  requireRole,
} from "@/lib/auth-middleware";

const payload: TokenPayload = {
  sub: "user-1",
  firmId: "firm-1",
  email: "user@firm.test",
  role: "SOLICITOR",
  firstName: "Grace",
  lastName: "Hopper",
};

/** Build a minimal request carrying (or omitting) an Authorization header. */
function reqWith(authorization?: string): NextRequest {
  const headers = new Headers();
  if (authorization) headers.set("authorization", authorization);
  return { headers } as unknown as NextRequest;
}

describe("getAuthUser", () => {
  it("returns null when no Authorization header is present", () => {
    expect(getAuthUser(reqWith())).toBeNull();
  });

  it("returns null for a non-Bearer scheme", () => {
    expect(getAuthUser(reqWith("Basic abc123"))).toBeNull();
  });

  it("returns null for a Bearer token that fails verification", () => {
    expect(getAuthUser(reqWith("Bearer not-a-real-token"))).toBeNull();
  });

  it("returns the authenticated user for a valid Bearer token", () => {
    const token = signAccessToken(payload);
    const user = getAuthUser(reqWith(`Bearer ${token}`));
    expect(user).not.toBeNull();
    expect(user).toMatchObject({
      id: "user-1",
      firmId: "firm-1",
      email: "user@firm.test",
      role: "SOLICITOR",
    });
  });
});

describe("requireAuth", () => {
  it("returns a 401 response when unauthenticated", () => {
    const result = requireAuth(reqWith());
    expect(result).toBeInstanceOf(NextResponse);
    expect((result as NextResponse).status).toBe(401);
  });

  it("returns the user when authenticated", () => {
    const token = signAccessToken(payload);
    const result = requireAuth(reqWith(`Bearer ${token}`));
    expect(result).not.toBeInstanceOf(NextResponse);
    expect((result as { id: string }).id).toBe("user-1");
  });
});

describe("requireRole", () => {
  it("returns 403 when the role is not permitted", () => {
    const token = signAccessToken(payload); // SOLICITOR
    const result = requireRole(reqWith(`Bearer ${token}`), "ADMIN");
    expect(result).toBeInstanceOf(NextResponse);
    expect((result as NextResponse).status).toBe(403);
  });

  it("returns 401 when unauthenticated (before checking role)", () => {
    const result = requireRole(reqWith(), "ADMIN");
    expect(result).toBeInstanceOf(NextResponse);
    expect((result as NextResponse).status).toBe(401);
  });

  it("returns the user when the role is permitted", () => {
    const token = signAccessToken(payload); // SOLICITOR
    const result = requireRole(
      reqWith(`Bearer ${token}`),
      "SOLICITOR",
      "ADMIN",
    );
    expect(result).not.toBeInstanceOf(NextResponse);
    expect((result as { role: string }).role).toBe("SOLICITOR");
  });
});
