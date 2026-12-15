// B25: one page the owner trusts — today vs the average of the last 7 days (Dubai time).
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { getLocale as locale } from "../../i18n/runtime.js";
import { launchOpsService as service } from "../../services/launchOpsService";

const num = (value, digits = 0) => (value == null ? "—" : Number(value).toLocaleString(locale(), { maximumFractionDigits: digits }));
const usd = (value) => (value == null ? "—" : `$${Number(value).toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
const ms = (value) => (value == null ? "—" : `${(Number(value) / 1000).toFixed(1)} s`);
const trend = (today, avg) => { if (avg == null || !Number(avg)) return ""; const pct = Math.round(((Number(today) - Number(avg)) / Number(avg)) * 100); return `${pct >= 0 ? "+" : ""}${pct}% vs 7-day avg`; };

function Tile({ label, value, sub, to, danger }) {
  const body = <div className={`h-full rounded-2xl border bg-white p-4 ${danger ? "border-red-200" : ""}`}><p className="text-xs font-bold uppercase text-slate-400">{label}</p><p className={`mt-1 text-2xl font-black ${danger ? "text-red-600" : "text-slate-950"}`}>{value}</p>{sub ? <p className="mt-1 text-xs text-slate-500">{sub}</p> : null}</div>;
  return to ? <Link to={to}>{body}</Link> : body;
}

export default function OwnerViewPage() {
  const query = useQuery({ queryKey: ["admin", "owner-view"], queryFn: () => service.ownerView().then((r) => r.data.data), refetchInterval: 5 * 60 * 1000 });
  const data = query.data;
  if (query.isLoading) return <p className="text-sm text-slate-500">Loading…</p>;
  if (query.isError) return <p className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700">{query.error?.response?.data?.message || "Could not load the owner view."}</p>;
  const q = data.queues || {}, money = data.money || {}, app = data.app || {};
  return <div className="space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-500">Owner</p><h1 className="text-2xl font-black text-slate-950">Daily view</h1><p className="mt-1 text-sm text-slate-500">Today so far (Dubai time) vs the average day of the last 7 days. Seed and test accounts are left out of sign-ups and creators.</p></div><button className="rounded-xl border bg-white px-3 py-2 text-sm font-bold" onClick={() => query.refetch()} type="button">Refresh</button></header>
    <section><h2 className="mb-3 font-black">Growth</h2><div className="admin-metric-grid grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{data.metrics.map((m) => <Tile key={m.key} label={m.label} value={num(m.today)} sub={`7-day avg ${num(m.avg7, 1)} · ${trend(m.today, m.avg7) || "no baseline"}`} />)}</div></section>
    <section><h2 className="mb-3 font-black">Money</h2>{money.error ? <p className="text-sm text-slate-500">{money.error}</p> : <div className="admin-metric-grid grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Tile label="Sales today" value={usd(money.salesTodayUsd)} sub={`7-day avg ${usd(money.salesAvgUsd)}`} to="/admin/money-overview" /><Tile label="Owed to creators" value={usd(money.owedToCreatorsUsd)} to="/admin/money-overview" /><Tile label="Payouts due" value={usd(money.payoutsDueUsd)} sub="Pending and processing" to="/admin/payouts" /><Tile label="Note" value="UTC" sub={money.note} /></div>}</section>
    <section><h2 className="mb-3 font-black">Queues</h2><div className="admin-metric-grid grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Tile label="Open reports" value={num(q.openReports)} to="/admin/safety" /><Tile label="Overdue reports" value={num(q.overdueReports)} danger={q.overdueReports > 0} to="/admin/safety" /><Tile label="Open support requests" value={num(q.openTickets)} to="/admin/support-requests" /><Tile label="Support first reply overdue" value={num(q.overdueTickets)} danger={q.overdueTickets > 0} to="/admin/support-requests" /></div></section>
    <section><h2 className="mb-3 font-black">App health</h2><div className="admin-metric-grid grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Tile label="Errors today" value={num(app.today?.errors)} sub={`7-day avg ${num(app.avg7?.errors, 1)}`} to="/admin/monitoring" /><Tile label="Error rate" value={app.today?.errorRate == null ? "—" : `${app.today.errorRate}%`} sub={`Last 7 days ${app.avg7?.errorRate == null ? "—" : `${app.avg7.errorRate}%`}`} /><Tile label="Screen speed" value={ms(app.today?.avgScreenMs)} sub={`Last 7 days ${ms(app.avg7?.avgScreenMs)}`} /><Tile label="API speed" value={ms(app.today?.avgApiMs)} sub={`Last 7 days ${ms(app.avg7?.avgApiMs)}`} /></div></section>
    <section><h2 className="mb-3 font-black">Alerts this week</h2>{!data.alerts?.length ? <p className="rounded-2xl border bg-white p-4 text-sm text-slate-500">No alerts in the last 7 days. Alert channels are set in Alert settings.</p> : <ul className="divide-y rounded-2xl border bg-white">{data.alerts.map((a) => <li className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm" key={a.id}><span><b>{a.type.replaceAll("_", " ").toLowerCase()}</b> · {a.message}</span><span className="text-xs text-slate-400">{new Date(a.createdAt).toLocaleString(locale())} · {a.status.toLowerCase()}</span></li>)}</ul>}</section>
  </div>;
}
