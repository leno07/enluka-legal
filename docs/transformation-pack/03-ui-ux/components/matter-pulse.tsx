export type MatterPulseProps = {
  urgency: "low" | "medium" | "high";
  nextDeadline?: string;
  openTasks: number;
  clientSentiment: "positive" | "neutral" | "attention";
  wipPounds: number;
  riskFlags: string[];
};

export function MatterPulse(props: MatterPulseProps) {
  return (
    <aside className="rounded-[var(--radius-card)] border border-[var(--line)] bg-white p-5 shadow-[var(--shadow-soft)]">
      <div className="mb-5 flex items-center justify-between"><h2 className="text-xl">Matter Pulse</h2><span className="rounded-full bg-slate-100 px-2 py-1 text-xs capitalize">{props.urgency} urgency</span></div>
      <dl className="grid grid-cols-2 gap-4 text-sm">
        <div><dt className="text-slate-500">Next deadline</dt><dd className="mt-1 font-medium">{props.nextDeadline ?? "None confirmed"}</dd></div>
        <div><dt className="text-slate-500">Open tasks</dt><dd className="mt-1 font-medium">{props.openTasks}</dd></div>
        <div><dt className="text-slate-500">Client signal</dt><dd className="mt-1 font-medium capitalize">{props.clientSentiment}</dd></div>
        <div><dt className="text-slate-500">Unbilled WIP</dt><dd className="mt-1 font-medium">{new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(props.wipPounds)}</dd></div>
      </dl>
      {props.riskFlags.length > 0 && <div className="mt-5 border-t pt-4"><div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Attention</div><ul className="mt-2 space-y-2 text-sm">{props.riskFlags.map(x => <li key={x}>• {x}</li>)}</ul></div>}
    </aside>
  );
}
