// B22: Buy & Sell rules for Wall notes. Prohibited items and out-of-range prices are held for review
// in the Safety Center (reason: Scam); repeat sellers are flagged urgent.
import { useEffect, useState } from "react";
import { launchOpsService as service } from "../../services/launchOpsService";

const nice = (value = "") => value.replaceAll("_", " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());

export default function BuySellRulesPage() {
  const [form, setForm] = useState(null), [prohibited, setProhibited] = useState({});
  const [error, setError] = useState(""), [notice, setNotice] = useState(""), [busy, setBusy] = useState(false);
  const apply = (data) => { setForm({ ...data.rules, extraKeywords: (data.rules.extraKeywords || []).join("\n") }); setProhibited(data.prohibited || {}); };
  useEffect(() => { service.buySellRules().then((r) => apply(r.data.data)).catch((e) => setError(e.response?.data?.message || "Could not load the rules.")); }, []);
  const save = async (event) => {
    event.preventDefault(); setBusy(true);
    try { setError(""); apply((await service.saveBuySellRules({ ...form, extraKeywords: form.extraKeywords })).data.data); setNotice("Saved. New and edited Buy & Sell notes use these rules now."); } catch (e) { setError(e.response?.data?.message || e.message); } finally { setBusy(false); }
  };
  if (!form) return <p className="text-sm text-slate-500">{error || "Loading…"}</p>;
  return <div className="space-y-5">
    <header><p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-500">Wall</p><h1 className="text-2xl font-black text-slate-950">Buy &amp; Sell rules</h1><p className="mt-1 text-sm text-slate-500">When a Buy &amp; Sell note mentions a prohibited item or has a price outside the range, it is hidden and held in the Safety Center until a moderator approves or removes it. Sellers with repeated holds are flagged urgent. Users can also report a note as “Scam”.</p></header>
    {(error || notice) && <div className={`rounded-2xl border p-4 text-sm font-bold ${error ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>{error || notice}</div>}
    <form className="grid gap-4 rounded-2xl border bg-white p-5 md:grid-cols-3" onSubmit={save} data-admin-action>
      <label className="text-xs font-bold uppercase text-slate-500">Lowest normal price (AED)<input className="mt-1 w-full rounded-xl border px-3 py-2 text-sm" type="number" min={0} value={form.minPrice} onChange={(e) => setForm({ ...form, minPrice: e.target.value })} /></label>
      <label className="text-xs font-bold uppercase text-slate-500">Highest normal price (AED)<input className="mt-1 w-full rounded-xl border px-3 py-2 text-sm" type="number" min={1} value={form.maxPrice} onChange={(e) => setForm({ ...form, maxPrice: e.target.value })} /></label>
      <label className="text-xs font-bold uppercase text-slate-500">Flag seller after this many holds (30 days)<input className="mt-1 w-full rounded-xl border px-3 py-2 text-sm" type="number" min={1} max={10} value={form.repeatSellerHolds} onChange={(e) => setForm({ ...form, repeatSellerHolds: e.target.value })} /></label>
      <label className="text-xs font-bold uppercase text-slate-500 md:col-span-3">Extra words to hold (one per line)<textarea className="mt-1 w-full rounded-xl border p-3 text-sm normal-case" rows={5} value={form.extraKeywords} onChange={(e) => setForm({ ...form, extraKeywords: e.target.value })} /></label>
      <button className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white disabled:opacity-50 md:col-span-3 md:justify-self-start" disabled={busy} type="submit">Save rules</button>
    </form>
    <section className="rounded-2xl border bg-white p-5"><h2 className="font-black">Built-in prohibited items</h2><p className="mt-1 text-sm text-slate-500">Always checked (whole words, any case).</p><div className="mt-4 grid gap-3 md:grid-cols-2">{Object.entries(prohibited).map(([key, words]) => <div className="rounded-xl bg-slate-50 p-3" key={key}><p className="text-sm font-bold">{nice(key)}</p><p className="mt-1 text-xs text-slate-500">{words.join(", ")}</p></div>)}</div></section>
  </div>;
}
