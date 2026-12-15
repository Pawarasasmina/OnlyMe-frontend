import "./BusinessSettingsPage.css";
import { FiArrowLeft, FiCalendar, FiShield, FiBriefcase, FiClock } from "react-icons/fi";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { businessService as api } from "../../services/businessService";
import http from "../../api/axiosInstance";
import { useAuth } from "../../hooks/useAuth";

const field = "business-field";
const button = "business-button";
const readable = value => String(value || "Not submitted").toLowerCase().replaceAll("_", " ").replace(/^./, char => char.toUpperCase());
const message = error => error?.response?.data?.message || error?.message;
function LicenceForm({ verification }) {
  const client = useQueryClient();
  const [form, setForm] = useState({ legalName: verification?.legalName || "", country: verification?.country || "", documentType: verification?.documentType || "TRADE_LICENCE", licenceNumber: verification?.licenceNumber || "", issuingAuthority: verification?.issuingAuthority || "", expiresAt: "" });
  const [file, setFile] = useState(null);
  const mutation = useMutation({ mutationFn: () => { const data = new FormData(); Object.entries(form).forEach(([key,value]) => data.append(key,value)); data.append("document",file); return api.submit(data); }, onSuccess: () => client.invalidateQueries({ queryKey: ["business-verification"] }) });
  if (verification?.status === "PENDING") return <p className="mt-4 text-sm text-white/65">Your licence is awaiting admin review. Offers and new bookings become available after approval.</p>;
  if (verification?.eligible) return <p className="mt-4 text-sm text-green-300">Business verified until {verification.expiresAt.slice(0,10)}. Offers and bookings are available.</p>;
  return <form className="business-licence-form" onSubmit={e => { e.preventDefault(); mutation.mutate(); }}>{[["legalName","Legal business name"],["country","Country (e.g. UAE or Sri Lanka)"],["licenceNumber","Licence / registration number"],["issuingAuthority","Issuing authority"]].map(([key,label]) => <label className="block text-sm" key={key}>{label}<input className={field} required maxLength={key === "country" ? 80 : key === "licenceNumber" ? 100 : 160} value={form[key]} onChange={e => setForm({ ...form, [key]:e.target.value })} /></label>)}<label className="block text-sm">Document type<select className={field} value={form.documentType} onChange={e => setForm({ ...form, documentType:e.target.value })}><option value="TRADE_LICENCE">Trade licence</option><option value="LOCAL_EQUIVALENT">Local registration</option></select></label><label className="block text-sm">Licence expiry date<input className={field} type="date" required value={form.expiresAt} onChange={e => setForm({ ...form, expiresAt:e.target.value })} /></label><label className="block text-sm">Licence document (private)<input className={field} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" required onChange={e => setFile(e.target.files?.[0] || null)} /></label><p className="business-private-note">Only authorised reviewers can access your document. Upload a current UAE trade licence or the equivalent registration issued in your country.</p><button className={button} disabled={mutation.isPending || !file}>Submit for review</button>{mutation.isError && <p className="text-red-300" role="alert">{message(mutation.error)}</p>}</form>;
}
function Booking({ item, userId }) {
  const client = useQueryClient();
  const [reason, setReason] = useState("");
  const [open, setOpen] = useState(false);
  const owner = String(item.business?._id || item.business) === String(userId);
  const mutation = useMutation({ mutationFn: status => status === "DISPUTED" ? api.dispute(item._id, reason) : api.updateBooking(item._id, status), onSuccess: () => { setOpen(false); client.invalidateQueries({ queryKey:["business-bookings"] }); } });
  const resolved = Boolean(item.dispute?.resolvedAt);
  return <article className="business-booking-card">
    <div className="business-booking-top"><span className="business-eyebrow">SERVICE BOOKING</span><span className="business-status" data-status={resolved ? "RESOLVED" : item.status}>{resolved ? "Dispute resolved" : readable(item.status)}</span></div>
    <h3>{item.service}</h3>
    <dl className="business-booking-facts"><div><dt><FiCalendar aria-hidden="true" /> Scheduled for</dt><dd>{new Date(item.scheduledAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}<span>{new Date(item.scheduledAt).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</span></dd></div><div><dt>Total price</dt><dd>{item.currency} {Number(item.price).toLocaleString()}</dd></div></dl>
    <div className="business-booking-people"><p><span>Business</span><b>@{item.business?.username || "Unavailable"}</b></p><p><span>Customer</span><b>@{item.customer?.username || "Unavailable"}</b></p></div>
    {(["REQUESTED", "CONFIRMED"].includes(item.status) || !item.dispute?.openedAt) && <div className="business-booking-actions">
      {owner && item.status === "REQUESTED" && <button className={button} disabled={mutation.isPending} onClick={() => mutation.mutate("CONFIRMED")}>Confirm booking</button>}
      {owner && item.status === "CONFIRMED" && <button className={button} disabled={mutation.isPending} onClick={() => mutation.mutate("COMPLETED")}>Mark completed</button>}
      {["REQUESTED","CONFIRMED"].includes(item.status) && <button className="business-button business-button-secondary" disabled={mutation.isPending} onClick={() => mutation.mutate("CANCELLED")}>Cancel booking</button>}
      {!item.dispute?.openedAt && <button className="business-text-button" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Close dispute form" : "Report booking dispute"}</button>}
    </div>}
    {open && <form className="business-dispute-form" onSubmit={e => { e.preventDefault(); mutation.mutate("DISPUTED"); }}><label>What happened?<textarea className={field} rows={4} required minLength={3} maxLength={2000} value={reason} onChange={e => setReason(e.target.value)} /></label><p>Describe the issue so our support team can review your booking.</p><button className={button} disabled={mutation.isPending}>{mutation.isPending ? "Sending?" : "Send to support"}</button></form>}
    {item.dispute?.openedAt && <div className="business-resolution"><FiClock aria-hidden="true" /><div><h4>{resolved ? "Support resolution" : "Dispute under review"}</h4><p>{resolved ? item.dispute.resolution : "Our support team is reviewing your booking dispute."}</p></div></div>}
    {mutation.isError && <p role="alert" className="business-error">{message(mutation.error)}</p>}
  </article>;
}
export default function BusinessSettingsPage() {
  const { user } = useAuth();
  const business = String(user?.profileAccountType || user?.profileType || "").toLowerCase() === "business";
  const [params, setParams] = useSearchParams();
  const offerId = params.get("offer");
  const [scheduledAt, setScheduledAt] = useState("");
  const client = useQueryClient();
  const verification = useQuery({ queryKey:["business-verification"],queryFn:api.verification,enabled:business });
  const bookings = useQuery({ queryKey:["business-bookings"],queryFn:api.bookings });
  const offer = useQuery({ queryKey:["booking-offer",offerId], queryFn:() => http.get(`/posts/${encodeURIComponent(offerId)}`).then(r=>r.data.data.post),enabled:Boolean(offerId) });
  const request = useMutation({ mutationFn:() => api.request({offerId,scheduledAt:new Date(scheduledAt).toISOString()}),onSuccess:() => { client.invalidateQueries({queryKey:["business-bookings"]});setParams({}); } });
  return <main className="business-settings"><header className="business-page-header"><Link aria-label="Back to settings" to="/settings"><FiArrowLeft /></Link><div><p className="business-eyebrow">YOUR ACCOUNT</p><h1>Business & bookings</h1></div></header><p className="business-page-intro">{business ? "Manage your business verification and bookings in one place." : "Keep track of your bookings and get help when you need it."}</p>{business && <section className="business-panel"><div className="business-section-title"><span className="business-section-icon"><FiShield /></span><div><h2>Business verification</h2><p>Licence & registration</p></div></div><p className="mt-2 text-sm text-white/60">A current business licence must be reviewed before you publish offers or accept bookings.</p>{verification.isPending ? <p>Loading verification…</p> : verification.isError ? <p className="business-error" role="alert">Unable to load business verification. <button onClick={() => verification.refetch()}>Retry</button></p> : <><p className="business-status" data-status={verification.data.verification?.expired ? "EXPIRED" : verification.data.verification?.status}>{verification.data.verification?.expired ? "Expired" : readable(verification.data.verification?.status)}</p>{verification.data.verification?.feedback && <p className="mt-2 text-sm text-amber-200">{verification.data.verification.feedback}</p>}<LicenceForm key={verification.data.verification?.updatedAt || "new"} verification={verification.data.verification} /></>}</section>}{offerId && <section className="business-panel"><div className="business-section-title"><span className="business-section-icon"><FiCalendar /></span><div><h2>Request a booking</h2><p>Choose your preferred date and time</p></div></div>{offer.isPending && <p>Loading offer…</p>}{offer.isError && <p role="alert">This offer is unavailable.</p>}{offer.data && <form className="mt-3 space-y-3" onSubmit={e=>{e.preventDefault();request.mutate();}}><p>{offer.data.text}</p><p>{offer.data.price} {offer.data.currency}</p><label className="block text-sm">Requested date and time<input className={field} type="datetime-local" required value={scheduledAt} onChange={e=>setScheduledAt(e.target.value)} /></label><p className="text-xs text-white/60">The business must confirm availability. This request does not take a payment.</p><button className={button} disabled={request.isPending || !offer.data.businessOffer}>Request booking</button>{request.isError && <p role="alert" className="text-red-300">{message(request.error)}</p>}</form>}<button className="mt-3 text-sm text-[#9CCBFF]" onClick={()=>setParams({})}>Cancel request</button></section>}<section className="business-bookings"><div className="business-section-title"><span className="business-section-icon"><FiBriefcase /></span><div><h2>Your bookings</h2><p>{business ? "Customer requests and upcoming services" : "Upcoming services and booking history"}</p></div></div>{bookings.isPending && <p>Loading bookings…</p>}{bookings.isError && <p role="alert">Unable to load bookings. <button onClick={()=>bookings.refetch()}>Retry</button></p>}{bookings.data?.items.length === 0 && <div className="business-empty"><FiCalendar aria-hidden="true" /><h3>No bookings yet</h3><p>{business ? "Booking requests from customers will appear here." : "When you request a service, you can follow its progress here."}</p></div>}{bookings.data?.items.map(item=><Booking key={item._id} item={item} userId={user?.id || user?._id} />)}</section></main>;
}
