/**
 * Document Workspace view-model types (Milestone 2C2A). Explicitly shaped so no
 * storage keys, buckets, hashes or raw Prisma rows reach the client.
 */
export interface DocumentWorkspaceItem {
  id: string;
  name: string;
  originalFileName: string;
  documentType: string; // Document.category
  mimeType: string;
  sizeBytes: number;
  sizeLabel: string;
  /** Explicit lifecycle status. No scan/approval status is inferred. */
  status: string;
  matter: {
    id: string;
    reference: string;
    title: string;
    clientDisplayName: string;
  };
  uploadedAt: string;
  uploadedBy?: string;
  lastUpdatedAt: string;
  canPreview: boolean;
  canDownload: boolean;
  canEditMetadata: boolean;
  canDelete: boolean;
}

export interface WorkspaceBundleSummary {
  id: string;
  name: string;
  status: string;
  matterId: string;
  matterReference: string;
  documentCount: number;
  updatedAt: string;
  failureMessage?: string;
}

export interface DocumentWorkspaceFilters {
  query?: string;
  matterId?: string;
  documentType?: string;
  page: number;
  pageSize: number;
}

export interface DocumentWorkspaceViewModel {
  summary: {
    total: number;
    recent: number;
    bundleFailures: number;
  };
  documents: DocumentWorkspaceItem[];
  bundles: WorkspaceBundleSummary[];
  filters: {
    query?: string;
    matterId?: string;
    documentType?: string;
  };
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
  /** Sources that failed to load (partial data), never with error detail. */
  degraded: boolean;
}

export interface DocumentDetailViewModel {
  id: string;
  name: string;
  originalFileName: string;
  documentType: string;
  mimeType: string;
  sizeBytes: number;
  sizeLabel: string;
  status: string;
  description?: string;
  matter: {
    id: string;
    reference: string;
    title: string;
    clientDisplayName: string;
  };
  uploadedAt: string;
  uploadedBy?: string;
  lastUpdatedAt: string;
  bundleMembership: Array<{ bundleId: string; bundleTitle: string; status: string }>;
  canPreview: boolean;
  canDownload: boolean;
  canEditMetadata: boolean;
  canDelete: boolean;
}
