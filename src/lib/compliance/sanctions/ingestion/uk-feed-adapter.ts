import type {
  NormalisedSanctionsEntry,
  SanctionsSnapshotValidation,
  SanctionsSourceAdapter,
  SanctionsSourceSnapshot,
} from "../contracts";
import { evaluateLiveIngestionGuard, isRedirectTargetAllowed } from "./environment-guard";
import {
  computeChecksum,
  resolveContentKind,
  stageSnapshot,
  SCHEMA_VERSION,
  type IngestionInput,
} from "./pipeline";
import { parseSanctionsCsv, parseSanctionsXml, PARSER_VERSION } from "./parsers";

/**
 * UK Sanctions List feed adapter (Milestone 3O, s.3).
 *
 * Parsing and validation are REAL and run offline on provided content (tested with
 * fixtures). The live network fetch is doubly gated: the `uk_sanctions_ingestion`
 * flag AND the environment guard (non-production + allow-listed HTTPS source). In
 * this environment the guard denies live fetch, so no live retrieval occurs; the
 * fixture pipeline and the parsers are fully usable without it.
 *
 * The adapter assumes no undocumented API: the live source URL, content type and
 * refresh cadence are supplied via guarded configuration at staging enablement.
 */

const FETCH_TIMEOUT_MS = 30_000;
const MAX_BYTES = 64 * 1024 * 1024; // 64 MiB cap on a downloaded snapshot
const MAX_REDIRECTS = 3;

export class IngestionBlockedError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "IngestionBlockedError";
    this.code = code;
  }
}

export class UKSanctionsListFeedAdapter implements SanctionsSourceAdapter {
  readonly sourceKey = "uk-sanctions-list";
  readonly sourceDisplayName = "UK Sanctions List (OFSI consolidated)";
  static readonly SUPPORTED_CONTENT_TYPES = ["application/xml", "text/csv"] as const;

  /**
   * Fetch the latest snapshot from the configured, allow-listed source. Refuses
   * unless the environment guard permits live ingestion (flag on, non-production,
   * allow-listed HTTPS source). Enforces a bounded timeout, a size cap, a
   * content-type check and an allow-listed redirect chain.
   */
  async fetchLatestSnapshot(): Promise<SanctionsSourceSnapshot> {
    const env = process.env;
    const guard = evaluateLiveIngestionGuard(env);
    if (!guard.permitted) {
      throw new IngestionBlockedError(guard.code, `Live sanctions ingestion is not permitted: ${guard.reason}`);
    }
    const sourceUrl = (env.SANCTIONS_SOURCE_URL ?? "").trim();
    const allowlist = (env.SANCTIONS_SOURCE_ALLOWLIST ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);

    const { body, contentType } = await this.performGuardedFetch(sourceUrl, allowlist);
    if (!resolveContentKind(contentType)) {
      throw new IngestionBlockedError("UNSUPPORTED_CONTENT_TYPE", `Unsupported content type from source: ${contentType}.`);
    }
    return {
      source: this.sourceKey,
      sourceUrl,
      retrievedAt: new Date().toISOString(),
      officialLastUpdated: null, // set from the source's own metadata when confirmed
      checksum: computeChecksum(body),
      contentType,
      parserVersion: PARSER_VERSION,
      schemaVersion: SCHEMA_VERSION,
      recordCount: 0, // populated after parsing/validation
      payload: body,
      previousSnapshotId: null,
    };
  }

  async parseSnapshot(snapshot: SanctionsSourceSnapshot): Promise<readonly NormalisedSanctionsEntry[]> {
    const kind = resolveContentKind(snapshot.contentType);
    if (kind === "xml") return parseSanctionsXml(snapshot.payload);
    if (kind === "csv") return parseSanctionsCsv(snapshot.payload);
    return [];
  }

  async validateSnapshot(snapshot: SanctionsSourceSnapshot): Promise<SanctionsSnapshotValidation> {
    if (snapshot.checksum !== computeChecksum(snapshot.payload)) {
      return { valid: false, importStatus: "REJECTED", errorCategory: "CHECKSUM_MISMATCH", issues: ["Checksum does not match payload."] };
    }
    const input: IngestionInput = {
      content: snapshot.payload,
      contentType: snapshot.contentType,
      sourceKey: snapshot.source,
      sourceUrl: snapshot.sourceUrl,
      retrievedAt: snapshot.retrievedAt,
      officialLastUpdated: snapshot.officialLastUpdated,
      previousSnapshotId: snapshot.previousSnapshotId,
    };
    const staged = stageSnapshot(input);
    if (staged.status === "REJECTED") {
      return { valid: false, importStatus: "REJECTED", errorCategory: staged.errorCategory, issues: staged.issues };
    }
    return { valid: true, importStatus: "VALIDATED", errorCategory: null, issues: [] };
  }

  /**
   * A guarded HTTPS fetch: bounded timeout, size cap, and an allow-listed redirect
   * chain (redirects to untrusted hosts are refused). Only reachable in a permitted
   * staging environment; never exercised in this environment.
   */
  private async performGuardedFetch(
    startUrl: string,
    allowlist: readonly string[],
  ): Promise<{ body: string; contentType: string }> {
    let url = startUrl;
    for (let redirect = 0; redirect <= MAX_REDIRECTS; redirect++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
      try {
        const response = await fetch(url, { redirect: "manual", signal: controller.signal });
        if (response.status >= 300 && response.status < 400) {
          const location = response.headers.get("location") ?? "";
          if (!isRedirectTargetAllowed(location, allowlist)) {
            throw new IngestionBlockedError("REDIRECT_NOT_ALLOWED", "Redirect target is not on the allow-list.");
          }
          url = location;
          continue;
        }
        if (!response.ok) {
          throw new IngestionBlockedError("FETCH_FAILED", `Source returned status ${response.status}.`);
        }
        const contentType = response.headers.get("content-type") ?? "";
        const declaredLength = Number(response.headers.get("content-length") ?? "0");
        if (declaredLength > MAX_BYTES) {
          throw new IngestionBlockedError("TOO_LARGE", "Source content exceeds the size limit.");
        }
        const body = await response.text();
        if (body.length > MAX_BYTES) {
          throw new IngestionBlockedError("TOO_LARGE", "Source content exceeds the size limit.");
        }
        // Partial-download detection: declared length must match when provided.
        if (declaredLength > 0 && body.length < declaredLength) {
          throw new IngestionBlockedError("PARTIAL_DOWNLOAD", "Downloaded content is shorter than declared.");
        }
        return { body, contentType };
      } finally {
        clearTimeout(timer);
      }
    }
    throw new IngestionBlockedError("TOO_MANY_REDIRECTS", "Too many redirects.");
  }
}
