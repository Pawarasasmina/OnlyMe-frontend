import AdminSelect from "../../components/admin/AdminSelect";
// B23: Dreams are reviewed before gifts open. A report on a Dream pauses new gifts until a moderator decides.
import { useCallback, useEffect, useState } from "react";
import { getLocale as locale } from "../../i18n/runtime.js";
import { launchOpsService as service } from "../../services/launchOpsService";
import { useAdminDialog } from "../../components/admin/AdminDialogProvider";

const when = (value) => (value ? new Date(value).toLocaleString(locale()) : "—");
const tone = { PENDING: "bg-orange-50 text-orange-700", PAUSED: "bg-red-50 text-red-700", APPROVED: "bg-emerald-50 text-emerald-700", REJECTED: "bg-slate-100 text-slate-600" };
const label = { PENDING: "Waiting for review", PAUSED: "Gifts paused (reported)", APPROVED: "Approved", REJECTED: "Needs changes" };

export default function DreamReviewPage() {
  const dialog = useAdminDialog();
  const [state, setState] = useState("");
  const [data, setData] = useState({ items: [], counts: {} });
  const [error, setError] = useState(""), [notice, setNotice] = useState(""), [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try { setError(""); setData((await service.dreams({ state: state || undefined })).data.data); } catch (e) { setError(e.response?.data?.message || "Could not load Dreams."); } finally { setLoading(false); }
  }, [state]);
  useEffect(() => { void load(); }, [load]);

  const decide = async (dream, decision) => {
    const titles = { APPROVE: "Approve this Dream? Gifts open right away.", PAUSE: "Pause gifts on this Dream?", REJECT: "Send this Dream back for changes? Gifts stay closed." };
    let note = "";
    if (decision === "APPROVE") { if (!await dialog.confirm({ title: titles.APPROVE, description: `${dream.emoji} ${dream.title} — @${dream.creator?.username}`, confirmLabel: "Approve" })) return; }
    else { note = await dialog.prompt({ title: titles[decision], inputLabel: decision === "REJECT" ? "What should the creator change? (they see this)" : "Note for the creator (optional)", confirmLabel: decision === "REJECT" ? "Send back" : "Pause gifts", tone: "warning", required: decision === "REJECT" }); if (note == null || (decision === "REJECT" && note.trim().length < 3)) return; }
    try { setError(""); await service.reviewDream(dream.id, { decision, note }); setNotice(decision === "APPROVE" ? "Approved — gifts are open." : decision === "PAUSE" ? "Gifts paused." : "Sent back to the creator."); await load(); } catch (e) { setError(e.response?.data?.message || e.message); }
  };

  return <div className="space-y-5">
    <header><p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-500">Trust &amp; safety</p><h1 className="text-2xl font-black text-slate-950">Dream review</h1><p className="mt-1 text-sm text-slate-500">New or edited Dreams wait here before gifts open. A report pauses new gifts. Marking a Dream “came true” needs a photo. Gifts are voluntary appreciation, not a donation.</p></header>
    <div className="admin-metric-grid grid gap-3 sm:grid-cols-2">{[["Waiting for review", data.counts?.pending], ["Gifts paused after a report", data.counts?.paused]].map(([text, value]) => <div className="rounded-2xl border bg-white p-4" key={text}><p className="text-xs font-bold uppercase text-slate-400">{text}</p><p className="mt-1 text-2xl font-black">{value ?? 0}</p></div>)}</div>
    {(error || notice) && <div className={`rounded-2xl border p-4 text-sm font-bold ${error ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>{error || notice}</div>}
    <AdminSelect aria-label="To review (waiting + paused)" className="rounded-xl border px-3 py-2 text-sm" value={state} onChange={(e) => setState(e.target.value)}><option value="">To review (waiting + paused)</option><option value="APPROVED">Approved</option><option value="REJECTED">Needs changes</option><option value="ALL">All</option></AdminSelect>
    {loading ? <p className="text-sm text-slate-500">Loading…</p> : !data.items.length ? <p className="rounded-2xl border bg-white p-5 text-sm text-slate-500">Nothing to review.</p> : <div className="grid gap-4 lg:grid-cols-2">{data.items.map((dream) => <article className="rounded-2xl border bg-white p-5" key={dream.id}>
      <div className="flex items-start justify-between gap-3"><div><p className="text-lg font-black">{dream.emoji} {dream.title}</p><p className="text-sm text-slate-500">{dream.creator?.name} · @{dream.creator?.username}</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${tone[dream.reviewStatus]}`}>{label[dream.reviewStatus]}</span></div>
      <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">{dream.reason}</p>
      {dream.photo?.url ? <img alt="" className="mt-3 h-40 w-full rounded-xl object-cover" src={dream.photo.url} /> : null}
      <p className="mt-3 text-xs text-slate-400">Goal {dream.goalStars} coins · received {dream.receivedStars} · {dream.supporterCount} supporters · status {dream.status.toLowerCase()} · updated {when(dream.updatedAt)}</p>
      {dream.reports?.length ? <div className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800"><b>{dream.reports.length} report{dream.reports.length > 1 ? "s" : ""}</b>{dream.reports.slice(0, 3).map((r, i) => <p key={i}>@{r.user?.username || "user"}: {r.reason}</p>)}</div> : null}
      {dream.reviewNote ? <p className="mt-2 text-xs text-slate-500">Last note: {dream.reviewNote}</p> : null}
      <div className="mt-4 flex flex-wrap gap-2" data-admin-action>{dream.reviewStatus !== "APPROVED" ? <button className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white" onClick={() => decide(dream, "APPROVE")} type="button">Approve</button> : null}{dream.reviewStatus !== "PAUSED" ? <button className="rounded-xl border px-3 py-2 text-xs font-bold" onClick={() => decide(dream, "PAUSE")} type="button">Pause gifts</button> : null}{dream.reviewStatus !== "REJECTED" ? <button className="rounded-xl border px-3 py-2 text-xs font-bold text-red-600" onClick={() => decide(dream, "REJECT")} type="button">Needs changes</button> : null}</div>
    </article>)}</div>}
  </div>;
}
