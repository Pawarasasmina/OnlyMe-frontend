import AdminSelect from "../../components/admin/AdminSelect";
// B1: admin-managed blocklist for the off-platform payment filter.
import { useCallback, useEffect, useState } from "react";
import { FiAlertTriangle, FiPlus, FiSearch } from "react-icons/fi";
import { adminOperationsService as service } from "../../services/adminOperationsService";
import { useAdminDialog } from "../../components/admin/AdminDialogProvider";

const KIND_HELP = { PHRASE: "Words or a phrase, e.g. “pay me on”", DOMAIN: "A link or domain, e.g. paypal.me", REGEX: "Advanced pattern (regular expression)" };

export default function OffPlatformRulesPage() {
  const dialog = useAdminDialog();
  const [data, setData] = useState(null), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const [form, setForm] = useState({ kind: "PHRASE", pattern: "", label: "" });
  const [testText, setTestText] = useState(""), [testResult, setTestResult] = useState(null);

  const load = useCallback(async () => {
    try { setError(""); setData((await service.offPlatformRules()).data.data); } catch (e) { setError(e.response?.data?.message || "Rules could not be loaded."); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const askReason = (title) => dialog.prompt({ title, inputLabel: "Audit reason (3–500 characters)", confirmLabel: "Confirm" });

  const add = async (event) => {
    event.preventDefault();
    const reason = await askReason(`Add “${form.pattern}” to the payment filter?`);
    if (!reason) return;
    try { await service.createOffPlatformRule({ ...form, reason }); setForm({ kind: form.kind, pattern: "", label: "" }); setNotice("Rule added and recorded in the audit log."); await load(); } catch (e) { setError(e.response?.data?.message || e.message); }
  };
  const toggle = async (rule) => {
    const reason = await askReason(`${rule.active ? "Turn off" : "Turn on"} “${rule.pattern}”?`);
    if (!reason) return;
    try { await service.updateOffPlatformRule(rule.id, { active: !rule.active, reason }); setNotice(`Rule ${rule.active ? "turned off" : "turned on"} and recorded in the audit log.`); await load(); } catch (e) { setError(e.response?.data?.message || e.message); }
  };
  const test = async () => {
    try { setTestResult((await service.testOffPlatformText({ text: testText })).data.data.matches); } catch (e) { setError(e.response?.data?.message || e.message); }
  };

  return <div className="mx-auto max-w-5xl space-y-6">
    <header><p className="text-xs font-black uppercase tracking-widest text-orange-500">Trust & safety</p><h1 className="text-3xl font-black">Payment filter</h1><p className="mt-1 text-sm text-slate-500">Checks direct messages, comments, bios and Seens for phone numbers, payment links and requests to pay outside @seen. A match warns the sender and adds a “Scam” case to the Safety Center queue; a repeat within 30 days is marked urgent with a strike recommended.</p></header>
    {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-bold text-red-700">{error}</p>}
    {notice && !error && <p className="rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-700" role="status">{notice}</p>}

    <section className="rounded-3xl border bg-white p-6" data-admin-action>
      <h2 className="flex items-center gap-2 font-black"><FiPlus /> Add a rule</h2>
      <form className="mt-4 grid gap-3 md:grid-cols-[160px_1fr_1fr_auto]" onSubmit={add}>
        <AdminSelect aria-label="Kind" className="rounded-xl border p-2.5 text-sm" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>{Object.keys(KIND_HELP).map((kind) => <option key={kind} value={kind}>{kind}</option>)}</AdminSelect>
        <input aria-label={KIND_HELP[form.kind]} className="rounded-xl border p-2.5 text-sm" placeholder={KIND_HELP[form.kind]} required minLength={2} maxLength={200} value={form.pattern} onChange={(e) => setForm({ ...form, pattern: e.target.value })} />
        <input aria-label="Label (optional), e.g. Local payment app" className="rounded-xl border p-2.5 text-sm" placeholder="Label (optional), e.g. Local payment app" maxLength={80} value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
        <button className="rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white" type="submit">Add</button>
      </form>
    </section>

    <section className="rounded-3xl border bg-white p-6">
      <h2 className="flex items-center gap-2 font-black"><FiSearch /> Test a message</h2>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row"><input aria-label="Paste text to see whether the filter would flag it" className="flex-1 rounded-xl border p-2.5 text-sm" placeholder="Paste text to see whether the filter would flag it" value={testText} onChange={(e) => setTestText(e.target.value)} /><button className="rounded-xl border px-4 py-2.5 text-sm font-bold" onClick={test} type="button">Check</button></div>
      {testResult && <p className={`mt-3 rounded-xl p-3 text-sm font-bold ${testResult.length ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-700"}`}>{testResult.length ? `Would be flagged: ${testResult.map((m) => `${m.label} (“${m.sample}”)`).join(", ")}` : "Would not be flagged."}</p>}
    </section>

    <section className="rounded-3xl border bg-white p-6">
      <h2 className="font-black">Your rules ({data?.rules?.length || 0})</h2>
      <div className="mt-4 divide-y rounded-2xl border">{(data?.rules || []).map((rule) => <div className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm" key={rule.id}><div><b className={rule.active ? "" : "text-slate-400 line-through"}>{rule.pattern}</b><p className="text-xs text-slate-500">{rule.kind}{rule.label ? ` · ${rule.label}` : ""}</p></div><button className="rounded-lg border px-3 py-1.5 text-xs font-bold" data-admin-action onClick={() => toggle(rule)} type="button">{rule.active ? "Turn off" : "Turn on"}</button></div>)}{data && !data.rules.length && <p className="p-4 text-sm text-slate-500">No custom rules yet. The built-in rules below are always on.</p>}</div>
    </section>

    <section className="rounded-3xl border bg-white p-6">
      <h2 className="flex items-center gap-2 font-black"><FiAlertTriangle /> Built-in rules (always on)</h2>
      <div className="mt-3 flex flex-wrap gap-2">{(data?.builtIn || []).map((rule) => <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600" key={`${rule.kind}:${rule.pattern}`}>{rule.kind === "REGEX" ? rule.label : rule.pattern}</span>)}</div>
    </section>
  </div>;
}
