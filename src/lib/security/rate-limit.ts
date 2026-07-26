import { createHash } from "node:crypto";

/**
 * Application-level rate limiting (Milestone 2D, Part H).
 *
 * A fixed-window limiter over an injectable store so it is fully unit-testable and
 * can be backed by an in-memory map (single instance) or Redis (multi-instance /
 * edge). Keys are PRIVACY-CONSCIOUS: they use a HASH PREFIX of a token plus a
 * hashed client signal — never a raw share token, never a full token hash. Public
 * responses are generic and never disclose token validity.
 *
 * Fail policy: on a store outage the limiter returns `{ allowed: true, degraded:
 * true }` (fail-open) so legitimate downloads keep working; callers may treat
 * `degraded` as a signal to log/alert. This avoids a Redis interruption
 * permanently blocking access, while a healthy limiter still throttles abuse.
 */

export interface RateLimitStore {
  /** Increment the counter for `key` within a `windowMs` window; return the new count + reset time. */
  hit(key: string, windowMs: number, now: number): Promise<{ count: number; resetAt: number }>;
}

export interface RateLimitOptions {
  limit: number;
  windowMs: number;
  now?: () => number;
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  /** True when the store failed and the limiter failed open. */
  degraded: boolean;
}

/** In-memory fixed-window store — single instance / tests only. */
export class MemoryRateLimitStore implements RateLimitStore {
  private windows = new Map<string, { count: number; resetAt: number }>();

  async hit(key: string, windowMs: number, now: number) {
    const existing = this.windows.get(key);
    if (!existing || existing.resetAt <= now) {
      const fresh = { count: 1, resetAt: now + windowMs };
      this.windows.set(key, fresh);
      return fresh;
    }
    existing.count += 1;
    return existing;
  }

  /** Test helper: drop all windows. */
  reset() {
    this.windows.clear();
  }
}

/**
 * Redis-backed fixed-window store. `client` is the minimal surface we need; a real
 * ioredis client satisfies it. Kept behind an interface so no hard dependency is
 * added here.
 */
export interface MinimalRedis {
  incr(key: string): Promise<number>;
  pexpire(key: string, ms: number): Promise<unknown>;
  pttl(key: string): Promise<number>;
}

export function createRedisRateLimitStore(client: MinimalRedis): RateLimitStore {
  return {
    async hit(key, windowMs, now) {
      const count = await client.incr(key);
      if (count === 1) await client.pexpire(key, windowMs);
      const ttl = await client.pttl(key);
      const resetAt = ttl > 0 ? now + ttl : now + windowMs;
      return { count, resetAt };
    },
  };
}

/** Check + record a hit. Fails OPEN (degraded) if the store throws. */
export async function checkRateLimit(
  store: RateLimitStore,
  key: string,
  opts: RateLimitOptions,
): Promise<RateLimitDecision> {
  const now = (opts.now ?? Date.now)();
  try {
    const { count, resetAt } = await store.hit(key, opts.windowMs, now);
    const remaining = Math.max(0, opts.limit - count);
    return { allowed: count <= opts.limit, remaining, resetAt, degraded: false };
  } catch {
    // Fail open on store outage — never permanently block legitimate access.
    return { allowed: true, remaining: opts.limit, resetAt: now + opts.windowMs, degraded: true };
  }
}

function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

/**
 * Privacy-conscious key for public share resolution. Uses a SHORT PREFIX of the
 * token hash (not the raw token, not the full hash) plus a hashed client signal so
 * neither the token nor a reversible client identifier is stored in the key.
 */
export function deriveShareRateKey(tokenHash: string, clientSignal: string | undefined): string {
  const tokenPart = tokenHash.slice(0, 12); // prefix of the hash only
  const clientPart = clientSignal ? sha256(clientSignal).slice(0, 12) : "anon";
  return `rl:share:${tokenPart}:${clientPart}`;
}

/** Extract a best-effort client signal from request headers (never logged raw). */
export function clientSignalFromHeaders(headers: Headers): string | undefined {
  const xff = headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0]!.trim();
  return headers.get("x-real-ip") ?? undefined;
}

/** Default limits for public share resolution (bounded window). */
export const SHARE_RATE_LIMIT: RateLimitOptions = { limit: 20, windowMs: 60_000 };

// A process-wide default store. Production/multi-instance must supply a Redis
// store (see createRedisRateLimitStore); the in-memory default is per-instance.
let defaultStore: RateLimitStore = new MemoryRateLimitStore();

export function setDefaultRateLimitStore(store: RateLimitStore): void {
  defaultStore = store;
}

export function getDefaultRateLimitStore(): RateLimitStore {
  return defaultStore;
}
