/**
 * Matter Command Centre view-model types (Milestone 2B). Explicitly shaped so no
 * raw Prisma rows or sensitive/audit fields are exposed to the client.
 */
export type Tone = "neutral" | "info" | "success" | "warning" | "danger";

export interface MatterHeaderVM {
  id: string;
  reference: string;
  title: string;
  clientDisplayName: string;
  /** The linked Contact id, when the matter has been linked to a client. */
  clientId?: string;
  /** True when a Contact is linked; false means legacy free-text client only. */
  clientLinked: boolean;
  status: string;
  court?: string;
  caseNumber?: string;
  judge?: string;
  responsibleOwner?: string;
  openedAt: string;
  lastActivityAt?: string;
  archived: boolean;
  restricted: boolean;
}

export interface MatterActionVM {
  id: string;
  label: string;
  detail?: string;
  tone: Tone;
  href: string;
}

export interface ChronologyEntryVM {
  id: string;
  when: string;
  label: string;
  sourceType: "direction" | "key-date" | "document" | "bundle";
  href: string;
}

export interface DirectionVM {
  id: string;
  title: string;
  status: string;
  dueLabel?: string;
}

export interface KeyDateVM {
  id: string;
  title: string;
  dueLabel: string;
  status: string;
  confirmed: boolean;
}

export interface DocumentVM {
  id: string;
  fileName: string;
  category: string;
  /** Current version number when version history exists (Milestone 2C2B). */
  currentVersion?: number;
  /** True when the document is under an active legal hold. */
  onLegalHold: boolean;
}

/** Firm-scoped document lifecycle signals for the matter (Milestone 2C2B). */
export interface MatterDocumentLifecycleVM {
  legalHoldCount: number;
  activeShareCount: number;
  retentionReviewCount: number;
}

export interface BundleVM {
  id: string;
  title: string;
  status: string;
  failed: boolean;
}

export interface MatterPulseVM {
  urgency: "low" | "medium" | "high";
  nextDeadline?: string;
  openTasks: number;
  clientSentiment: "positive" | "neutral" | "attention";
  wipPounds: number;
  riskFlags: string[];
  canViewFinancials: boolean;
  unresolvedApprovals: number;
}

export interface MatterCommandCentreViewModel {
  header: MatterHeaderVM;
  pulse: MatterPulseVM;
  nextActions: MatterActionVM[];
  risks: MatterActionVM[];
  chronology: ChronologyEntryVM[];
  directions: DirectionVM[];
  keyDates: KeyDateVM[];
  documents: DocumentVM[];
  documentLifecycle: MatterDocumentLifecycleVM;
  bundles: BundleVM[];
  /** True only when the caller may see financial figures. */
  canViewFinancials: boolean;
  /** Whether any real financial figure is available (false in this milestone). */
  financialsAvailable: boolean;
}
