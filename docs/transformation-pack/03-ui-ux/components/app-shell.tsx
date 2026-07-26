"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BriefcaseBusiness, CircleGauge, Clock3, ContactRound, FileText, Landmark, LineChart, MessageSquareText, Settings2 } from "lucide-react";

const nav = [
  ["Home", "/dashboard", CircleGauge],
  ["Work Queue", "/work", Clock3],
  ["Matters", "/matters", BriefcaseBusiness],
  ["Clients", "/clients", ContactRound],
  ["Documents", "/documents", FileText],
  ["Time & Money", "/finance", Landmark],
  ["Relationships", "/relationships", MessageSquareText],
  ["Insights", "/insights", LineChart],
  ["Control Centre", "/admin", Settings2],
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="min-h-screen bg-[var(--paper)] lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="border-r border-white/10 bg-[var(--ink-950)] p-5 text-white lg:sticky lg:top-0 lg:h-screen">
        <div className="mb-9 flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-xl bg-[var(--brand-500)] font-semibold">EL</div>
          <div><div className="font-semibold">Enluka LexSuite</div><div className="text-xs text-white/60">Legal operations, made clear</div></div>
        </div>
        <nav className="space-y-1">
          {nav.map(([label, href, Icon]) => {
            const active = pathname.startsWith(href);
            return <Link key={href} href={href} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${active ? "bg-white text-[var(--ink-950)] shadow" : "text-white/72 hover:bg-white/8 hover:text-white"}`}><Icon className="size-4" />{label}</Link>;
          })}
        </nav>
      </aside>
      <main>{children}</main>
    </div>
  );
}
