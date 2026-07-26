import { describe, it, expect } from "vitest";
import jwt from "jsonwebtoken";
import {
  hashPassword,
  verifyPassword,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  type TokenPayload,
} from "@/lib/auth";

const payload: TokenPayload = {
  sub: "user-123",
  firmId: "firm-abc",
  email: "solicitor@firm.test",
  role: "SOLICITOR",
  firstName: "Ada",
  lastName: "Counsel",
};

describe("password hashing", () => {
  it("produces a bcrypt hash distinct from the plaintext", async () => {
    const hash = await hashPassword("Correct-Horse-1");
    expect(hash).not.toBe("Correct-Horse-1");
    expect(hash.startsWith("$2")).toBe(true);
  });

  it("verifies a correct password and rejects a wrong one", async () => {
    const hash = await hashPassword("Correct-Horse-1");
    expect(await verifyPassword("Correct-Horse-1", hash)).toBe(true);
    expect(await verifyPassword("wrong-password", hash)).toBe(false);
  });
});

describe("access tokens", () => {
  it("round-trips the full payload", () => {
    const token = signAccessToken(payload);
    const decoded = verifyAccessToken(token);
    expect(decoded).not.toBeNull();
    expect(decoded).toMatchObject(payload);
  });

  it("returns null for a malformed token", () => {
    expect(verifyAccessToken("not-a-jwt")).toBeNull();
    expect(verifyAccessToken("")).toBeNull();
  });

  it("returns null for a token signed with a different secret (fails safe)", () => {
    const forged = jwt.sign(payload, "attacker-secret", { expiresIn: "15m" });
    expect(verifyAccessToken(forged)).toBeNull();
  });

  it("returns null for a tampered token", () => {
    const token = signAccessToken(payload);
    expect(verifyAccessToken(token + "x")).toBeNull();
  });

  it("returns null for an expired token", () => {
    const secret = process.env.JWT_SECRET as string;
    const expired = jwt.sign(payload, secret, { expiresIn: -10 });
    expect(verifyAccessToken(expired)).toBeNull();
  });
});

describe("refresh tokens", () => {
  it("round-trips the subject", () => {
    const token = signRefreshToken("user-123");
    const decoded = verifyRefreshToken(token);
    expect(decoded?.sub).toBe("user-123");
  });

  it("returns null for an invalid refresh token", () => {
    expect(verifyRefreshToken("garbage")).toBeNull();
  });
});
