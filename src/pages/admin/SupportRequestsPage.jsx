import AdminSelect from "../../components/admin/AdminSelect";
// A16: one queue for user requests — report a problem, coins not received, payout questions,
// hacked account / recovery, data export and deletion. Reply, set status, 24 h first-reply target.
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getLocale as locale } from "../../i18n/runtime.js";
import { launchOpsService as service } from "../../services/launchOpsService";

const when = (value) => (value ? new Date(value).toLocaleString(locale()) : "—");
const nice = (value = "") => String(value).replaceAll("_", " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());
const statusTone = { NEW: "bg-orange-50 text-orange-700", WAITING: "bg-sky-50 text-sky-700", SOLVED: "bg-emerald-50 text-emerald-700" };

export default function SupportRequestsPage() {
  const [filters, setFilters] = useState({ status: "", category: "", q: "", overdue: false });
  const [data, setData] = useState({ items: [], counts: {}, categories: [] });
  const [selected, setSelected] = useState(null);
  const [reply, setReply] = useState(""), [replyStatus, setReplyStatus] = useState("WAITING");
  const [error, setError] = useState(""), [notice, setNotice] = useState(""), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setError("");
      const params = { status: filters.status || undefined, category: filters.category || undefined, q: filters.q || undefined, overdue: filters.overdue ? "true" : undefined };
      setData((await service.supportTickets(params)).data.data);
    } catch (e) { setError(e.response?.data?.message || "Could not load the support inbox."); } finally { setLoading(false); }
  }, [filters]);
  useEffect(() => { void load(); }, [load]);

  const open = async (id) => {
    try { setError(""); setSelected((await service.supportTicket(id)).data.data.ticket); setReply(""); setReplyStatus("WAITING"); } catch (e) { setError(e.response?.data?.message || e.message); }
  };
  const send = async () => {
    if (reply.trim().length < 2) return setError("Write a reply first.");
    setBusy(true);
    try { setError(""); const ticket = (await service.replySupportTicket(selected.id, { text: reply, status: replyStatus })).data.data.ticket; setSelected(ticket); setReply(""); setNotice("Reply sent — the user gets an in-app notification."); await load(); } catch (e) { setError(e.response?.data?.message || e.message); } finally { setBusy(false); }
  };
  const setStatus = async (status) => {
    try { setError(""); await service.setSupportTicketStatus(selected.id, status); setSelected({ ...selected, status }); setNotice(`Marked ${nice(status).toLowerCase()}.`); await load(); } catch (e) { setError(e.response?.data?.message || e.message); }
  };

  const counts = data.counts || {};
  return <div className="space-y-5">
    <header><p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-500">Support</p><h1 className="text-2xl font-black text-slate-950">Support requests</h1><p className="mt-1 text-sm text-slate-500">Requests sent from Settings → Report a problem. The user gets a notification for each reply that opens this conversation, and can answer or reopen it. Target: first reply within {data.targetHours || 24} hours.</p></header>
    <div className="admin-metric-grid grid gap-3 sm:grid-cols-4">{[["New", counts.NEW], ["Waiting for user", counts.WAITING], ["Solved", counts.SOLVED], ["First reply overdue", counts.overdue]].map(([label, value]) => <div className="rounded-2xl border bg-white p-4" key={label}><p className="text-xs font-bold uppercase text-slate-400">{label}</p><p className={`mt-1 text-2xl font-black ${label.includes("overdue") && value ? "text-red-600" : ""}`}>{value ?? 0}</p></div>)}</div>
    {(error || notice) && <div className={`rounded-2xl border p-4 text-sm font-bold ${error ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>{error || notice}</div>}
    <div className="flex flex-wrap gap-2">
      <AdminSelect aria-label="Open (new + waiting)" className="rounded-xl border px-3 py-2 text-sm" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}><option value="">Open (new + waiting)</option><option value="NEW">New</option><option value="WAITING">Waiting</option><option value="SOLVED">Solved</option><option value="ALL">All</option></AdminSelect>
      <AdminSelect aria-label="All topics" className="rounded-xl border px-3 py-2 text-sm" value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })}><option value="">All topics</option>{(data.categories || []).map((c) => <option key={c} value={c}>{nice(c)}</option>)}</AdminSelect>
      <input aria-label="Search name, @username, email or text" className="rounded-xl border px-3 py-2 text-sm" placeholder="Search name, @username, email or text" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} />
      <label className="flex items-center gap-2 text-sm font-bold text-slate-600"><input type="checkbox" checked={filters.overdue} onChange={(e) => setFilters({ ...filters, overdue: e.target.checked })} /> Overdue only</label>
    </div>
    <div className="grid gap-5 xl:grid-cols-[1fr_1.1fr]">
      <section className="overflow-hidden rounded-2xl border bg-white">{loading ? <p className="p-5 text-sm text-slate-500">Loading…</p> : !data.items.length ? <p className="p-5 text-sm text-slate-500">No requests here.</p> : <ul className="divide-y">{data.items.map((item) => <li key={item.id}><button className={`w-full p-4 text-start hover:bg-slate-50 ${selected?.id === item.id ? "bg-orange-50" : ""}`} onClick={() => open(item.id)} type="button">
        <div className="flex items-center justify-between gap-2"><span className="font-bold text-slate-900">{nice(item.category)}</span><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${statusTone[item.status]}`}>{nice(item.status)}</span></div>
        <p className="mt-1 line-clamp-2 text-sm text-slate-600">{item.messages?.[0]?.text}</p>
        <p className="mt-1 text-xs text-slate-400">{item.user?.name} · @{item.user?.username} · {when(item.createdAt)} {item.firstReplyOverdue ? <b className="text-red-600">· first reply overdue</b> : null}</p>
      </button></li>)}</ul>}</section>
      <section className="rounded-2xl border bg-white p-5">{!selected ? <p className="text-sm text-slate-500">Choose a request to read and reply.</p> : <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-xs font-bold uppercase text-slate-400">{nice(selected.category)}</p><h2 className="text-lg font-black">{selected.subject}</h2><p className="text-sm text-slate-500">{selected.user?.name} · @{selected.user?.username} · {selected.user?.email} · <Link className="font-bold text-orange-600" to={`/admin/users/${selected.user?.id}`}>Open user record</Link> · <button className="font-bold text-orange-600" onClick={() => setFilters({ status: "ALL", category: "", q: selected.user?.username || "", overdue: false })} type="button">All requests from this user</button></p><p className="text-xs text-slate-400">Due {when(selected.firstReplyDueAt)}{selected.firstRepliedAt ? ` · first reply ${when(selected.firstRepliedAt)}` : ""}</p></div>
          <div className="flex gap-2">{["NEW", "WAITING", "SOLVED"].map((s) => <button className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${selected.status === s ? "border-orange-400 bg-orange-50 text-orange-700" : ""}`} key={s} onClick={() => setStatus(s)} type="button" data-admin-action>{nice(s)}</button>)}</div></div>
        <div className="max-h-[420px] space-y-3 overflow-y-auto rounded-xl bg-slate-50 p-3">{selected.messages.map((m) => <div className={`rounded-xl p-3 text-sm ${m.from === "ADMIN" ? "ms-8 bg-white ring-1 ring-orange-100" : "me-8 bg-white"}`} key={m.id}><p className="text-xs font-bold text-slate-400">{m.from === "ADMIN" ? `Admin${m.author?.name ? ` · ${m.author.name}` : ""}` : "User"} · {when(m.createdAt)}</p><p className="mt-1 whitespace-pre-wrap text-slate-800">{m.text}</p></div>)}</div>
        <div data-admin-action><textarea aria-label="Write a reply (the user sees it in their notifications)" className="w-full rounded-xl border p-3 text-sm" rows={4} maxLength={4000} placeholder="Write a reply (the user sees it in their notifications)" value={reply} onChange={(e) => setReply(e.target.value)} />
          <div className="mt-2 flex flex-wrap items-center gap-2"><label className="text-sm font-bold text-slate-600">After sending:</label><AdminSelect aria-label="Waiting for user" className="rounded-xl border px-3 py-2 text-sm" value={replyStatus} onChange={(e) => setReplyStatus(e.target.value)}><option value="WAITING">Waiting for user</option><option value="SOLVED">Solved</option><option value="NEW">Keep as new</option></AdminSelect><button className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white disabled:opacity-50" disabled={busy} onClick={send} type="button">Send reply</button></div></div>
      </div>}</section>
    </div>
  </div>;
}
