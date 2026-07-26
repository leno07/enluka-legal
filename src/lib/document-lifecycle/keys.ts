import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { fileExtension } from "../document-workspace/security";

/**
 * Server-side key + token helpers for the document lifecycle (Milestone 2C2B).
 *
 * SECURITY:
 * - Version storage keys are ALWAYS generated server-side; they are never derived
 *   from a client path and never collide (documentId + versionNumber are unique,
 *   plus a timestamp). A new version is a NEW object — existing objects are never
 *   moved or overwritten.
 * - Share tokens carry >=256 bits of CSPRNG entropy. Only the SHA-256 hash is ever
 *   stored; the raw token is returned once at creation and never persisted or
 *   logged. Presented tokens are compared via their hashes with a constant-time
 *   comparison to avoid timing side-channels.
 */

/**
 * Deterministic, non-colliding version storage key. `versionNumber` is unique per
 * document (DB constraint), so the key cannot collide with another version even if
 * two uploads race; the timestamp only aids human debugging.
 */
export function generateVersionStorageKey(
  firmId: string,
  matterId: string,
  documentId: string,
  versionNumber: number,
  fileName: string,
  now: () => number = () => Date.now(),
): string {
  const ext = fileExtension(fileName);
  const suffix = ext ? `.${ext}` : "";
  return `${firmId}/${matterId}/${documentId}/v${versionNumber}-${now()}${suffix}`;
}

export interface GeneratedShareToken {
  /** The raw bearer token — returned to the creator ONCE, never stored. */
  token: string;
  /** The SHA-256 hex hash — the ONLY value persisted. */
  tokenHash: string;
}

/** Generate a share bearer token (256 bits) and its storage hash. */
export function generateShareToken(
  bytes: () => Buffer = () => randomBytes(32),
): GeneratedShareToken {
  const raw = bytes();
  const token = raw.toString("base64url");
  return { token, tokenHash: hashShareToken(token) };
}

/** SHA-256 hex of a share token. Deterministic; used for lookup + comparison. */
export function hashShareToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/**
 * Constant-time comparison of two token hashes (hex strings). Returns false on any
 * length mismatch rather than throwing, so callers can treat it as a boolean gate.
 */
export function safeHashEquals(a: string, b: string): boolean {
  const ba = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

/** Optional recipient email is stored only as a salted-less SHA-256 hash. */
export function hashRecipientEmail(email: string): string {
  return createHash("sha256").update(email.trim().toLowerCase(), "utf8").digest("hex");
}
