"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, LogOut } from "lucide-react";
import { useAuth } from "@/providers/auth-provider";
import { useFeatureFlags } from "@/providers/feature-flags-provider";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { ROLE_LABELS } from "@/lib/roles";
import { cn } from "@/lib/utils";
import { visibleNavFor, activeHref, type NavItem } from "./nav-config";
import { resolvePersona } from "@/lib/workspaces/workspace-persona-resolver";
import { isComplianceReady } from "@/lib/workspaces/workspace-persona-resolver";
import { navigationFor, type WorkspaceNavGroup } from "@/lib/workspaces/workspace-navigation";

/**
 * Responsive LexSuite application shell (Milestone 2A, Part C).
 *
 * Rendered only behind the `new_app_shell` flag. Role-aware navigation (via the
 * pure `visibleNavFor` helper — no business logic lives here), a persistent
 * desktop rail, an accessible mobile drawer, a skip-to-content link, an explicit
 * active route, firm/user context and a sign-out that reuses existing auth.
 */
function NavLinks({
  items,
  current,
  onNavigate,
}: {
  items: NavItem[];
  current: string | null;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Primary" className="space-y-1">
      {items.map((item) => {
        const Icon = item.icon;
        const active = current === item.href;
        if (item.status === "planned") {
          return (
            <span
              key={item.href}
              aria-disabled="true"
              title={`${item.label} — coming soon`}
              className="flex cursor-default items-center gap-3 rounded-[var(--radius-control)] px-3 py-2.5 text-sm text-white/45"
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              <span className="flex-1">{item.label}</span>
              <span className="text-[10px] uppercase tracking-wide text-white/35">
                Soon
              </span>
            </span>
          );
        }
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-[var(--radius-control)] px-3 py-2.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
              active
                ? "bg-white font-medium text-ink shadow-sm"
                : "text-white/75 hover:bg-white/10 hover:text-white",
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Active href within grouped workspace navigation (longest match wins). */
function activeWorkspaceHref(groups: readonly WorkspaceNavGroup[], pathname: string): string | null {
  const matches = groups
    .flatMap((g) => g.items)
    .filter((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))
    .sort((a, b) => b.href.length - a.href.length);
  return matches[0]?.href ?? null;
}

/**
 * Role-aware grouped navigation (Milestone 3M, s.14). Rendered only behind the
 * `role_workspaces_v2` flag. Live destinations are links; planned and reserved
 * ones render as disabled with a "Soon" marker so the shell visibly supports a
 * future area (e.g. Compliance) without leading anywhere non-functional.
 * Navigation visibility is presentation only; every route enforces access.
 */
function WorkspaceNavLinks({
  groups,
  current,
  onNavigate,
}: {
  groups: readonly WorkspaceNavGroup[];
  current: string | null;
  onNavigate?: () => void;
}) {
  return (
    <div className="space-y-5">
      {groups.map((group) => (
        <nav key={group.id} aria-label={group.label || "Primary"} className="space-y-1">
          {group.label ? (
            <p className="px-3 pb-1 text-[10px] font-medium uppercase tracking-wider text-white/40">
              {group.label}
            </p>
          ) : null}
          {group.items.map((item) => {
            if (item.status !== "live") {
              return (
                <span
                  key={item.href}
                  aria-disabled="true"
                  title={`${item.label} — coming soon`}
                  className="flex cursor-default items-center gap-3 rounded-[var(--radius-control)] px-3 py-2.5 text-sm text-white/45"
                >
                  <span className="flex-1">{item.label}</span>
                  <span className="text-[10px] uppercase tracking-wide text-white/35">Soon</span>
                </span>
              );
            }
            const active = current === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-[var(--radius-control)] px-3 py-2.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
                  active
                    ? "bg-white font-medium text-ink shadow-sm"
                    : "text-white/75 hover:bg-white/10 hover:text-white",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      ))}
    </div>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <div className="grid size-10 shrink-0 place-items-center rounded-[var(--radius-control)] bg-brand font-semibold text-white">
        EL
      </div>
      <div className="leading-tight">
        <div className="font-serif text-base text-white">Enluka LexSuite</div>
        <div className="text-xs text-white/55">Legal operations, made clear</div>
      </div>
    </div>
  );
}

function UserFooter({
  name,
  meta,
  onSignOut,
}: {
  name: string;
  meta: string;
  onSignOut: () => void;
}) {
  return (
    <div className="mt-auto border-t border-white/10 pt-4">
      <div className="mb-2 min-w-0">
        <div className="truncate text-sm font-medium text-white">{name}</div>
        <div className="truncate text-xs text-white/55">{meta}</div>
      </div>
      <button
        type="button"
        onClick={onSignOut}
        className="flex w-full items-center gap-2 rounded-[var(--radius-control)] px-3 py-2 text-sm text-white/75 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <LogOut className="size-4" aria-hidden />
        Sign out
      </button>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const flags = useFeatureFlags();
  const [drawerOpen, setDrawerOpen] = useState(false);

  // The dashboard layout already guards authentication; render plainly if absent.
  if (!user) return <>{children}</>;

  // Role visibility first, then hide any flag-gated item whose flag is off.
  const items = visibleNavFor(user.role).filter((i) => !i.flag || flags[i.flag] === true);
  const current = activeHref(pathname);
  const name = `${user.firstName} ${user.lastName}`.trim();
  const meta = `${ROLE_LABELS[user.role]} · ${user.firmName}`;

  // Milestone 3M: role-aware workspace navigation, behind role_workspaces_v2.
  // OFF (the default) preserves the existing flat, role-filtered navigation.
  const workspaceMode = flags.role_workspaces_v2 === true;
  const workspaceGroups = workspaceMode
    ? navigationFor(resolvePersona(user.role), { complianceReady: isComplianceReady(user.role) })
    : [];
  const workspaceCurrent = workspaceMode ? activeWorkspaceHref(workspaceGroups, pathname) : null;

  const renderNav = (onNavigate?: () => void) =>
    workspaceMode ? (
      <WorkspaceNavLinks groups={workspaceGroups} current={workspaceCurrent} onNavigate={onNavigate} />
    ) : (
      <NavLinks items={items} current={current} onNavigate={onNavigate} />
    );

  return (
    <div className="min-h-screen bg-paper lg:grid lg:grid-cols-[15rem_1fr]">
      <a
        href="#main-content"
        className="sr-only left-4 top-4 z-50 rounded-md bg-ink px-3 py-2 text-sm text-white focus:not-sr-only focus:absolute"
      >
        Skip to content
      </a>

      {/* Desktop rail */}
      <aside className="hidden bg-[var(--nav-bg)] p-5 text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
        <div className="mb-8">
          <Brand />
        </div>
        {renderNav()}
        <UserFooter name={name} meta={meta} onSignOut={logout} />
      </aside>

      {/* Mobile top bar */}
      <div className="flex items-center justify-between border-b border-line bg-[var(--nav-bg)] px-4 py-3 text-white lg:hidden">
        <Brand />
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open navigation menu"
          className="rounded-[var(--radius-control)] p-2 text-white/80 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <Menu className="size-5" aria-hidden />
        </button>
      </div>

      {/* Mobile drawer */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent
          side="left"
          className="flex w-72 flex-col bg-[var(--nav-bg)] p-5 text-white"
        >
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <div className="mb-8">
            <Brand />
          </div>
          {renderNav(() => setDrawerOpen(false))}
          <UserFooter name={name} meta={meta} onSignOut={logout} />
        </SheetContent>
      </Sheet>

      <main id="main-content" className="min-w-0">
        {children}
      </main>
    </div>
  );
}
