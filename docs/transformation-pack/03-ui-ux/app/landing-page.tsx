import Link from "next/link";

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-[var(--paper)]">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6">
        <div className="font-semibold">Enluka LexSuite</div>
        <nav className="hidden gap-7 text-sm md:flex"><a href="#platform">Platform</a><a href="#security">Trust</a><a href="#insights">Insights</a></nav>
        <Link href="/login" className="rounded-xl bg-[var(--ink-950)] px-4 py-2.5 text-sm text-white">Sign in</Link>
      </header>
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-20 lg:grid-cols-[1.05fr_.95fr]">
        <div>
          <p className="mb-5 text-sm font-semibold uppercase tracking-[.18em] text-[var(--brand-700)]">The legal operations workspace</p>
          <h1 className="max-w-3xl text-6xl leading-[1.02]">Run every matter with clarity, control and confidence.</h1>
          <p className="mt-7 max-w-2xl text-lg leading-8 text-slate-600">Enluka LexSuite brings matters, court deadlines, documents, client communication and financial control into one calm, auditable workspace.</p>
          <div className="mt-8 flex gap-3"><a className="rounded-xl bg-[var(--brand-700)] px-5 py-3 text-white" href="#demo">Request a demonstration</a><a className="rounded-xl border border-[var(--line)] bg-white px-5 py-3" href="#platform">Explore the platform</a></div>
        </div>
        <div className="relative rounded-[32px] border border-[var(--line)] bg-white p-5 shadow-[var(--shadow-soft)]">
          <div className="rounded-[22px] bg-[var(--ink-950)] p-6 text-white"><div className="text-sm text-white/60">Matter pulse</div><div className="mt-8 grid grid-cols-2 gap-4"><Metric label="Next deadline" value="3 days"/><Metric label="Open actions" value="7"/><Metric label="Client signal" value="Positive"/><Metric label="WIP" value="£8,420"/></div></div>
          <div className="mt-4 grid gap-3"><Action title="Review extracted directions" meta="2 items need confirmation"/><Action title="Approve client account transfer" meta="Awaiting cashier review"/><Action title="Send client update" meta="Draft prepared from matter timeline"/></div>
        </div>
      </section>
    </main>
  );
}
function Metric({label,value}:{label:string;value:string}){return <div className="rounded-2xl bg-white/8 p-4"><div className="text-xs text-white/55">{label}</div><div className="mt-2 text-xl font-semibold">{value}</div></div>}
function Action({title,meta}:{title:string;meta:string}){return <div className="rounded-2xl border border-[var(--line)] p-4"><div className="font-medium">{title}</div><div className="mt-1 text-sm text-slate-500">{meta}</div></div>}
