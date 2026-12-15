import AdminTable from "../../components/admin/AdminTable";
// A8: child-safety cases. Content is hidden, a deletion hold is placed, the account is locked and the
// case is escalated to the Main Admin, who records the authority report (per legal advice).
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getLocale as locale } from "../../i18n/runtime.js";
import { useAuth } from "../../hooks/useAuth";
import { launchOpsService as service } from "../../services/launchOpsService";
import { useAdminDialog } from "../../components/admin/AdminDialogProvider";

const when = (value) => (value ? new Date(value).toLocaleString(locale()) : "—");
const authorityLabel = { PENDING_LEGAL_ADVICE: "Waiting for legal advice", REPORTED: "Reported to the authorities", NOT_REQUIRED: "Not required (legal advice)" };

export default function ChildSafetyPage() {
  const dialog = useAdminDialog();
  const { user } = useAuth();
  const isMainAdmin = (user?.adminRole || "MAIN_ADMIN") === "MAIN_ADMIN";
  const [showAll, setShowAll] = useState(false);
  const [items, setItems] = useState([]);
  const [error, setError] = useState(""), [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try { setError(""); setItems((await service.childSafetyCases({ state: showAll ? "all" : undefined })).data.data.items); } catch (e) { setError(e.response?.data?.message || "Could not load cases."); }
  }, [showAll]);
  useEffect(() => { void load(); }, [load]);

  const record = async (row, authorityStatus) => {
    const isReported = authorityStatus === "REPORTED";
    const text = await dialog.prompt({ title: isReported ? "Reported to the authorities" : "No report needed", inputLabel: isReported ? "Authority reference number" : "Legal advice note", confirmLabel: "Save", tone: "warning" });
    if (!text) return;
    try { setError(""); await service.updateChildSafetyAuthority(row._id, isReported ? { authorityStatus, reference: text } : { authorityStatus, note: text }); setNotice("Saved and written to the audit log."); await load(); } catch (e) { setError(e.response?.data?.message || e.message); }
  };

  return <div className="space-y-5">
    <header><p className="text-xs font-bold uppercase tracking-[0.16em] text-red-600">Trust &amp; safety</p><h1 className="text-2xl font-black text-slate-950">Child safety</h1><p className="mt-1 text-sm text-slate-500">Moderators start a case with the “Child safety” button on a report in the Safety Center. That hides the content, places a deletion hold (nobody can delete it), locks the account and alerts the Main Admin. The Main Admin records the authority report here.</p></header>
    {(error || notice) && <div className={`rounded-2xl border p-4 text-sm font-bold ${error ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>{error || notice}</div>}
    <label className="flex items-center gap-2 text-sm font-bold text-slate-600"><input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} /> Show closed cases</label>
    <div className="overflow-x-auto rounded-2xl border bg-white"><AdminTable className="w-full min-w-[820px] text-start text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Opened</th><th className="px-4 py-3">Account (locked)</th><th className="px-4 py-3">Content</th><th className="px-4 py-3">Note</th><th className="px-4 py-3">Authority step</th><th className="px-4 py-3" /></tr></thead>
      <tbody className="divide-y">{!items.length ? <tr><td className="px-4 py-5 text-slate-500" colSpan={6}>No open child-safety cases.</td></tr> : items.map((row) => <tr key={row._id}>
        <td className="px-4 py-3">{when(row.createdAt)}<small className="block text-slate-400">by {row.markedBy?.name || "—"}</small></td>
        <td className="px-4 py-3">{row.reportedUser ? <Link className="font-bold text-orange-600" to={`/admin/users/${row.reportedUser._id}`}>@{row.reportedUser.username}</Link> : "—"}<small className="block text-slate-400">{row.reportedUser?.status}</small></td>
        <td className="px-4 py-3">{row.scope?.replaceAll("_", " ").toLowerCase()}<small className="block text-slate-400">{row.legalHolds?.length || 0} deletion holds</small></td>
        <td className="max-w-xs px-4 py-3 text-slate-600">{row.note}</td>
        <td className="px-4 py-3"><b>{authorityLabel[row.authorityStatus]}</b>{row.authorityReference ? <small className="block">Ref: {row.authorityReference}</small> : null}{row.authorityNote ? <small className="block text-slate-400">{row.authorityNote}</small> : null}</td>
        <td className="px-4 py-3 text-end">{isMainAdmin && row.authorityStatus === "PENDING_LEGAL_ADVICE" ? <div className="flex justify-end gap-2" data-admin-action><button className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white" onClick={() => record(row, "REPORTED")} type="button">Reported</button><button className="rounded-lg border px-3 py-1.5 text-xs font-bold" onClick={() => record(row, "NOT_REQUIRED")} type="button">Not required</button></div> : null}</td>
      </tr>)}</tbody></AdminTable></div>
    <p className="text-xs text-slate-500">To release a hold after the case is closed, use Governance → Legal holds (Main Admin).</p>
  </div>;
}
