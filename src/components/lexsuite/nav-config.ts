import type { Role } from "@prisma/client";
import {
  CircleGauge,
  ClipboardList,
  BriefcaseBusiness,
  Users,
  FileText,
  Landmark,
  HeartHandshake,
  LineChart,
  Settings2,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { canSeeFinance, canSeeInsights, canSeeControlCentre } from "@/lib/ui-visibility";
import type { FeatureFlagKey } from "@/lib/feature-flags";

/**
 * Intent-based navigation for the new shell (Milestone 2A, Part C).
 *
 * This is DATA + a pure visibility function only — no business logic lives in the
 * visual navigation component. `visible(role)` decides display; the server still
 * authorises every request.
 */
export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Optional short helper shown to screen readers / tooltips. */
  description: string;
  /** UI visibility rule; omitted => visible to every authenticated role. */
  visible?: (role: Role) => boolean;
  /** Optional client-safe feature flag gating display (checked in the shell). */
  flag?: FeatureFlagKey;
  /** Routes implemented today vs. planned for later milestones. */
  status: "live" | "planned";
}

export const NAV_ITEMS: NavItem[] = [
  { label: "Home", href: "/dashboard", icon: CircleGauge, description: "Today's priorities", status: "live" },
  { label: "Work Queue", href: "/work", icon: ClipboardList, description: "Actions awaiting you", status: "live" },
  { label: "Matters", href: "/matters", icon: BriefcaseBusiness, description: "Matter workspaces", status: "live" },
  { label: "Clients", href: "/clients", icon: Users, description: "People and organisations", status: "live" },
  { label: "Documents", href: "/documents", icon: FileText, description: "Files and bundles", status: "live" },
  { label: "Time & Money", href: "/finance", icon: Landmark, description: "WIP, billing and ledgers", visible: canSeeFinance, status: "live" },
  { label: "Relationships", href: "/relationships", icon: HeartHandshake, description: "Client care and loyalty", visible: canSeeInsights, status: "live" },
  { label: "Insights", href: "/insights", icon: LineChart, description: "Reporting and analytics", visible: canSeeInsights, status: "live" },
  { label: "Enluka AI", href: "/ai", icon: Sparkles, description: "Governed AI assistance", flag: "ai_launchpad", status: "live" },
  { label: "Control Centre", href: "/admin", icon: Settings2, description: "Firm, users and audit", visible: canSeeControlCentre, status: "live" },
];

/** Navigation items visible to a given role (UI filter only). */
export function visibleNavFor(role: Role): NavItem[] {
  return NAV_ITEMS.filter((item) => !item.visible || item.visible(role));
}

/** The active nav item for a pathname (longest matching href wins). */
export function activeHref(pathname: string): string | null {
  const matches = NAV_ITEMS.filter(
    (i) => pathname === i.href || pathname.startsWith(`${i.href}/`),
  ).sort((a, b) => b.href.length - a.href.length);
  return matches[0]?.href ?? null;
}
