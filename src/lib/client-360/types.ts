/**
 * Client 360 view-model types (Milestone 2C1). Explicitly shaped so no raw
 * Prisma rows, audit payloads or internal fields reach the client.
 */
export type ContactKind = "person" | "organisation";

export interface ClientListItem {
  id: string;
  type: ContactKind;
  displayName: string;
  email?: string;
  phone?: string;
  activeMatters: number;
  requiringAttention: number;
  lastActivity?: string;
  archived: boolean;
}

export interface ClientListViewModel {
  items: ClientListItem[];
  total: number;
  truncated: boolean;
}

export interface ClientListFilters {
  search?: string;
  type?: ContactKind;
  status: "active" | "archived" | "all";
  limit: number;
}

export interface Client360Matter {
  id: string;
  reference: string;
  title: string;
  status: string;
  responsibleUser?: string;
  lastActivity?: string;
  requiresAttention: boolean;
}

export interface Client360Activity {
  id: string;
  type: string;
  label: string;
  occurredAt: string;
  matterId?: string;
  href?: string;
}

export interface Client360ViewModel {
  client: {
    id: string;
    type: ContactKind;
    displayName: string;
    email?: string;
    phone?: string;
    addressSummary?: string;
    archived: boolean;
  };
  matterSummary: {
    total: number;
    active: number;
    archived: number;
    requiringAttention: number;
    /** Documents across the client's matters (count only — no per-matter list). */
    documentCount: number;
    /** Documents under an active legal hold across the client's matters (count only). */
    documentsOnHold: number;
  };
  matters: Client360Matter[];
  recentActivity: Client360Activity[];
  contactQuality: {
    missingEmail: boolean;
    missingPhone: boolean;
    missingAddress: boolean;
    unlinkedLegacyMatters: number;
  };
}
