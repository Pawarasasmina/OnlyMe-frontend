import AdminTable from "../../components/admin/AdminTable";
import AdminSelect from "../../components/admin/AdminSelect";
// B4: boost a launch creator, World, Seen (Discover) or Wall note (Wall) — picked by search, no IDs needed — for N days with a weight, or pin a creator
// to the top of Discover. Every change is written to the audit log.
import { useCallback, useEffect, useState } from "react";
import { getLocale as locale } from "../../i18n/runtime.js";
import { launchOpsService as service } from "../../services/launchOpsService";
import { useAdminDialog } from "../../components/admin/AdminDialogProvider";

const when = (value) => (value ? new Date(value).toLocaleString(locale()) : "—");
const stateTone = { LIVE: "bg-emerald-50 text-emerald-700", SCHEDULED: "bg-sky-50 text-sky-700", EXPIRED: "bg-slate-100 text-slate-500", ENDED: "bg-slate-100 text-slate-500" };
const empty = { targetType: "CREATOR", target: "", days: 7, weight: 3, pinned: false, note: "" };
const TYPE_LABEL = { CREATOR: "Creator", WORLD: "World", SEEN: "Seen", WALL_NOTE: "Wall note" };
const SEARCH_HINT = { CREATOR: "Search name or @username", WORLD: "Search World title or creator", SEEN: "Search Seen title or creator", WALL_NOTE: "Search note text or creator" };

