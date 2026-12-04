// B4: boost a launch creator, World or Seen in Discover for N days with a weight, or pin a creator
// to the top of Discover. Every change is written to the audit log.
import { useCallback, useEffect, useState } from "react";
import { getLocale as locale } from "../../i18n/runtime.js";
import { launchOpsService as service } from "../../services/launchOpsService";
import { useAdminDialog } from "../../components/admin/AdminDialogProvider";

const when = (value) => (value ? new Date(value).toLocaleString(locale()) : "—");
const stateTone = { LIVE: "bg-emerald-50 text-emerald-700", SCHEDULED: "bg-sky-50 text-sky-700", EXPIRED: "bg-slate-100 text-slate-500", ENDED: "bg-slate-100 text-slate-500" };
const empty = { targetType: "CREATOR", target: "", days: 7, weight: 3, pinned: false, note: "" };

export default function DiscoverBoostsPage() {
  const dialog = useAdminDialog();
  const [form, setForm] = useState(empty);
  const [items, setItems] = useState([]), [showAll, setShowAll] = useState(false);
  const [error, setError] = useState(""), [notice, setNotice] = useState(""), [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setError(""); setItems((await service.boosts({ state: showAll ? "all" : undefined })).data.data.items); } catch (e) { setError(e.response?.data?.message || "Could not load boosts."); }
  }, [showAll]);
  useEffect(() => { void load(); }, [load]);

  const create = async (event) => {
    event.preventDefault();
    if (!form.target.trim()) return setError(form.targetType === "CREATOR" ? "Enter the creator's @username." : "Paste the World or Seen ID.");
    setBusy(true);
    try { setError(""); await service.createBoost(form); setNotice(form.pinned ? "Pinned to the top of Discover." : "Boost started. Discover picks it up within a minute."); setForm(empty); await load(); } catch (e) { setError(e.response?.data?.message || e.message); } finally { setBusy(false); }
  };
  const end = async (row) => {
    const reason = await dialog.prompt({ title: `End the ${row.pinned ? "pin" : "boost"} for ${row.creator?.username ? `@${row.creator.username}` : row.label}?`, inputLabel: "Reason (audit log)", confirmLabel: "End now", tone: "warning" });
    if (!reason) return;
    try { setError(""); await service.endBoost(row.id, reason); setNotice("Ended."); await load(); } catch (e) { setError(e.response?.data?.message || e.message); }
  };

  return <div className="space-y-5">
    <header><p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-500">Recommendations</p><h1 className="text-2xl font-black text-slate-950">Boost &amp; pin to Discover</h1><p className="mt-1 text-sm text-slate-500">Lift launch creators and new Worlds. A boost moves the creator's Discover card up (weight 1–10); a pin keeps it at the very top. Boosting a World or Seen lifts its creator's card. Ends automatically after the chosen days.</p></header>
    {(error || notice) && <div className={`rounded-2xl border p-4 text-sm font-bold ${error ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>{error || notice}</div>}
    <form className="grid gap-3 rounded-2xl border bg-white p-5 md:grid-cols-6" onSubmit={create} data-admin-action>
      <label className="text-xs font-bold uppercase text-slate-500">What<select className="mt-1 w-full rounded-xl border px-3 py-2 text-sm normal-case" value={form.targetType} onChange={(e) => setForm({ ...form, targetType: e.target.value })}><option value="CREATOR">Creator</option><option value="WORLD">World</option><option value="SEEN">Seen</option></select></label>
      <label className="text-xs font-bold uppercase text-slate-500 md:col-span-2">{form.targetType === "CREATOR" ? "@username" : "ID"}<input className="mt-1 w-full rounded-xl border px-3 py-2 text-sm normal-case" placeholder={form.targetType === "CREATOR" ? "@creator" : "24-character ID"} value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} /></label>
      <label className="text-xs font-bold uppercase text-slate-500">Days<input className="mt-1 w-full rounded-xl border px-3 py-2 text-sm" type="number" min={1} max={90} value={form.days} onChange={(e) => setForm({ ...form, days: e.target.value })} /></label>
      <label className="text-xs font-bold uppercase text-slate-500">Weight (1–10)<input className="mt-1 w-full rounded-xl border px-3 py-2 text-sm" type="number" min={1} max={10} value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} /></label>
      <label className="flex items-end gap-2 pb-2 text-sm font-bold text-slate-700"><input type="checkbox" checked={form.pinned} onChange={(e) => setForm({ ...form, pinned: e.target.checked })} /> Pin to top</label>
      <input className="rounded-xl border px-3 py-2 text-sm md:col-span-5" placeholder="Note for the audit log (e.g. Launch week creator)" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
      <button className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white disabled:opacity-50" disabled={busy} type="submit">{form.pinned ? "Pin" : "Start boost"}</button>
    </form>
    <div className="flex items-center justify-between"><h2 className="font-black">{showAll ? "All boosts" : "Live and scheduled"}</h2><label className="flex items-center gap-2 text-sm font-bold text-slate-600"><input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} /> Show ended</label></div>
    <div className="overflow-x-auto rounded-2xl border bg-white"><table className="w-full min-w-[760px] text-start text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Creator</th><th className="px-4 py-3">Boosted</th><th className="px-4 py-3">Weight</th><th className="px-4 py-3">Ends</th><th className="px-4 py-3">State</th><th className="px-4 py-3">By</th><th className="px-4 py-3" /></tr></thead>
      <tbody className="divide-y">{!items.length ? <tr><td className="px-4 py-5 text-slate-500" colSpan={7}>No boosts yet.</td></tr> : items.map((row) => <tr key={row.id}>
        <td className="px-4 py-3 font-bold">{row.creator?.name || "—"}<small className="block text-slate-400">@{row.creator?.username}</small></td>
        <td className="px-4 py-3">{row.pinned ? "📌 Pinned · " : ""}{row.targetType === "CREATOR" ? "Creator" : `${row.targetType === "WORLD" ? "World" : "Seen"}: ${row.label}`}{row.note ? <small className="block text-slate-400">{row.note}</small> : null}</td>
        <td className="px-4 py-3">{row.weight}</td><td className="px-4 py-3">{when(row.endsAt)}</td>
        <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${stateTone[row.state]}`}>{row.state.toLowerCase()}</span></td>
        <td className="px-4 py-3 text-slate-500">{row.createdBy?.name || "—"}</td>
        <td className="px-4 py-3 text-end">{["LIVE", "SCHEDULED"].includes(row.state) ? <button className="rounded-lg border px-3 py-1.5 text-xs font-bold text-red-600" onClick={() => end(row)} type="button" data-admin-action>End</button> : null}</td>
      </tr>)}</tbody></table></div>
  </div>;
}
