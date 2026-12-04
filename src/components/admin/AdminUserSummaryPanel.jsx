// B14: age, content and (for roles that may see money) wallet & payouts on the admin user record.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getLocale as locale } from "../../i18n/runtime.js";
import { adminOperationsService as service } from "../../services/adminOperationsService";

const label = (value) => String(value ?? "").replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
const day = (value) => (value ? new Date(value).toLocaleDateString(locale()) : "—");
const usd = (value) => `$${Number(value || 0).toFixed(2)}`;

function Stat({ title, value, tone = "text-slate-900" }) {
  return <div className="rounded-2xl bg-slate-50 p-4"><p className="text-[11px] font-black uppercase tracking-wide text-slate-400">{title}</p><p className={`mt-1 text-lg font-black ${tone}`}>{value}</p></div>;
}

export default function AdminUserSummaryPanel({ userId }) {
  const [summary, setSummary] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    service.userSummary(userId).then((response) => { if (active) setSummary(response.data.data); }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [userId]);
  if (failed) return null;
  if (!summary) return <section className="rounded-3xl border bg-white p-6 text-sm text-slate-400">Loading profile, content and wallet…</section>;

  const { age, content, money } = summary;
  const published = content.publicationsByStatus?.PUBLISHED || 0;
  const drafts = content.publicationsByStatus?.DRAFT || 0;
  const underage = age !== null && age < 18;

  return <section className="rounded-3xl border bg-white p-6">
    <h2 className="font-black">Profile, content and wallet</h2>
    <div className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
      <Stat title="Age" value={age === null ? "Not set" : underage ? `${age} · under 18` : age} tone={underage ? "text-red-600" : "text-slate-900"} />
      <Stat title="Published" value={published} />
      <Stat title="Drafts" value={drafts} />
      <Stat title="Feed posts" value={content.feedPosts} />
      <Stat title="Wall notes" value={content.wallNotes} />
      <Stat title="Live stories" value={content.liveStories} />
    </div>
    {content.recentPublications?.length ? <div className="mt-4 divide-y rounded-2xl border">{content.recentPublications.map((item) => <div className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm" key={item._id}><span className="font-bold">{item.title || label(item.kind)}</span><span className="text-xs text-slate-500">{label(item.kind)} · {label(item.status)} · {day(item.publishedAt || item.createdAt)}</span></div>)}</div> : null}
    {money ? <div className="mt-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-black">Wallet & payouts</h3><Link className="text-xs font-bold text-blue-700" to={`/admin/finance/users?user=${userId}`}>Open full money history</Link></div>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Stat title="Coins (spend only)" value={money.coins.toLocaleString()} />
        <Stat title="Creator earnings" value={`${usd(money.earningsUsd)} (${money.earningsCoins.toLocaleString()} coins)`} />
        <Stat title="Recent payouts" value={money.recentPayouts.length} />
      </div>
      {money.recentPayouts.length ? <div className="mt-3 divide-y rounded-2xl border">{money.recentPayouts.map((payout) => <div className="flex justify-between p-3 text-sm" key={payout._id}><span>{usd(payout.usdAmount)} · {label(payout.status)}</span><span className="text-xs text-slate-500">{day(payout.createdAt)}</span></div>)}</div> : null}
    </div> : null}
  </section>;
}