function TargetPicker({ type, value, onPick }) {
  const [q, setQ] = useState(""), [results, setResults] = useState([]), [open, setOpen] = useState(false);
  useEffect(() => { setQ(""); setResults([]); }, [type]);
  useEffect(() => {
    if (value || q.trim().length < 2) { setResults([]); return undefined; }
    const timer = setTimeout(() => { service.searchBoostTargets(type, q.trim()).then((r) => { setResults(r.data.data.items || []); setOpen(true); }).catch(() => setResults([])); }, 300);
    return () => clearTimeout(timer);
  }, [q, type, value]);
  if (value) return <div className="mt-1 flex items-center justify-between gap-2 rounded-xl border bg-orange-50 px-3 py-2 text-sm normal-case"><span className="truncate"><b>{value.title}</b> <small className="text-slate-500">{value.subtitle}</small></span><button className="text-xs font-bold text-red-600" onClick={() => onPick(null)} type="button">Change</button></div>;
  return <div className="relative mt-1"><input aria-label={SEARCH_HINT[type]} className="w-full rounded-xl border px-3 py-2 text-sm normal-case" onChange={(e) => setQ(e.target.value)} onFocus={() => setOpen(true)} placeholder={SEARCH_HINT[type]} value={q} />
    {open && results.length ? <ul className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-xl border bg-white shadow-lg">{results.map((item) => <li key={item.id}><button className="flex w-full items-center gap-3 px-3 py-2 text-start text-sm normal-case hover:bg-slate-50" onClick={() => { onPick(item); setOpen(false); }} type="button">{item.image ? <img alt="" className="h-8 w-8 rounded-lg object-cover" src={item.image} /> : null}<span className="min-w-0"><b className="block truncate">{item.title}</b><small className="block truncate text-slate-500">{item.subtitle}</small></span></button></li>)}</ul> : null}
    {open && q.trim().length >= 2 && !results.length ? <p className="mt-1 text-xs font-medium normal-case text-slate-400">No matches yet…</p> : null}
  </div>;
}

export default function DiscoverBoostsPage() {
  const dialog = useAdminDialog();
  const [form, setForm] = useState(empty);
  const [picked, setPicked] = useState(null);
  const [items, setItems] = useState([]), [showAll, setShowAll] = useState(false);
  const [error, setError] = useState(""), [notice, setNotice] = useState(""), [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setError(""); setItems((await service.boosts({ state: showAll ? "all" : undefined })).data.data.items); } catch (e) { setError(e.response?.data?.message || "Could not load boosts."); }
  }, [showAll]);
  useEffect(() => { void load(); }, [load]);

  const create = async (event) => {
    event.preventDefault();
    if (!picked) return setError(`Search and choose a ${TYPE_LABEL[form.targetType].toLowerCase()} first.`);
    setBusy(true);
    try { setError(""); await service.createBoost({ ...form, target: picked.id }); setNotice(`${form.pinned ? "Pinned to the top of" : "Boost started on"} ${form.targetType === "WALL_NOTE" ? "the Wall" : "Discover"}. It shows within a minute.`); setForm(empty); setPicked(null); await load(); } catch (e) { setError(e.response?.data?.message || e.message); } finally { setBusy(false); }
  };
  const end = async (row) => {
    const reason = await dialog.prompt({ title: `End the ${row.pinned ? "pin" : "boost"} for ${row.creator?.username ? `@${row.creator.username}` : row.label}?`, inputLabel: "Reason (audit log)", confirmLabel: "End now", tone: "warning" });
    if (!reason) return;
    try { setError(""); await service.endBoost(row.id, reason); setNotice("Ended."); await load(); } catch (e) { setError(e.response?.data?.message || e.message); }
  };

  return <div className="space-y-5">
    <header><p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-500">Recommendations</p><h1 className="text-2xl font-black text-slate-950">Boost &amp; pin to Discover</h1><p className="mt-1 text-sm text-slate-500">Lift launch creators, new Worlds and Wall notes. Creator / World / Seen boosts move the creator&apos;s card up in Discover; Wall note boosts show the note at the top of the Wall (for people whose Wall filter matches it). Weight 1–10; a pin keeps it first. Ends automatically after the chosen days.</p></header>
    {(error || notice) && <div className={`rounded-2xl border p-4 text-sm font-bold ${error ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>{error || notice}</div>}
    <form className="grid gap-3 rounded-2xl border bg-white p-5 md:grid-cols-6" onSubmit={create} data-admin-action>
      <label className="text-xs font-bold uppercase text-slate-500">What<AdminSelect className="mt-1 w-full rounded-xl border px-3 py-2 text-sm normal-case" value={form.targetType} onChange={(e) => { setForm({ ...form, targetType: e.target.value }); setPicked(null); }}>{Object.entries(TYPE_LABEL).map(([key, text]) => <option key={key} value={key}>{text}</option>)}</AdminSelect></label>
      <label className="text-xs font-bold uppercase text-slate-500 md:col-span-2">Find {TYPE_LABEL[form.targetType].toLowerCase()}<TargetPicker onPick={setPicked} type={form.targetType} value={picked} /></label>
      <label className="text-xs font-bold uppercase text-slate-500">Days<input className="mt-1 w-full rounded-xl border px-3 py-2 text-sm" type="number" min={1} max={90} value={form.days} onChange={(e) => setForm({ ...form, days: e.target.value })} /></label>
      <label className="text-xs font-bold uppercase text-slate-500">Weight (1–10)<input className="mt-1 w-full rounded-xl border px-3 py-2 text-sm" type="number" min={1} max={10} value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} /></label>
      <label className="flex items-end gap-2 pb-2 text-sm font-bold text-slate-700"><input type="checkbox" checked={form.pinned} onChange={(e) => setForm({ ...form, pinned: e.target.checked })} /> Pin to top</label>
      <input aria-label="Note for the audit log (e.g. Launch week creator)" className="rounded-xl border px-3 py-2 text-sm md:col-span-5" placeholder="Note for the audit log (e.g. Launch week creator)" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
      <button className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white disabled:opacity-50" disabled={busy} type="submit">{form.pinned ? "Pin" : "Start boost"}</button>
    </form>
    <div className="flex items-center justify-between"><h2 className="font-black">{showAll ? "All boosts" : "Live and scheduled"}</h2><label className="flex items-center gap-2 text-sm font-bold text-slate-600"><input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} /> Show ended</label></div>
    <div className="overflow-x-auto rounded-2xl border bg-white"><AdminTable className="w-full min-w-[760px] text-start text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Creator</th><th className="px-4 py-3">Boosted</th><th className="px-4 py-3">Weight</th><th className="px-4 py-3">Ends</th><th className="px-4 py-3">State</th><th className="px-4 py-3">By</th><th className="px-4 py-3" /></tr></thead>
      <tbody className="divide-y">{!items.length ? <tr><td className="px-4 py-5 text-slate-500" colSpan={7}>No boosts yet.</td></tr> : items.map((row) => <tr key={row.id}>
        <td className="px-4 py-3 font-bold">{row.creator?.name || "—"}<small className="block text-slate-400">@{row.creator?.username}</small></td>
        <td className="px-4 py-3">{row.pinned ? "📌 Pinned · " : ""}{row.targetType === "CREATOR" ? "Creator (Discover)" : `${TYPE_LABEL[row.targetType] || row.targetType}: ${row.label}`}{row.note ? <small className="block text-slate-400">{row.note}</small> : null}</td>
        <td className="px-4 py-3">{row.weight}</td><td className="px-4 py-3">{when(row.endsAt)}</td>
        <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${stateTone[row.state]}`}>{row.state.toLowerCase()}</span></td>
        <td className="px-4 py-3 text-slate-500">{row.createdBy?.name || "—"}</td>
        <td className="px-4 py-3 text-end">{["LIVE", "SCHEDULED"].includes(row.state) ? <button className="rounded-lg border px-3 py-1.5 text-xs font-bold text-red-600" onClick={() => end(row)} type="button" data-admin-action>End</button> : null}</td>
      </tr>)}</tbody></AdminTable></div>
  </div>;
}
