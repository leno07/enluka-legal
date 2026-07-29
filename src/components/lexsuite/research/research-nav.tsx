"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/**
 * Sub-navigation for the Legal Research workspace (Milestone 3Q-R2A). Content-
 * specific tabs, not a generic menu. Rendered inside the research layout; the
 * server still authorises every route.
 */
const TABS: { label: string; href: string }[] = [
  { label: "Home", href: "/research" },
  { label: "Search Authorities", href: "/research/search" },
  { label: "Saved Research", href: "/research/saved" },
  { label: "Research Memos", href: "/research/memos" },
  { label: "By Matter", href: "/research/matters" },
  { label: "Current Awareness", href: "/research/current-awareness" },
  { label: "Provider Access", href: "/research/providers" },
  { label: "Research Requests", href: "/research/requests" },
  { label: "Citation Review", href: "/research/citations" },
];

export function ResearchNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Legal research" className="overflow-x-auto">
      <ul className="flex min-w-max gap-1 border-b border-line">
        {TABS.map((tab) => {
          const active = pathname === tab.href;
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-block whitespace-nowrap px-3 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                  active
                    ? "border-b-2 border-brand font-medium text-ink"
                    : "text-muted-ink hover:text-ink",
                )}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
