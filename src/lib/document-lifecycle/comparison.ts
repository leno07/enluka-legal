import { formatBytes } from "../document-workspace/security";
import type {
  VersionComparisonVM,
  VersionMetadataDiffRow,
  VersionTextDiffLine,
} from "./types";

/**
 * Version comparison (Milestone 2C2B, Part H) — PURE, storage-agnostic.
 *
 * Metadata comparison is available for ALL versions. Text comparison is offered
 * ONLY for formats that can be read as plain text WITHOUT OCR or proprietary
 * parsing (text/plain, text/markdown); every other format is reported explicitly
 * as "comparison unavailable". No AI, no external services, no active HTML — the
 * caller renders the returned strings as inert text (React escapes by default).
 */

export const TEXT_COMPARISON_MIME = new Set(["text/plain", "text/markdown"]);
export const MAX_COMPARE_BYTES = 512 * 1024; // 512KB per side — bounded
export const MAX_DIFF_LINES = 2000;

export function isTextComparable(mime: string): boolean {
  return TEXT_COMPARISON_MIME.has(mime.toLowerCase().trim());
}

export interface VersionMetaForCompare {
  versionNumber: number;
  originalFileName: string;
  mimeType: string;
  sizeBytes?: number | null;
  createdAt: Date;
  uploadedBy?: string;
  checksum?: string | null;
}

function metadataRows(
  base: VersionMetaForCompare,
  compare: VersionMetaForCompare,
): VersionMetadataDiffRow[] {
  const rows: VersionMetadataDiffRow[] = [];
  const push = (field: string, a?: string, b?: string) =>
    rows.push({ field, base: a, compare: b, changed: (a ?? "") !== (b ?? "") });

  push("Version", `v${base.versionNumber}`, `v${compare.versionNumber}`);
  push("File name", base.originalFileName, compare.originalFileName);
  push("Format", base.mimeType, compare.mimeType);
  push("Size", formatBytes(base.sizeBytes ?? undefined), formatBytes(compare.sizeBytes ?? undefined));
  push(
    "Uploaded",
    base.createdAt.toISOString().slice(0, 10),
    compare.createdAt.toISOString().slice(0, 10),
  );
  push("Uploaded by", base.uploadedBy ?? "Unknown", compare.uploadedBy ?? "Unknown");
  return rows;
}

/**
 * Simple LCS line diff. Deterministic, no dependencies. Returns lines labelled
 * added/removed/unchanged — never colour-only labelling is imposed here; the
 * `kind` field carries the semantic label for the UI.
 */
export function diffLines(a: string, b: string): VersionTextDiffLine[] {
  const aLines = a.replace(/\r\n/g, "\n").split("\n");
  const bLines = b.replace(/\r\n/g, "\n").split("\n");
  const n = aLines.length;
  const m = bLines.length;

  // LCS length table.
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] = aLines[i] === bLines[j]
        ? lcs[i + 1][j + 1] + 1
        : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }

  const out: VersionTextDiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (aLines[i] === bLines[j]) {
      out.push({ kind: "unchanged", text: aLines[i] });
      i++; j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      out.push({ kind: "removed", text: aLines[i] });
      i++;
    } else {
      out.push({ kind: "added", text: bLines[j] });
      j++;
    }
  }
  while (i < n) { out.push({ kind: "removed", text: aLines[i] }); i++; }
  while (j < m) { out.push({ kind: "added", text: bLines[j] }); j++; }
  return out;
}

/**
 * Build the comparison view model. `textContents` is supplied by the caller only
 * when BOTH versions are text-comparable and were read within size bounds.
 */
export function buildVersionComparison(
  documentId: string,
  base: VersionMetaForCompare,
  compare: VersionMetaForCompare,
  textContents?: { base: string; compare: string },
): VersionComparisonVM {
  const metadata = metadataRows(base, compare);
  const checksumComparable = !!base.checksum && !!compare.checksum;
  const checksumMatch = checksumComparable ? base.checksum === compare.checksum : undefined;

  const bothText = isTextComparable(base.mimeType) && isTextComparable(compare.mimeType);
  let textComparison: VersionComparisonVM["textComparison"];
  if (!bothText) {
    textComparison = {
      supported: false,
      reason: "Comparison unavailable for this file type",
    };
  } else if (!textContents) {
    textComparison = {
      supported: false,
      reason: "Text content could not be read within the size limit",
    };
  } else {
    const all = diffLines(textContents.base, textContents.compare);
    const truncated = all.length > MAX_DIFF_LINES;
    textComparison = {
      supported: true,
      lines: truncated ? all.slice(0, MAX_DIFF_LINES) : all,
      truncated,
    };
  }

  return {
    documentId,
    baseVersionNumber: base.versionNumber,
    compareVersionNumber: compare.versionNumber,
    metadata,
    checksumComparable,
    checksumMatch,
    textComparison,
  };
}
