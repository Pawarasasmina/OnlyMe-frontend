// B2/B3: "Limit reach" (stays for followers; out of recommendations, Discover, Wall discovery and search)
// and the new-creator review queue (first 3 posts reach followers only until approved).
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getLocale as locale } from "../../i18n/runtime.js";
import { adminOperationsService as service } from "../../services/adminOperationsService";
import { useAdminDialog } from "../../components/admin/AdminDialogProvider";
import GovernanceTargetPicker from "../../components/admin/GovernanceTargetPicker";

const day = (value) => (value ? new Date(value).toLocaleString(locale()) : "—");
const idFrom = (text) => (String(text || "").match(/[a-f0-9]{24}/i) || [])[0] || "";

export default function LimitedReachPage() {
  const dialog = useAdminDialog();
  const [tab, setTab] = useState("NEW_CREATOR");
  const [items, setItems] = useState([]), [error, setError] = useState(""), [notice, setNotice] = useState(""), [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState(""), [postLink, setPostLink] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try { setError(""); setItems((await service.reachLimits({ source: tab })).data.data.items); } catch (e) { setError(e.response?.data?.message || "Could not load."); } finally { setLoading(false); }
  }, [tab]);
  useEffect(() => { void load(); }, [load]);

  const reason = (title) => dialog.prompt({ title, inputLabel: "Audit reason (3–500 characters)", confirmLabel: "Confirm" });
  const run = async (title, action, done) => {
    const why = await reason(title);
    if (!why) return;
    try { setError(""); await action(why); setNotice(done); await load(); } catch (e) { setError(e.response?.data?.message || e.message); }
  };
  const restore = (row) => run(row.source === "NEW_CREATOR" ? `Approve “${row.label}” for recommendations?` : `Restore full reach for “${row.label}”?`,
    (why) => service.setReachLimit({ targetModel: row.targetModel, targetId: row.targetId, limited: false, reason: why }),
    row.source === "NEW_CREATOR" ? "Post approved for recommendations." : "Full reach restored.");
  const approveCreator = (row) => run(`Approve @${row.owner?.username || "creator"} for recommendations? All their held posts are released and future posts skip this review.`,
    (why) => service.approveNewCreator(row.owner?._id, { reason: why }), "Creator approved — held posts released.");
  const limit = (targetModel, targetId, label) => run(`Limit reach for ${label}? It stays visible to followers but leaves recommendations, Discover and search.`,
    (why) => service.setReachLimit({ targetModel, targetId, limited: true, reason: why }), "Reach limited and recorded in the audit log.");

  const creators = tab === "NEW_CREATOR" ? Object.values(items.reduce((acc, row) => { const key = row.owner?._id || "unknown"; (acc[key] ||= { owner: row.owner, rows: [] }).rows.push(row); return acc; }, {})) : [];

  return <div className="mx-auto max-w-5xl space-y-6">
    <header><p className="text-xs font-black uppercase tracking-widest text-orange-500">Trust & safety</p><h1 className="text-3xl font-black">Limited reach</h1><p className="mt-1 text-sm text-slate-500">Limited accounts and posts stay visible to followers (Friends feed and profile) but are kept out of recommendations, Discover, Wall discovery and search. A new creator&apos;s first 3 posts are held here until a moderator approves them.</p></header>
    {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-bold text-red-700">{error}</p>}
    {notice && !error && <p className="rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-700" role="status">{notice}</p>}

    <section className="grid gap-4 rounded-3xl border bg-white p-6 md:grid-cols-2" data-admin-action>
      <div><h2 className="font-black">Limit an account</h2><GovernanceTargetPicker source="users" type="USER" value={userId} onChange={setUserId} /><button className="mt-3 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40" disabled={!userId} onClick={() => limit("User", userId, "this account")} type="button">Limit reach</button></div>
      <div><h2 className="font-black">Limit a Seen or World</h2><input aria-label="Paste the Seen/World link or ID" className="mt-2 w-full rounded-xl border p-2.5 text-sm" placeholder="Paste the Seen/World link or ID" value={postLink} onChange={(e) => setPostLink(e.target.value)} /><button className="mt-3 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40" disabled={!idFrom(postLink)} onClick={() => limit("Publication", idFrom(postLink), "this post")} type="button">Limit reach</button></div>
    </section>

    <div className="admin-segmented flex gap-2">{[["NEW_CREATOR", "New creators awaiting approval"], ["MODERATOR", "Limited by moderators"]].map(([key, title]) => <button aria-pressed={tab === key} className={`rounded-xl px-4 py-2 text-sm font-bold ${tab === key ? "bg-slate-950 text-white" : "border bg-white"}`} key={key} onClick={() => setTab(key)} type="button">{title}</button>)}</div>

    {loading ? <p className="text-sm text-slate-400">Loading…</p> : tab === "NEW_CREATOR" ? <section className="space-y-4">
      {creators.map(({ owner, rows }) => <div className="rounded-3xl border bg-white p-5" key={owner?._id || "unknown"}>
        <div className="flex flex-wrap items-center justify-between gap-3"><div><Link className="font-black underline" to={`/admin/users/${owner?._id}`}>{owner?.name || owner?.username || "Unknown"}</Link><p className="text-xs text-slate-500">@{owner?.username} · {rows.length} post(s) held</p></div><button className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white" data-admin-action onClick={() => approveCreator(rows[0])} type="button">Approve creator</button></div>
        <div className="mt-3 divide-y rounded-2xl border">{rows.map((row) => <div className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm" key={row._id}><div><b>{row.label}</b><p className="text-xs text-slate-500">{row.reason} · {day(row.createdAt)}</p></div><button className="rounded-lg border px-3 py-1.5 text-xs font-bold" data-admin-action onClick={() => restore(row)} type="button">Approve this post</button></div>)}</div>
      </div>)}
      {!creators.length && <p className="rounded-2xl border bg-white p-6 text-sm text-slate-500">No new creator posts are waiting for approval.</p>}
    </section> : <section className="divide-y rounded-3xl border bg-white">
      {items.map((row) => <div className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm" key={row._id}><div><b>{row.label}</b><p className="text-xs text-slate-500">{row.targetModel === "User" ? "Account" : row.targetModel} · {row.reason} · {day(row.createdAt)}</p></div><button className="rounded-lg border px-3 py-1.5 text-xs font-bold" data-admin-action onClick={() => restore(row)} type="button">Restore full reach</button></div>)}
      {!items.length && <p className="p-6 text-sm text-slate-500">Nothing is limited right now.</p>}
    </section>}
  </div>;
}
