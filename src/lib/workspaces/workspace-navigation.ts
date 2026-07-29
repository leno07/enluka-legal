import type { WorkspaceCapability, WorkspacePersona } from "./workspace-capabilities";

/**
 * Role-aware navigation model (Milestone 3M, s.14).
 *
 * Navigation is DATA. It expresses what each persona's workspace offers, so the
 * shell can render an appropriate, content-specific menu instead of one generic
 * dashboard for everyone. Navigation visibility is NOT authorisation: every route
 * and API still enforces authentication, RBAC, tenant scope and matter access
 * server-side. An item may optionally name the capability it leads to, purely so
 * the shell can avoid offering a person a destination they cannot use.
 */

export type NavStatus = "live" | "planned" | "reserved";

export interface WorkspaceNavItem {
  label: string;
  href: string;
  /** Short helper for screen readers / tooltips. */
  description: string;
  /** Capability this destination needs; omitted => available to the whole persona. */
  capability?: WorkspaceCapability;
  /**
   * "live" routes exist today; "planned" are being built within this milestone or
   * a near one; "reserved" are placeholders for a future milestone (e.g. the
   * Compliance Workspace) that must appear structurally but not yet function.
   */
  status: NavStatus;
}

export interface WorkspaceNavGroup {
  /** Stable group id (used in tests / analytics). */
  id: string;
  /** Human label; empty groups render without a heading. */
  label: string;
  items: readonly WorkspaceNavItem[];
}

const SYSTEM_ADMIN_NAV: readonly WorkspaceNavGroup[] = [
  {
    id: "platform",
    label: "Platform",
    items: [
      { label: "Platform Overview", href: "/admin/platform", description: "Environment and service health", capability: "platform.operations", status: "planned" },
      { label: "Users and Access", href: "/admin/users", description: "People, roles and teams", capability: "platform.userAccess", status: "planned" },
      { label: "Integrations", href: "/admin/integrations", description: "Connected services and health", capability: "platform.integrations", status: "planned" },
      { label: "Configuration", href: "/admin/configuration", description: "Feature flags and platform settings", capability: "platform.featureFlags", status: "planned" },
    ],
  },
  {
    id: "governance",
    label: "Governance",
    items: [
      { label: "AI Governance", href: "/ai/governance", description: "Provider, kill switch and incidents", capability: "ai.governanceOperations", status: "live" },
      { label: "Audit and Security", href: "/admin/audit-log", description: "Audit search and security events", capability: "platform.auditSearch", status: "live" },
      { label: "Platform Health", href: "/admin/platform#health", description: "Queues, workers and schedulers", capability: "platform.operations", status: "planned" },
    ],
  },
];

const PRACTICE_ADMIN_NAV: readonly WorkspaceNavGroup[] = [
  {
    id: "firm",
    label: "Firm",
    items: [
      { label: "Firm Overview", href: "/firm", description: "Matters, workload and service", capability: "firm.operations", status: "planned" },
      { label: "Work Queue", href: "/work", description: "Actions across the firm", status: "live" },
      { label: "Matters", href: "/matters", description: "Matter workspaces", capability: "matter.confidentialContent", status: "live" },
      { label: "Clients", href: "/clients", description: "People and organisations", status: "live" },
      { label: "Documents", href: "/documents", description: "Files and bundles", capability: "matter.confidentialContent", status: "live" },
    ],
  },
  {
    id: "operations",
    label: "Operations",
    items: [
      { label: "Time and Money", href: "/finance", description: "WIP and billing exceptions", capability: "firm.financialOversight", status: "live" },
      { label: "Firm Intelligence", href: "/insights", description: "Reporting and analytics", capability: "firm.operations", status: "live" },
      { label: "AI Operations", href: "/ai/operations", description: "AI review, adoption and incidents", capability: "ai.governanceOperations", status: "planned" },
      { label: "Control Centre", href: "/admin", description: "Firm, users and audit", status: "live" },
    ],
  },
];

const SOLICITOR_NAV: readonly WorkspaceNavGroup[] = [
  {
    id: "main",
    label: "",
    items: [
      { label: "Home", href: "/dashboard", description: "Decisions required today", status: "live" },
      { label: "Work Queue", href: "/work", description: "Actions awaiting you", status: "live" },
      { label: "Matters", href: "/matters", description: "Your matter workspaces", capability: "matter.confidentialContent", status: "live" },
      { label: "Clients", href: "/clients", description: "People and organisations", status: "live" },
      { label: "Documents", href: "/documents", description: "Files and bundles", capability: "matter.confidentialContent", status: "live" },
      { label: "Calendar", href: "/calendar", description: "Hearings and key dates", status: "live" },
      { label: "Time and Money", href: "/finance", description: "WIP, billing and ledgers", capability: "finance.operations", status: "live" },
      { label: "Enluka AI", href: "/ai", description: "Governed AI assistance", capability: "ai.prepare", status: "live" },
    ],
  },
];

