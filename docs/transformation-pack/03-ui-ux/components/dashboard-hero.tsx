export function DashboardHero({ name, focus }: { name: string; focus: string }) {
  return (
    <section className="overflow-hidden rounded-[28px] bg-[var(--ink-950)] px-7 py-8 text-white shadow-[var(--shadow-soft)]">
      <div className="max-w-3xl">
        <p className="text-sm text-white/60">Your practice today</p>
        <h1 className="mt-2 text-4xl">Good morning, {name}.</h1>
        <p className="mt-3 max-w-2xl text-white/70">{focus}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button className="rounded-xl bg-[var(--brand-500)] px-4 py-2.5 text-sm font-semibold">Open work queue</button>
          <button className="rounded-xl border border-white/20 px-4 py-2.5 text-sm">Create matter</button>
        </div>
      </div>
    </section>
  );
}
