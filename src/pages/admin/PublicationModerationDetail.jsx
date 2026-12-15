import AdminModal from "../../components/admin/AdminModal";
import { RecommendationExclusionButton } from "../../components/admin/RecommendationTools";
import { enumLabel as __enumLabel } from "../../i18n/runtime.js";
import { systemMessage as __systemMessage } from "../../i18n/runtime.js";
import { getLocale as __uiLocale } from "../../i18n/runtime.js";
/* i18n-source-migrated */
import { msg as __msg } from "../../i18n/runtime.js";
import { useLanguage as __useUiLanguage } from "../../hooks/useLanguage.js";
import { useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { FiAlertCircle, FiArrowLeft, FiCheck, FiClock, FiExternalLink, FiEye, FiFileText, FiImage, FiLock, FiPlay, FiRefreshCw, FiUser, FiVideo, FiX } from "react-icons/fi";
import { adminPublicationService as api } from "../../services/adminPublicationService";
import { resolveMediaUrl } from "../../utils/media";

const PLANET = String.fromCodePoint(0x1fa90);

const statusStyles = { PENDING_REVIEW: "bg-amber-100 text-amber-800 ring-amber-200", PUBLISHED: "bg-emerald-100 text-emerald-800 ring-emerald-200", CHANGES_REQUESTED: "bg-orange-100 text-orange-800 ring-orange-200", REJECTED: "bg-red-100 text-red-800 ring-red-200" };

function StatusBadge({ status }) {
  __useUiLanguage();
  return <span className={`inline-flex rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-wide ring-1 ring-inset ${statusStyles[status] || "bg-slate-100 text-slate-700 ring-slate-200"}`}>{__enumLabel(String(status || "unknown").replaceAll("_", " "))}</span>;
}

function mediaType(media, fallback = "") { return String(media?.resourceType || media?.mediaType || media?.type || fallback).toLowerCase(); }

function Media({ media, className = "", title = __msg("admin.publicationMedia") }) {
  __useUiLanguage();
  const src = resolveMediaUrl(media?.secureUrl || media?.url || media);
  if (!src) return null;
  if (mediaType(media).includes("video")) return <video aria-label={title} className={className} controls playsInline preload="metadata" src={src} />;
  if (mediaType(media).includes("audio")) return <audio aria-label={title} className={className} controls preload="metadata" src={src} />;
  return <img alt={title} className={className} src={src} />;
}

function PreviewBlock({ block }) {
  __useUiLanguage();
  if (["TEXT", "HIGHLIGHT"].includes(block.type)) return <p dir="auto" className={block.type === "HIGHLIGHT" ? "rounded-2xl border border-sky-300/20 bg-sky-300/10 p-4 font-semibold text-sky-50" : "whitespace-pre-wrap text-sm leading-7 text-slate-200"}>{block.text}</p>;
  if (block.type === "LIST") {
    const items = Array.isArray(block.metadata?.listItems) ? block.metadata.listItems : Array.isArray(block.metadata?.items) ? block.metadata.items : String(block.text || "").split("\n").filter(Boolean);
    return <ul className="space-y-2 rounded-2xl border border-white/10 bg-white/[.03] p-4 text-sm text-slate-200">{items.map((item, index) => <li className="flex gap-3" key={`${block.id || "list"}-${index}`}><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-300" /><span dir="auto" className="leading-6">{item}</span></li>)}</ul>;
  }
  if (block.type === "KEY_POINT") return <div className="flex gap-3 rounded-2xl bg-white/5 p-4 text-sm text-slate-100"><FiCheck className="mt-0.5 shrink-0 text-sky-300" /><span dir="auto">{block.text}</span></div>;
  if (["IMAGE", "VIDEO", "AUDIO", "VOICE"].includes(block.type) && block.media?.secureUrl) return <Media className={block.type === "IMAGE" ? "max-h-[520px] w-full rounded-2xl object-cover" : block.type === "VIDEO" ? "max-h-[520px] w-full rounded-2xl bg-black" : "w-full"} media={{ ...block.media, type: block.type }} title={block.metadata?.label || __msg("admin.chapterAttachment")} />;
  if (block.type === "LINK" && block.url) return <a className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 p-4 text-sm font-bold text-sky-300" href={block.url} rel="noreferrer" target="_blank"><span>{block.label || block.url}</span><FiExternalLink /></a>;
  if (block.type === "POLL") return <section className="rounded-2xl border border-white/10 bg-white/5 p-4"><p className="font-bold">{block.metadata?.question || __msg("admin.poll")}</p><div className="mt-3 space-y-2">{(block.metadata?.options || []).map((option) => <div className="rounded-xl border border-white/10 px-3 py-2 text-sm text-slate-300" key={option}>{option}</div>)}</div><small className="mt-3 block text-slate-500">{__msg("admin.previewModeVotingIsDisabled")}</small></section>;
  return <div className="rounded-xl border border-dashed border-white/10 p-3 text-xs text-slate-500">{block.type || __msg("admin.unsupported")} {__msg("admin.blockHasNoPreviewableContent")}</div>;
}

function ChapterViewer({ chapter, chapters, index, onClose, onSelect }) {
  __useUiLanguage();
  const blocks = [...(chapter.blocks || [])].sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
  return <AdminModal onClose={onClose} className="fixed inset-0 z-[80] overflow-y-auto bg-slate-950/90 p-3 backdrop-blur sm:p-8" role="dialog" aria-modal="true" aria-label={__msg("financial.preview", { value0: chapter.title })}>
    <article className="mx-auto min-h-full max-w-3xl overflow-hidden rounded-[28px] border border-white/10 bg-[#080c13] text-white shadow-2xl">
      <header className="sticky top-0 z-10 flex items-center gap-4 border-b border-white/10 bg-[#080c13]/95 p-4 backdrop-blur sm:p-6"><button aria-label={__msg("admin.closeChapterPreview")} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10" onClick={onClose} type="button"><FiArrowLeft data-ui-directional="true" /></button><div className="min-w-0 flex-1"><p className="text-[10px] font-bold uppercase tracking-[.18em] text-sky-300">{__msg("admin.fanViewChapter")} {index + 1} {__msg("onboarding.of")} {chapters.length}</p><h2 className="truncate text-xl font-black">{chapter.title || __msg("profile.chapter_7c635d", { value0: index + 1 })}</h2></div><button aria-label={__msg("activity.close")} className="grid h-10 w-10 place-items-center rounded-full bg-white/10" onClick={onClose} type="button"><FiX /></button></header>
      <div className="flex gap-1 px-6 pt-5">{chapters.map((item, itemIndex) => <button aria-label={__msg("admin.previewChapter", { value0: itemIndex + 1 })} aria-current={itemIndex === index ? "step" : undefined} className="flex min-w-0 flex-1 items-center rounded-full" key={item.stableChapterId || itemIndex} onClick={() => onSelect(itemIndex)} type="button"><span aria-hidden="true" className={`h-1 w-full rounded-full ${itemIndex === index ? "bg-sky-300" : "bg-white/15"}`} /></button>)}</div>
      <section className="space-y-5 p-5 sm:p-8">{blocks.length ? blocks.map((block, blockIndex) => <PreviewBlock block={block} key={block.id || blockIndex} />) : <div className="rounded-2xl border border-dashed border-white/15 py-16 text-center text-sm text-slate-400">{__msg("admin.thisChapterHasNoContent")}</div>}</section>
      <footer className="flex justify-end border-t border-white/10 p-5">{index + 1 < chapters.length ? <button className="rounded-xl bg-sky-300 px-5 py-3 text-sm font-black text-slate-950" onClick={() => onSelect(index + 1)} type="button">{__msg("publication.nextChapter")}</button> : <button className="rounded-xl bg-white/10 px-5 py-3 text-sm font-bold" onClick={onClose} type="button">{__msg("admin.backToPlanet")}</button>}</footer>
    </article>
  </AdminModal>;
}

function PlanetPreview({ publication, onOpenChapter }) {
  __useUiLanguage();
  const chapters = publication.chapters || [];
  const premium = publication.kind === "PREMIUM_WORLD";
  const paidSeen = publication.kind === "SEEN";
  const creatorName = publication.creator?.name || publication.creator?.username || __msg("discover.creator");
  return <section className="overflow-hidden rounded-[28px] border border-slate-800 bg-[#070b12] text-white shadow-xl">
    <div className="border-b border-white/10 bg-white/[.03] px-5 py-3 text-center text-[10px] font-black uppercase tracking-[.2em] text-sky-300"><FiEye className="me-2 inline text-sm" />{__msg("admin.fanExperiencePreviewFullPurchasedAccess")}</div>
    <div className="mx-auto max-w-2xl px-5 py-8 sm:px-9">
      <div className="text-center"><div className="relative mx-auto grid h-28 w-28 place-items-center rounded-full border border-sky-200/30 bg-[radial-gradient(circle_at_35%_25%,rgba(186,230,253,.35),#142036_68%)] text-6xl shadow-[0_0_55px_rgba(125,211,252,.2)]"><span className="relative z-10">{publication.planet?.emoji || PLANET}</span><span className="absolute h-10 w-36 rotate-[-14deg] rounded-[50%] border border-sky-200/30" /></div><p className="mt-5 text-xs font-bold text-slate-400">{creatorName} {__msg("admin.previewingAsAPurchasedMember")}</p></div>
      <div className="mt-7 flex justify-center"><span className="rounded-full border border-sky-300/20 bg-sky-300/10 px-4 py-2 text-[11px] font-bold text-sky-200">{paidSeen ? "PAID SEEN" : premium ? "PREMIUM WORLD" : "WORLD"} · {publication.pricing?.starsAmount || 0} coins{premium ? "/month" : paidSeen ? " one time" : ""}</span></div>
      <h2 dir="auto" className="mt-6 text-center text-3xl font-black tracking-tight sm:text-4xl">{publication.title}</h2>
      <div className="mt-6 overflow-hidden rounded-3xl border border-white/10 bg-white/5">{publication.coverMedia?.secureUrl ? <Media className="max-h-[520px] w-full object-cover" media={publication.coverMedia} title={__msg("discover.cover", { value0: publication.title })} /> : <div className="grid h-64 place-items-center text-6xl text-slate-600">{PLANET}</div>}</div>
      <p className="mx-auto mt-6 max-w-xl whitespace-pre-wrap text-center text-sm leading-7 text-slate-300">{publication.description || publication.summary || __msg("admin.noDescriptionSupplied")}</p>
      <section className="mt-9"><div className="flex items-end justify-between border-b border-white/10 pb-3"><div><p className="text-[10px] font-black uppercase tracking-[.18em] text-sky-300">{__msg("admin.theExperience")}</p><h3 className="mt-1 text-xl font-black">{__msg("admin.exploreEveryChapter")}</h3></div><span className="text-xs text-slate-500">{chapters.length} {__msg("discover.chapters")}</span></div>
        <div className="divide-y divide-white/10">{chapters.map((chapter, index) => <button className="group flex w-full items-center gap-4 py-4 text-start" key={chapter.stableChapterId || index} onClick={() => onOpenChapter(index)} type="button"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/5 text-sm font-black text-sky-300">{index + 1}</span><span className="min-w-0 flex-1"><b className="block truncate text-sm">{chapter.title || __msg("profile.chapter_7c635d", { value0: index + 1 })}</b><small className="mt-1 flex items-center gap-1.5 text-slate-500">{chapter.isPreview ? <><FiEye /> {__msg("publication.freePreview")}</> : <><FiLock /> {__msg("admin.memberChapter")}</>} · {(chapter.blocks || []).length} {__msg("admin.items")}</small></span><span className="grid h-9 w-9 place-items-center rounded-full bg-white/5 text-slate-400 transition group-hover:bg-sky-300 group-hover:text-slate-950"><FiPlay /></span></button>)}</div>
        {!chapters.length ? <div className="mt-4 rounded-2xl border border-dashed border-white/15 py-10 text-center text-sm text-slate-500">{__msg("admin.noChaptersWereSubmitted")}</div> : null}
      </section>
    </div>
  </section>;
}

function ReviewHistory({ history }) {
  __useUiLanguage();
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="font-black">{__msg("admin.reviewHistory")}</h2>{history?.length ? <div className="mt-4 space-y-4">{history.map((item) => <div className="flex gap-3" key={item._id}><span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-slate-300" /><div><p className="text-sm font-bold">{String(item.action).replaceAll("_", " ")}</p><p className="text-xs text-slate-500">{item.createdAt ? new Date(item.createdAt).toLocaleString(__uiLocale()) : __msg("admin.dateUnavailable")}{item.admin?.name ? ` · ${item.admin.name}` : ""}</p>{item.creatorVisibleMessage ? <p className="mt-2 rounded-lg bg-slate-50 p-2 text-xs text-slate-600">{item.creatorVisibleMessage}</p> : null}</div></div>)}</div> : <p className="mt-3 text-sm text-slate-500">{__msg("admin.noPreviousDecisions")}</p>}</section>;
}

function RevisionChanges({ context = {} }) {
  if (!context.isRevision) return <section className="rounded-2xl border border-sky-200 bg-sky-50 p-5"><h2 className="flex items-center gap-2 font-black text-sky-900"><FiFileText /> First submission</h2><p className="mt-2 text-xs text-sky-700">This is a new World. Review the complete submitted version.</p></section>;
  const changes = context.changes || [];
  return <section className="rounded-2xl border border-violet-200 bg-white p-5 shadow-sm"><div className="flex justify-between gap-3"><h2 className="flex items-center gap-2 font-black text-violet-950"><FiRefreshCw /> Changes in this revision</h2><span className="h-fit rounded-full bg-violet-100 px-2.5 py-1 text-[10px] font-black text-violet-700">{changes.length}</span></div><div className="mt-4 space-y-2">{changes.length ? changes.map((change) => <article className="rounded-xl border border-violet-100 bg-violet-50/60 p-3" key={change.field}><div className="flex justify-between gap-2"><strong className="text-sm">{change.label}</strong><span className="text-[9px] font-black text-violet-700">{change.type || "CHANGED"}</span></div>{change.before !== undefined ? <div className="mt-2 grid gap-2 text-[11px] sm:grid-cols-2"><p className="break-words rounded-lg bg-white p-2 text-slate-500"><b className="block text-[9px] uppercase">Before</b>{typeof change.before === "object" ? JSON.stringify(change.before) : String(change.before ?? "None")}</p><p className="break-words rounded-lg bg-white p-2 text-slate-700"><b className="block text-[9px] uppercase text-violet-600">Submitted</b>{typeof change.after === "object" ? JSON.stringify(change.after) : String(change.after ?? "None")}</p></div> : null}</article>) : <p className="text-sm text-slate-500">No material difference detected.</p>}</div></section>;
}

function AttachedPaidSeens({ items = [] }) {
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex justify-between"><div><h2 className="font-black">Attached paid Seens</h2><p className="mt-1 text-xs text-slate-500">All paid Seens included in this World.</p></div><b className="h-fit rounded-full bg-slate-100 px-3 py-1 text-xs">{items.length}</b></div>{items.length ? <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{items.map((item) => <a className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 hover:border-sky-300" href={`/seen/${item.id}?adminPreview=1`} key={item.id} rel="noreferrer" target="_blank"><div className="aspect-[16/10] bg-slate-200">{item.coverMedia?.secureUrl ? <img alt="" className="h-full w-full object-cover" src={resolveMediaUrl(item.coverMedia.secureUrl)} /> : <div className="grid h-full place-items-center text-3xl">{PLANET}</div>}</div><div className="p-3"><strong className="line-clamp-2 text-sm">{item.title}</strong><div className="mt-2 flex justify-between text-[10px] text-slate-500"><span>{item.chapterCount} chapters</span><span className="flex items-center gap-1 font-bold text-amber-700"><img alt="" className="h-3.5 w-3.5" src="/brand/goldcoin.png" />{item.pricing?.starsAmount || 0}</span></div><span className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-sky-700">Full preview <FiExternalLink /></span></div></a>)}</div> : <p className="mt-4 rounded-xl border border-dashed p-7 text-center text-sm text-slate-400">No paid Seens attached.</p>}</section>;
}

export default function PublicationModerationDetail() {
  __useUiLanguage();
  const { id } = useParams();
  const location = useLocation();
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [activeChapter, setActiveChapter] = useState(null);
  const [checks, setChecks] = useState({ media: false, content: false, experience: false });
  const query = useQuery({ queryKey: ["publication-moderation", id], queryFn: () => api.get(id).then((response) => response.data.data) });
  const publication = query.data?.publication;
  const reviewContext = query.data?.reviewContext || {};
  const paidSeen = publication?.kind === "SEEN";
  const chapters = useMemo(() => publication?.chapters || [], [publication]);
  const checklistComplete = Object.values(checks).every(Boolean);

  const decide = async (decision) => {
    setError(""); setNotice("");
    if (["changes", "reject"].includes(decision) && !feedback.trim()) { setError(__msg("admin.addClearCreatorVisibleFeedbackBeforeSendingThisDecision")); return; }
    if (decision === "approve" && !checklistComplete) { setError(__msg("admin.completeAllReviewChecksBeforeApprovingThisPlanet")); return; }
    setSubmitting(true);
    try {
      if (decision === "approve") await api.approve(id, { manualReviewConfirmed: true });
      else if (decision === "changes") await api.requestChanges(id, { creatorVisibleMessage: feedback.trim(), reasonCodes: [] });
      else await api.reject(id, { creatorVisibleMessage: feedback.trim(), rejectionReason: "ADMIN_REVIEW" });
      setNotice(decision === "approve" ? __msg("admin.planetApprovedAndPublished") : decision === "changes" ? __msg("admin.changesRequestedFromTheCreator") : __msg("admin.planetRejected"));
      await query.refetch();
    } catch (requestError) {
      if (requestError.response?.status === 409) await query.refetch();
      setError(requestError.response?.status === 409 ? __msg("admin.anotherAdminAlreadyReviewedThisSubmissionTheLatest") : requestError.response?.data?.message || __msg("admin.theDecisionCouldNotBeSaved"));
    } finally { setSubmitting(false); }
  };

  if (query.isLoading) return <div className="grid min-h-[50vh] place-items-center text-sm font-semibold text-slate-500">{__msg("admin.loadingPlanetReview")}</div>;
  if (query.isError || !publication) return <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700"><b>{__msg("admin.publicationUnavailable")}</b><p className="mt-1 text-sm">{__msg("admin.theModerationRecordCouldNotBeLoaded")}</p></div>;
  const canDecide = publication.status === "PENDING_REVIEW";

  return <div className="mx-auto max-w-[1700px]">
    <Link className="inline-flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-slate-950" to={paidSeen || location.pathname.includes("paid-seen") ? "/admin/paid-seen-approvals" : "/admin/world-approvals"}><FiArrowLeft data-ui-directional="true" /> {paidSeen ? "Paid Seen approvals" : "World approvals"}</Link>
    <header className="mt-5 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between"><div><div className="flex flex-wrap items-center gap-3"><h1 className="text-2xl font-black sm:text-3xl">Review {paidSeen ? "paid Seen" : "World"}</h1><StatusBadge status={publication.status} /></div><p className="mt-2 max-w-2xl text-sm text-slate-500">Review the exact media, chapters, preview and price a customer will see before approving this {paidSeen ? "paid Seen for sale" : "World for publication"}.</p></div><div className="flex flex-wrap gap-2 text-xs text-slate-500"><span className="rounded-xl border border-slate-200 bg-white px-3 py-2">{__msg("admin.submittedV")}{publication.submittedVersion ?? "—"}</span><span className="rounded-xl border border-slate-200 bg-white px-3 py-2">{__msg("admin.statusV")}{publication.statusVersion ?? "—"}</span></div></header>
    <div className="mt-3"><RecommendationExclusionButton targetModel="Publication" targetId={id} /></div>
    {error ? <div className="mt-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700"><FiAlertCircle className="mt-0.5 shrink-0" />{__systemMessage(error)}</div> : null}
    {notice ? <div className="mt-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-700"><FiCheck />{__systemMessage(notice)}</div> : null}
    <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex flex-col gap-4 sm:flex-row sm:items-center"><span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-100 text-slate-400">{publication.creator?.avatar ? <img alt="" className="h-full w-full object-cover" src={resolveMediaUrl(publication.creator.avatar)} /> : <FiUser />}</span><div className="min-w-0 flex-1"><p className="font-black">{publication.creator?.name || __msg("admin.unknownCreator")}</p><p className="truncate text-sm text-slate-500"><bdi dir="ltr">@{publication.creator?.username || __msg("admin.unknown")}</bdi> · {publication.creator?.email || __msg("admin.noEmail")}</p></div><div className="grid grid-cols-3 gap-2 text-center text-xs"><span className="rounded-xl bg-slate-50 p-3"><FiFileText className="mx-auto mb-1" /><b>{chapters.length}</b><small className="block text-slate-500">{__msg("discover.chapters")}</small></span><span className="rounded-xl bg-slate-50 p-3"><FiVideo className="mx-auto mb-1" /><b>{chapters.flatMap((chapter) => chapter.blocks || []).filter((block) => block.type === "VIDEO").length}</b><small className="block text-slate-500">{__msg("admin.videos")}</small></span><span className="rounded-xl bg-slate-50 p-3"><FiImage className="mx-auto mb-1" /><b>{chapters.flatMap((chapter) => chapter.blocks || []).filter((block) => block.type === "IMAGE").length}</b><small className="block text-slate-500">{__msg("admin.images")}</small></span></div></div></section>
        {paidSeen ? <section className="overflow-hidden rounded-[28px] border border-slate-800 bg-[#070b12] shadow-xl"><header className="flex items-center justify-between gap-3 border-b border-white/10 bg-slate-950 px-4 py-3 text-white"><div><p className="text-[10px] font-black uppercase tracking-[.18em] text-sky-300">Exact customer reader</p><p className="mt-0.5 text-xs text-slate-400">Swipe or scroll through every chapter exactly like the normal Seen page.</p></div><a className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs font-bold hover:bg-white/15" href={`/seen/${publication.id}?adminPreview=1`} rel="noreferrer" target="_blank"><FiExternalLink /> Open full screen</a></header><iframe className="block h-[78vh] min-h-[680px] w-full border-0 bg-[#05080d]" src={`/seen/${publication.id}?adminPreview=1`} title={`Customer preview of ${publication.title}`} /></section> : <PlanetPreview onOpenChapter={setActiveChapter} publication={publication} />}
        {!paidSeen ? <><RevisionChanges context={reviewContext} /><AttachedPaidSeens items={reviewContext.attachedPaidSeens} /></> : null}
      </div>
      <aside className="h-fit space-y-5 xl:sticky xl:top-24">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><h2 className="text-lg font-black">{__msg("admin.reviewDecision")}</h2>{canDecide ? <span className="flex items-center gap-1 text-xs font-bold text-amber-700"><FiClock /> {__msg("admin.awaitingReview")}</span> : null}</div>
          {canDecide ? <><p className="mt-2 text-xs leading-5 text-slate-500">{__msg("admin.openTheChaptersPlayTheMediaAndConfirmEach")}</p><div className="mt-5 space-y-2">{[["media", __msg("system.copy.23985f998136")], ["content", __msg("system.copy.e40381260588")], ["experience", __msg("system.copy.17cb2d2fd762")]].map(([key, label]) => <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm transition ${checks[key] ? "border-emerald-200 bg-emerald-50" : "border-slate-200"}`} key={key}><input checked={checks[key]} className="mt-1 accent-emerald-600" onChange={(event) => setChecks((current) => ({ ...current, [key]: event.target.checked }))} type="checkbox" /><span>{label}</span></label>)}</div>
          <label className="mt-5 block text-xs font-bold text-slate-700" htmlFor="moderation-feedback">{__msg("admin.feedbackToCreator")} <span className="font-normal text-slate-400">{__msg("admin.requiredForChangesOrRejection")}</span></label><textarea className="mt-2 min-h-28 w-full resize-y rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100" id="moderation-feedback" maxLength={2000} onChange={(event) => setFeedback(event.target.value)} placeholder={__msg("admin.explainExactlyWhatNeedsAttention")} value={feedback} /><div className="mt-1 text-end text-[10px] text-slate-400">{feedback.length}/2000</div>
          <button className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-40" disabled={!checklistComplete || submitting} onClick={() => decide("approve")} type="button"><FiCheck /> {__msg("admin.approveAndPublish")}</button><div className="mt-2 grid grid-cols-2 gap-2"><button className="rounded-xl border border-orange-200 bg-orange-50 px-3 py-2.5 text-xs font-bold text-orange-700 disabled:opacity-50" disabled={submitting} onClick={() => decide("changes")} type="button">{__msg("admin.requestChanges")}</button><button className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-bold text-red-700 disabled:opacity-50" disabled={submitting} onClick={() => decide("reject")} type="button">{__msg("admin.reject")}</button></div></> : <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600"><FiLock className="mb-2" /><b className="block">{__msg("admin.reviewCompleted")}</b><p className="mt-1 text-xs">{__msg("admin.thisVersionIsReadOnlyBecauseADecisionHas")}</p></div>}
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="font-black">{__msg("admin.submissionDetails")}</h2><dl className="mt-4 space-y-3 text-sm">{[[__msg("content.type"), publication.kind?.replaceAll("_", " ")], [__msg("content.category"), publication.category], [__msg("system.copy.47a68538a725"), chapters.filter((chapter) => chapter.isPreview).length], [__msg("fan.price"), publication.kind === "PREMIUM_WORLD" ? `${publication.pricing?.starsAmount || 0} ${__msg("admin.starsMonth")}` : __msg("profile.free")]].map(([label, value]) => <div className="flex items-center justify-between gap-3" key={label}><dt className="text-slate-500">{label}</dt><dd className="text-end font-bold">{value ?? "—"}</dd></div>)}</dl></section>
        {paidSeen ? <section className="rounded-2xl border border-indigo-200 bg-indigo-50 p-5"><p className="text-xs font-black uppercase tracking-wider text-indigo-600">Paid Seen sale price</p><p className="mt-2 flex items-center gap-2 text-2xl font-black text-indigo-950"><img alt="Coins" className="h-6 w-6" src="/brand/goldcoin.png" />{publication.pricing?.starsAmount || 0} <span className="text-sm font-semibold text-indigo-500">one-time</span></p><p className="mt-2 text-xs text-indigo-700">Purchasing stays unavailable until this submission is approved.</p></section> : null}
        <ReviewHistory history={query.data.history} />
      </aside>
    </div>
    {!paidSeen && activeChapter !== null && chapters[activeChapter] ? <ChapterViewer chapter={chapters[activeChapter]} chapters={chapters} index={activeChapter} onClose={() => setActiveChapter(null)} onSelect={setActiveChapter} /> : null}
  </div>;
}