const PARALEGAL_NAV: readonly WorkspaceNavGroup[] = [
  {
    id: "main",
    label: "",
    items: [
      { label: "Home", href: "/dashboard", description: "Your work today", status: "live" },
      { label: "My Work", href: "/work", description: "Tasks and validations", status: "live" },
      { label: "Matters", href: "/matters", description: "Matter workspaces", capability: "matter.confidentialContent", status: "live" },
      { label: "Documents", href: "/documents", description: "Files awaiting classification", capability: "matter.confidentialContent", status: "live" },
      { label: "Bundles", href: "/documents?view=bundles", description: "Bundles in preparation", capability: "matter.confidentialContent", status: "live" },
      { label: "Calendar", href: "/calendar", description: "Key dates and reminders", status: "live" },
      { label: "Clients", href: "/clients", description: "People and organisations", status: "live" },
      { label: "Enluka AI", href: "/ai", description: "Governed AI preparation", capability: "ai.prepare", status: "live" },
    ],
  },
];

const CLIENT_NAV: readonly WorkspaceNavGroup[] = [
  {
    id: "portal",
    label: "",
    items: [
      { label: "Home", href: "/portal", description: "Your matter at a glance", capability: "client.portal", status: "live" },
      { label: "My Matters", href: "/portal/matters", description: "Progress and next steps", capability: "client.portal", status: "live" },
      { label: "Messages", href: "/portal/messages", description: "Secure messages", capability: "client.portal", status: "planned" },
      { label: "Documents", href: "/portal/documents", description: "Shared documents", capability: "client.portal", status: "live" },
      { label: "Actions", href: "/portal/actions", description: "What we need from you", capability: "client.portal", status: "planned" },
      { label: "Appointments", href: "/portal/appointments", description: "Upcoming appointments", capability: "client.portal", status: "planned" },
      { label: "Payments", href: "/portal/payments", description: "Invoices and payments", capability: "client.portal", status: "planned" },
      { label: "Help", href: "/portal/help", description: "Help and support", capability: "client.portal", status: "planned" },
    ],
  },
];

/**
 * Reserved Compliance navigation group (s.18). Present so the shell architecture
 * demonstrably supports the future Compliance Workspace, but every item is
 * "reserved" and leads nowhere functional in 3M. Offered only to compliance-ready
 * personas, never to a system administrator.
 */
export const RESERVED_COMPLIANCE_NAV: WorkspaceNavGroup = {
  id: "compliance",
  label: "Compliance",
  items: [
    { label: "Compliance Overview", href: "/compliance", description: "Coming in a later milestone", capability: "compliance.decisions", status: "reserved" },
    { label: "Onboarding Reviews", href: "/compliance/onboarding", description: "Coming in a later milestone", capability: "compliance.decisions", status: "reserved" },
    { label: "Sanctions and PEP", href: "/compliance/screening", description: "Coming in a later milestone", capability: "compliance.decisions", status: "reserved" },
  ],
};

const NAV_BY_PERSONA: Readonly<Record<WorkspacePersona, readonly WorkspaceNavGroup[]>> = {
  SYSTEM_ADMIN: SYSTEM_ADMIN_NAV,
  PRACTICE_ADMIN: PRACTICE_ADMIN_NAV,
  SOLICITOR: SOLICITOR_NAV,
  PARALEGAL: PARALEGAL_NAV,
  CLIENT: CLIENT_NAV,
  // The readiness persona has no live navigation of its own in 3M.
  COMPLIANCE_OFFICER_READY: [],
};

/**
 * Navigation groups for a persona. When `complianceReady` is true and the persona
 * is not a system administrator, the reserved Compliance group is appended so the
 * shell can show the future area as visibly forthcoming.
 */
export function navigationFor(
  persona: WorkspacePersona,
  options: { complianceReady?: boolean } = {},
): readonly WorkspaceNavGroup[] {
  const base = NAV_BY_PERSONA[persona];
  if (options.complianceReady && persona !== "SYSTEM_ADMIN") {
    return [...base, RESERVED_COMPLIANCE_NAV];
  }
  return base;
}

/** Flatten a persona's navigation to its items (UI convenience; not authorisation). */
export function navigationItemsFor(
  persona: WorkspacePersona,
  options: { complianceReady?: boolean } = {},
): readonly WorkspaceNavItem[] {
  return navigationFor(persona, options).flatMap((g) => g.items);
}
