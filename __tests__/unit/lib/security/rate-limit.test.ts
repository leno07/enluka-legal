import { describe, it, expect } from "vitest";
import {
  MemoryRateLimitStore,
  checkRateLimit,
  deriveShareRateKey,
  clientSignalFromHeaders,
  createRedisRateLimitStore,
  type RateLimitStore,
} from "@/lib/security/rate-limit";
import { hashShareToken } from "@/lib/document-lifecycle/keys";

describe("checkRateLimit (fixed window)", () => {
  it("allows up to the limit then blocks within the window", async () => {
    const store = new MemoryRateLimitStore();
    const now = () => 1_000;
    const opts = { limit: 3, windowMs: 1000, now };
    for (let i = 0; i < 3; i++) {
      expect((await checkRateLimit(store, "k", opts)).allowed).toBe(true);
    }
    const blocked = await checkRateLimit(store, "k", opts);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
  });

  it("resets after the window elapses", async () => {
    const store = new MemoryRateLimitStore();
    let t = 0;
    const opts = { limit: 1, windowMs: 100, now: () => t };
    expect((await checkRateLimit(store, "k", opts)).allowed).toBe(true);
    expect((await checkRateLimit(store, "k", opts)).allowed).toBe(false);
    t += 101; // window elapsed
    expect((await checkRateLimit(store, "k", opts)).allowed).toBe(true);
  });

  it("fails OPEN (degraded) when the store throws", async () => {
    const broken: RateLimitStore = { hit: async () => { throw new Error("redis down"); } };
    const d = await checkRateLimit(broken, "k", { limit: 1, windowMs: 100 });
    expect(d.allowed).toBe(true);
    expect(d.degraded).toBe(true);
  });
});

describe("deriveShareRateKey — privacy", () => {
  it("uses only a hash prefix, never the raw token or full hash", () => {
    const token = "a-raw-share-token-value";
    const hash = hashShareToken(token);
    const key = deriveShareRateKey(hash, "203.0.113.5");
    expect(key).not.toContain(token);
    expect(key).not.toContain(hash); // full hash must not appear
    expect(key.startsWith("rl:share:")).toBe(true);
    // Same client signal is not stored in the clear.
    expect(key).not.toContain("203.0.113.5");
  });

  it("differs by client signal and by token", () => {
    const h1 = hashShareToken("t1");
    const h2 = hashShareToken("t2");
    expect(deriveShareRateKey(h1, "ip1")).not.toBe(deriveShareRateKey(h1, "ip2"));
    expect(deriveShareRateKey(h1, "ip1")).not.toBe(deriveShareRateKey(h2, "ip1"));
  });
});

describe("clientSignalFromHeaders", () => {
  it("prefers the first x-forwarded-for entry", () => {
    const h = new Headers({ "x-forwarded-for": "198.51.100.1, 10.0.0.1" });
    expect(clientSignalFromHeaders(h)).toBe("198.51.100.1");
  });

  it("falls back to x-real-ip and undefined", () => {
    expect(clientSignalFromHeaders(new Headers({ "x-real-ip": "203.0.113.9" }))).toBe("203.0.113.9");
    expect(clientSignalFromHeaders(new Headers())).toBeUndefined();
  });
});

describe("createRedisRateLimitStore", () => {
  it("sets the expiry only on the first hit and computes reset from the TTL", async () => {
    const state = { count: 0 };
    let expired = false;
    const store = createRedisRateLimitStore({
      incr: async () => (state.count += 1),
      pexpire: async () => { expired = true; },
      pttl: async () => 500,
    });
    const first = await store.hit("k", 1000, 0);
    expect(first.count).toBe(1);
    expect(expired).toBe(true);
    expect(first.resetAt).toBe(500);
  });
});
