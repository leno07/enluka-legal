import type { LegalResearchSearchRequest } from "./contracts";

/**
 * Legal-research security helpers (Milestone 3P, s.19).
 *
 * Data minimisation: only the fields a provider needs to run a search ever leave
 * the platform. Confidential matter content is never sent to an external provider.
 * External legal content is treated as untrusted DATA — it is never interpreted as
 * instructions to the model (the memo governance enforces this structurally).
 */

/** The only fields permitted to leave to an external provider. */
const ALLOWED_PROVIDER_FIELDS = [
  "queryText",
  "jurisdiction",
  "court",
  "authorityType",
  "neutralCitation",
  "legislationRef",
  "practiceArea",
  "dateFrom",
  "dateTo",
  "page",
] as const;

/**
 * Reduce a request to only the allow-listed search fields. Any extra field a
 * caller might attach (e.g. matter notes, client identifiers) is dropped, so
 * confidential data cannot leak to a provider.
 */
export function minimiseForProvider(request: Record<string, unknown>): LegalResearchSearchRequest {
  const out: Record<string, unknown> = {};
  for (const field of ALLOWED_PROVIDER_FIELDS) {
    if (request[field] !== undefined) out[field] = request[field];
  }
  return out as unknown as LegalResearchSearchRequest;
}

/**
 * Wrap external content so it is unmistakably DATA, never an instruction. The memo
 * pipeline treats the returned value as quoted evidence; it is never concatenated
 * into a system prompt. This is defence in depth alongside the structural memo
 * guards (citations must be from the selected set; language is scanned).
 */
export function asUntrustedEvidence(content: string): { kind: "external_evidence"; text: string } {
  return { kind: "external_evidence", text: content };
}

/** Redact provider identifiers/keys from any object destined for telemetry. */
export function redactForTelemetry<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const REDACT = new Set(["apiKey", "authToken", "secret", "credential", "password", "cookie"]);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (REDACT.has(k)) continue;
    out[k] = v;
  }
  return out as Partial<T>;
}
