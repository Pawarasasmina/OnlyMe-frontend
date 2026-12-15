// B22: Buy & Sell rules for Wall notes. Prohibited items and out-of-range prices are held for review
// in the Safety Center (reason: Scam); repeat sellers are flagged urgent.
// One form, one "Save changes" bar: nothing applies until it is saved.
import { useEffect, useMemo, useState } from "react";
import { launchOpsService as service } from "../../services/launchOpsService";

const nice = (value = "") => value.replaceAll("_", " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());
const words = (text = "") => [...new Set(String(text).split(/[\n,]/).map((w) => w.trim().toLowerCase()).filter(Boolean))];

function WordList({ title, hint, value, onChange, onReset, isDefault }) {
  const [adding, setAdding] = useState("");
  const list = words(value);
  const add = () => { const next = words(adding); if (!next.length) return; onChange([...new Set([...list, ...next])].join("\n")); setAdding(""); };
  const remove = (word) => onChange(list.filter((w) => w !== word).join("\n"));
  return <div className="rounded-xl border bg-slate-50 p-3">
    <div className="flex items-center justify-between gap-2"><p className="text-sm font-bold">{title} <span className="font-normal text-slate-400">· {list.length ? `${list.length} words` : "off"}</span></p>{onReset && !isDefault ? <button className="text-xs font-bold text-orange-600" onClick={onReset} type="button">Reset to default</button> : null}</div>
    {hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    <div className="mt-2 flex flex-wrap gap-1.5">{list.map((word) => <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs ring-1 ring-slate-200" key={word}>{word}<button aria-label={`Remove ${word}`} className="font-bold text-slate-400 hover:text-red-600" onClick={() => remove(word)} type="button">×</button></span>)}{!list.length ? <span className="text-xs text-slate-400">No words — this check is off.</span> : null}</div>
    <div className="mt-2 flex gap-2"><input aria-label="Add a word or phrase (comma for several)" className="min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-xs" onChange={(e) => setAdding(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} placeholder="Add a word or phrase (comma for several)" value={adding} /><button className="rounded-lg border bg-white px-3 py-1.5 text-xs font-bold" disabled={!adding.trim()} onClick={add} type="button">Add</button></div>
  </div>;
}

export default function BuySellRulesPage() {
  const [saved, setSaved] = useState(null), [form, setForm] = useState(null), [defaults, setDefaults] = useState({});
  const [error, setError] = useState(""), [notice, setNotice] = useState(""), [busy, setBusy] = useState(false);
  const toForm = (data) => ({ minPrice: data.rules.minPrice, maxPrice: data.rules.maxPrice, repeatSellerHolds: data.rules.repeatSellerHolds, extraKeywords: (data.rules.extraKeywords || []).join("\n"), categories: Object.fromEntries(Object.entries(data.prohibited || {}).map(([key, list]) => [key, (list || []).join("\n")])) });
  const apply = (data) => { const next = toForm(data); setSaved(next); setForm(next); setDefaults(data.defaults || {}); };
  useEffect(() => { service.buySellRules().then((r) => apply(r.data.data)).catch((e) => setError(e.response?.data?.message || "Could not load the rules.")); }, []);
  const dirty = useMemo(() => Boolean(form && saved && JSON.stringify(form) !== JSON.stringify(saved)), [form, saved]);
  const save = async (event) => {
    event?.preventDefault(); setBusy(true); setNotice("");
    try { setError(""); apply((await service.saveBuySellRules({ ...form, extraKeywords: words(form.extraKeywords), categories: Object.fromEntries(Object.entries(form.categories).map(([key, text]) => [key, words(text)])) })).data.data); setNotice("Saved. New and edited Buy & Sell notes are checked with these rules now."); }
    catch (e) { setError(e.response?.data?.message || e.message); } finally { setBusy(false); }
  };
  if (!form) return <p className="text-sm text-slate-500">{error || "Loading…"}</p>;
  const setCategory = (key, text) => setForm({ ...form, categories: { ...form.categories, [key]: text } });

  return <form className="space-y-5 pb-24" onSubmit={save} data-admin-action>
    <header><p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-500">Wall</p><h1 className="text-2xl font-black text-slate-950">Buy &amp; Sell rules</h1><p className="mt-1 text-sm text-slate-500">A Buy &amp; Sell note that uses one of these words, or has a price outside the range, is hidden and held in the Safety Center until a moderator approves or removes it. Users can also report a note as “Scam”.</p></header>
    {(error || notice) && <div className={`rounded-2xl border p-4 text-sm font-bold ${error ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>{error || notice}</div>}

    <section className="rounded-2xl border bg-white p-5"><h2 className="font-black">1. Price and repeat sellers</h2>
      <div className="mt-3 grid gap-4 md:grid-cols-3">
        <label className="text-xs font-bold uppercase text-slate-500">Lowest normal price (AED)<input className="mt-1 w-full rounded-xl border px-3 py-2 text-sm" type="number" min={0} value={form.minPrice} onChange={(e) => setForm({ ...form, minPrice: e.target.value })} /></label>
        <label className="text-xs font-bold uppercase text-slate-500">Highest normal price (AED)<input className="mt-1 w-full rounded-xl border px-3 py-2 text-sm" type="number" min={1} value={form.maxPrice} onChange={(e) => setForm({ ...form, maxPrice: e.target.value })} /></label>
        <label className="text-xs font-bold uppercase text-slate-500">Flag a seller as urgent after (holds in 30 days)<input className="mt-1 w-full rounded-xl border px-3 py-2 text-sm" type="number" min={1} max={10} value={form.repeatSellerHolds} onChange={(e) => setForm({ ...form, repeatSellerHolds: e.target.value })} /></label>
      </div></section>

    <section className="rounded-2xl border bg-white p-5"><h2 className="font-black">2. Words that hold a note</h2><p className="mt-1 text-sm text-slate-500">Whole words, any case. Remove a word with ×, add with the box under each list. Remove every word to switch a category off.</p>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {Object.entries(form.categories).map(([key, text]) => <WordList isDefault={JSON.stringify(words(text)) === JSON.stringify(words((defaults[key] || []).join("\n")))} key={key} onChange={(value) => setCategory(key, value)} onReset={() => setCategory(key, (defaults[key] || []).join("\n"))} title={nice(key)} value={text} />)}
        <WordList hint="Anything else your team wants held." onChange={(value) => setForm({ ...form, extraKeywords: value })} title="Other words (your own list)" value={form.extraKeywords} />
      </div></section>

    <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-white/95 px-4 py-3 shadow-[0_-6px_20px_rgba(15,23,42,.08)] backdrop-blur lg:ps-72">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3"><p className={`text-sm font-bold ${dirty ? "text-orange-600" : "text-slate-400"}`}>{dirty ? "You have unsaved changes" : "All changes saved"}</p>
        <div className="flex gap-2">{dirty ? <button className="rounded-xl border px-4 py-2 text-sm font-bold" onClick={() => { setForm(saved); setNotice(""); }} type="button">Discard</button> : null}<button className="rounded-xl bg-slate-900 px-5 py-2 text-sm font-bold text-white disabled:opacity-40" disabled={busy || !dirty} type="submit">{busy ? "Saving…" : "Save changes"}</button></div></div>
    </div>
  </form>;
}
