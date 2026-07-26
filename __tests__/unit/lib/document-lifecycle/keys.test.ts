import { describe, it, expect } from "vitest";
import {
  generateVersionStorageKey,
  generateShareToken,
  hashShareToken,
  safeHashEquals,
  hashRecipientEmail,
} from "@/lib/document-lifecycle/keys";

describe("generateVersionStorageKey", () => {
  it("is server-derived, firm/matter/document scoped and cannot collide across versions", () => {
    const k1 = generateVersionStorageKey("firm-a", "m1", "d1", 1, "brief.pdf", () => 1000);
    const k2 = generateVersionStorageKey("firm-a", "m1", "d1", 2, "brief.pdf", () => 1000);
    expect(k1).toBe("firm-a/m1/d1/v1-1000.pdf");
    expect(k2).toBe("firm-a/m1/d1/v2-1000.pdf");
    expect(k1).not.toBe(k2); // different version number → different key
  });

  it("never contains a client-supplied path (traversal-safe)", () => {
    const k = generateVersionStorageKey("firm-a", "m1", "d1", 1, "../../etc/passwd.txt", () => 1);
    expect(k).toBe("firm-a/m1/d1/v1-1.txt");
    expect(k).not.toContain("..");
  });
});

describe("generateShareToken", () => {
  it("produces a high-entropy token and stores ONLY its hash", () => {
    const { token, tokenHash } = generateShareToken();
    // base64url of 32 bytes → 43 chars, ≥256 bits of entropy.
    expect(token.length).toBeGreaterThanOrEqual(43);
    expect(tokenHash).toBe(hashShareToken(token));
    expect(tokenHash).not.toBe(token); // the hash is not the token
    expect(tokenHash).toMatch(/^[0-9a-f]{64}$/); // sha256 hex
  });

  it("hash is deterministic and one-way (cannot recover the token)", () => {
    const token = "example-raw-token-value";
    expect(hashShareToken(token)).toBe(hashShareToken(token));
    expect(hashShareToken(token)).not.toContain(token);
  });
});

describe("safeHashEquals", () => {
  it("compares equal hashes true and unequal/length-mismatched false", () => {
    const h = hashShareToken("abc");
    expect(safeHashEquals(h, h)).toBe(true);
    expect(safeHashEquals(h, hashShareToken("xyz"))).toBe(false);
    expect(safeHashEquals(h, "short")).toBe(false);
  });
});

describe("hashRecipientEmail", () => {
  it("hashes case-insensitively and never stores plaintext", () => {
    const a = hashRecipientEmail("Person@Example.com");
    const b = hashRecipientEmail("person@example.com ");
    expect(a).toBe(b);
    expect(a).not.toContain("person");
  });
});
