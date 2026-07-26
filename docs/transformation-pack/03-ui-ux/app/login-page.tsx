"use client";
import { useState } from "react";

export default function LoginPage() {
  const [show, setShow] = useState(false);
  return (
    <main className="grid min-h-screen bg-[var(--paper)] lg:grid-cols-[1.05fr_.95fr]">
      <section className="relative hidden overflow-hidden bg-[var(--ink-950)] p-14 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="font-semibold">Enluka LexSuite</div>
        <div className="max-w-xl"><p className="text-sm uppercase tracking-[.18em] text-[var(--brand-500)]">Calm control for complex legal work</p><h1 className="mt-5 text-5xl leading-tight">Your matters. Your clients. One trustworthy workspace.</h1><p className="mt-6 leading-7 text-white/65">Move from reactive administration to governed legal operations with deadline intelligence, secure collaboration and clear financial visibility.</p></div>
        <p className="text-xs text-white/40">Security monitored • UK GDPR-minded • Full audit history</p>
      </section>
      <section className="grid place-items-center px-6 py-12">
        <form className="w-full max-w-md rounded-[24px] border border-[var(--line)] bg-white p-8 shadow-[var(--shadow-soft)]">
          <div className="mb-8"><p className="text-sm text-[var(--brand-700)]">Welcome back</p><h1 className="mt-2 text-3xl">Sign in to your practice</h1></div>
          <label className="block text-sm font-medium">Work email<input type="email" autoComplete="email" className="mt-2 w-full rounded-xl border border-[var(--line)] px-4 py-3 outline-none focus:ring-2 focus:ring-[var(--brand-500)]" /></label>
          <label className="mt-5 block text-sm font-medium">Password<div className="relative"><input type={show?"text":"password"} autoComplete="current-password" className="mt-2 w-full rounded-xl border border-[var(--line)] px-4 py-3 pr-16 outline-none focus:ring-2 focus:ring-[var(--brand-500)]"/><button type="button" onClick={()=>setShow(!show)} className="absolute right-3 top-5 text-xs text-slate-500">{show?"Hide":"Show"}</button></div></label>
          <div className="mt-4 flex items-center justify-between text-sm"><label><input type="checkbox" className="mr-2"/>Keep me signed in</label><a href="/forgot-password" className="text-[var(--brand-700)]">Forgot password?</a></div>
          <button className="mt-7 w-full rounded-xl bg-[var(--brand-700)] py-3 font-semibold text-white">Continue securely</button>
          <p className="mt-6 text-center text-xs text-slate-500">Protected by your firm’s access and data policies.</p>
        </form>
      </section>
    </main>
  );
}
