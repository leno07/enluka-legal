import { describe, it, expect } from "vitest";
import type { NextRequest } from "next/server";
import { middleware, config } from "@/middleware";

/**
 * Route-protection tests for the edge middleware (compiled as "Proxy" under
 * Next 16). We drive it with a minimal request exposing only what the middleware
 * reads: `nextUrl`, `url`, and cookie access.
 */
function fakeReq(path: string, hasToken: boolean): NextRequest {
  const url = `http://localhost${path}`;
  return {
    nextUrl: new URL(url),
    url,
    cookies: {
      get: (name: string) =>
        hasToken && name === "lexsuite_access_token"
          ? { value: "a-token" }
          : undefined,
    },
  } as unknown as NextRequest;
}

const isRedirect = (res: Response) => res.status >= 300 && res.status < 400;

describe("middleware — protected routes", () => {
  it("redirects an unauthenticated user away from /dashboard to /login", () => {
    const res = middleware(fakeReq("/dashboard", false));
    expect(isRedirect(res)).toBe(true);
    const location = res.headers.get("location") ?? "";
    expect(location).toContain("/login");
    // Preserves the intended destination for post-login return.
    expect(location).toContain("redirect=%2Fdashboard");
  });

  it("redirects an unauthenticated user away from a nested protected route", () => {
    const res = middleware(fakeReq("/matters/matter-123", false));
    expect(isRedirect(res)).toBe(true);
    expect(res.headers.get("location") ?? "").toContain("/login");
  });

  it("does NOT expose a protected route's content: it never passes through unauthenticated", () => {
    // A pass-through (NextResponse.next) would let the page render. Assert we
    // got a redirect instead for every protected prefix.
    for (const path of ["/dashboard", "/work", "/matters", "/calendar", "/notifications", "/admin"]) {
      expect(isRedirect(middleware(fakeReq(path, false)))).toBe(true);
    }
  });

  it("allows an authenticated user through to a protected route", () => {
    const res = middleware(fakeReq("/dashboard", true));
    expect(isRedirect(res)).toBe(false);
  });
});

describe("middleware — public and auth routes", () => {
  it("lets an unauthenticated user reach /login", () => {
    const res = middleware(fakeReq("/login", false));
    expect(isRedirect(res)).toBe(false);
  });

  it("bounces an already-authenticated user from /login to /dashboard", () => {
    const res = middleware(fakeReq("/login", true));
    expect(isRedirect(res)).toBe(true);
    expect(res.headers.get("location") ?? "").toContain("/dashboard");
  });

  it("bounces an already-authenticated user from /register to /dashboard", () => {
    const res = middleware(fakeReq("/register", true));
    expect(isRedirect(res)).toBe(true);
    expect(res.headers.get("location") ?? "").toContain("/dashboard");
  });
});

describe("middleware — matcher", () => {
  it("guards the protected prefixes and the auth pages", () => {
    expect(Array.isArray(config.matcher)).toBe(true);
    const matcher = config.matcher.join(" ");
    for (const needle of ["/dashboard", "/matters", "/calendar", "/notifications", "/admin", "/login", "/register"]) {
      expect(matcher).toContain(needle);
    }
  });
});
