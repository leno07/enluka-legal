/**
 * Document lifecycle view-model types (Milestone 2C2B). Explicitly shaped so NO
 * storage key, bucket, checksum-secret, raw token or firm-internal field ever
 * reaches the client. Checksums are surfaced only as a boolean "match" signal,
 * never the raw hash.
 */

export interface DocumentVersionVM {
  id: string;
  versionNumber: number;
  originalFileName: string;
  mimeType: string;
  sizeBytes?: number;
  sizeLabel: string;
  status: string;
  isCurrent: boolean;
  uploadedAt: string;
  uploadedBy?: string;
  note?: string;
  canDownload: boolean;
  canRestore: boolean;
  /** Whether a text diff can be attempted for this format (metadata always can). */
  textComparisonSupported: boolean;
}

export interface DocumentVersionHistoryVM {
  documentId: string;
  currentVersionNumber?: number;
  versions: DocumentVersionVM[];
  canUploadVersion: boolean;
  canRestore: boolean;
}

export interface VersionMetadataDiffRow {
  field: string;
  base?: string;
  compare?: string;
  changed: boolean;
}

export interface VersionTextDiffLine {
  kind: "added" | "removed" | "unchanged";
  text: string;
}

export interface VersionComparisonVM {
  documentId: string;
  baseVersionNumber: number;
  compareVersionNumber: number;
  metadata: VersionMetadataDiffRow[];
  /** Whether checksums were available to compare (both present). */
  checksumComparable: boolean;
  checksumMatch?: boolean;
  textComparison:
    | { supported: false; reason: string }
    | { supported: true; lines: VersionTextDiffLine[]; truncated: boolean };
}

export interface RetentionVM {
  documentId: string;
  classification?: string;
  reviewAt?: string;
  disposition: string;
  reviewNote?: string;
  legalHold: boolean;
  legalHoldReason?: string;
  legalHoldSetAt?: string;
  legalHoldSetBy?: string;
  /** True when no approved retention policy has been applied. */
  policyMissing: boolean;
  canEditRetention: boolean;
  canManageLegalHold: boolean;
  /** Always true — destruction is NOT automated in this milestone. */
  destructionAutomated: false;
}

export interface DocumentShareVM {
  id: string;
  status: string;
  expiresAt: string;
  maximumDownloads?: number;
  downloadCount: number;
  createdAt: string;
  createdBy?: string;
  revokedAt?: string;
  active: boolean;
  canRevoke: boolean;
}

export interface DocumentSharesVM {
  documentId: string;
  shares: DocumentShareVM[];
  canCreateShare: boolean;
  maxExpiryDays: number;
  defaultExpiryDays: number;
}

/** Minimal public-facing shape for the share page — no matter/client detail. */
export interface PublicSharedDocumentVM {
  fileName: string;
  sizeLabel: string;
  expiresAt: string;
  downloadsRemaining?: number;
}
