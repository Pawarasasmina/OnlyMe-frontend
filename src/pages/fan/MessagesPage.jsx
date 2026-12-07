import MemberCommentBadge from "../../components/comments/MemberCommentBadge";
import presenceApi from "../../api/axiosInstance";
import { clearReadReceipts } from "../../utils/privacyPresentation";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createPortal } from "react-dom";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { FiArchive, FiArrowLeft, FiBell, FiCamera, FiCheck, FiCheckCircle, FiCircle, FiClock, FiCopy, FiCornerUpLeft, FiEye, FiFilter, FiFlag, FiGift, FiHeart, FiImage, FiInbox, FiLink, FiLock, FiLogOut, FiMessageCircle, FiMoreHorizontal, FiPaperclip, FiPhone, FiPlay, FiPlus, FiRefreshCw, FiSearch, FiSend, FiSettings, FiShare2, FiShield, FiStar, FiTrash2, FiUnlock, FiUserPlus, FiUsers, FiVideo, FiVolumeX, FiX, FiZap } from "react-icons/fi";
import { PiPushPinSimple } from "react-icons/pi";
import { FiExternalLink } from "react-icons/fi";
import { getLocale as __uiLocale, msg as __msg, systemMessage as __systemMessage } from "../../i18n/runtime.js";
import FanAvatar from "../../components/fanWeb/shared/FanAvatar";
import VerifiedBadge from "../../components/fanWeb/shared/VerifiedBadge";
import ProfileImageCropper from "../../components/profile/ProfileImageCropper";
import VoiceMessageBubble from "../../components/messaging/VoiceMessageBubble";
import VoiceRecorder from "../../components/messaging/VoiceRecorder";
import VideoNoteBubble from "../../components/messaging/VideoNoteBubble";
import VideoNoteRecorder from "../../components/messaging/VideoNoteRecorder";
import DirectAccessSettingsSheet from "../../components/messages/DirectAccessSettingsSheet";
import StoryGiftPicker from "../../components/stories/StoryGiftPicker";
import StoryCreator from "../../components/stories/StoryCreator";
import StoryViewer from "../../components/stories/StoryViewer";
import ActivitySparkMark from "../../components/activity/ActivitySparkMark";
import GiftArt from "../../components/gifts/GiftArt";
import { GiftCelebration } from "../../components/profile/ProfileDream";
import CoinAmount from "../../components/financial/CoinAmount";
import { WALL_QUICK_REACTION_SET, WALL_REACTION_SET } from "../../constants/wallReactionSet";
import { useAuth } from "../../hooks/useAuth";
import { useUnreadActivityCount } from "../../hooks/useUnreadActivityCount";
import { useCalls } from "../../context/callContextBase";
import { UNREAD_MESSAGE_COUNT_EVENT } from "../../hooks/useUnreadMessageCount";
import { messageService } from "../../services/messageService";
import { callService } from "../../services/callService";
import { postService } from "../../services/postService";
import { getMessageSocket } from "../../services/messageSocket";
import { storyService } from "../../services/storyService";
import { resolveMediaUrl } from "../../utils/media";
import { CHAT_GIFT_TIP_KEY, classifySharedUrl, isGiftRequestMessage, shouldKeepLatestVisible } from "../../utils/messagePresentation";
import { hasCreatorAccess } from "../../utils/socialAccess";



const callScheduleLabel = (value) => {
  if (!value) return "Confirmed";
  const date = new Date(value);
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const isSameDate = (left, right) => left.getFullYear() === right.getFullYear() && left.getMonth() === right.getMonth() && left.getDate() === right.getDate();
  const time = date.toLocaleTimeString(__uiLocale(), { hour: "2-digit", minute: "2-digit" });
  if (isSameDate(date, today)) return `today ${time}`;
  if (isSameDate(date, tomorrow)) return `tomorrow ${time}`;
  return date.toLocaleString(__uiLocale(), { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
};

const inboxTime = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return "now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d`;
  return date.toLocaleDateString(__uiLocale(), { month: "short", day: "numeric" });
};

const localizedInboxBody = (body) => {
  const value = String(body || "");
  const storyReaction = value.match(/^Reacted\s+(.+?)\s+to your story$/i);
  if (storyReaction) return `${storyReaction[1]} ${__msg("fan.reactedToYourValue0", { value0: __msg("activity.story") })}`;
  return __systemMessage(value);
};

const directWindowParticipant = (windowItem, viewerId) => (
  String(windowItem?.creatorId || "") === String(viewerId || "")
    ? windowItem?.fan
    : windowItem?.creator
);

const directAccessExpiresAt = (windowItem) => new Date(windowItem?.expiresAt).getTime();

const directAccessIsExpired = (windowItem, now = Date.now()) => (
  ["CLOSED", "EXPIRED"].includes(windowItem?.status)
  || !Number.isFinite(directAccessExpiresAt(windowItem))
  || directAccessExpiresAt(windowItem) <= now
);

const directAccessIsActionable = (windowItem, now = Date.now()) => (
  Boolean(windowItem)
  && ["HELD", "INCLUDED"].includes(windowItem.settlementStatus)
  && !windowItem.firstCreatorReplyAt
  && !directAccessIsExpired(windowItem, now)
);

const directWindowSnippet = (windowItem, viewerId) => {
  if (windowItem?.settlementStatus === "REFUNDED") return `${__msg("Expired")} · ${__msg("Refunded")}`;
  if (directAccessIsExpired(windowItem)) return __msg("Expired");
  const latest = windowItem?.latestMessage;
  if (latest) {
    const prefix = String(latest.senderId) === String(viewerId) ? `${__msg("You")}: ` : "";
    const fallback = latest.mediaType === "audio" ? __msg("Voice message") : latest.mediaType === "video" ? __msg("Video note") : latest.mediaType === "gift" ? __msg("Gift") : latest.mediaType === "image" ? __msg("Photo") : __msg("Message");
    const body = String(latest.body || fallback).trim();
    return `${prefix}${body.length > 54 ? `${body.slice(0, 51)}…` : body}`;
  }
  return windowItem?.questionQuote ? `“${windowItem.questionQuote}”` : `${windowItem?.messagesRemaining ?? 0} messages left`;
};

const directAccessDisplayStatus = (windowItem, { includePending = false } = {}) => {
  if (!windowItem) return null;
  if (windowItem.settlementStatus === "REFUNDED" || windowItem.refundedAt) return "Refunded";
  if (windowItem.status === "ANSWERED" || windowItem.firstCreatorReplyAt || windowItem.settlementStatus === "CAPTURED") return "Answered";
  if (!includePending) return null;
  return directAccessIsExpired(windowItem) ? "Expired" : "Pending";
};

const chatDateKey = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "unknown";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const chatDateLabel = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const dateStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const dayDifference = Math.round((todayStart - dateStart) / 86400000);
  if (dayDifference === 0) return __msg("Today");
  if (dayDifference === 1) return __msg("Yesterday");
  return date.toLocaleDateString(__uiLocale(), {
    day: "numeric",
    month: "long",
    year: date.getFullYear() === today.getFullYear() ? undefined : "numeric",
  });
};

const chatTimeLabel = (value, language = "en") => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const russian = String(language || "").toLowerCase().startsWith("ru");
  return date.toLocaleTimeString(russian ? "ru-RU" : "en-US", {
    hour: "2-digit",
    hour12: !russian,
    minute: "2-digit",
  });
};

const messagesAreGrouped = (left, right) => {
  if (!left || !right || left.senderId !== right.senderId || chatDateKey(left.createdAt) !== chatDateKey(right.createdAt)) return false;
  const leftTime = new Date(left.createdAt).getTime();
  const rightTime = new Date(right.createdAt).getTime();
  return Number.isFinite(leftTime) && Number.isFinite(rightTime) && rightTime - leftTime >= 0 && rightTime - leftTime <= 5 * 60 * 1000;
};

const replyEstimateLabel = minutes => {
  if (!Number.isFinite(minutes) || minutes < 0) return __msg("presence.noReplyEstimate");
  const unit = minutes < 60 ? "minute" : minutes < 1440 ? "hour" : "day";
  const value = Math.max(1, Math.round(minutes / (unit === "minute" ? 1 : unit === "hour" ? 60 : 1440)));
  const time = new Intl.NumberFormat(__uiLocale(), { style: "unit", unit, unitDisplay: "narrow" }).format(value);
  return __msg("presence.usuallyReplies", { time });
};

const MESSAGE_REACTIONS = WALL_QUICK_REACTION_SET;
const ALL_MESSAGE_REACTIONS = WALL_REACTION_SET;
const MessageReactionGlyph = ({ emoji }) => emoji;

const REPORT_REASONS = [
  ["SPAM", "Spam"],
  ["FALSE_INFORMATION", "False information"], ["HARASSMENT", "Harassment"], ["HATE", "Hate"],
  ["NUDITY", "Nudity"], ["ILLEGAL_CONTENT", "Illegal content"], ["COPYRIGHT", "Copyright"], ["OTHER", "Other"],
];

const INBOX_FILTERS = [
  { id: "all", icon: FiInbox, get label() { return __msg("All"); } },
  { id: "unread", icon: FiCircle, get label() { return __msg("Unread"); } },
  { id: "unanswered", icon: FiMessageCircle, get label() { return __msg("Unanswered"); } },
  { id: "verified", icon: FiShield, get label() { return __msg("Verified"); } },
  { id: "story", icon: FiEye, get label() { return __msg("Story replies"); } },
  { id: "members", icon: FiUsers, get label() { return __msg("My World members"); }, get subtitle() { return __msg("they pay monthly"); }, creatorOnly: true },
  { id: "experience", icon: FiUnlock, get label() { return __msg("Unlocked my experience"); }, get subtitle() { return __msg("one-time buyers"); }, creatorOnly: true },
  { id: "dream", icon: FiStar, get label() { return __msg("Dream keepers"); }, get subtitle() { return __msg("they backed your dream"); }, creatorOnly: true },
];

function useMessageSheetPosition(isOpen) {
  const [position, setPosition] = useState(undefined);

  useEffect(() => {
    if (!isOpen) return undefined;
    const centerColumn = document.querySelector(".social-center-scroll");
    if (!centerColumn) return undefined;

    const updatePosition = () => {
      const bounds = centerColumn.getBoundingClientRect();
      setPosition({
        "--message-sheet-center-x": `${bounds.left + (bounds.width / 2)}px`,
        "--message-sheet-column-width": `${bounds.width}px`,
      });
    };

    updatePosition();
    window.addEventListener("resize", updatePosition);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(updatePosition);
    observer?.observe(centerColumn);
    return () => {
      window.removeEventListener("resize", updatePosition);
      observer?.disconnect();
    };
  }, [isOpen]);

  return position;
}

const newClientMessageId = () => globalThis.crypto?.randomUUID?.()
  || `msg-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;

function Identity({ person, presence, compact = false, showPresence = true, subtitle = "" }) {
  const resolvedPresence = presence || person.presence;
  const { user } = useAuth();
  const online = user?.activity_status !== false && resolvedPresence?.active_now;
  const atSeenSubtitle = subtitle.startsWith("● At seen");
  const replyLabel = atSeenSubtitle ? subtitle.replace("● At seen", "").replace(/^\s*·\s*/, "") : "";
  return <>
    <span className="message-identity-avatar relative shrink-0">
      <FanAvatar name={person.displayName} size={compact ? "h-10 w-10" : "h-12 w-12"} src={person.avatarUrl} />
      {showPresence && online ? <span aria-label={__msg("presence.activeNow")} className="message-identity-presence absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-atseen-bg-2 bg-atseen-success" /> : null}
    </span>
    <span className="min-w-0 flex-1">
      <span className="message-identity-name flex items-center gap-1 truncate text-sm font-bold">{person.username ? <b className="message-username"><bdi dir="ltr"><i className="identity-at">@</i>{person.username}</bdi></b> : person.displayName}{person.isVerified ? <VerifiedBadge /> : null}</span>
      {atSeenSubtitle ? <span className="mt-0.5 flex min-w-0 items-center gap-1.5"><span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-atseen-blue/25 bg-atseen-blue/[0.07] px-2 py-0.5 text-[9px] font-bold text-atseen-blue"><span className="h-1.5 w-1.5 rounded-full bg-atseen-blue" />{__msg("constants.atSeen")}</span>{replyLabel ? <span className="message-identity-preview truncate text-[10px] text-atseen-muted">{replyLabel}</span> : null}</span> : <span className={`message-identity-preview block truncate text-[11px] ${online && !subtitle ? "text-atseen-success" : "text-atseen-muted"}`}>{subtitle || (online && person.role !== "creator" && !person.isCreator ? __msg("presence.activeNow") : "")}</span>}
    </span>
  </>;
}

function StoryReplyPreview({ forceExpired = false, mine, onOpen, reply }) {
  const expired = forceExpired || Boolean(reply.expiresAt && new Date(reply.expiresAt).getTime() <= Date.now());
  return <button className={`mb-2 block w-full overflow-hidden rounded-xl border text-left ${mine ? "border-atseen-bg/15 bg-atseen-bg/10" : "border-white/10 bg-black/20"}`} onClick={() => onOpen(reply, expired)} type="button"><div className="flex items-center gap-2 p-2">{expired ? <span className={`grid h-12 w-10 shrink-0 place-items-center rounded-lg text-lg ${mine ? "bg-atseen-bg/10" : "bg-white/5"}`}>⌛</span> : <img alt={__msg("fan.storyRepliedTo")} className="h-12 w-10 shrink-0 rounded-lg object-cover" src={resolveMediaUrl(reply.imageUrl)} />}<div className="min-w-0"><p className={`text-[10px] font-bold uppercase tracking-wide ${mine ? "text-atseen-bg/65" : "text-atseen-blue"}`}>{expired ? "Story unavailable" : reply.questionPrompt ? "Answered your question" : mine ? "You replied to their story" : "Replied to your story"}</p><p className={`truncate text-xs ${mine ? "text-atseen-bg/75" : "text-atseen-muted"}`}>{expired ? "This story has expired" : reply.questionPrompt || reply.caption || "Tap to view story"}</p></div></div></button>;
}

function PostMessagePreview({ mine, postId, sharedUrl }) {
  const postQuery = useQuery({
    queryKey: ["message-post-preview", postId],
    queryFn: () => postService.getPost(postId),
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
  const post = postQuery.data;
  if (postQuery.isLoading) return <div className={`w-[min(14rem,68vw)] max-w-full animate-pulse overflow-hidden rounded-xl border ${mine ? "border-atseen-bg/20 bg-atseen-bg/10" : "border-atseen-line bg-black/20"}`}><div className="h-28 bg-white/10" /><div className="space-y-2 p-3"><div className="h-3 w-28 max-w-full rounded bg-white/10" /><div className="h-3 w-44 max-w-full rounded bg-white/10" /></div></div>;
  if (!post) return <a className={`block w-[min(13rem,68vw)] max-w-full overflow-hidden rounded-xl border text-left ${mine ? "border-atseen-bg/20 bg-atseen-bg/10" : "border-atseen-line bg-black/20"}`} href={sharedUrl} rel="noreferrer" target="_blank"><span className="block px-3 py-3"><span className={`block text-[10px] font-black uppercase tracking-wider ${mine ? "text-atseen-bg/60" : "text-atseen-blue"}`}>{__msg("fan.sharedPost")}</span><span className="mt-1 block text-sm font-bold">{__msg("fan.openThisPost")}</span><span className={`mt-1 block truncate text-[10px] ${mine ? "text-atseen-bg/55" : "text-atseen-muted"}`}>{sharedUrl}</span></span></a>;
  const previewMedia = post.media?.find((item) => item.type === "image") || post.media?.[0];
  const authorName = post.author?.name || post.author?.displayName || __msg("fan.onlymeCreator");
  const authorAvatar = post.author?.avatar || post.author?.avatarUrl || "";
  return <a className={`block w-[min(18rem,72vw)] overflow-hidden rounded-xl border text-left transition hover:brightness-110 ${mine ? "border-atseen-bg/20 bg-atseen-bg/10" : "border-atseen-line bg-black/20"}`} href={sharedUrl} rel="noreferrer" target="_blank">
    {previewMedia?.url ? previewMedia.type === "video" ? <div className="grid h-32 place-items-center bg-black/40 text-xs font-bold">{__msg("fan.videoPost")}</div> : <img alt={__msg("fan.sharedPostPreview")} className="h-32 w-full object-cover" loading="lazy" src={resolveMediaUrl(previewMedia.url)} /> : null}
    <span className="block p-3">
      <span className="flex items-center gap-2"><FanAvatar name={authorName} size="h-7 w-7" src={authorAvatar} /><span className="min-w-0"><span className="block truncate text-xs font-black">{authorName}</span>{post.author?.username ? <span className={`block truncate text-[9px] ${mine ? "text-atseen-bg/55" : "text-atseen-muted"}`}><bdi dir="ltr">@{post.author.username}</bdi></span> : null}</span></span>
      {post.text ? <span className="mt-2 block line-clamp-3 whitespace-pre-wrap text-xs leading-5">{post.text}</span> : <span className={`mt-2 block text-xs ${mine ? "text-atseen-bg/60" : "text-atseen-muted"}`}>{__msg("fan.sharedAnOnlymePost")}</span>}
      <span className={`mt-2 block text-[10px] font-bold ${mine ? "text-atseen-bg/65" : "text-atseen-blue"}`}>{__msg("fan.openPost")}</span>
    </span>
  </a>;
}

function MessageText({ body, mine }) {
  const value = String(body || "");
  const classifiedUrl = classifySharedUrl(value);
  const sharedUrl = /^https?:\/\/\S+\/(?:posts|profile|worlds?|publications?)\/[^\s]+$/i.test(value) ? value : null;
  if (!sharedUrl && !classifiedUrl) return <p className="whitespace-pre-wrap break-words">{value}</p>;
  if (!sharedUrl && classifiedUrl) {
    const copy = classifiedUrl.kind === "gift"
      ? ["GIFT LINK", "Send a gift", "Open this creator's gift page"]
      : classifiedUrl.kind === "profile"
        ? ["PROFILE", "Creator profile", "Open profile"]
        : ["LINK", classifiedUrl.host, "Open link"];
    return <a className={`block w-[min(15rem,72vw)] max-w-full overflow-hidden rounded-2xl border text-left transition hover:brightness-110 ${mine ? "border-atseen-bg/20 bg-atseen-bg/10" : "border-atseen-line bg-black/20"}`} href={classifiedUrl.href} rel="noreferrer" target="_blank"><span className="block p-3"><span className={`block text-[9px] font-black tracking-[0.14em] ${mine ? "text-atseen-bg/60" : classifiedUrl.kind === "gift" ? "text-atseen-warning" : "text-atseen-blue"}`}>{copy[0]}</span><span className="mt-1 block text-sm font-black">{copy[1]}</span><span className={`mt-1 block truncate text-[10px] ${mine ? "text-atseen-bg/60" : "text-atseen-muted"}`}>{classifiedUrl.host}</span><span className={`mt-2 block text-[10px] font-bold ${mine ? "text-atseen-bg/75" : "text-atseen-blue"}`}>{copy[2]} ↗</span></span></a>;
  }
  const postId = sharedUrl.match(/\/posts\/([^/?#]+)/i)?.[1];
  if (postId) return <PostMessagePreview mine={mine} postId={decodeURIComponent(postId)} sharedUrl={sharedUrl} />;
  const profileShare = /\/profile\//i.test(sharedUrl);
  const worldShare = /\/(?:worlds?|publications?)\//i.test(sharedUrl);
  const sharedKind = profileShare ? "profile" : worldShare ? "world" : "note";
  return <a className={`block w-[min(13rem,68vw)] max-w-full overflow-hidden rounded-xl border text-left ${mine ? "border-atseen-bg/20 bg-atseen-bg/10" : "border-atseen-line bg-black/20"}`} href={sharedUrl} rel="noreferrer" target="_blank"><span className="block px-3 py-3"><span className={`block text-[10px] font-black uppercase tracking-wider ${mine ? "text-atseen-bg/60" : "text-atseen-blue"}`}>{__msg("fan.forwarded")} {sharedKind}</span><span className="mt-1 block text-sm font-bold">{__msg("fan.openThis")} {sharedKind}</span><span className={`mt-1 block truncate text-[10px] ${mine ? "text-atseen-bg/55" : "text-atseen-muted"}`}>{sharedUrl}</span></span></a>;
}

function GroupImageCropper({ source, onCancel, onSave, saving }) {
  const [zoom, setZoom] = useState(1);
  const [x, setX] = useState(0);
  const [y, setY] = useState(0);
  const save = async () => {
    const image = new Image();
    image.src = source.url;
    await image.decode();
    const size = 512;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    const scale = Math.max(size / image.naturalWidth, size / image.naturalHeight) * zoom;
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    const offsetX = (x / 100) * Math.max(0, width - size) / 2;
    const offsetY = (y / 100) * Math.max(0, height - size) / 2;
    context.drawImage(image, (size - width) / 2 + offsetX, (size - height) / 2 + offsetY, width, height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (blob) onSave(new File([blob], "group-avatar.jpg", { type: "image/jpeg" }));
  };
  return <div className="absolute inset-0 z-[80] flex items-end bg-black/80">
    <section aria-modal="true" className="w-full rounded-t-[24px] border border-b-0 border-atseen-line bg-[#1b212c] p-5 shadow-2xl" role="dialog">
      <div className="mx-auto mb-5 h-1 w-8 rounded-full bg-white/35" />
      <div className="flex items-center justify-between"><div><h2 className="text-base font-black">{__msg("fan.positionGroupPhoto")}</h2><p className="mt-1 text-[11px] text-atseen-muted">{__msg("fan.zoomAndMoveTheImageInsideTheCircle")}</p></div><button className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/5" onClick={onCancel} type="button"><FiX /></button></div>
      <div className="relative mx-auto mt-5 aspect-square w-[min(72vw,290px)] overflow-hidden rounded-full bg-black ring-4 ring-white/10">
        <img alt={__msg("fan.groupCropPreview")} className="h-full w-full select-none object-cover" draggable="false" src={source.url} style={{ objectPosition: `${50 - x / 2}% ${50 - y / 2}%`, transform: `scale(${zoom})` }} />
        <div className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-white/40" />
      </div>
      <div className="mx-auto mt-5 max-w-sm space-y-3">
        <label className="flex items-center gap-3 text-[11px] font-bold text-atseen-muted"><span className="w-12">{__msg("profile.zoom")}</span><input className="w-full accent-[#9CCBFF]" max="2.5" min="1" onChange={(event) => setZoom(Number(event.target.value))} step="0.01" type="range" value={zoom} /></label>
        <label className="flex items-center gap-3 text-[11px] font-bold text-atseen-muted"><span className="w-12">{__msg("fan.leftRight")}</span><input className="w-full accent-[#9CCBFF]" max="100" min="-100" onChange={(event) => setX(Number(event.target.value))} type="range" value={x} /></label>
        <label className="flex items-center gap-3 text-[11px] font-bold text-atseen-muted"><span className="w-12">{__msg("fan.upDown")}</span><input className="w-full accent-[#9CCBFF]" max="100" min="-100" onChange={(event) => setY(Number(event.target.value))} type="range" value={y} /></label>
      </div>
      <div className="mt-6 flex gap-2"><button className="flex-1 rounded-xl border border-atseen-line py-3 text-sm font-bold" disabled={saving} onClick={onCancel} type="button">{__msg("admin.cancel")}</button><button className="flex-1 rounded-xl bg-atseen-blue py-3 text-sm font-black text-atseen-bg disabled:opacity-50" disabled={saving} onClick={save} type="button">{saving ? "Uploading…" : "Use photo"}</button></div>
    </section>
  </div>;
}

function sharedContentLabel(type = "") {
  if (type === "feed_post") return "POST";
  if (type === "seen") return "SEEN";
  if (type === "world") return "WORLD";
  if (type === "experience") return "EXPERIENCE";
  if (type === "profile") return "PROFILE";
  if (type === "story") return "STORY";
  return "CONTENT";
}

function sharedContentBodyLabel(type = "") {
  if (type === "feed_post") return "post";
  if (type === "seen") return "Seen";
  if (type === "world") return "World";
  if (type === "experience") return "experience";
  if (type === "profile") return "profile";
  if (type === "story") return "story";
  return "content";
}

function defaultSharedBody(message) {
  if (!message?.sharedContent) return "";
  return `Shared a ${sharedContentBodyLabel(message.sharedContent.contentType)}`;
}

function questionReplyStoryContent(message) {
  const answer = String(message?.body || "").trim();
  const prompt = String(message?.storyReply?.questionPrompt || "").trim();
  if (!answer || !prompt) return null;
  return {
    caption: answer,
    sharedCard: {
      eyebrow: "Answered your question",
      imageUrl: resolveMediaUrl(message.storyReply.imageUrl || ""),
      kind: "question_reply",
      subtitle: prompt,
      title: answer,
      x: 50,
      y: 43,
    },
  };
}

function SharedContentMessageCard({ content, mine, onOpen }) {
  if (!content) return null;
  const author = content.author || {};
  const image = resolveMediaUrl(content.imageUrl || author.avatarUrl);
  return (
    <button
      className={`mb-2 block w-full max-w-[236px] overflow-hidden rounded-2xl border text-left transition hover:brightness-110 ${mine ? "border-atseen-bg/20 bg-atseen-bg/10" : "border-white/10 bg-black/20"}`}
      onClick={() => onOpen(content)}
      type="button"
    >
      {image ? <img alt={`${sharedContentLabel(content.contentType)} preview`} className="aspect-[5/3] w-full object-cover" loading="lazy" src={image} /> : null}
      <div className="p-2.5">
        <p className={`text-[9px] font-black tracking-[0.14em] ${mine ? "text-atseen-bg/65" : "text-atseen-blue"}`}>{sharedContentLabel(content.contentType)}</p>
        <div className="mt-1.5 flex items-center gap-2">
          <FanAvatar name={author.name || content.title || "@seen"} size="h-6 w-6" src={author.avatarUrl} />
          <span className="min-w-0 flex-1">
            <b className="block truncate text-xs">{author.name || content.title || "Shared content"}</b>
            {author.username ? <small className={`block truncate text-[10px] ${mine ? "text-atseen-bg/60" : "text-atseen-muted"}`}><bdi dir="ltr">@{author.username}</bdi></small> : null}
          </span>
          <FiExternalLink className="shrink-0 opacity-55" />
        </div>
        <p className={`mt-2 line-clamp-2 text-xs leading-5 ${mine ? "text-atseen-bg/75" : "text-atseen-text/85"}`}>{content.previewText || content.title || "Open shared content"}</p>
      </div>
    </button>
  );
}

export default function MessagesPage() {
  const { user } = useAuth();
  const chatLanguage = user?.preferredLanguage || user?.language || navigator.language || "en";
  const unreadActivityCount = useUnreadActivityCount(Boolean(user));
  const creatorMode = hasCreatorAccess(user);
  const { startCall } = useCalls();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const returnToRef = useRef(searchParams.get("returnTo") || "");
  const queryClient = useQueryClient();
  const myId = String(user?.id || user?._id || "");
  const [selected, setSelected] = useState(() => {
    const userId = searchParams.get("with");
    const groupId = searchParams.get("group");
    const directAccessWindowId = searchParams.get("window");
    return groupId ? { id: groupId, type: "group" } : userId ? { id: userId, type: "direct", ...(directAccessWindowId ? { directAccessWindowId } : {}) } : null;
  });
  const [draft, setDraft] = useState("");
  const [pendingShare, setPendingShare] = useState(() => searchParams.get("share") || "");
  const [giftOpen, setGiftOpen] = useState(false);
  const [giftTipVisible, setGiftTipVisible] = useState(false);
  const giftBusy = false;
  const [disappearingOpen, setDisappearingOpen] = useState(false);
  const [disappearAfterSeconds, setDisappearAfterSeconds] = useState(null);
  const [disappearingViewer, setDisappearingViewer] = useState(null);
  const [disappearingViewerBusy, setDisappearingViewerBusy] = useState(false);
  const [reactionFor, setReactionFor] = useState(null);
  const [reactionPickerFor, setReactionPickerFor] = useState(null);
  const [reactionDetails, setReactionDetails] = useState(null);
  const [replyTo, setReplyTo] = useState(null);
  const [sending, setSending] = useState(false);
  const [attachmentProgress, setAttachmentProgress] = useState(0);
  const [attachmentCrop, setAttachmentCrop] = useState(null);
  const [error, setError] = useState("");
  const [newChat, setNewChat] = useState(false);
  const [sharePickerOpen, setSharePickerOpen] = useState(false);
  const [newDirectChat, setNewDirectChat] = useState(false);
  const [newGroup, setNewGroup] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [inboxRowMenu, setInboxRowMenu] = useState(null);
  const [inboxDeleteConfirm, setInboxDeleteConfirm] = useState(null);
  const [groupName, setGroupName] = useState("");
  const [groupMembers, setGroupMembers] = useState([]);
  const [newGroupAvatar, setNewGroupAvatar] = useState(null);
  const [groupInfoOpen, setGroupInfoOpen] = useState(false);
  const [groupInfoName, setGroupInfoName] = useState("");
  const [groupMemberPickerOpen, setGroupMemberPickerOpen] = useState(false);
  const [groupPhotoMenuOpen, setGroupPhotoMenuOpen] = useState(false);
  const [groupImageViewerOpen, setGroupImageViewerOpen] = useState(false);
  const [groupCropSource, setGroupCropSource] = useState(null);
  const [groupPermissionsOpen, setGroupPermissionsOpen] = useState(false);
  const [forwardingMessage, setForwardingMessage] = useState(null);
  const [forwardSelection, setForwardSelection] = useState(() => new Set());
  const [groupMessageInfo, setGroupMessageInfo] = useState(null);
  const [inboxTab, setInboxTab] = useState(() => searchParams.get("tab") === "direct" ? "direct" : "all");
  const [directAccessNow, setDirectAccessNow] = useState(Date.now);
  const [inboxFilter, setInboxFilter] = useState(() => (
    INBOX_FILTERS.some((item) => item.id === searchParams.get("filter")) ? searchParams.get("filter") : "all"
  ));
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const filterSheetPosition = useMessageSheetPosition(filterSheetOpen);
  const [requestBusy, setRequestBusy] = useState(false);
  const [storyViewer, setStoryViewer] = useState(null);
  const [storyShareContent, setStoryShareContent] = useState(null);
  const [expiredStoryIds, setExpiredStoryIds] = useState(() => new Set());
  const [search, setSearch] = useState("");
  const [inboxSearch, setInboxSearch] = useState("");
  const [inboxScrolled, setInboxScrolled] = useState(true);
  const inboxScrollInteractionRef = useRef(false);
  const inboxLastScrollTopRef = useRef(0);
  const inboxScrollLockUntilRef = useRef(0);
  const inboxPointerYRef = useRef(null);
  const [presence, setPresence] = useState({});
  const [appVisible, setAppVisible] = useState(document.visibilityState !== "hidden");
  useEffect(() => { const update = () => setAppVisible(document.visibilityState !== "hidden"); document.addEventListener("visibilitychange", update); return () => document.removeEventListener("visibilitychange", update); }, []);
  const [socketConnected, setSocketConnected] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [chatMenuOpen, setChatMenuOpen] = useState(false);
  const messagesPageRef = useRef(null);
  const [attachmentSheetOpen, setAttachmentSheetOpen] = useState(false);
  const [replayGift, setReplayGift] = useState(null);
  const replayGiftPosition = useMessageSheetPosition(Boolean(replayGift));
  const [chatInfoOpen, setChatInfoOpen] = useState(false);
  const [chatInfoTab, setChatInfoTab] = useState("media");
  const [chatInfoMenuOpen, setChatInfoMenuOpen] = useState(false);
  const [chatInfoPreview, setChatInfoPreview] = useState(null);
  const [messageMenu, setMessageMenu] = useState(null);
  const [, setMessageMenuPosition] = useState(null);
  const [deleteDialog, setDeleteDialog] = useState(null);
  const [bulkDeleteDialog, setBulkDeleteDialog] = useState(null);
  const [reportTarget, setRawReportTarget] = useState(null);
  const [conversationReportOpen, setConversationReportOpen] = useState(false);
  const [reportError, setReportError] = useState("");
  const setReportTarget = (target) => {
    setReportError("");
    if (target?.type === "conversation") {
      setRawReportTarget(null);
      setConversationReportOpen(true);
      return;
    }
    setRawReportTarget(target);
  };
  const [reportSubmitted, setReportSubmitted] = useState(false);
  const [chatConfirm, setChatConfirm] = useState(null);
  const [reportReason, setReportReason] = useState("SPAM");
  const [reportDetails, setReportDetails] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [callScheduleDrafts, setCallScheduleDrafts] = useState({});
  const [schedulingCallId, setSchedulingCallId] = useState("");
  const [directAccessBusy, setDirectAccessBusy] = useState(false);
  const [directAccessSettings, setDirectAccessSettings] = useState({ enabled: false, priceStars: 100, callEnabled: false, callPriceStars: 500, callDurationMinutes: 5, callAutoDeclineAway: false, callsAvailable: true, callsUnavailableReason: "" });
  const [directAccessSetupOpen, setDirectAccessSetupOpen] = useState(false);
  const [directAccessOffer, setDirectAccessOfferState] = useState(() => location.state?.directAccessOffer || null);
  const setDirectAccessOffer = (nextOffer) => {
    setDirectAccessOfferState(nextOffer);
    if (nextOffer !== null) return;
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.delete("directAccess");
      next.delete("autoIncluded");
      return next;
    }, { replace: true, state: null });
  };
  const [creatorAskMode, setCreatorAskMode] = useState(false);
  const [directAccessNotice, setDirectAccessNotice] = useState("");
  const [directAccessChipPulse, setDirectAccessChipPulse] = useState(false);
  const directAccessChipRef = useRef(null);
  const [clock, setClock] = useState(Date.now());
  const directAccessAutoOpenedRef = useRef(Boolean(location.state?.directAccessOffer));
  const directAccessSettlementRef = useRef(null);
  const bottomRef = useRef(null);
  const threadRef = useRef(null);
  const initialScrollRef = useRef(true);
  const mediaScrollFrameRef = useRef(null);
  const reactionHoldRef = useRef(null);
  const lastMessageTapRef = useRef(null);
  const inboxHoldRef = useRef(null);
  const suppressInboxOpenRef = useRef(false);

  useEffect(() => {
    if (!replayGift) return undefined;
    const timer = window.setTimeout(() => setReplayGift(null), 4200);
    return () => window.clearTimeout(timer);
  }, [replayGift]);

  useEffect(() => {
    if (searchParams.get("gift") !== "1" || !selected?.id || selected.type === "group") return;
    setGiftOpen(true);
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.delete("gift");
      return next;
    }, { replace: true });
  }, [searchParams, selected?.id, selected?.type, setSearchParams]);
  useEffect(() => {
    initialScrollRef.current = true;
    setAttachmentSheetOpen(false);
    setChatInfoOpen(false);
    setChatInfoMenuOpen(false);
    setChatMenuOpen(false);
    setChatInfoPreview(null);
    setGiftTipVisible(false);
    if (!selected?.id || selected.type === "group") return;
    try {
      if (window.localStorage.getItem(CHAT_GIFT_TIP_KEY) !== "1") setGiftTipVisible(true);
    } catch {
      setGiftTipVisible(true);
    }
  }, [selected?.id, selected?.type]);
  const groupAvatarInputRef = useRef(null);
  const newGroupAvatarInputRef = useRef(null);
  const attachmentInputRef = useRef(null);
  useEffect(() => {
    if (!inboxRowMenu && !chatMenuOpen && !messageMenu && !reactionFor) return undefined;
    const dismissPopovers = (event) => {
      if (event.target.closest?.("[data-chat-popover], .message-context-stack")) return;
      setInboxRowMenu(null);
      setChatMenuOpen(false);
      setMessageMenu(null);
      setReactionFor(null);
    };
    const dismissOnEscape = (event) => {
      if (event.key !== "Escape") return;
      setInboxRowMenu(null);
      setChatMenuOpen(false);
      setMessageMenu(null);
      setReactionFor(null);
    };
    // Capture phase also sees taps handled or stopped by the surrounding app shell.
    document.addEventListener("pointerdown", dismissPopovers, true);
    document.addEventListener("keydown", dismissOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissPopovers, true);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [chatMenuOpen, inboxRowMenu, messageMenu, reactionFor]);
  useEffect(() => {
    if (!filterSheetOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setFilterSheetOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [filterSheetOpen]);
  const conversationsQuery = useQuery({
    queryKey: ["messages", "conversations"],
    queryFn: () => messageService.getConversations().then((r) => r.data.data.conversations),
    refetchInterval: socketConnected ? false : 10000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    staleTime: 5000,
  });
  const messagesQuery = useQuery({
    queryKey: selected?.type === "group" ? ["messages", "group", selected?.id] : ["messages", selected?.id],
    queryFn: async () => {
      if (selected.type === "group") return messageService.getGroupMessages(selected.id).then((response) => response.data.data);
      const fresh = await messageService.getMessages(selected.id, { directAccessWindowId: selected.directAccessWindowId || null }).then((response) => response.data.data);
      const current = queryClient.getQueryData(["messages", selected.id]);
      const currentWindowId = current?.directAccessWindow?.id || null;
      if (currentWindowId !== (selected.directAccessWindowId || null)) return fresh;
      if (!current?.messages?.length) return fresh;
      const messageKey = (message) => message.clientMessageId
        ? `client:${message.clientMessageId}`
        : `server:${message.id}`;
      const reconciled = new Map(current.messages.map((message) => [messageKey(message), message]));
      fresh.messages.forEach((message) => reconciled.set(messageKey(message), message));
      return {
        ...fresh,
        messages: [...reconciled.values()].sort((left, right) => (
          new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime()
        )),
        pageInfo: current.pageInfo?.nextCursor ? current.pageInfo : fresh.pageInfo,
      };
    },
    enabled: Boolean(selected?.id) && appVisible,
    refetchOnWindowFocus: "always",
    staleTime: 10000,
  });
  const callHistoryQuery = useQuery({
    queryKey: ["calls", "history", selected?.id],
    queryFn: () => callService.getHistory().then((response) => response.data.data.calls),
    enabled: Boolean(selected?.id) && selected?.type !== "group",
    refetchInterval: 3000,
    refetchIntervalInBackground: false,
  });
  const conversationCalls = useMemo(() => (callHistoryQuery.data || []).filter((item) => (
    item.paid && [item.caller?.id, item.recipient?.id].includes(String(selected?.id))
  )).sort((left, right) => new Date(left.createdAt) - new Date(right.createdAt)), [callHistoryQuery.data, selected?.id]);
  useEffect(() => {
    if (selected?.id) messagesQuery.refetch();
  }, [selected?.directAccessWindowId]);
  const peopleQuery = useQuery({ queryKey: ["messages", "people", search], queryFn: () => messageService.searchPeople(search).then((r) => r.data.data.people), enabled: newChat || newDirectChat || sharePickerOpen || newGroup || groupInfoOpen || Boolean(forwardingMessage) });
  const groupsQuery = useQuery({
    queryKey: ["messages", "groups"],
    queryFn: () => messageService.getGroups().then((response) => response.data.data.groups),
    refetchInterval: 5000,
  });
  const directWindowsQuery = useQuery({
    queryKey: ["messages", "direct-access"],
    queryFn: () => messageService.getDirectAccessWindows().then((response) => response.data.data.windows),
    enabled: ["all", "direct"].includes(inboxTab) || creatorMode,
    refetchInterval: ["all", "direct"].includes(inboxTab) ? 10000 : false,
  });
  useEffect(() => {
    if (!(inboxTab === "direct" || creatorMode)) return undefined;
    setDirectAccessNow(Date.now());
    const timer = window.setInterval(() => setDirectAccessNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, [creatorMode, inboxTab]);
  const creatorDirectAccessQuery = useQuery({
    queryKey: ["messages", "direct-access-settings"],
    queryFn: () => messageService.getDirectAccessOffer(myId).then((response) => response.data.data),
    enabled: inboxTab === "direct" && creatorMode && Boolean(myId),
  });
  const selectedDirectAccessOfferQuery = useQuery({
    queryKey: ["messages", "direct-access-offer", selected?.id],
    queryFn: () => messageService.getDirectAccessOffer(selected.id).then((response) => response.data.data),
    enabled: selected?.type !== "group" && Boolean(selected?.id),
    retry: false,
    staleTime: 30000,
  });
  useEffect(() => {
    if (creatorDirectAccessQuery.data) setDirectAccessSettings({
      enabled: Boolean(creatorDirectAccessQuery.data.configuredEnabled ?? creatorDirectAccessQuery.data.enabled),
      priceStars: creatorDirectAccessQuery.data.priceStars,
      callEnabled: Boolean(creatorDirectAccessQuery.data.configuredCallEnabled ?? creatorDirectAccessQuery.data.callEnabled),
      callPriceStars: Number(creatorDirectAccessQuery.data.callPriceStars || 500),
      callDurationMinutes: Number(creatorDirectAccessQuery.data.callDurationMinutes || 5),
      callAutoDeclineAway: Boolean(creatorDirectAccessQuery.data.callAutoDeclineAway),
      callsAvailable: creatorDirectAccessQuery.data.callsAvailable !== false,
      callsUnavailableReason: creatorDirectAccessQuery.data.callsUnavailableReason || "",
    });
  }, [creatorDirectAccessQuery.data]);
  const conversations = useMemo(() => conversationsQuery.data || [], [conversationsQuery.data]);
  const directConversations = useMemo(() => {
    const byPerson = new Map();
    (directWindowsQuery.data || []).forEach((windowItem) => {
      const viewingAsCreator = String(windowItem.creatorId) === myId;
      const other = directWindowParticipant(windowItem, myId);
      if (!other?.id) return;
      const key = `${viewingAsCreator ? "received" : "purchased"}:${other.id}`;
      const current = byPerson.get(key);
      const isUnanswered = viewingAsCreator && directAccessIsActionable(windowItem, directAccessNow);
      const currentIsUnanswered = current
        && String(current.creatorId) === myId
        && directAccessIsActionable(current, directAccessNow);
      const isNewer = !current || new Date(windowItem.createdAt) > new Date(current.createdAt);
      if (!current || (isUnanswered && !currentIsUnanswered) || (isUnanswered === currentIsUnanswered && isNewer)) {
        byPerson.set(key, windowItem);
      }
    });
    return [...byPerson.values()]
      .sort((left, right) => new Date(right.updatedAt || right.createdAt) - new Date(left.updatedAt || left.createdAt));
  }, [directAccessNow, directWindowsQuery.data, myId]);
  const reopenedCreatorQuestionIds = useMemo(() => new Set(
    (directWindowsQuery.data || [])
      .filter((windowItem) => windowItem.source === "CREATOR_REOPEN" && windowItem.creatorQuestionMessageId)
      .map((windowItem) => String(windowItem.creatorQuestionMessageId)),
  ), [directWindowsQuery.data]);
  const archiveInboxRow = async (conversation) => {
    setInboxRowMenu(null);
    setRequestBusy(true);
    setError("");
    const snapshot = patchInboxCache(conversation, { archived: !conversation.archived });
    try {
      if (conversation.type === "group") await messageService.archiveGroup(conversation.id, !conversation.archived);
      else await messageService.archiveConversation(conversation.id, !conversation.archived);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["messages", "conversations"] }),
        queryClient.invalidateQueries({ queryKey: ["messages", "groups"] }),
      ]);
    } catch (requestError) {
      restoreInboxCache(snapshot);
      setError(requestError.response?.data?.message || "Could not archive this chat.");
    } finally { setRequestBusy(false); }
  };
  const refreshInbox = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ["messages", "conversations"] }),
    queryClient.invalidateQueries({ queryKey: ["messages", "groups"] }),
  ]);
  const patchInboxCache = (conversation, patch, remove = false) => {
    const key = conversation.type === "group" ? ["messages", "groups"] : ["messages", "conversations"];
    const previous = queryClient.getQueryData(key);
    queryClient.setQueryData(key, (current = []) => remove
      ? current.filter((item) => item.id !== conversation.id)
      : current.map((item) => item.id === conversation.id ? { ...item, ...patch } : item));
    return { key, previous };
  };
  const restoreInboxCache = ({ key, previous }) => queryClient.setQueryData(key, previous);
  const updateInboxRowState = async (conversation, state) => {
    setInboxRowMenu(null);
    setRequestBusy(true);
    setError("");
    const patch = {};
    if (typeof state.pinned === "boolean") patch.pinned = state.pinned;
    if (typeof state.manualUnread === "boolean") {
      patch.manualUnread = state.manualUnread;
      patch.unreadCount = state.manualUnread ? Math.max(1, Number(conversation.unreadCount) || 0) : 0;
    }
    const snapshot = patchInboxCache(conversation, patch);
    try {
      if (conversation.type === "group") await messageService.updateGroupState(conversation.id, state);
      else await messageService.updateConversationState(conversation.id, state);
      await refreshInbox();
    } catch (requestError) {
      restoreInboxCache(snapshot);
      setError(requestError.response?.data?.message || "Could not update this chat.");
    } finally { setRequestBusy(false); }
  };
  const muteInboxRow = async (conversation) => {
    setInboxRowMenu(null);
    setRequestBusy(true);
    setError("");
    const snapshot = patchInboxCache(conversation, { muted: !conversation.muted });
    try {
      if (conversation.type === "group") await messageService.muteGroup(conversation.id, !conversation.muted);
      else await messageService.muteConversation(conversation.id, !conversation.muted);
      await refreshInbox();
    } catch (requestError) {
      restoreInboxCache(snapshot);
      setError(requestError.response?.data?.message || "Could not update notification settings.");
    } finally { setRequestBusy(false); }
  };
  const removeInboxRow = async (conversation, confirmed = false) => {
    if (!confirmed) {
      setInboxRowMenu(null);
      setInboxDeleteConfirm(conversation);
      return;
    }
    setInboxDeleteConfirm(null);
    setInboxRowMenu(null);
    setRequestBusy(true);
    setError("");
    const snapshot = patchInboxCache(conversation, {}, true);
    try {
      if (conversation.type === "group") await messageService.leaveGroup(conversation.id);
      else await messageService.deleteConversation(conversation.id);
      await refreshInbox();
    } catch (requestError) {
      restoreInboxCache(snapshot);
      setError(requestError.response?.data?.message || "Could not remove this chat.");
    } finally { setRequestBusy(false); }
  };
  const directWindowSections = useMemo(() => {
    const windows = directConversations;
    if (!creatorMode) return [{ label: "MY DIRECT ACCESS", items: windows }];
    const purchased = windows.filter((item) => String(item.fanId) === myId);
    const received = windows.filter((item) => String(item.creatorId) === myId);
    return [
      { label: "INCOMING · PAID", items: received.filter((item) => directAccessIsActionable(item, directAccessNow)) },
      { label: "ANSWERED", items: received.filter((item) => ["CAPTURED", "INCLUDED"].includes(item.settlementStatus) && Boolean(item.firstCreatorReplyAt)) },
      { label: "EXPIRED", items: received.filter((item) => !item.firstCreatorReplyAt && directAccessIsExpired(item, directAccessNow)) },
      { label: "MY DIRECT ACCESS", items: purchased },
    ];
  }, [creatorMode, directAccessNow, directConversations, myId]);
  const participant = selected?.type === "group"
    ? { ...(messagesQuery.data?.group || selected), displayName: messagesQuery.data?.group?.name || selected?.name || "Group", avatarUrl: messagesQuery.data?.group?.avatarUrl || selected?.avatarUrl, members: (messagesQuery.data?.group?.members || selected?.members || []).map((member) => ({ ...member, presence: presence[member.id] })) }
    : messagesQuery.data?.participant || selected?.participant || selected;
  const canCallParticipant = selected?.type !== "group"
    && Boolean(participant)
    && !(user?.role === "fan" && participant.role === "creator" && !participant.callEnabled);
  const groupPresenceIds = useMemo(() => (
    selected?.type === "group"
      ? (messagesQuery.data?.group?.members || selected?.members || []).map((member) => member.id)
      : []
  ), [messagesQuery.data?.group?.members, selected?.members, selected?.type]);
  const messages = useMemo(() => (messagesQuery.data?.messages || []).map((message) => {
    const deleted = Boolean(message.deletedAt || message.deletedForEveryone);
    return {
      ...message,
      ...(user?.read_receipts === false ? { readAt: null, readBy: [] } : {}),
      // Deleted content must never render through its former media/disappearing state.
      disappearAfterSeconds: deleted || message.disappearAfterSeconds == null ? null : message.disappearAfterSeconds,
    };
  }), [messagesQuery.data?.messages, user?.read_receipts]);
  const conversationTimeline = useMemo(() => [
    ...messages.map((message, messageIndex) => ({ id: `message:${message.id}`, kind: "message", createdAt: message.createdAt, message, messageIndex })),
    ...conversationCalls.map((call) => ({ id: `call:${call.id}`, kind: "call", createdAt: call.createdAt, call })),
  ].sort((left, right) => new Date(left.createdAt || 0) - new Date(right.createdAt || 0)), [messages, conversationCalls]);
  const renderLegacyCallCards = false;
  const liveReplyMinutes = useMemo(() => {
    let awaitingSince = null;
    const samples = [];
    [...messages].sort((left, right) => new Date(left.createdAt) - new Date(right.createdAt)).forEach((message) => {
      if (message.deletedAt) return;
      if (message.senderId === myId) {
        if (awaitingSince === null) awaitingSince = new Date(message.createdAt).getTime();
        return;
      }
      if (message.senderId === String(selected?.id || "") && awaitingSince !== null) {
        const repliedAt = new Date(message.createdAt).getTime();
        if (Number.isFinite(repliedAt) && repliedAt >= awaitingSince) samples.push((repliedAt - awaitingSince) / 60000);
        awaitingSince = null;
      }
    });
    if (samples.length) return samples.slice(-20).reduce((total, value) => total + value, 0) / Math.min(samples.length, 20);
    const historicalHours = Number(participant?.typicalReplyHours);
    return Number.isFinite(historicalHours) && historicalHours > 0 ? historicalHours * 60 : null;
  }, [messages, myId, participant?.typicalReplyHours, selected?.id]);
  const liveReplyLabel = replyEstimateLabel(liveReplyMinutes);
  const selectedActiveNow = user?.activity_status !== false && presence[selected?.id]?.active_now;
  const chatInfoMedia = useMemo(() => messages.flatMap((message) => {
    if (message.deletedAt) return [];
    if (message.image?.url) return [{ id: message.id, type: "image", url: message.image.url }];
    if (message.video?.url) return [{ id: message.id, type: "video", url: message.video.url }];
    return [];
  }), [messages]);
  const chatInfoVoices = useMemo(() => messages.filter((message) => !message.deletedAt && message.audio?.url), [messages]);
  const chatInfoLinks = useMemo(() => messages.flatMap((message) => (
    String(message.body || "").match(/https?:\/\/[^\s]+/gi) || []
  ).map((url, index) => ({ id: `${message.id}:${index}`, url, message }))), [messages]);
  const chatInfoGifts = useMemo(() => messages.filter((message) => !message.deletedAt && message.gift), [messages]);
  const chatInfoGroups = useMemo(() => (groupsQuery.data || []).filter((group) => (
    (group.members || []).some((member) => String(member?.id || member) === String(selected?.id || ""))
  )), [groupsQuery.data, selected?.id]);
  useEffect(() => {
    if (!pendingShare) return;
    if (!selected?.id) {
      setSharePickerOpen(true);
      return;
    }
    setDraft(pendingShare);
    setPendingShare("");
    setSearchParams((current) => { const next = new URLSearchParams(current); next.delete("share"); return next; }, { replace: true });
  }, [pendingShare, selected?.id, setSearchParams]);
  const directAccessWindow = selected?.type === "group" ? null : messagesQuery.data?.directAccessWindow || null;
  const viewerIsDirectAccessFan = Boolean(directAccessWindow && String(directAccessWindow.fanId) === myId);
  const viewerIsDirectAccessCreator = Boolean(directAccessWindow && String(directAccessWindow.creatorId) === myId);
  const selectedConversationMuted = selected?.type === "group" ? Boolean(participant?.muted) : Boolean(messagesQuery.data?.muted ?? selected?.muted);
  useEffect(() => {
    const previous = directAccessSettlementRef.current;
    if (viewerIsDirectAccessCreator && previous === "HELD" && directAccessWindow?.settlementStatus === "CAPTURED") {
      const creatorShare = directAccessWindow.source === "CREATOR_REOPEN" ? 80 : 90;
      const earned = Math.floor((directAccessWindow.priceStars * creatorShare) / 100);
      setDirectAccessNotice(<><CoinAmount value={directAccessWindow.priceStars} /> captured · <CoinAmount value={earned} /> {__msg("social.earned")}</>);
      const timer = window.setTimeout(() => setDirectAccessNotice(""), 3500);
      directAccessSettlementRef.current = directAccessWindow.settlementStatus;
      return () => window.clearTimeout(timer);
    }
    directAccessSettlementRef.current = directAccessWindow?.settlementStatus || null;
    return undefined;
  }, [viewerIsDirectAccessCreator, directAccessWindow?.priceStars, directAccessWindow?.settlementStatus, directAccessWindow?.source]);
  const hasActiveDirectAccessWindow = Boolean(
    directAccessWindow
    && ["OPEN", "ANSWERED"].includes(directAccessWindow.status)
    && directAccessWindow.messagesRemaining > 0
    && new Date(directAccessWindow.expiresAt).getTime() > clock,
  );
  useEffect(() => {
    const hasDisappearingMessage = messages.some((message) => message.expiresAt && new Date(message.expiresAt).getTime() > Date.now());
    if ((!directAccessWindow?.expiresAt || !["OPEN", "ANSWERED"].includes(directAccessWindow.status)) && !hasDisappearingMessage) return undefined;
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [directAccessWindow?.expiresAt, directAccessWindow?.status, messages]);
  const directAccessRemaining = directAccessWindow?.expiresAt
    ? Math.max(0, new Date(directAccessWindow.expiresAt).getTime() - clock)
    : 0;
  const directAccessTimeLabel = `${Math.floor(directAccessRemaining / 3600000)}h ${Math.floor((directAccessRemaining % 3600000) / 60000)}m`;
  const directAccessHeaderHours = Math.max(1, Math.ceil(directAccessRemaining / 3600000));
  const directAccessMessageLimit = Number(directAccessWindow?.fanMessageLimit || 3);
  const directAccessMessagesUsed = Math.max(0, directAccessMessageLimit - Number(directAccessWindow?.messagesRemaining || 0));
  const directAccessStatusLabel = directAccessWindow?.firstCreatorReplyAt || directAccessWindow?.status === "ANSWERED" ? "Answered" : "Pending";
  const directAccessEffectivelyClosed = Boolean(
    directAccessWindow
    && (
      ["CLOSED", "EXPIRED"].includes(directAccessWindow.status)
      || directAccessWindow.messagesRemaining <= 0
      || directAccessRemaining <= 0
    )
  );
  const latestFreeFanAsk = [...messages].reverse().find((message) => message.messageKind === "FAN_FREE_ASK") || null;
  const latestFreeFanAskIndex = latestFreeFanAsk ? messages.findIndex((message) => message.id === latestFreeFanAsk.id) : -1;
  const pendingFreeFanAsk = latestFreeFanAsk && !messages.slice(latestFreeFanAskIndex + 1).some((message) => message.senderId === directAccessWindow?.creatorId && message.messageKind !== "FAN_FREE_ASK") ? latestFreeFanAsk : null;
  const latestCreatorAsk = [...messages].reverse().find((message) => message.messageKind === "CREATOR_ASK") || null;
  const hasPendingCreatorAsk = Boolean(latestCreatorAsk && !reopenedCreatorQuestionIds.has(String(latestCreatorAsk.id)));
  const awaitingFollowupCreatorReply = Boolean(directAccessWindow?.source === "FAN_FOLLOWUP" && directAccessWindow?.settlementStatus === "HELD" && !directAccessWindow?.firstCreatorReplyAt);
  const fanCanOpenNewWindow = Boolean(
    viewerIsDirectAccessFan
    && directAccessEffectivelyClosed
    && selectedDirectAccessOfferQuery.data?.enabled
  );
  const creatorCanReplyToFreeFanAsk = Boolean(viewerIsDirectAccessCreator && directAccessEffectivelyClosed && pendingFreeFanAsk);
  const fanAwaitingFreeAskReply = Boolean(viewerIsDirectAccessFan && directAccessEffectivelyClosed && pendingFreeFanAsk);
  const creatorCanAnswerClosedPaidWindow = Boolean(
    viewerIsDirectAccessCreator
    && directAccessWindow?.status === "CLOSED"
    && directAccessRemaining > 0
  );
  const creatorCanAskAgain = Boolean(
    viewerIsDirectAccessCreator
    && directAccessEffectivelyClosed
    && ["CAPTURED", "INCLUDED"].includes(directAccessWindow?.settlementStatus)
    && directAccessWindow?.firstCreatorReplyAt
    && !hasPendingCreatorAsk
  );
  const directAccessFanLocked = Boolean(
    (directAccessEffectivelyClosed && !(creatorCanReplyToFreeFanAsk || (viewerIsDirectAccessCreator && (creatorAskMode || creatorCanAnswerClosedPaidWindow))))
    || (viewerIsDirectAccessFan && awaitingFollowupCreatorReply)
    || fanAwaitingFreeAskReply,
  );
  useEffect(() => {
    const navigationTarget = String(location.state?.openDirectAccessOfferFor || "");
    const shouldOpenDirectAccess = searchParams.get("directAccess") === "1"
      || (navigationTarget && navigationTarget === String(selected?.id || ""));
    if (!shouldOpenDirectAccess || !selected?.id || directAccessAutoOpenedRef.current || messagesQuery.isLoading) return;
    directAccessAutoOpenedRef.current = true;
    if (hasActiveDirectAccessWindow) {
      return;
    }
    setDirectAccessBusy(true);
    setError("");
    messageService.getDirectAccessOffer(selected.id)
      .then(async (response) => {
        const offer = response.data.data;
        if (!offer.enabled) throw new Error("This creator is not accepting Direct Access.");
        if (searchParams.get("autoIncluded") === "1" && offer.premiumAllowance?.available) {
          const opened = await messageService.openDirectAccessWindow(selected.id, `da-open:${newClientMessageId()}`, "PREMIUM_INCLUDED");
          const openedWindow = opened.data.data.window;
          chooseConversation({ ...selected, directAccessWindowId: openedWindow.id });
          await queryClient.invalidateQueries({ queryKey: ["messages", "direct-access"] });
          await queryClient.invalidateQueries({ queryKey: ["memberships"] });
          return;
        }
        setDirectAccessOffer(offer);
      })
      .catch((requestError) => setError(requestError.response?.data?.message || requestError.message || "Could not load Direct Access."))
      .finally(() => {
        setDirectAccessBusy(false);
      });
  }, [hasActiveDirectAccessWindow, location.state, messagesQuery.isLoading, searchParams, selected?.id, setSearchParams]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const unreadChats = conversations.filter(
      (conversation) => !conversation.muted && (Number(conversation.unreadCount) || 0) > 0,
    ).length + (groupsQuery.data || []).filter(
      (group) => !group.muted && (Number(group.unreadCount) || 0) > 0,
    ).length;
    window.dispatchEvent(new CustomEvent(UNREAD_MESSAGE_COUNT_EVENT, { detail: unreadChats }));
  }, [conversations, groupsQuery.data]);

  useEffect(() => {
    const socket = getMessageSocket();
    if (!socket) return undefined;
    const connected = () => {
      setSocketConnected(true);
      queryClient.invalidateQueries({ queryKey: ["messages", "conversations"] });
      if (selected?.id) queryClient.invalidateQueries({ queryKey: selected.type === "group" ? ["messages", "group", selected.id] : ["messages", selected.id] });
    };
    const disconnected = () => setSocketConnected(false);
    const receiveMessage = ({ message, participant: sender, conversationStatus = "ACTIVE" }) => {
      const otherId = message.senderId === myId ? message.recipientId : message.senderId;
      const incomingWindowId = message.directAccessWindowId || null;
      if (!incomingWindowId) {
        queryClient.setQueryData(["messages", "conversations"], (current = []) => {
          const existing = current.find((item) => item.id === otherId);
          const next = existing
            ? { ...existing, lastMessage: message, status: conversationStatus, unreadCount: selected?.id === otherId && !selected?.directAccessWindowId ? 0 : (existing.unreadCount || 0) + 1 }
            : { id: otherId, participant: sender, lastMessage: message, status: conversationStatus, unreadCount: selected?.id === otherId && !selected?.directAccessWindowId ? 0 : 1 };
          return [next, ...current.filter((item) => item.id !== otherId)];
        });
      } else {
        queryClient.invalidateQueries({ queryKey: ["messages", "direct-access"] });
      }
      if (selected?.id === otherId && incomingWindowId === (selected?.directAccessWindowId || null)) {
        queryClient.setQueryData(["messages", otherId], (current) => {
          if (!current || current.messages.some((item) => item.id === message.id)) return current;
          return { ...current, participant: current.participant || sender, messages: [...current.messages, message] };
        });
        queryClient.invalidateQueries({ queryKey: ["messages", otherId] });
      }
    };
    const receiveGroupMessage = ({ groupId, message }) => {
      queryClient.invalidateQueries({ queryKey: ["messages", "groups"] });
      const viewingGroup = selected?.type === "group" && selected.id === groupId && document.visibilityState === "visible";
      if (message.senderId !== myId && viewingGroup) messageService.markGroupDelivered(message.id, true).catch(() => {});
      if (!viewingGroup) return;
      queryClient.setQueryData(["messages", "group", groupId], (current) => {
        if (!current) return current;
        const matchIndex = current.messages.findIndex((item) => item.id === message.id || (message.clientMessageId && item.clientMessageId === message.clientMessageId));
        if (matchIndex < 0) return { ...current, messages: [...current.messages, message] };
        return { ...current, messages: current.messages.map((item, index) => index === matchIndex ? { ...item, ...message, deliveryState: "sent" } : item) };
      });
    };
    const receiveGroupCreated = () => queryClient.invalidateQueries({ queryKey: ["messages", "groups"] });
    const receiveGroupReaction = ({ groupId, messageId, reactions }) => queryClient.setQueryData(["messages", "group", groupId], (current) => current ? { ...current, messages: current.messages.map((message) => message.id === messageId ? { ...message, reactions } : message) } : current);
    const receiveGroupReceipt = ({ groupId, messageId, deliveredBy, readBy }) => {
      queryClient.setQueryData(["messages", "group", groupId], (current) => current ? { ...current, messages: current.messages.map((message) => message.id === messageId ? { ...message, deliveredBy, readBy } : message) } : current);
      setGroupMessageInfo((current) => current?.id === messageId ? { ...current, deliveredBy, readBy } : current);
    };
    const receiveGroupDelete = ({ groupId, messageId, scope, deletedAt, hiddenForUserId }) => queryClient.setQueryData(["messages", "group", groupId], (current) => !current ? current : { ...current, messages: scope === "me" && hiddenForUserId === myId ? current.messages.filter((message) => message.id !== messageId) : current.messages.map((message) => message.id === messageId ? { ...message, deletedAt, body: "This message was deleted", reactions: [] } : message) });
    const updatePresence = (next) => setPresence((current) => ({ ...current, [next.userId]: { ...current[next.userId], ...next } }));
    const updateConversationStatus = ({ otherUserId, status }) => {
      queryClient.setQueryData(["messages", otherUserId], (current) => current ? { ...current, conversationStatus: status } : current);
      queryClient.setQueryData(["messages", "conversations"], (current = []) => current.map((item) => item.id === otherUserId ? { ...item, status } : item));
    };
    const onConnected = () => connected();
    setSocketConnected(socket.connected);
    socket.on("connect", onConnected);
    socket.on("disconnect", disconnected);
    socket.on("connect_error", disconnected);
    socket.on("message:new", receiveMessage);
    const markDisappearingOpened = ({ messageId, openedAt, expiresAt }) => queryClient.setQueryData(["messages", selected?.id], (current) => current ? { ...current, messages: current.messages.map((message) => message.id === messageId ? { ...message, openedAt, expiresAt, locked: true } : message) } : current);
    socket.on("message:disappearing-opened", markDisappearingOpened);
    socket.on("group:message", receiveGroupMessage);
    socket.on("group:created", receiveGroupCreated);
    socket.on("group:reaction", receiveGroupReaction);
    socket.on("group:receipt", receiveGroupReceipt);
    socket.on("group:message-deleted", receiveGroupDelete);
    const markDelivered = ({ byUserId }) => {
      queryClient.setQueriesData({ queryKey: ["messages"] }, current => {
        if (!current || typeof current !== "object") return current;
        if (Array.isArray(current)) return current.map(row => row.id === byUserId && row.lastMessage?.senderId === myId ? { ...row, lastMessage: { ...row.lastMessage, delivered: true } } : row);
        return current.messages ? { ...current, messages: current.messages.map(message => message.senderId === myId && message.recipientId === byUserId ? { ...message, delivered: true } : message) } : current;
      });
    };
    const markMessagesRead = ({ byUserId, readAt }) => {
      if (user?.read_receipts === false) return;
      if (!byUserId) return;
      queryClient.setQueryData(["messages", byUserId], (current) => current ? {
        ...current,
        messages: current.messages.map((message) => (
          message.senderId === myId && message.recipientId === byUserId && !message.readAt
            ? { ...message, readAt: Boolean(readAt) }
            : message
        )),
      } : current);
      queryClient.setQueryData(["messages", "conversations"], (current = []) => current.map((conversation) => (
        conversation.id === byUserId
          && conversation.lastMessage?.senderId === myId
          && !conversation.lastMessage.readAt
          ? { ...conversation, lastMessage: { ...conversation.lastMessage, readAt: Boolean(readAt) } }
          : conversation
      )));
    };
    const updateReaction = ({ messageId, reactions = [] }) => {
      if (!selected?.id) return;
      queryClient.setQueryData(["messages", selected.id], (current) => current ? {
        ...current,
        messages: current.messages.map((message) => message.id === messageId ? { ...message, reactions } : message),
      } : current);
    };
    const deleteRealtimeMessage = ({ messageId, message }) => {
      if (!selected?.id) return;
      queryClient.setQueryData(["messages", selected.id], (current) => current ? {
        ...current,
        messages: current.messages.map((item) => item.id === messageId ? { ...item, ...message, deliveryState: "sent" } : item),
      } : current);
      queryClient.invalidateQueries({ queryKey: ["messages", "conversations"] });
    };
    const hideRealtimeMessage = ({ messageId, hiddenForUserId }) => {
      if (hiddenForUserId !== myId || !selected?.id) return;
      queryClient.setQueryData(["messages", selected.id], (current) => current ? {
        ...current,
        messages: current.messages.filter((item) => item.id !== messageId),
      } : current);
      queryClient.invalidateQueries({ queryKey: ["messages", "conversations"] });
    };
    const hideRealtimeConversation = ({ otherUserId, hiddenForUserId }) => {
      if (hiddenForUserId !== myId || !otherUserId) return;
      queryClient.setQueryData(["messages", "conversations"], (current = []) => (
        current.filter((item) => item.id !== otherUserId)
      ));
      queryClient.removeQueries({ queryKey: ["messages", otherUserId], exact: true });
      if (selected?.id === otherUserId) {
        setSelected(null);
        setSearchParams({}, { replace: true });
      }
    };
    const updateBlock = ({ otherUserId, blocked }) => {
      if (!otherUserId) return;
      queryClient.setQueryData(["messages", otherUserId], (current) => current ? {
        ...current,
        blockStatus: { ...(current.blockStatus || {}), blockedMe: Boolean(blocked) },
      } : current);
    };
    const updateDirectAccess = (windowItem) => {
      const otherId = windowItem.fanId === myId ? windowItem.creatorId : windowItem.fanId;
      if (selected?.id === otherId) {
        queryClient.invalidateQueries({ queryKey: ["messages", otherId], exact: true });
      }
      queryClient.invalidateQueries({ queryKey: ["messages", "direct-access"] });
    };
    const openDirectAccessRealtime = (windowItem) => {
      queryClient.invalidateQueries({ queryKey: ["messages", "direct-access"] });
      if (!creatorMode || String(windowItem?.creatorId) !== myId) return;
      const fanName = windowItem?.fan?.displayName || windowItem?.fan?.username || "Someone";
      setDirectAccessNotice(`⚡ New Direct Access — ${fanName} · +$${Number(windowItem?.creatorNetUsd || 0).toFixed(2)}`);
      window.setTimeout(() => setDirectAccessNotice(""), 5000);
    };
    socket.on("messages:delivered", markDelivered);
    socket.on("messages:read", markMessagesRead);
    socket.on("message:reaction", updateReaction);
    socket.on("presence:update", updatePresence);
    socket.on("conversation:status", updateConversationStatus);
    socket.on("message:deleted", deleteRealtimeMessage);
    socket.on("message:hidden", hideRealtimeMessage);
    socket.on("conversation:hidden", hideRealtimeConversation);
    socket.on("account:block", updateBlock);
    socket.on("direct-access:updated", updateDirectAccess);
    socket.on("direct-access:opened", openDirectAccessRealtime);
    return () => { socket.off("connect", onConnected); socket.off("disconnect", disconnected); socket.off("connect_error", disconnected); socket.off("message:new", receiveMessage); socket.off("message:disappearing-opened", markDisappearingOpened); socket.off("group:message", receiveGroupMessage); socket.off("group:created", receiveGroupCreated); socket.off("group:reaction", receiveGroupReaction); socket.off("group:receipt", receiveGroupReceipt); socket.off("group:message-deleted", receiveGroupDelete); socket.off("messages:delivered", markDelivered); socket.off("messages:read", markMessagesRead); socket.off("message:reaction", updateReaction); socket.off("presence:update", updatePresence); socket.off("conversation:status", updateConversationStatus); socket.off("message:deleted", deleteRealtimeMessage); socket.off("message:hidden", hideRealtimeMessage); socket.off("conversation:hidden", hideRealtimeConversation); socket.off("account:block", updateBlock); socket.off("direct-access:updated", updateDirectAccess); socket.off("direct-access:opened", openDirectAccessRealtime); };
  }, [creatorMode, myId, queryClient, selected?.directAccessWindowId, selected?.id, selected?.type, setSearchParams, user?.read_receipts]);

  useEffect(() => {
    if (!selected?.id) return;
    queryClient.invalidateQueries({ queryKey: selected.type === "group" ? ["messages", "group", selected.id] : ["messages", selected.id], exact: true });
  }, [queryClient, selected?.id, selected?.type]);

  useEffect(() => {
    const syncAfterResume = () => {
      if (document.visibilityState !== "visible") return;
      queryClient.invalidateQueries({ queryKey: ["messages", "conversations"] });
      if (selected?.id) queryClient.invalidateQueries({ queryKey: selected.type === "group" ? ["messages", "group", selected.id] : ["messages", selected.id], exact: true });
    };
    document.addEventListener("visibilitychange", syncAfterResume);
    window.addEventListener("online", syncAfterResume);
    return () => {
      document.removeEventListener("visibilitychange", syncAfterResume);
      window.removeEventListener("online", syncAfterResume);
    };
  }, [queryClient, selected?.id, selected?.type]);

  useEffect(() => {
    const ids = conversations.map((item) => item.participant.id);
    if (selected?.type === "group") {
      groupPresenceIds.forEach((id) => {
        if (id !== myId && !ids.includes(id)) ids.push(id);
      });
    } else if (selected?.id && !ids.includes(selected.id)) ids.push(selected.id);
    const socket = getMessageSocket();
    const update = rows => setPresence(Object.fromEntries(rows.map(row => [row.userId, row])));
    const refresh = () => {
      if (!ids.length) return;
      if (socket.connected) socket.emit("presence:query", ids, update);
      else presenceApi.get("/presence", { params: { ids: ids.join(",") } }).then(response => update(response.data.data.items || [])).catch(() => {});
    };
    refresh();
    const timer = setInterval(refresh, 30000);
    return () => { clearInterval(timer); socket.emit("presence:query", []); };
  }, [conversations, groupPresenceIds, myId, selected?.id, selected?.type]);

  useEffect(() => {
    const refreshPrivacy = () => {
      setPresence({}); setGroupMessageInfo(null);
      queryClient.setQueriesData({ queryKey: ["messages"] }, clearReadReceipts);
      queryClient.invalidateQueries({ queryKey: ["messages"] });
      const ids = [...new Set([...conversations.map(row => row.participant?.id), ...groupPresenceIds, selected?.type !== "group" ? selected?.id : null].filter(Boolean))];
      getMessageSocket().emit("presence:query", ids, rows => setPresence(Object.fromEntries(rows.map(row => [row.userId, row]))));
    };
    window.addEventListener("onlyme-privacy-updated", refreshPrivacy);
    return () => window.removeEventListener("onlyme-privacy-updated", refreshPrivacy);
  }, [conversations, groupPresenceIds, selected?.id, selected?.type, queryClient]);

  const latestMessageId = messages[messages.length - 1]?.id || null;
  const scrollToLatest = useCallback((behavior = "auto") => {
    bottomRef.current?.scrollIntoView({ behavior, block: "end" });
  }, []);
  useEffect(() => {
    scrollToLatest(initialScrollRef.current ? "auto" : "smooth");
    const timer = window.setTimeout(() => {
      scrollToLatest("auto");
      initialScrollRef.current = false;
    }, 180);
    return () => window.clearTimeout(timer);
  }, [latestMessageId, scrollToLatest]);
  useEffect(() => () => {
    window.cancelAnimationFrame(mediaScrollFrameRef.current);
    window.clearTimeout(reactionHoldRef.current?.timer);
    window.clearTimeout(inboxHoldRef.current?.timer);
  }, []);

  const handleThreadMediaLoad = () => {
    const container = threadRef.current;
    if (!container) return;
    const distanceFromBottom = container.scrollHeight - container.scrollTop - container.clientHeight;
    if (!shouldKeepLatestVisible({ distanceFromBottom, initialPositioning: initialScrollRef.current })) return;
    window.cancelAnimationFrame(mediaScrollFrameRef.current);
    mediaScrollFrameRef.current = window.requestAnimationFrame(() => scrollToLatest("auto"));
  };

  const beginReactionHold = (event, message) => {
    if (message.deletedAt || (event.pointerType === "mouse" && event.button !== 0)) return;
    window.clearTimeout(reactionHoldRef.current?.timer);
    const startX = event.clientX;
    const startY = event.clientY;
    const bubbleRect = event.currentTarget.getBoundingClientRect();
    const timer = window.setTimeout(() => {
      setReactionFor(message.id);
      const menuWidth = 248;
      const menuHeight = (message.senderId === myId ? 244 : 284) + 52;
      const preferredLeft = message.senderId === myId ? bubbleRect.right - menuWidth : bubbleRect.left;
      const fitsBelow = window.innerHeight - bubbleRect.bottom >= menuHeight + 20;
      const preferredTop = fitsBelow
        ? bubbleRect.bottom + 10
        : Math.max(12, bubbleRect.top - menuHeight - 10);
      setMessageMenuPosition({
        left: Math.max(8, Math.min(window.innerWidth - menuWidth - 8, preferredLeft)),
        top: preferredTop,
      });
      setMessageMenu(message.id);
      navigator.vibrate?.(20);
      reactionHoldRef.current = { held: true, messageId: message.id, startX, startY };
    }, 420);
    reactionHoldRef.current = { timer, held: false, messageId: message.id, startX, startY };
  };
  const moveReactionHold = (event) => {
    const hold = reactionHoldRef.current;
    if (!hold || hold.held) return;
    if (Math.hypot(event.clientX - hold.startX, event.clientY - hold.startY) > 10) {
      window.clearTimeout(hold.timer);
      reactionHoldRef.current = null;
    }
  };
  const cancelReactionHold = () => {
    window.clearTimeout(reactionHoldRef.current?.timer);
    reactionHoldRef.current = null;
  };
  const endReactionHold = (event, message) => {
    const hold = reactionHoldRef.current;
    cancelReactionHold();
    if (!hold || hold.held || event.pointerType === "mouse" || event.target.closest?.("button,a,input,video,audio")) return;
    const previous = lastMessageTapRef.current;
    const now = Date.now();
    if (previous?.messageId === message.id && now - previous.at < 330) {
      lastMessageTapRef.current = null;
      reactToMessage(message, "❤️");
    } else {
      lastMessageTapRef.current = { messageId: message.id, at: now };
    }
  };
  const beginInboxHold = (event, conversation) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    window.clearTimeout(inboxHoldRef.current?.timer);
    const startX = event.clientX, startY = event.clientY;
    const timer = window.setTimeout(() => {
      suppressInboxOpenRef.current = true;
      setInboxRowMenu(conversation);
      navigator.vibrate?.(20);
    }, 450);
    inboxHoldRef.current = { timer, startX, startY };
  };
  const moveInboxHold = (event) => {
    const hold = inboxHoldRef.current;
    if (!hold) return;
    if (Math.hypot(event.clientX - hold.startX, event.clientY - hold.startY) > 12) {
      window.clearTimeout(hold.timer);
      inboxHoldRef.current = null;
    }
  };
  const endInboxHold = () => {
    window.clearTimeout(inboxHoldRef.current?.timer);
    inboxHoldRef.current = null;
  };
  const openInboxConversation = (conversation) => {
    if (suppressInboxOpenRef.current) {
      suppressInboxOpenRef.current = false;
      return;
    }
    chooseConversation(conversation);
  };
  const dismissGiftTip = () => {
    setGiftTipVisible(false);
    try { window.localStorage.setItem(CHAT_GIFT_TIP_KEY, "1"); } catch { /* storage can be unavailable */ }
  };
  useEffect(() => {
    if (!giftOpen || !giftTipVisible) return;
    setGiftTipVisible(false);
    try { window.localStorage.setItem(CHAT_GIFT_TIP_KEY, "1"); } catch { /* storage can be unavailable */ }
  }, [giftOpen, giftTipVisible]);

  const orderedPeople = useMemo(() => peopleQuery.data || [], [peopleQuery.data]);
  const inboxStoryPeople = useMemo(() => {
    const unique = new Map();
    conversations.forEach((conversation) => {
      const person = conversation.participant;
      const id = String(person?.id || conversation.id || "");
      if (id && id !== myId && person) unique.set(id, { ...person, id });
    });
    orderedPeople.forEach((person) => {
      const id = String(person?.id || "");
      if (id && id !== myId && !unique.has(id)) unique.set(id, person);
    });
    return [...unique.values()].slice(0, 12);
  }, [conversations, myId, orderedPeople]);
  const shownConversations = useMemo(() => {
    if (inboxTab === "direct") return [];
    const directAccessRowsByPerson = new Map();
    if (inboxTab === "all") directConversations.forEach((windowItem) => {
      const other = directWindowParticipant(windowItem, myId);
      if (!other?.id || directAccessRowsByPerson.has(String(other.id))) return;
      directAccessRowsByPerson.set(String(other.id), {
        id: other.id,
        type: "direct",
        participant: other,
        directAccessWindowId: windowItem.id,
        directAccessStatus: directAccessDisplayStatus(windowItem),
        isDirectAccess: true,
        lastMessage: windowItem.latestMessage || { body: windowItem.questionQuote || "Direct Access", createdAt: windowItem.updatedAt || windowItem.createdAt, senderId: "" },
        unreadCount: 0,
        manualUnread: false,
        muted: false,
        pinned: false,
      });
    });
    const items = [
      ...(["all", "groups"].includes(inboxTab) ? (groupsQuery.data || []).filter((item) => !item.archived) : []),
      ...conversations.filter((item) => {
        if (inboxTab === "groups") return false;
        if (inboxTab === "requests") return item.status === "REQUEST" && item.requestReceived;
        return !item.archived && item.status !== "DECLINED" && (item.status !== "REQUEST" || !item.requestReceived);
      }),
      ...directAccessRowsByPerson.values(),
    ].sort((left, right) => {
      if (Boolean(left.pinned) !== Boolean(right.pinned)) return left.pinned ? -1 : 1;
      if (Boolean(left.hasPriorityCall) !== Boolean(right.hasPriorityCall)) return left.hasPriorityCall ? -1 : 1;
      const leftTime = new Date(left.hasPriorityCall ? left.priorityCallRequestedAt : left.lastMessage?.createdAt || left.updatedAt || left.createdAt || 0).getTime();
      const rightTime = new Date(right.hasPriorityCall ? right.priorityCallRequestedAt : right.lastMessage?.createdAt || right.updatedAt || right.createdAt || 0).getTime();
      return rightTime - leftTime;
    });
    const searched = inboxSearch.trim().toLowerCase() ? items.filter((item) => {
      const identity = item.type === "group" ? item.name : `@${item.participant?.username || ""} ${item.participant?.displayName || ""}`;
      return `${identity} ${item.lastMessage?.body || ""}`.toLowerCase().includes(inboxSearch.trim().toLowerCase());
    }) : items;
    if (inboxTab !== "all" || inboxFilter === "all") return searched;
    return searched.filter((item) => {
      if (inboxFilter === "unread") return Number(item.unreadCount) > 0;
      if (inboxFilter === "unanswered") return item.isUnanswered ?? (item.lastMessage?.senderId !== myId);
      if (inboxFilter === "verified") return item.type !== "group" && Boolean(item.participant?.isVerified);
      if (inboxFilter === "story") return Boolean(item.hasStoryReply || item.lastMessage?.storyReply);
      if (inboxFilter === "members") return Boolean(item.isWorldMember);
      if (inboxFilter === "experience") return Boolean(item.unlockedExperience);
      if (inboxFilter === "dream") return Boolean(item.isDreamKeeper);
      return true;
    });
  }, [conversations, directConversations, groupsQuery.data, inboxFilter, inboxSearch, inboxTab, myId]);
  const archivedConversations = useMemo(() => [
    ...(groupsQuery.data || []).filter((item) => item.archived),
    ...conversations.filter((item) => item.archived),
  ], [conversations, groupsQuery.data]);
  const recentShareTargets = useMemo(() => [
    ...(groupsQuery.data || []).filter((item) => !item.archived),
    ...conversations.filter((item) => !item.archived && item.status !== "DECLINED"),
  ].sort((left, right) => {
    const leftTime = new Date(left.lastMessage?.createdAt || left.updatedAt || left.createdAt || 0).getTime();
    const rightTime = new Date(right.lastMessage?.createdAt || right.updatedAt || right.createdAt || 0).getTime();
    return rightTime - leftTime;
  }), [conversations, groupsQuery.data]);
  const shareSearch = search.trim().toLowerCase();
  const filteredRecentShareTargets = useMemo(() => recentShareTargets.filter((target) => {
    if (!shareSearch) return true;
    const name = target.type === "group" ? target.name : target.participant?.displayName;
    const username = target.type === "group" ? "" : target.participant?.username;
    return `${name || ""} ${username || ""}`.toLowerCase().includes(shareSearch);
  }), [recentShareTargets, shareSearch]);
  const remainingSharePeople = useMemo(() => {
    const existingDirectIds = new Set(conversations.map((item) => String(item.id)));
    return orderedPeople.filter((person) => !existingDirectIds.has(String(person.id)));
  }, [conversations, orderedPeople]);
  const chooseConversation = (conversation) => {
    if (conversation.type === "group") {
      setSelected(conversation);
      setSearchParams({ group: conversation.id, ...(returnToRef.current ? { returnTo: returnToRef.current } : {}) }, { replace: true });
      return;
    }
    queryClient.setQueryData(["messages", "conversations"], (current = []) => current.map((item) => (
      item.id === conversation.id ? { ...item, unreadCount: 0 } : item
    )));
    queryClient.removeQueries({ queryKey: ["messages", conversation.id], exact: true });
    if (conversation.directAccessWindowId) setInboxTab("direct");
    setSelected({ ...conversation, type: "direct" });
    setSearchParams({ with: conversation.id, ...(conversation.directAccessWindowId ? { window: conversation.directAccessWindowId } : {}), ...(returnToRef.current ? { returnTo: returnToRef.current } : {}) }, { replace: true });
  };
  const closeConversation = () => {
    if (returnToRef.current) {
      navigate(returnToRef.current);
      return;
    }
    setSelected(null);
    setSearchParams({}, { replace: true });
  };
  const shareChatProfile = async () => {
    if (!participant?.username) return;
    const url = `${window.location.origin}/profile/${encodeURIComponent(participant.username)}`;
    try {
      if (navigator.share) await navigator.share({ title: participant.displayName, url });
      else await navigator.clipboard.writeText(url);
      setDirectAccessNotice(navigator.share ? "Profile shared" : "Profile link copied");
      window.setTimeout(() => setDirectAccessNotice(""), 2500);
    } catch (shareError) {
      if (shareError?.name !== "AbortError") setError("Could not share this profile.");
    }
  };
  const openPerson = (person) => { chooseConversation({ id: person.id, type: "direct", participant: person }); setNewChat(false); setNewDirectChat(false); setSearch(""); };
  const chooseShareTarget = (target) => {
    setSharePickerOpen(false);
    setSearch("");
    chooseConversation(target.type === "group" ? target : { ...target, type: "direct" });
  };
  const closeSharePicker = () => {
    setSharePickerOpen(false);
    setPendingShare("");
    setSearch("");
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.delete("share");
      return next;
    }, { replace: true });
  };
  const createGroup = async (event) => {
    event.preventDefault();
    if (!groupName.trim() || !groupMembers.length || actionBusy) return;
    setActionBusy(true);
    setError("");
    try {
      const group = await messageService.createGroup(groupName.trim(), groupMembers).then((response) => response.data.data.group);
      if (newGroupAvatar?.file) {
        try { await messageService.updateGroupAvatar(group.id, newGroupAvatar.file); }
        catch { setError("Group created, but its photo could not be uploaded. You can add it from group info."); }
      }
      await queryClient.invalidateQueries({ queryKey: ["messages", "groups"] });
      setNewGroup(false);
      setNewChat(false);
      setNewDirectChat(false);
      setGroupName("");
      setGroupMembers([]);
      if (newGroupAvatar?.url) URL.revokeObjectURL(newGroupAvatar.url);
      setNewGroupAvatar(null);
      chooseConversation(group);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not create this group.");
    } finally {
      setActionBusy(false);
    }
  };
  const handleInboxRequest = async (conversation, accept) => {
    if (requestBusy) return;
    setRequestBusy(true);
    setError("");
    try {
      if (accept) await messageService.acceptRequest(conversation.id);
      else await messageService.declineRequest(conversation.id);
      await queryClient.invalidateQueries({ queryKey: ["messages", "conversations"] });
      if (accept) chooseConversation({ ...conversation, status: "ACTIVE", requestReceived: false });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to update this message request.");
    } finally {
      setRequestBusy(false);
    }
  };
  const refreshSelectedGroup = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["messages", "group", selected.id] }),
      queryClient.invalidateQueries({ queryKey: ["messages", "groups"] }),
    ]);
  };
  const addSelectedGroupMember = async (userId) => {
    setActionBusy(true);
    try { await messageService.addGroupMember(selected.id, userId); await refreshSelectedGroup(); }
    catch (requestError) { setError(requestError.response?.data?.message || "Could not add this member."); }
    finally { setActionBusy(false); }
  };
  const updateSelectedGroupMember = async (memberId, action) => {
    setActionBusy(true);
    try {
      if (action === "remove") await messageService.removeGroupMember(selected.id, memberId);
      else await messageService.setGroupAdmin(selected.id, memberId, action === "admin");
      await refreshSelectedGroup();
    } catch (requestError) { setError(requestError.response?.data?.message || "Could not update this member."); }
    finally { setActionBusy(false); }
  };
  const saveSelectedGroupName = async () => {
    const name = groupInfoName.trim();
    if (!name || name === participant?.displayName) return;
    setActionBusy(true);
    try { await messageService.updateGroup(selected.id, { name: name.trim() }); await refreshSelectedGroup(); }
    catch (requestError) { setError(requestError.response?.data?.message || "Could not rename this group."); }
    finally { setActionBusy(false); }
  };
  const changeSelectedGroupAvatar = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || selected?.type !== "group") return;
    if (file.size > 10 * 1024 * 1024) return setError("Choose an image smaller than 10 MB.");
    setGroupPhotoMenuOpen(false);
    setGroupCropSource({ file, url: URL.createObjectURL(file) });
  };
  const chooseNewGroupAvatar = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) return setError("Choose an image smaller than 10 MB.");
    setGroupCropSource({ file, url: URL.createObjectURL(file), target: "NEW_GROUP" });
  };
  const storeCroppedNewGroupAvatar = (file) => {
    if (newGroupAvatar?.url) URL.revokeObjectURL(newGroupAvatar.url);
    if (groupCropSource?.url) URL.revokeObjectURL(groupCropSource.url);
    setNewGroupAvatar({ file, url: URL.createObjectURL(file) });
    setGroupCropSource(null);
  };
  const uploadCroppedGroupAvatar = async (file) => {
    setActionBusy(true);
    setError("");
    try {
      await messageService.updateGroupAvatar(selected.id, file);
      await refreshSelectedGroup();
      if (groupCropSource?.url) URL.revokeObjectURL(groupCropSource.url);
      setGroupCropSource(null);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not update the group photo.");
    } finally {
      setActionBusy(false);
    }
  };
  const removeSelectedGroupAvatar = async () => {
    if (!participant?.avatarUrl || actionBusy || !window.confirm("Remove this group photo?")) return;
    setActionBusy(true);
    setError("");
    try { await messageService.removeGroupAvatar(selected.id); setGroupPhotoMenuOpen(false); await refreshSelectedGroup(); }
    catch (requestError) { setError(requestError.response?.data?.message || "Could not remove the group photo."); }
    finally { setActionBusy(false); }
  };
  const updateGroupPermission = async (key, value) => {
    if (actionBusy) return;
    setActionBusy(true);
    setError("");
    try { await messageService.updateGroup(selected.id, { permissions: { [key]: value } }); await refreshSelectedGroup(); }
    catch (requestError) { setError(requestError.response?.data?.message || "Could not update group permissions."); }
    finally { setActionBusy(false); }
  };
  const leaveOrDeleteSelectedGroup = async (removeForEveryone = false) => {
    if (!window.confirm(removeForEveryone ? "Delete this group for every member?" : "Leave this group?")) return;
    setActionBusy(true);
    try {
      if (removeForEveryone) await messageService.deleteGroup(selected.id);
      else await messageService.removeGroupMember(selected.id, myId);
      setGroupInfoOpen(false);
      closeConversation();
      await queryClient.invalidateQueries({ queryKey: ["messages", "groups"] });
    } catch (requestError) { setError(requestError.response?.data?.message || "Could not update this group."); }
    finally { setActionBusy(false); }
  };
  const forwardSelectedMessage = async (target) => {
    if (!forwardingMessage || !target || actionBusy) return;
    setActionBusy(true);
    try {
      const targets = [{ type: target.type === "group" ? "group" : "direct", id: target.id }];
      const sourceMessages = forwardingMessage.messages || [forwardingMessage];
      for (const sourceMessage of sourceMessages) {
        if (selected.type === "group") await messageService.forwardGroupMessage(sourceMessage.id, targets);
        else await messageService.forwardMessage(sourceMessage.id, targets);
      }
      setForwardingMessage(null);
      setForwardSelection(new Set());
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["messages", "groups"] }), queryClient.invalidateQueries({ queryKey: ["messages", "conversations"] })]);
    } catch (requestError) { setError(requestError.response?.data?.message || "Could not forward this message."); }
    finally { setActionBusy(false); }
  };
  const openSharedContent = (content) => {
    if (content?.route) navigate(content.route);
  };
  const closeDisappearingViewer = useCallback(async () => {
    const current = disappearingViewer;
    setDisappearingViewer(null);
    if (!current || current.disappearAfterSeconds !== 0) return;
    queryClient.setQueryData(["messages", selected?.id], (data) => data ? { ...data, messages: data.messages.map((message) => message.id === current.id ? { ...message, openedAt: current.openedAt, expiresAt: new Date().toISOString(), locked: true } : message) } : data);
    try { await messageService.consumeDisappearing(current.id); } catch { /* It is already unavailable locally. */ }
  }, [disappearingViewer, queryClient, selected?.id]);
  const reportDisappearingContent = async () => {
    if (!disappearingViewer?.id || actionBusy) return;
    setActionBusy(true);
    setError("");
    try {
      await messageService.reportMessage(disappearingViewer.id, {reason:"OTHER",details:"Reported from the disappearing-content viewer."});
      await closeDisappearingViewer();
      setReportSubmitted(true);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not submit this report. Please retry while the item is visible.");
    } finally { setActionBusy(false); }
  };
  const openDisappearingViewer = async (message) => {
    if (disappearingViewerBusy || !message?.id) return;
    setDisappearingViewerBusy(true);
    setError("");
    try {
      const opened = await messageService.openDisappearing(message.id).then((response) => response.data.data.message);
      setDisappearingViewer(opened);
      queryClient.setQueryData(["messages", selected.id], (data) => data ? { ...data, messages: data.messages.map((item) => item.id === opened.id ? { ...item, openedAt: opened.openedAt, expiresAt: opened.expiresAt, locked: true } : item) } : data);
    } catch (requestError) {
      queryClient.setQueryData(["messages", selected.id], (data) => data ? {
        ...data,
        messages: data.messages.map((item) => item.id === message.id ? {
          ...item,
          body: "Disappearing message",
          expiresAt: item.expiresAt || new Date().toISOString(),
          locked: true,
        } : item),
      } : data);
      setError(requestError.response?.data?.message || "This disappearing message is no longer available.");
    } finally { setDisappearingViewerBusy(false); }
  };
  useEffect(() => {
    if (!disappearingViewer?.expiresAt || disappearingViewer.disappearAfterSeconds === 0) return undefined;
    const remaining = Math.max(0, new Date(disappearingViewer.expiresAt).getTime() - Date.now());
    const timer = window.setTimeout(() => {
      queryClient.setQueryData(["messages", selected?.id], (data) => data ? {
        ...data,
        messages: data.messages.map((message) => message.id === disappearingViewer.id ? {
          ...message,
          body: "Disappearing message",
          expiresAt: disappearingViewer.expiresAt,
          locked: true,
        } : message),
      } : data);
      setDisappearingViewer(null);
      setClock(Date.now());
    }, remaining);
    return () => window.clearTimeout(timer);
  }, [disappearingViewer, queryClient, selected?.id]);
  useEffect(() => {
    if (!disappearingViewer) return undefined;
    const closeOnExit = () => { if (document.visibilityState === "hidden") closeDisappearingViewer(); };
    const closeOnEscape = (event) => { if (event.key === "Escape") closeDisappearingViewer(); };
    document.addEventListener("visibilitychange", closeOnExit);
    document.addEventListener("keydown", closeOnEscape);
    return () => { document.removeEventListener("visibilitychange", closeOnExit); document.removeEventListener("keydown", closeOnEscape); };
  }, [closeDisappearingViewer, disappearingViewer]);
  const loadOlder = async () => {
    const cursor = messagesQuery.data?.pageInfo?.nextCursor;
    if (!selected?.id || !cursor || loadingOlder) return;
    setLoadingOlder(true);
    setError("");
    try {
      const response = selected.type === "group"
        ? await messageService.getGroupMessages(selected.id, { cursor })
        : await messageService.getMessages(selected.id, { cursor, directAccessWindowId: selected.directAccessWindowId || null });
      const older = response.data.data;
      const cacheKey = selected.type === "group" ? ["messages", "group", selected.id] : ["messages", selected.id];
      queryClient.setQueryData(cacheKey, (current) => current ? {
        ...current,
        messages: [
          ...older.messages.filter((incoming) => !current.messages.some((item) => item.id === incoming.id)),
          ...current.messages,
        ],
        pageInfo: older.pageInfo,
      } : older);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not load older messages.");
    } finally {
      setLoadingOlder(false);
    }
  };
  const deliverText = async ({ body, clientMessageId, optimisticId, reply, disappearingSeconds: selectedTimer }) => {
    try {
      if (selected.type === "group") {
        const response = await messageService.sendGroupMessage(selected.id, body, reply?.id || null, clientMessageId);
        const sentMessage = response.data.data.message;
        queryClient.setQueryData(["messages", "group", selected.id], (current) => {
          if (!current) return current;
          const reconciled = current.messages.map((item) => item.id === optimisticId || item.clientMessageId === clientMessageId ? { ...sentMessage, deliveryState: "sent" } : item);
          const seen = new Set();
          return { ...current, messages: reconciled.filter((item) => { const key = item.clientMessageId ? `client:${item.clientMessageId}` : `server:${item.id}`; if (seen.has(key)) return false; seen.add(key); return true; }) };
        });
        queryClient.invalidateQueries({ queryKey: ["messages", "groups"] });
        return;
      }
      if (creatorCanReplyToFreeFanAsk) {
        const response = await messageService.replyToFreeDirectAccessFollowup(pendingFreeFanAsk.id, body, clientMessageId, `da-followup-reply:${clientMessageId}`);
        const { message: sentMessage, directAccessWindow: updatedDirectAccessWindow } = response.data.data;
        queryClient.setQueryData(["messages", selected.id], (current) => current ? { ...current, messages: current.messages.map((item) => item.id === optimisticId || item.clientMessageId === clientMessageId ? { ...sentMessage, deliveryState: "sent" } : item), directAccessWindow: updatedDirectAccessWindow || current.directAccessWindow } : current);
        queryClient.invalidateQueries({ queryKey: ["messages", "direct-access"] });
        queryClient.invalidateQueries({ queryKey: ["wallet"] });
        return;
      }
      const response = await messageService.send(selected.id, body, reply?.id || null, clientMessageId, directAccessWindow?.id || null, selectedTimer);
      const { message: sentMessage, conversationStatus = "ACTIVE", directAccessWindow: updatedDirectAccessWindow } = response.data.data;
      queryClient.setQueryData(["messages", selected.id], (current) => current ? {
        ...current,
        messages: current.messages.map((item) => (
          item.id === optimisticId || item.clientMessageId === clientMessageId
            ? { ...sentMessage, deliveryState: "sent" }
            : item
        )),
        conversationStatus,
        directAccessWindow: updatedDirectAccessWindow || current.directAccessWindow,
        requestRequired: false,
      } : current);
      if (sentMessage.messageChannel === "DIRECT_ACCESS" || sentMessage.directAccessWindowId) {
        queryClient.invalidateQueries({ queryKey: ["messages", "direct-access"] });
        queryClient.invalidateQueries({ queryKey: ["messages", "conversations"] });
      } else {
        queryClient.setQueryData(["messages", "conversations"], (current = []) => {
          const existing = current.find((item) => item.id === selected.id);
          const next = existing
            ? { ...existing, lastMessage: sentMessage, status: conversationStatus }
            : { id: selected.id, participant, lastMessage: sentMessage, status: conversationStatus, unreadCount: 0 };
          return [next, ...current.filter((item) => item.id !== selected.id)];
        });
        queryClient.invalidateQueries({ queryKey: ["messages", "conversations"] });
      }
    } catch (requestError) {
      queryClient.setQueryData(["messages", selected.id], (current) => current ? {
        ...current,
        messages: current.messages.map((item) => (
          item.id === optimisticId || item.clientMessageId === clientMessageId
            ? { ...item, deliveryState: "failed" }
            : item
        )),
      } : current);
      setError(requestError.response?.status === 429
        ? requestError.response?.data?.message || "You are sending messages too quickly. Please wait a moment."
        : requestError.response?.data?.message || "Message failed. Tap retry beside the message.");
    }
  };
  const openDirectAccess = async (purchaseImmediately = false) => {
    if (!selected?.id || directAccessBusy) return;
    if (hasActiveDirectAccessWindow) {
      setDirectAccessOffer(null);
      setError("");
      setDirectAccessChipPulse(true);
      directAccessChipRef.current?.focus({ preventScroll: false });
      directAccessChipRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      window.setTimeout(() => setDirectAccessChipPulse(false), 900);
      return;
    }
    setDirectAccessBusy(true);
    setError("");
    try {
      const offer = selectedDirectAccessOfferQuery.data
        || await selectedDirectAccessOfferQuery.refetch().then((result) => result.data);
      if (!offer.enabled) throw new Error("This creator is not accepting Direct Access.");
      if (offer.activeWindow?.id) {
        chooseConversation({ ...selected, directAccessWindowId: offer.activeWindow.id });
        return;
      }
      if (purchaseImmediately === true) await confirmDirectAccess("PAID", offer);
      else setDirectAccessOffer(offer);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || "Could not load Direct Access.");
    } finally {
      setDirectAccessBusy(false);
    }
  };
  const confirmDirectAccess = async (source, offerOverride = directAccessOffer) => {
    setDirectAccessBusy(true);
    setError("");
    try {
      const reopenQuestionId = offerOverride?.reopenQuestionId || null;
      const windowSource = reopenQuestionId ? "CREATOR_REOPEN" : source;
      const response = await messageService.openDirectAccessWindow(selected.id, `da-open:${newClientMessageId()}`, windowSource, reopenQuestionId);
      const openedWindow = response.data.data.window;
      if (!openedWindow?.id) throw new Error("Direct Access opened without a valid window. Please try again.");
      // Close the offer state before changing the URL. The generic close helper
      // removes offer query parameters and could otherwise overwrite the newly
      // added Direct Access window id with the pre-purchase URL.
      setDirectAccessOfferState(null);
      if (reopenQuestionId && selected.directAccessWindowId) {
        queryClient.setQueryData(["messages", selected.id], (current) => current ? {
          ...current,
          directAccessWindow: openedWindow,
        } : current);
        setSelected((current) => current ? { ...current, directAccessWindowId: openedWindow.id } : current);
        setSearchParams({ with: selected.id, window: openedWindow.id, ...(returnToRef.current ? { returnTo: returnToRef.current } : {}) }, { replace: true, state: null });
        setInboxTab("direct");
        await messagesQuery.refetch();
      } else {
        chooseConversation({ ...selected, directAccessWindowId: openedWindow.id });
      }
      await queryClient.invalidateQueries({ queryKey: ["messages", "direct-access"] });
      await queryClient.invalidateQueries({ queryKey: ["wallet"] });
    } catch (requestError) {
      if (requestError.code === "ECONNABORTED"
        || !requestError.response
        || requestError.response?.data?.code === "DIRECT_ACCESS_ALREADY_ACTIVE"
        || /already open/i.test(requestError.response?.data?.message || "")) {
        const refreshedOffer = await messageService.getDirectAccessOffer(selected.id).then((response) => response.data.data).catch(() => null);
        if (refreshedOffer?.activeWindow?.id) {
          setDirectAccessOfferState(null);
          chooseConversation({ ...selected, directAccessWindowId: refreshedOffer.activeWindow.id });
          await queryClient.invalidateQueries({ queryKey: ["messages", "direct-access"] });
          return;
        }
      }
      setError(requestError.code === "ECONNABORTED"
        ? "The unlock request took too long. Check My Direct Access, then try again."
        : requestError.response?.data?.code === "INSUFFICIENT_STARS"
        ? "You do not have enough Stars to open Direct Access."
        : requestError.response?.data?.message || requestError.message || "Could not open Direct Access.");
    } finally {
      setDirectAccessBusy(false);
    }
  };
  const saveDirectAccessSettings = async (nextSettings = directAccessSettings) => {
    setDirectAccessBusy(true);
    setError("");
    try {
      setDirectAccessSettings(nextSettings);
      await messageService.updateDirectAccessSettings(nextSettings.enabled, Number(nextSettings.priceStars), nextSettings);
      await creatorDirectAccessQuery.refetch();
      setDirectAccessSetupOpen(false);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not save Direct Access settings.");
    } finally {
      setDirectAccessBusy(false);
    }
  };
  const send = async (event) => {
    event.preventDefault();
    const body = draft.trim();
    if (!body || !selected?.id || sending) return;
    setSending(true);
    setError("");
    const clientMessageId = newClientMessageId();
    const selectedTimer = selected.type === "group" ? null : disappearAfterSeconds;
    if (selected.type !== "group" && creatorAskMode && viewerIsDirectAccessCreator) {
      try {
        const response = await messageService.askDirectAccessQuestion(selected.id, body, clientMessageId);
        queryClient.setQueryData(["messages", selected.id], (current) => current ? {
          ...current,
          messages: [...current.messages, response.data.data.message],
        } : current);
        setDraft("");
        setCreatorAskMode(false);
      } catch (requestError) {
        setError(requestError.response?.data?.message || "Could not send the follow-up question.");
      } finally {
        setSending(false);
      }
      return;
    }
    const optimisticId = `pending:${clientMessageId}`;
    const reply = replyTo;
    const optimisticMessage = {
      id: optimisticId,
      clientMessageId,
      senderId: myId,
      recipientId: selected.id,
      body,
      mediaType: "text",
      createdAt: new Date().toISOString(),
      readAt: null,
      replyTo: reply ? { id: reply.id, senderId: reply.senderId, body: reply.body } : null,
      reactions: [],
      disappearAfterSeconds: selectedTimer,
      deliveryState: "sending",
    };
    const selectedCacheKey = selected.type === "group" ? ["messages", "group", selected.id] : ["messages", selected.id];
    queryClient.setQueryData(selectedCacheKey, (current) => current ? {
      ...current,
      messages: [...current.messages, optimisticMessage],
    } : current);
    setDraft("");
    setReplyTo(null);
    setSending(false);
    await deliverText({ body, clientMessageId, optimisticId, reply, disappearingSeconds: selectedTimer });
  };
  const retryText = async (message) => {
    if (message.deliveryState !== "failed") return;
    setError("");
    const selectedCacheKey = selected.type === "group" ? ["messages", "group", selected.id] : ["messages", selected.id];
    queryClient.setQueryData(selectedCacheKey, (current) => current ? {
      ...current,
      messages: current.messages.map((item) => item.id === message.id ? { ...item, deliveryState: "sending" } : item),
    } : current);
    await deliverText({
      body: message.body,
      clientMessageId: message.clientMessageId,
      optimisticId: message.id,
      reply: message.replyTo,
    });
  };
  const reactToMessage = async (message, emoji) => {
    setReactionFor(null);
    setReactionPickerFor(null);
    setMessageMenu(null);
    setError("");
    const mine = (message.reactions || []).find((reaction) => reaction.userId === myId);
    try {
      const response = mine?.emoji === emoji
        ? selected.type === "group" ? await messageService.removeGroupReaction(message.id) : await messageService.removeReaction(message.id)
        : selected.type === "group" ? await messageService.setGroupReaction(message.id, emoji) : await messageService.setReaction(message.id, emoji);
      const reactions = response.data.data.reactions || [];
      const cacheKey = selected.type === "group" ? ["messages", "group", selected.id] : ["messages", selected.id];
      queryClient.setQueryData(cacheKey, (current) => current ? {
        ...current,
        messages: current.messages.map((item) => item.id === message.id ? { ...item, reactions } : item),
      } : current);
    } catch (reactionError) {
      setError(reactionError.response?.data?.message || "Could not update this reaction.");
    }
  };
  const sendVoice = async (blob, waveform, mediaType = "audio") => {
    if (mediaType === "video") return sendVideoNote(blob, waveform);
    if (!selected?.id) return;
    if (selected.type === "group") {
      const response = await messageService.sendGroupVoice(selected.id, blob, waveform, newClientMessageId());
      const sentMessage = response.data.data.message;
      queryClient.setQueryData(["messages", "group", selected.id], (current) => current ? { ...current, messages: current.messages.some((item) => item.id === sentMessage.id) ? current.messages : [...current.messages, sentMessage] } : current);
      queryClient.invalidateQueries({ queryKey: ["messages", "groups"] });
      return;
    }
    const response = await messageService.sendVoice(selected.id, blob, waveform, directAccessWindow?.id || null, newClientMessageId(), disappearAfterSeconds);
    const { message: sentMessage, conversationStatus = "ACTIVE", directAccessWindow: updatedDirectAccessWindow } = response.data.data;
    queryClient.setQueryData(["messages", selected.id], (current) => {
      if (!current || current.messages.some((item) => item.id === sentMessage.id)) return current;
      return { ...current, messages: [...current.messages, sentMessage], conversationStatus, directAccessWindow: updatedDirectAccessWindow || current.directAccessWindow, requestRequired: false };
    });
    if (sentMessage.messageChannel === "DIRECT_ACCESS" || sentMessage.directAccessWindowId) {
      queryClient.invalidateQueries({ queryKey: ["messages", "direct-access"] });
      queryClient.invalidateQueries({ queryKey: ["messages", "conversations"] });
    } else {
      queryClient.setQueryData(["messages", "conversations"], (current = []) => {
        const existing = current.find((item) => item.id === selected.id);
        const next = existing
          ? { ...existing, lastMessage: sentMessage, status: conversationStatus }
          : { id: selected.id, participant, lastMessage: sentMessage, status: conversationStatus, unreadCount: 0 };
        return [next, ...current.filter((item) => item.id !== selected.id)];
      });
      queryClient.invalidateQueries({ queryKey: ["messages", "conversations"] });
    }
  };
  const sendVideoNote = async (blob, onProgress) => {
    if (!selected?.id) return;
    if (selected.type === "group") {
      const response = await messageService.sendGroupVideoNote(selected.id, blob, newClientMessageId(), onProgress);
      const sentMessage = response.data.data.message;
      queryClient.setQueryData(["messages", "group", selected.id], (current) => current ? { ...current, messages: current.messages.some((item) => item.id === sentMessage.id) ? current.messages : [...current.messages, sentMessage] } : current);
      queryClient.invalidateQueries({ queryKey: ["messages", "groups"] });
      return;
    }
    const response = await messageService.sendVideoNote(selected.id, blob, onProgress, directAccessWindow?.id || null, newClientMessageId(), disappearAfterSeconds);
    const { message: sentMessage, conversationStatus = "ACTIVE", directAccessWindow: updatedDirectAccessWindow } = response.data.data;
    queryClient.setQueryData(["messages", selected.id], (current) => {
      if (!current || current.messages.some((item) => item.id === sentMessage.id)) return current;
      return { ...current, messages: [...current.messages, sentMessage], conversationStatus, directAccessWindow: updatedDirectAccessWindow || current.directAccessWindow, requestRequired: false };
    });
    if (sentMessage.messageChannel === "DIRECT_ACCESS" || sentMessage.directAccessWindowId) {
      queryClient.invalidateQueries({ queryKey: ["messages", "direct-access"] });
      queryClient.invalidateQueries({ queryKey: ["messages", "conversations"] });
    } else {
      queryClient.setQueryData(["messages", "conversations"], (current = []) => {
        const existing = current.find((item) => item.id === selected.id);
        const next = existing
          ? { ...existing, lastMessage: sentMessage, status: conversationStatus }
          : { id: selected.id, participant, lastMessage: sentMessage, status: conversationStatus, unreadCount: 0 };
        return [next, ...current.filter((item) => item.id !== selected.id)];
      });
      queryClient.invalidateQueries({ queryKey: ["messages", "conversations"] });
    }
  };
  const chooseAttachment = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setAttachmentCrop({ file, url: URL.createObjectURL(file) });
  };
  const sendAttachment = async (file) => {
    if (!file || !selected?.id || sending || directAccessFanLocked) return;
    setSending(true);
    setAttachmentProgress(1);
    setError("");
    const clientMessageId = newClientMessageId();
    try {
      const response = selected.type === "group"
        ? await messageService.sendGroupImage(selected.id, file, clientMessageId, setAttachmentProgress)
        : await messageService.sendImage(selected.id, file, clientMessageId, setAttachmentProgress, directAccessWindow?.id || null, disappearAfterSeconds);
      const { message: sentMessage, conversationStatus = "ACTIVE", directAccessWindow: updatedDirectAccessWindow } = response.data.data;
      const cacheKey = selected.type === "group" ? ["messages", "group", selected.id] : ["messages", selected.id];
      queryClient.setQueryData(cacheKey, (current) => {
        if (!current || current.messages.some((item) => item.id === sentMessage.id)) return current;
        return { ...current, messages: [...current.messages, sentMessage], conversationStatus, directAccessWindow: updatedDirectAccessWindow || current.directAccessWindow, requestRequired: false };
      });
      if (selected.type === "group") queryClient.invalidateQueries({ queryKey: ["messages", "groups"] });
      else if (sentMessage.messageChannel === "DIRECT_ACCESS" || sentMessage.directAccessWindowId) {
        queryClient.invalidateQueries({ queryKey: ["messages", "direct-access"] });
      } else {
        queryClient.invalidateQueries({ queryKey: ["messages", "conversations"] });
      }
      return true;
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not attach this image.");
      return false;
    } finally {
      setSending(false);
      setAttachmentProgress(0);
    }
  };
  const handleRequest = async (accept) => {
    setRequestBusy(true); setError("");
    try {
      if (accept) {
        await messageService.acceptRequest(selected.id);
        queryClient.setQueryData(["messages", selected.id], (current) => ({ ...current, conversationStatus: "ACTIVE" }));
        await queryClient.invalidateQueries({ queryKey: ["messages", "conversations"] });
      } else {
        await messageService.declineRequest(selected.id);
        await queryClient.invalidateQueries({ queryKey: ["messages", "conversations"] });
        closeConversation();
      }
    } catch (requestError) { setError(requestError.response?.data?.message || "Unable to update this message request."); }
    finally { setRequestBusy(false); }
  };
  const deleteSelectedMessage = async (selection = null) => {
    const message = selection?.message || deleteDialog?.message;
    const scope = selection?.scope || deleteDialog?.scope;
    if (!message || !scope) return;
    setActionBusy(true);
    setMessageMenu(null);
    setError("");
    try {
      const response = selected.type === "group" ? await messageService.deleteGroupMessage(message.id, scope) : await messageService.deleteMessage(message.id, scope);
      const cacheKey = selected.type === "group" ? ["messages", "group", selected.id] : ["messages", selected.id];
      if (scope === "me") {
        queryClient.setQueryData(cacheKey, (current) => current ? {
          ...current,
          messages: current.messages.filter((item) => item.id !== message.id),
        } : current);
      } else {
        const deleted = response.data.data.message || { deletedAt: response.data.data.deletedAt, body: "This message was deleted", reactions: [] };
        queryClient.setQueryData(cacheKey, (current) => current ? {
          ...current,
          messages: current.messages.map((item) => item.id === message.id ? { ...item, ...deleted } : item),
        } : current);
      }
      setDeleteDialog(null);
      queryClient.invalidateQueries({ queryKey: ["messages", "conversations"] });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not delete this message.");
    } finally {
      setActionBusy(false);
    }
  };
  const toggleBlock = async (confirmed = false) => {
    const blocked = Boolean(messagesQuery.data?.blockStatus?.blockedByMe);
    if (!blocked && !confirmed) {
      setChatMenuOpen(false);
      setChatConfirm({ type: "block" });
      return;
    }
    setActionBusy(true);
    setChatMenuOpen(false);
    setError("");
    try {
      if (blocked) await messageService.unblock(selected.id);
      else await messageService.block(selected.id);
      queryClient.setQueryData(["messages", selected.id], (current) => current ? {
        ...current,
        blockStatus: { ...(current.blockStatus || {}), blockedByMe: !blocked },
      } : current);
      setChatConfirm(null);
    } catch (requestError) {
      setError(requestError.response?.data?.message || `Could not ${blocked ? "unblock" : "block"} this account.`);
    } finally {
      setActionBusy(false);
    }
  };
  const deleteSelectedConversation = async (confirmed = false) => {
    if (!selected?.id) return;
    if (!confirmed) {
      setChatMenuOpen(false);
      setChatConfirm({ type: "delete" });
      return;
    }
    const otherUserId = selected.id;
    setActionBusy(true);
    setChatMenuOpen(false);
    setError("");
    try {
      await messageService.deleteConversation(otherUserId);
      queryClient.setQueryData(["messages", "conversations"], (current = []) => (
        current.filter((item) => item.id !== otherUserId)
      ));
      queryClient.removeQueries({ queryKey: ["messages", otherUserId], exact: true });
      setChatConfirm(null);
      closeConversation();
      window.dispatchEvent(new Event(UNREAD_MESSAGE_COUNT_EVENT));
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not delete this chat.");
    } finally {
      setActionBusy(false);
    }
  };
  const deleteSelectedMessages = async (scope) => {
    const selectedMessages = bulkDeleteDialog?.messages || [];
    if (!selectedMessages.length || !["me", "everyone"].includes(scope)) return;
    if (scope === "everyone" && !selectedMessages.every((message) => message.senderId === myId && !message.deletedAt)) return;
    setActionBusy(true);
    setError("");
    const cacheKey = selected.type === "group" ? ["messages", "group", selected.id] : ["messages", selected.id];
    try {
      const results = [];
      for (const message of selectedMessages) {
        const response = selected.type === "group" ? await messageService.deleteGroupMessage(message.id, scope) : await messageService.deleteMessage(message.id, scope);
        results.push({ id: message.id, data: response.data.data });
      }
      queryClient.setQueryData(cacheKey, (current) => {
        if (!current) return current;
        if (scope === "me") return { ...current, messages: current.messages.filter((message) => !selectedMessages.some((selectedMessage) => selectedMessage.id === message.id)) };
        return { ...current, messages: current.messages.map((message) => {
          const result = results.find((item) => item.id === message.id);
          if (!result) return message;
          return { ...message, ...(result.data.message || {}), deletedAt: result.data.message?.deletedAt || result.data.deletedAt || new Date().toISOString(), body: "This message was deleted", reactions: [] };
        }) };
      });
      setBulkDeleteDialog(null);
      setForwardSelection(new Set());
      queryClient.invalidateQueries({ queryKey: ["messages", "conversations"] });
    } catch (requestError) {
      await queryClient.invalidateQueries({ queryKey: cacheKey });
      setError(requestError.response?.data?.message || "Some selected messages could not be deleted.");
    } finally {
      setActionBusy(false);
    }
  };
  const archiveSelectedConversation = async () => {
    if (!selected?.id || actionBusy) return;
    setActionBusy(true);
    setChatMenuOpen(false);
    setError("");
    try {
      const archived = !selected.archived;
      if (selected.type === "group") await messageService.archiveGroup(selected.id, archived);
      else await messageService.archiveConversation(selected.id, archived);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["messages", "groups"] }),
        queryClient.invalidateQueries({ queryKey: ["messages", "conversations"] }),
      ]);
      closeConversation();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not archive this chat.");
    } finally {
      setActionBusy(false);
    }
  };
  const muteSelectedConversation = async () => {
    if (!selected?.id || actionBusy) return;
    setActionBusy(true);
    setChatMenuOpen(false);
    setError("");
    try {
      const muted = !selectedConversationMuted;
      if (selected.type === "group") await messageService.muteGroup(selected.id, muted);
      else await messageService.muteConversation(selected.id, muted);
      setSelected((current) => current ? { ...current, muted } : current);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["messages", "groups"] }),
        queryClient.invalidateQueries({ queryKey: ["messages", "conversations"] }),
      ]);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not update notification settings.");
    } finally {
      setActionBusy(false);
    }
  };
  const pinSelectedGroup = async () => {
    if (selected?.type !== "group" || actionBusy) return;
    setActionBusy(true);
    try {
      const pinnedToProfile = !participant?.pinnedToProfile;
      await messageService.pinGroupToProfile(selected.id, pinnedToProfile);
      await queryClient.invalidateQueries({ queryKey: ["messages", "groups"] });
      await messagesQuery.refetch();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not update the group on your profile.");
    } finally {
      setActionBusy(false);
    }
  };
  const copyMessage = async (message) => {
    try {
      await navigator.clipboard.writeText(message.body || "");
      setMessageMenu(null);
    } catch {
      setError("Could not copy this message.");
    }
  };
  const shareQuestionReplyAsStory = (message) => {
    const content = questionReplyStoryContent(message);
    if (!content) {
      setError("This answer cannot be shared as a story.");
      return;
    }
    setMessageMenu(null);
    setReactionFor(null);
    setStoryShareContent(content);
  };
  const submitReport = async (event) => {
    event.preventDefault();
    if (!reportTarget) return;
    setActionBusy(true);
    setError("");
    setReportError("");
    try {
      const payload = { reason: reportReason, details: reportDetails };
      if (reportTarget.type === "message") {
        if (selected.type === "group") await messageService.reportGroupMessage(reportTarget.message.id, payload);
        else await messageService.reportMessage(reportTarget.message.id, payload);
      } else if (reportTarget.type === "direct-access") await messageService.disputeDirectAccess(directAccessWindow.id, payload);
      else await messageService.reportConversation(selected.id, payload);
      setReportTarget(null);
      setReportSubmitted(true);
      setReportReason("SPAM");
      setReportDetails("");
    } catch (requestError) {
      setReportError(requestError.response?.data?.message || "Could not submit this report.");
    } finally {
      setActionBusy(false);
    }
  };
  const submitConversationReport = async (reason) => {
    if (!selected?.id || actionBusy) return;
    setActionBusy(true);
    setError("");
    setReportError("");
    try {
      await messageService.reportConversation(selected.id, { reason, details: "" });
      setReportTarget(null);
      setConversationReportOpen(false);
      setReportReason("SPAM");
      setReportSubmitted(true);
    } catch (requestError) {
      setReportError(requestError.response?.data?.message || "Could not submit this report.");
    } finally {
      setActionBusy(false);
    }
  };
  const openStoryReply = async (reply, knownExpired = false) => {
    if (reply.worldId) { navigate(`/world/${encodeURIComponent(reply.worldId)}`); return; }
    if (knownExpired) return setStoryViewer({ expired: true });
    setStoryViewer({ loading: true });
    try { setStoryViewer({ story: await storyService.getStory(reply.storyId) }); }
    catch (requestError) { const expired = [404, 410].includes(requestError.response?.status); if (expired) setExpiredStoryIds((current) => new Set(current).add(reply.storyId)); setStoryViewer({ expired, error: !expired }); }
  };

  return <div ref={messagesPageRef} className="messages-page relative h-full min-h-0 min-w-0 overflow-hidden bg-atseen-bg-2" data-chat-open={selected ? "true" : "false"}>
    {error && !selected ? <button className="absolute left-1/2 top-3 z-[120] max-w-[90%] -translate-x-1/2 rounded-full border border-red-400/25 bg-[#2a1115]/95 px-4 py-2 text-xs text-red-200 shadow-xl backdrop-blur" onClick={() => setError("")} role="alert" type="button">{error}</button> : null}
    {inboxDeleteConfirm ? <div className="message-delete-confirm-overlay absolute inset-0 z-[110] flex items-end bg-black/75" onMouseDown={(event) => { if (event.target === event.currentTarget && !requestBusy) setInboxDeleteConfirm(null); }} role="presentation"><section aria-labelledby="message-delete-confirm-title" aria-modal="true" className="message-delete-confirm-sheet" role="dialog"><div className="message-delete-confirm-grab" /><h2 id="message-delete-confirm-title">{inboxDeleteConfirm.type === "group" ? "Leave group?" : "Delete chat?"}</h2><p>{inboxDeleteConfirm.type === "group" ? `You will leave ${inboxDeleteConfirm.name || "this group"} and it will disappear from your inbox.` : `The conversation disappears from your inbox. ${inboxDeleteConfirm.participant?.displayName?.split(" ")[0] || "The other person"} keeps their copy.`}</p><button className="message-delete-confirm-action" disabled={requestBusy} onClick={() => removeInboxRow(inboxDeleteConfirm, true)} type="button">{requestBusy ? "Please wait…" : inboxDeleteConfirm.type === "group" ? "Leave Group" : "Delete"}</button><button className="message-delete-confirm-cancel" disabled={requestBusy} onClick={() => setInboxDeleteConfirm(null)} type="button">Cancel</button></section></div> : null}
    <div className="flex h-full min-h-0">
      {disappearingViewer ? <div aria-label={__msg("fan.disappearingMessageViewer")} aria-modal="true" className="absolute inset-0 z-[210] flex flex-col bg-black" role="dialog"><div className="absolute left-0 right-0 top-0 z-10 p-3"><div className="h-1 overflow-hidden rounded-full bg-white/25"><div className="h-full rounded-full bg-white" style={{ animation: disappearingViewer.disappearAfterSeconds === 0 ? "none" : `disappearing-progress ${disappearingViewer.disappearAfterSeconds}s linear forwards`, width: disappearingViewer.disappearAfterSeconds === 0 ? "100%" : undefined }} /></div><div className="mt-3 flex items-center gap-3"><FanAvatar name={participant?.displayName} size="h-9 w-9" src={participant?.avatarUrl} /><div className="min-w-0 flex-1"><b className="block truncate text-sm">{participant?.displayName}</b><span className="text-[10px] text-white/60">{disappearingViewer.disappearAfterSeconds === 0 ? "View once" : `${disappearingViewer.disappearAfterSeconds} seconds`}</span></div><button aria-label={__msg("fan.closeDisappearingMessage")} className="grid h-10 w-10 place-items-center rounded-full bg-white/10 text-xl" onClick={closeDisappearingViewer} type="button"><FiX /></button></div></div><button className="absolute bottom-4 left-1/2 z-20 -translate-x-1/2 rounded-full bg-white/15 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50" disabled={actionBusy} onClick={reportDisappearingContent} type="button">{actionBusy ? "Preserving report…" : "Report this disappearing content"}</button>{error ? <p role="alert" className="absolute bottom-16 left-5 right-5 z-20 rounded-xl bg-red-950/95 p-3 text-center text-xs text-red-100">{error}</p> : null}<div className="flex min-h-0 flex-1 items-center justify-center px-5 pb-24 pt-24">{disappearingViewer.mediaType === "image" && disappearingViewer.image ? <img alt={__msg("fan.disappearing")} className="max-h-full max-w-full rounded-xl object-contain" src={disappearingViewer.image.url} /> : disappearingViewer.mediaType === "video" && disappearingViewer.video ? <video autoPlay className="max-h-full max-w-full rounded-xl" controls playsInline src={disappearingViewer.video.url} /> : disappearingViewer.mediaType === "audio" && disappearingViewer.audio ? <div className="w-full max-w-md rounded-3xl bg-white/10 p-6"><p className="mb-4 text-center text-sm font-bold">{__msg("fan.voiceMessage")}</p><audio autoPlay className="w-full" controls controlsList="nodownload noplaybackrate" disableRemotePlayback onContextMenu={(event) => event.preventDefault()} src={disappearingViewer.audio.url} /></div> : disappearingViewer.mediaType === "gift" && disappearingViewer.gift ? <div className="text-center"><img alt={disappearingViewer.gift.name} className="mx-auto h-52 w-52 object-contain" src={disappearingViewer.gift.imageUrl} /><h2 className="mt-4 text-2xl font-black">{disappearingViewer.gift.name}</h2><p className="mt-2 font-bold text-atseen-warning"><img alt={__msg("profile.coins")} className="inline-block h-[1em] w-[1em] shrink-0 object-contain align-[-0.12em]" src="/brand/goldcoin.png" />{Number(disappearingViewer.gift.stars).toLocaleString()}</p></div> : <p className="max-w-xl whitespace-pre-wrap break-words text-center text-2xl font-semibold leading-relaxed">{disappearingViewer.body}</p>}</div>{disappearingViewer.mediaType !== "text" && disappearingViewer.body && !["Image", "Voice message", "Video note"].includes(disappearingViewer.body) ? <p className="absolute bottom-28 left-5 right-5 text-center text-sm">{disappearingViewer.body}</p> : null}</div> : null}
      {sharePickerOpen ? <div className="absolute inset-0 z-[80] flex items-end bg-black/75" onMouseDown={(event) => { if (event.target === event.currentTarget) closeSharePicker(); }}><section aria-modal="true" className="flex max-h-[78vh] w-full flex-col overflow-hidden rounded-t-[22px] border border-b-0 border-atseen-line bg-[#1b212c] px-5 pb-7 pt-2.5 shadow-2xl" role="dialog">
        <div className="mx-auto mb-4 h-1 w-8 shrink-0 rounded-full bg-white/35" />
        <div className="mb-3 flex shrink-0 items-center justify-between"><div><h2 className="text-lg font-black">{__msg("fanWeb.sendInMessage")}</h2><p className="mt-1 text-[11px] text-atseen-muted">{__msg("fan.chooseARecentChatGroupOrAnotherPerson")}</p></div><button aria-label={__msg("fan.closeSharePicker")} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/5" onClick={closeSharePicker} type="button"><FiX /></button></div>
        <label className="mb-3 flex shrink-0 items-center gap-2 rounded-xl border border-atseen-line bg-atseen-surface-2 px-3"><FiSearch className="text-atseen-muted" /><input autoFocus className="w-full bg-transparent py-2.5 text-sm outline-none" onChange={(event) => setSearch(event.target.value)} placeholder={__msg("fan.searchChatsAndPeople")} value={search} /></label>
        <div className="atseen-hide-scrollbar min-h-0 flex-1 overflow-y-auto">
          {filteredRecentShareTargets.length ? <><h3 className="sticky top-0 z-10 bg-[#1b212c] pb-2 pt-1 text-[10px] font-black uppercase tracking-[0.16em] text-atseen-muted">{__msg("fanWeb.recent")}</h3>{filteredRecentShareTargets.map((target) => { const isGroup = target.type === "group"; const person = isGroup ? { displayName: target.name, avatarUrl: target.avatarUrl } : target.participant; return <button className="flex w-full items-center gap-3 border-b border-white/[0.07] py-3 text-left last:border-0 hover:bg-white/[0.03]" key={`${isGroup ? "group" : "direct"}:${target.id}`} onClick={() => chooseShareTarget(target)} type="button"><Identity compact person={person} presence={isGroup ? null : presence[target.id]} subtitle={isGroup ? `${target.members?.length || 0} members` : target.lastMessage?.body || "Recent chat"} /><FiSend className="ml-auto shrink-0 text-atseen-blue" /></button>; })}</> : null}
          {remainingSharePeople.length ? <><h3 className="sticky top-0 z-10 mt-3 border-t border-white/[0.07] bg-[#1b212c] pb-2 pt-3 text-[10px] font-black uppercase tracking-[0.16em] text-atseen-muted">{__msg("fan.otherPeople")}</h3>{remainingSharePeople.map((person) => <button className="flex w-full items-center gap-3 border-b border-white/[0.07] py-3 text-left last:border-0 hover:bg-white/[0.03]" key={`person:${person.id}`} onClick={() => chooseShareTarget({ id: person.id, participant: person, type: "direct" })} type="button"><Identity compact person={person} presence={presence[person.id]} /><FiSend className="ml-auto shrink-0 text-atseen-blue" /></button>)}</> : null}
          {peopleQuery.isLoading ? <p className="p-5 text-center text-sm text-atseen-muted">{__msg("fan.loadingPeople")}</p> : null}
          {!peopleQuery.isLoading && !filteredRecentShareTargets.length && !remainingSharePeople.length ? <p className="p-8 text-center text-sm text-atseen-muted">{__msg("fan.noChatsOrPeopleFound")}</p> : null}
        </div>
      </section></div> : null}
      <aside className={`${selected ? "hidden" : "flex"} h-full min-h-0 w-full flex-col`}>
        <header className="message-inbox-header flex items-center gap-2 px-3 pb-3 pt-3 sm:px-5 sm:pb-4 sm:pt-5">
          <p className="message-inbox-handle min-w-0 flex-1 truncate text-center text-sm font-black text-atseen-blue"><bdi dir="ltr">@{user?.username || user?.name || "you"}</bdi></p>
          <button aria-label={__msg("fan.newMessage")} className="grid h-11 w-11 place-items-center rounded-full border border-atseen-line bg-atseen-surface text-lg text-atseen-muted transition hover:border-atseen-blue/50 hover:text-white" onClick={() => setNewChat(true)}><FiPlus /></button>
          <button aria-label={__msg("Open activity")} className="relative grid h-11 w-11 place-items-center rounded-full border border-atseen-line bg-atseen-surface text-atseen-blue" onClick={() => navigate("/activity")} type="button"><ActivitySparkMark className="h-6 w-6" />{unreadActivityCount > 0 ? <span className="activity-count-badge">{unreadActivityCount > 99 ? "99+" : unreadActivityCount}</span> : null}</button>
        </header>
        <div aria-hidden={inboxScrolled} className={`message-story-strip atseen-hide-scrollbar ${inboxScrolled ? "is-collapsed" : ""}`}>
          <button className="message-story-person" onClick={() => navigate(`/profile/${encodeURIComponent(user?.username || "")}`)} type="button"><span className="message-story-ring"><FanAvatar name={user?.name || user?.username} size="h-[54px] w-[54px]" src={user?.avatar || user?.avatarUrl} /></span><small>{__msg("You")}</small></button>
          {inboxStoryPeople.map((person) => <button className="message-story-person" key={person.id} onClick={() => chooseConversation({ id: person.id, participant: person, type: "direct" })} type="button"><span className="message-story-ring"><FanAvatar name={person.displayName || person.username} size="h-[54px] w-[54px]" src={person.avatarUrl} /></span><small>{person.username || person.displayName}</small></button>)}
        </div>
        <label className="message-inbox-search"><FiSearch /><input aria-label={__msg("Search")} onChange={(event) => setInboxSearch(event.target.value)} placeholder={__msg("Search")} type="search" value={inboxSearch} /></label>
        <div className="mx-3 flex items-center gap-3 sm:mx-5">
          <nav aria-label={__msg("Message inbox tabs")} className="message-folder-tabs grid min-w-0 flex-1 grid-cols-4 rounded-xl border border-atseen-line bg-atseen-surface p-1">
            {([{ id: "all", label: __msg("All") }, { id: "groups", label: __msg("Groups") }, { id: "requests", label: __msg("Requests") }, { id: "direct", label: __msg("language.directAccess") }]).map((tab) => {
              const count = tab.id === "requests"
                ? conversations.filter((item) => item.status === "REQUEST" && item.requestReceived).length
                : tab.id === "groups" ? (groupsQuery.data || []).filter((item) => !item.archived && Number(item.unreadCount) > 0).length
                : tab.id === "direct"
                  ? directConversations.filter((item) => (
                    (creatorMode ? String(item.creatorId) === myId : String(item.fanId) === myId)
                    && directAccessIsActionable(item, directAccessNow)
                  )).length
                  : 0;
              return <button className={`message-inbox-tab min-w-0 rounded-lg px-1 py-2.5 text-[10px] font-bold transition min-[390px]:px-2 min-[390px]:text-xs ${inboxTab === tab.id ? "bg-white/[0.09] text-white shadow-sm" : "text-atseen-muted hover:text-white"}`} key={tab.id} onClick={() => { setInboxTab(tab.id); if (tab.id !== "all") setInboxFilter("all"); }} type="button"><span className="break-words">{tab.label}</span>{count ? <span className="message-folder-count">{count}</span> : null}</button>;
            })}
          </nav>
          <button aria-label={__msg("Filter conversations")} className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border transition ${inboxFilter !== "all" ? "border-atseen-blue/40 bg-atseen-blue/10 text-atseen-blue" : "border-atseen-line bg-atseen-surface text-atseen-muted hover:text-white"}`} onClick={() => setFilterSheetOpen(true)} type="button"><FiFilter /></button>
        </div>
        {inboxTab === "requests" ? <p className="px-5 pb-2 pt-3 text-[10px] leading-4 text-atseen-muted">{__msg("fan.peopleYouDonTFollowYetTheyWonT")}</p> : null}
        {filterSheetOpen ? <div className="message-filter-overlay fixed inset-0 z-[100] flex items-end bg-black/70" onMouseDown={(event) => { if (event.target === event.currentTarget) setFilterSheetOpen(false); }} style={filterSheetPosition}>
          <section aria-labelledby="message-filter-title" aria-modal="true" className="message-filter-sheet w-full rounded-t-[22px] border border-b-0 border-atseen-line bg-[#0d1015] px-5 pb-7 pt-2 shadow-[0_-24px_70px_rgba(0,0,0,.58)]" role="dialog">
            <div className="mx-auto mb-3 h-1 w-8 rounded-full bg-white/35" />
            <div className="flex items-center justify-between"><h2 className="text-xl font-black" id="message-filter-title">{__msg("fan.filter")}</h2><button aria-label={__msg("fanWeb.closeFilters")} className="grid h-9 w-9 place-items-center rounded-full text-atseen-muted hover:bg-white/5 hover:text-white" onClick={() => setFilterSheetOpen(false)} type="button"><FiX /></button></div>
            <div className="mt-3 max-h-[70dvh] overflow-y-auto">
              {INBOX_FILTERS.filter((item) => !item.creatorOnly || creatorMode).map((item) => {
                const Icon = item.icon;
                return <button className={`flex min-h-[50px] w-full items-center gap-4 border-b border-white/[0.07] px-2 py-2 text-left last:border-0 ${item.id === "members" ? "mt-1 border-t pt-3" : ""}`} key={item.id} onClick={() => { setInboxFilter(item.id); setInboxTab("all"); setShowArchived(false); setFilterSheetOpen(false); }} type="button">
                  <Icon className={inboxFilter === item.id ? "text-atseen-blue" : "text-atseen-muted"} />
                  <span className="min-w-0 flex-1"><strong className="block text-sm font-bold">{item.label}</strong>{item.subtitle ? <small className="mt-0.5 block text-[11px] text-atseen-muted">{item.subtitle}</small> : null}</span>
                  {inboxFilter === item.id ? <FiCheck className="text-atseen-blue" /> : null}
                </button>;
              })}
            </div>
          </section>
        </div> : null}
        <div className="atseen-hide-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain" onPointerDown={(event) => { inboxScrollInteractionRef.current = true; inboxPointerYRef.current = event.clientY; }} onPointerMove={(event) => { if (inboxPointerYRef.current === null) return; const delta = event.clientY - inboxPointerYRef.current; const now = Date.now(); if (now < inboxScrollLockUntilRef.current || Math.abs(delta) < 10) return; if (delta > 0 && inboxScrolled) { inboxScrollLockUntilRef.current = now + 320; setInboxScrolled(false); } else if (delta < 0 && !inboxScrolled) { inboxScrollLockUntilRef.current = now + 320; setInboxScrolled(true); } inboxPointerYRef.current = event.clientY; }} onPointerUp={() => { inboxPointerYRef.current = null; }} onPointerCancel={() => { inboxPointerYRef.current = null; }} onScroll={(event) => { const top = event.currentTarget.scrollTop; const previous = inboxLastScrollTopRef.current; const now = Date.now(); if (inboxScrollInteractionRef.current && now >= inboxScrollLockUntilRef.current) { if (top > previous + 5 && !inboxScrolled) { inboxScrollLockUntilRef.current = now + 280; setInboxScrolled(true); } else if ((top < previous - 5 || top <= 2) && inboxScrolled) { inboxScrollLockUntilRef.current = now + 280; setInboxScrolled(false); } } inboxLastScrollTopRef.current = top; }} onWheel={(event) => { inboxScrollInteractionRef.current = true; const now = Date.now(); if (now < inboxScrollLockUntilRef.current || Math.abs(event.deltaY) < 4) return; if (event.deltaY < 0 && inboxScrolled) { inboxScrollLockUntilRef.current = now + 320; setInboxScrolled(false); } else if (event.deltaY > 0 && !inboxScrolled) { inboxScrollLockUntilRef.current = now + 320; setInboxScrolled(true); } }}>
          {inboxTab === "direct" && creatorMode ? <button className="mx-5 mb-5 mt-3 flex w-[calc(100%-2.5rem)] items-center gap-3 rounded-xl border border-atseen-blue/25 bg-atseen-blue/[0.035] px-3 py-2.5 text-left transition hover:bg-atseen-blue/[0.07]" onClick={() => { setError(""); setDirectAccessSettings({ enabled: Boolean(creatorDirectAccessQuery.data?.configuredEnabled ?? creatorDirectAccessQuery.data?.enabled), priceStars: Number(creatorDirectAccessQuery.data?.priceStars || 100), callEnabled: Boolean(creatorDirectAccessQuery.data?.configuredCallEnabled ?? creatorDirectAccessQuery.data?.callEnabled), callPriceStars: Number(creatorDirectAccessQuery.data?.callPriceStars || 500), callDurationMinutes: Number(creatorDirectAccessQuery.data?.callDurationMinutes || 5), callAutoDeclineAway: Boolean(creatorDirectAccessQuery.data?.callAutoDeclineAway), callsAvailable: creatorDirectAccessQuery.data?.callsAvailable !== false, callsUnavailableReason: creatorDirectAccessQuery.data?.callsUnavailableReason || "" }); setDirectAccessSetupOpen(true); }} type="button"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-atseen-blue/10 text-xs text-atseen-blue"><FiSettings /></span><span className="min-w-0 flex-1"><span className="block text-[12px] font-bold text-atseen-blue">{__msg("fan.setUpDirectAccess")}</span><span className="mt-0.5 block text-[9px] text-atseen-muted">{__msg("fan.yourPricesForMessagesAndCalls")}</span></span></button> : null}
          {inboxTab === "direct" && directWindowsQuery.isLoading ? <p className="p-6 text-sm text-atseen-muted">{__msg("fan.loadingDirectAccess")}</p> : null}
          {inboxTab !== "direct" && conversationsQuery.isLoading ? <p className="p-6 text-sm text-atseen-muted">{__msg("fan.loadingConversations")}</p> : null}
          {conversationsQuery.isError ? <div className="p-6 text-sm text-atseen-danger"><p>{__msg("fan.conversationsAreUnavailable")}</p><button className="mt-3 rounded-full border border-atseen-danger/30 px-4 py-2 text-xs font-bold" onClick={() => conversationsQuery.refetch()} type="button">{__msg("activity.retry")}</button></div> : null}
          {inboxTab === "direct" ? directWindowSections.map((section) => section.items.length ? <section className="mb-7" key={section.label}><h2 className="px-5 pb-2 pt-1 text-[10px] font-black tracking-[0.16em] text-atseen-muted">{section.label} <span className="text-atseen-blue">{section.items.length}</span></h2>{section.items.map((windowItem) => {
            const other = directWindowParticipant(windowItem, myId);
            if (!other) return null;
            const hoursLeft = Math.max(1, Math.ceil((directAccessExpiresAt(windowItem) - directAccessNow) / 3600000));
            const viewerIsCreator = String(windowItem.creatorId) === myId;
            const incoming = viewerIsCreator && directAccessIsActionable(windowItem, directAccessNow);
            const expired = directAccessIsExpired(windowItem, directAccessNow);
            const answered = directAccessDisplayStatus(windowItem) === "Answered";
            const myStatus = directAccessDisplayStatus(windowItem, { includePending: true });
            return <button className="group flex w-full items-start gap-3 px-5 py-3 text-left transition hover:bg-white/[0.03]" key={windowItem.id} onClick={() => chooseConversation({ id: other.id, participant: other, directAccessWindowId: windowItem.id })} type="button">
              <FanAvatar className="mt-0.5 h-11 w-11 shrink-0" name={other.displayName || other.username} src={other.avatarUrl} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5"><strong className="message-username truncate text-[13px] leading-5 text-white">{other.username ? <bdi dir="ltr"><i className="identity-at">@</i>{other.username}</bdi> : other.displayName || "Member"}</strong>{presence[other.id]?.active_now ? <span className="h-1.5 w-1.5 rounded-full bg-atseen-blue" /> : null}</span>
                <span className="block truncate text-[11px] leading-5 text-atseen-muted">{incoming && windowItem.questionQuote ? `“${windowItem.questionQuote}”` : directWindowSnippet(windowItem, myId)}</span>
                <span className="mt-1 flex flex-wrap items-center gap-2 text-[9px]">
                  {incoming ? <><span className="rounded-full bg-[#202734] px-2 py-1 font-bold text-atseen-muted">Message · {windowItem.settlementStatus === "INCLUDED" ? __msg("profile.included") : <><img alt={__msg("profile.coins")} className="inline-block h-[1em] w-[1em] shrink-0 object-contain align-[-0.12em]" src="/brand/goldcoin.png" />{windowItem.priceStars}</>}</span>{windowItem.settlementStatus !== "INCLUDED" ? <span className="font-bold text-atseen-success">≈ ${Number(windowItem.creatorNetUsd || 0).toFixed(2)} {__msg("messages.toYou")}</span> : null}<span className="text-atseen-muted">◷ {hoursLeft}{__msg("fan.hLeft")}</span></> : null}
                  {viewerIsCreator && expired ? <span className="rounded-full bg-atseen-success/10 px-2 py-1 font-bold text-atseen-success">{windowItem.settlementStatus === "REFUNDED" || windowItem.refundedAt ? `${__msg("Expired")} · ${__msg("Refunded")}` : __msg("Expired")}</span> : null}
                  {viewerIsCreator && answered ? <span className="rounded-full bg-[#202734] px-2 py-1 font-bold text-atseen-muted">+${Number(windowItem.creatorNetUsd || 0).toFixed(2)} {__msg("social.earned")}</span> : null}
                </span>
              </span>
              <span className="ml-auto flex shrink-0 flex-col items-end gap-2"><span className="text-[10px] text-atseen-muted">{inboxTime(windowItem.latestMessage?.createdAt || windowItem.updatedAt || windowItem.createdAt)}</span>{!viewerIsCreator ? <span className={`rounded-full px-2.5 py-1 text-[9px] font-black ${myStatus === "Answered" ? "bg-atseen-blue/10 text-atseen-blue" : myStatus === "Refunded" ? "bg-atseen-success/10 text-atseen-success" : "bg-white/[0.07] text-atseen-muted"}`}>{myStatus}</span> : null}</span>
            </button>;
          })}</section> : null) : null}
          {inboxTab === "direct" && !directWindowsQuery.isLoading && !directConversations.length ? <div className="grid place-items-center px-8 py-20 text-center"><FiMessageCircle className="text-4xl text-atseen-blue" /><h2 className="mt-4 font-bold">{user?.role === "fan" ? "No Priority messages" : "No Direct Access messages"}</h2><p className="mt-2 text-sm text-atseen-muted">{__msg("fan.directAccessConversationsWillAppearHere")}</p></div> : null}
          {inboxTab === "all" && inboxFilter === "all" && archivedConversations.length ? <button className="flex w-full items-center gap-3 px-5 py-3 text-left text-sm hover:bg-white/[0.03]" onClick={() => setShowArchived((current) => !current)} type="button"><span className="grid h-10 w-10 place-items-center rounded-full border border-atseen-line bg-white/[0.03] text-atseen-muted"><FiArchive /></span><span className="flex-1 font-bold">{showArchived ? __msg("Back to messages") : __msg("Archived")}</span><span className="text-xs text-atseen-muted">{archivedConversations.length}</span></button> : null}
          {inboxTab !== "direct" && !conversationsQuery.isLoading && !shownConversations.length ? <div className="grid place-items-center px-8 py-20 text-center"><FiMessageCircle className="text-4xl text-atseen-blue" /><h2 className="mt-4 font-bold">{inboxTab === "requests" ? "No message requests" : inboxFilter !== "all" ? "No matching conversations" : "No conversations yet"}</h2><p className="mt-2 text-sm text-atseen-muted">{inboxTab === "requests" ? "Messages from non-following fans appear here." : inboxFilter !== "all" ? "Try another filter or return to All." : user?.role === "fan" ? "Start a private chat with a creator." : "Accepted fan conversations appear here."}</p>{inboxFilter !== "all" ? <button className="mt-4 rounded-full border border-atseen-blue/35 px-4 py-2 text-xs font-bold text-atseen-blue" onClick={() => setInboxFilter("all")} type="button">{__msg("fan.showAll")}</button> : null}</div> : null}
          {inboxTab === "requests" ? shownConversations.map((conversation) => {
            const person = conversation.participant;
            const last = conversation.lastMessage;
            return <article className="flex flex-col items-stretch gap-3 px-3 py-4 min-[480px]:flex-row min-[480px]:items-center sm:px-5" key={`request:${conversation.id}`}>
              <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => chooseConversation(conversation)} type="button"><Identity compact person={person} presence={presence[person.id]} subtitle={last?.body ? __systemMessage(last.body) : __msg("Message request")} /></button>
              <div className="flex shrink-0 items-center gap-2 max-[479px]:pl-12">
                <span className="mr-auto text-[10px] text-atseen-muted min-[480px]:mr-1">{inboxTime(last?.createdAt)}</span>
                <button className="min-h-10 rounded-full bg-atseen-blue px-4 py-2 text-xs font-black text-atseen-bg shadow-[0_7px_18px_rgba(112,169,255,0.25)] disabled:opacity-50" disabled={requestBusy} onClick={() => handleInboxRequest(conversation, true)} type="button">{__msg("fan.accept")}</button>
                <button className="min-h-10 rounded-full border border-atseen-line bg-atseen-surface-2 px-4 py-2 text-xs font-bold text-white disabled:opacity-50" disabled={requestBusy} onClick={() => handleInboxRequest(conversation, false)} type="button">{__msg("posts.delete")}</button>
              </div>
            </article>;
          }) : (showArchived && inboxTab === "all" ? archivedConversations : shownConversations).map((conversation) => {
            const isGroup = conversation.type === "group";
            const rowPerson = isGroup ? { displayName: conversation.name, avatarUrl: conversation.avatarUrl } : conversation.participant;
            const last = conversation.lastMessage;
            const subtitle = !last ? __msg("No messages yet") : last.deletedAt ? last.senderId === myId ? __msg("You deleted this message") : __msg("This message was deleted") : `${isGroup && last.sender?.displayName ? `${last.senderId === myId ? __msg("You") : last.sender.displayName.split(" ")[0]}: ` : ""}${localizedInboxBody(last.body)}`;
            const requestPending = conversation.status === "REQUEST";
            const selectedRow = selected?.id === conversation.id && (selected?.directAccessWindowId || null) === (conversation.directAccessWindowId || null);
            return <div className={`message-inbox-row relative flex w-full items-center px-3 transition hover:bg-white/[0.03] ${selectedRow ? "bg-atseen-blue/10" : ""}`} key={isGroup ? `group:${conversation.id}` : conversation.directAccessWindowId ? `direct-access:${conversation.directAccessWindowId}` : `direct:${conversation.id}`}>
              <button className="flex min-w-0 flex-1 touch-pan-y items-center gap-3 py-2 pl-1 pr-2 text-left" onClick={() => openInboxConversation(conversation)} onContextMenu={(event) => { event.preventDefault(); setInboxRowMenu(conversation); }} onPointerCancel={endInboxHold} onPointerDown={(event) => beginInboxHold(event, conversation)} onPointerMove={moveInboxHold} onPointerUp={endInboxHold} type="button">
                <Identity compact person={rowPerson} presence={isGroup ? null : presence[rowPerson?.id]} showPresence={!isGroup} subtitle={subtitle} />
                <span className="ml-auto flex max-w-[95px] flex-col items-end gap-1">
                  <span className="message-inbox-time text-[10px] text-atseen-muted">{last?.senderId === myId && !isGroup ? <span className="message-read-ticks">{last.readAt && user?.read_receipts !== false ? "✓✓" : "✓"}</span> : null}{inboxTime(last?.createdAt)}</span>
                  <span className="message-row-state-icons">
                    {conversation.directAccessStatus ? <span className={`message-direct-access-state is-${conversation.directAccessStatus.toLowerCase()}`}>{__msg(conversation.directAccessStatus)}</span> : requestPending ? <span className="rounded-full bg-atseen-warning/10 px-2 py-0.5 text-[9px] font-black text-atseen-warning">{__msg("fan.pending")}</span> : conversation.manualUnread ? <span aria-label="Marked as unread" className={`message-unread-count is-manual ${conversation.muted ? "is-muted" : ""}`} /> : conversation.unreadCount ? <span className={`message-unread-count ${conversation.muted ? "is-muted" : ""}`}>{conversation.unreadCount}</span> : null}
                    {conversation.muted ? <FiVolumeX aria-label="Muted" /> : null}
                    {conversation.pinned ? <PiPushPinSimple aria-label="Pinned" className="message-pinned-icon" /> : null}
                  </span>
                </span>
              </button>
            </div>;
          })}
        </div>
      </aside>

      <main className={`${selected ? "flex" : "hidden"} relative isolate h-full min-h-0 min-w-0 flex-1 flex-col`}>
        {directAccessNotice ? <div className="message-direct-notice absolute left-1/2 top-16 z-[90] -translate-x-1/2 rounded-full border border-atseen-line bg-atseen-bg-2/95 px-4 py-2 text-xs font-bold text-atseen-muted shadow-xl backdrop-blur">{directAccessNotice}</div> : null}
        {chatInfoOpen && selected?.type !== "group" && participant ? <section className="absolute inset-0 z-[75] flex min-h-0 flex-col bg-atseen-bg" aria-label={`${participant.displayName} chat details`}>
          <header className="flex shrink-0 items-center justify-between px-5 py-5">
            <button aria-label={__msg("system.MessagesPage.b4981dff91")} className="grid h-11 w-11 place-items-center rounded-full bg-white/[0.045] text-lg text-atseen-text transition hover:bg-white/[0.08]" onClick={() => { setChatInfoMenuOpen(false); setChatInfoOpen(false); }} type="button"><FiArrowLeft /></button>
            <button aria-label={__msg("fan.chatOptions")} className="grid h-11 w-11 place-items-center rounded-full border border-atseen-line bg-white/[0.025] text-lg text-atseen-text transition hover:bg-white/[0.07]" onClick={() => setChatInfoMenuOpen(true)} type="button"><FiMoreHorizontal /></button>
          </header>
          <div className="atseen-hide-scrollbar min-h-0 flex-1 overflow-y-auto px-5 pb-10">
            <button className="mx-auto block text-center" onClick={() => participant.username && navigate(`/profile/${encodeURIComponent(participant.username)}`)} type="button">
              <span className="mx-auto block w-fit drop-shadow-[0_10px_26px_rgba(0,0,0,0.5)]"><FanAvatar name={participant.displayName} size="h-20 w-20" src={participant.avatarUrl} /></span>
              <span className="mt-3 flex items-center justify-center gap-1 text-xl font-black tracking-tight">{participant.displayName}<MemberCommentBadge author={participant} />{participant.isVerified ? <VerifiedBadge /> : null}</span>
              <span className="mt-2 flex items-center justify-center gap-2 text-[11px]"><span className="rounded-full bg-white/[0.05] px-2.5 py-1 text-atseen-text">{participant.atSeenActive ? __msg("constants.atSeen") : participant.statusLine === "At seen" ? "" : participant.statusLine || ""}</span><span className="text-atseen-muted">{liveReplyLabel}</span></span>
              <span className="mt-2 block text-[10px] font-bold text-atseen-blue">{__msg("system.MessagesPage.f4a7e4ed5b")}</span>
            </button>
            <nav className="mt-5 grid grid-cols-5 border-b border-atseen-line" aria-label={__msg("system.MessagesPage.476c5e21b3")}>
              {[['media', 'MEDIA'], ['voice', 'VOICE'], ['links', 'LINKS'], ['gifts', 'GIFTS'], ['groups', 'GROUPS']].map(([key, label]) => <button className={`relative min-w-0 py-3 text-[10px] font-black tracking-[0.06em] transition ${chatInfoTab === key ? "text-white" : "text-atseen-dim"}`} key={key} onClick={() => setChatInfoTab(key)} type="button">{label}{key === "gifts" && chatInfoGifts.length ? <span className="ml-1 text-atseen-warning">{chatInfoGifts.length}</span> : null}{chatInfoTab === key ? <span className="absolute inset-x-0 -bottom-px h-0.5 bg-atseen-blue" /> : null}</button>)}
            </nav>
            {chatInfoTab === "media" ? chatInfoMedia.length ? <div className="mt-3 grid grid-cols-3 gap-1">{chatInfoMedia.map((item) => <button className="relative aspect-square overflow-hidden rounded-lg bg-atseen-surface-2" key={item.id} onClick={() => setChatInfoPreview(item)} type="button">{item.type === "video" ? <><video className="h-full w-full object-cover" muted preload="metadata" src={item.url} /><span className="absolute inset-0 grid place-items-center bg-black/15 text-white"><FiPlay /></span></> : <img alt={__msg("fan.sharedInChat")} className="h-full w-full object-cover" loading="lazy" src={item.url} />}</button>)}</div> : <p className="py-10 text-center text-xs text-atseen-muted">{__msg("system.MessagesPage.d3939f88d0")}</p> : null}
            {chatInfoTab === "voice" ? chatInfoVoices.length ? <div className="divide-y divide-white/[0.05]">{chatInfoVoices.map((message) => <div className="py-3" key={message.id}><VoiceMessageBubble audio={message.audio} mine={message.senderId === myId} /><p className="mt-1 text-right text-[9px] text-atseen-dim">{new Date(message.createdAt).toLocaleDateString(__uiLocale())}</p></div>)}</div> : <p className="py-10 text-center text-xs text-atseen-muted">{__msg("system.MessagesPage.d09d6275a3")}</p> : null}
            {chatInfoTab === "links" ? chatInfoLinks.length ? <div className="divide-y divide-white/[0.05]">{chatInfoLinks.map((item) => <button className="flex w-full items-center gap-3 py-3 text-left" key={item.id} onClick={() => window.open(item.url, "_blank", "noopener,noreferrer")} type="button"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-atseen-blue/10 text-atseen-blue"><FiLink /></span><span className="min-w-0"><b className="block truncate text-xs">{item.url}</b><span className="mt-1 block text-[10px] text-atseen-muted">{__msg("system.MessagesPage.50d0d8dd11")} {new Date(item.message.createdAt).toLocaleDateString(__uiLocale())}</span></span></button>)}</div> : <p className="py-10 text-center text-xs text-atseen-muted">{__msg("system.MessagesPage.08ab7fd9f9")}</p> : null}
            {chatInfoTab === "gifts" ? chatInfoGifts.length ? <div className="mt-3 grid grid-cols-3 gap-2">{chatInfoGifts.map((message) => <button className="rounded-2xl bg-white/[0.035] p-3 text-center" key={message.id} onClick={() => setChatInfoPreview({ type: "gift", message })} type="button"><GiftArt className="mx-auto h-14 w-14" gift={message.gift} imageClassName="h-full w-full object-contain" /><b className="mt-2 block truncate text-[10px]">{message.gift.name}</b><span className="mt-1 block truncate text-[9px] text-atseen-muted">{message.senderId === myId ? "from you" : `from ${participant.displayName?.split(" ")[0]}`}</span></button>)}</div> : <div className="py-10 text-center text-xs text-atseen-muted"><p>{__msg("system.MessagesPage.682a0ee833")}</p><button className="mt-3 font-black text-atseen-blue" onClick={() => { setChatInfoOpen(false); setGiftOpen(true); }} type="button">{__msg("system.MessagesPage.7231c7bf12")}</button></div> : null}
            {chatInfoTab === "groups" ? chatInfoGroups.length ? <div className="divide-y divide-white/[0.05]">{chatInfoGroups.map((group) => <button className="flex w-full items-center gap-3 py-3 text-left" key={group.id} onClick={() => { setChatInfoOpen(false); chooseConversation({ ...group, id: group.id, type: "group" }); }} type="button"><FanAvatar name={group.name} size="h-10 w-10" src={group.avatarUrl} /><span className="min-w-0 flex-1"><b className="block truncate text-sm">{group.name}</b><span className="text-[10px] text-atseen-muted">{group.members?.length || 0} {__msg("discover.members")}</span></span><span className="text-atseen-muted">›</span></button>)}</div> : <p className="py-10 text-center text-xs text-atseen-muted">{__msg("system.MessagesPage.adcf3eac67")}</p> : null}
          </div>
          {chatInfoMenuOpen ? <div className="absolute inset-0 z-[85] flex items-end bg-black/75" onMouseDown={(event) => event.target === event.currentTarget && setChatInfoMenuOpen(false)} role="presentation"><section aria-modal="true" className="w-full rounded-t-[24px] border border-b-0 border-atseen-line bg-atseen-bg-2 px-5 pb-8 pt-2 shadow-2xl" role="dialog"><div className="mx-auto mb-5 h-1 w-8 rounded-full bg-white/30" /><h2 className="mb-2 text-lg font-black">{participant.displayName?.split(" ")[0]}</h2>{[
            [FiShare2, "Share profile", () => { setChatInfoMenuOpen(false); shareChatProfile(); }],
            [FiBell, selectedConversationMuted ? "Unmute notifications" : "Mute notifications", () => { setChatInfoMenuOpen(false); muteSelectedConversation(); }],
            [FiArchive, selected.archived ? "Unarchive chat" : "Archive chat", () => { setChatInfoMenuOpen(false); setChatInfoOpen(false); archiveSelectedConversation(); }],
            [FiFlag, "Report", () => { setChatInfoMenuOpen(false); setChatInfoOpen(false); setReportTarget({ type: "conversation" }); }],
            [FiTrash2, "Delete chat", () => { setChatInfoMenuOpen(false); deleteSelectedConversation(); }],
          ].map(([Icon, label, action]) => <button className="flex w-full items-center gap-4 border-b border-white/[0.07] py-3.5 text-left text-sm font-bold last:border-0" disabled={actionBusy} key={label} onClick={action} type="button"><Icon className="w-5 text-atseen-muted" />{label}</button>)}<button className="flex w-full items-center gap-4 py-3.5 text-left text-sm font-bold text-atseen-danger" disabled={actionBusy} onClick={() => { setChatInfoMenuOpen(false); toggleBlock(); }} type="button"><FiX className="w-5 rounded-full border border-current p-0.5" />{messagesQuery.data?.blockStatus?.blockedByMe ? `Unblock ${participant.displayName?.split(" ")[0]}` : `Block ${participant.displayName?.split(" ")[0]}`}</button></section></div> : null}
          {chatInfoPreview ? <div className="absolute inset-0 z-[90] grid place-items-center bg-black/95 p-5"><button aria-label={__msg("admin.closePreview")} className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/10" onClick={() => setChatInfoPreview(null)} type="button"><FiX /></button>{chatInfoPreview.type === "image" ? <img alt={__msg("system.MessagesPage.b5aa1c6697")} className="max-h-full max-w-full rounded-xl object-contain" src={chatInfoPreview.url} /> : chatInfoPreview.type === "video" ? <video autoPlay className="max-h-full max-w-full rounded-xl" controls src={chatInfoPreview.url} /> : <div className="text-center"><GiftArt className="mx-auto h-40 w-40" gift={chatInfoPreview.message.gift} imageClassName="h-full w-full object-contain" /><h2 className="mt-4 text-lg font-black">{chatInfoPreview.message.gift.name}</h2></div>}</div> : null}
        </section> : null}
        {selected ? <>
          <header className="relative z-50 flex shrink-0 items-center gap-1.5 overflow-visible border-b border-atseen-line bg-atseen-bg-2/95 px-2 py-2.5 backdrop-blur sm:gap-3 sm:px-4 sm:py-3">
            <button aria-label={__msg("fan.backToConversations")} className="grid h-9 w-9 shrink-0 place-items-center rounded-full transition hover:bg-white/5" onClick={closeConversation}><FiArrowLeft /></button>
            {participant ? <button className="message-chat-header-identity flex min-w-0 flex-1 items-center gap-2.5 rounded-xl text-left transition hover:bg-white/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-atseen-blue" onClick={() => { if (selected.type === "group") { setGroupInfoName(participant.displayName || ""); setGroupMemberPickerOpen(false); setGroupInfoOpen(true); } else { setChatInfoTab("media"); setChatInfoOpen(true); } }} type="button"><span className="relative shrink-0"><FanAvatar name={participant.displayName} size="h-10 w-10" src={participant.avatarUrl} />{selected.type !== "group" && selectedActiveNow ? <i className="message-presence-dot" aria-label={__msg("presence.activeNow")} /> : null}</span><span className="min-w-0"><span className="flex min-w-0 items-center gap-1 text-[15px] font-bold leading-5 text-white">{selected.type === "group" ? <span className="truncate">{participant.displayName}</span> : <span className="message-username truncate"><bdi dir="ltr"><i className="identity-at">@</i>{participant.username || participant.displayName}</bdi></span>}{participant.isVerified ? <VerifiedBadge /> : null}</span><span className="message-presence-line">{selected.type === "group" ? `${participant.members?.length || 0} members` : <>{selectedActiveNow ? <span className="message-active-now"><i />{__msg("presence.activeNow")}</span> : null}{participant.atSeenActive ? <span className="message-at-seen-pill"><FiEye />{__msg("constants.atSeen")}</span> : null}</>}</span></span></button> : null}
            {!socketConnected ? <span className="ml-auto hidden text-[10px] font-semibold text-atseen-warning sm:block">{__msg("fan.reconnecting")}</span> : null}
            {canCallParticipant ? <div className="flex shrink-0 items-center gap-1">
              <button aria-label={`Audio call ${participant.displayName}`} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm text-atseen-blue transition hover:bg-atseen-blue/10" onClick={() => startCall(participant, "AUDIO")} type="button"><FiPhone /></button>
            </div> : null}
            <div className="relative">
              <button aria-expanded={chatMenuOpen} aria-haspopup="dialog" aria-label={__msg("fan.chatOptions")} className="grid h-9 w-9 place-items-center rounded-full text-atseen-muted hover:bg-white/5 hover:text-white" data-chat-popover onClick={() => { setInboxRowMenu(null); setMessageMenu(null); setReactionFor(null); setChatMenuOpen((current) => !current); }} type="button"><FiMoreHorizontal /></button>
            </div>
          </header>
          {chatMenuOpen ? createPortal(<div className="message-chat-sheet-overlay" onMouseDown={(event) => event.target === event.currentTarget && setChatMenuOpen(false)} role="presentation"><section aria-label="Chat options" aria-modal="true" className="message-chat-actions-sheet" data-chat-popover role="dialog"><div className="message-chat-sheet-grab" /><h2>{selected.type === "group" ? participant?.displayName : participant?.username || participant?.displayName}</h2>{selected.type !== "group" ? <button disabled={actionBusy} onClick={() => { setChatMenuOpen(false); shareChatProfile(); }} type="button"><FiShare2 /><span>Share profile</span></button> : null}<button disabled={actionBusy} onClick={muteSelectedConversation} type="button"><FiVolumeX /><span>{selectedConversationMuted ? "Unmute notifications" : "Mute notifications"}</span></button>{selected.type === "group" ? <button disabled={actionBusy} onClick={() => { setChatMenuOpen(false); pinSelectedGroup(); }} type="button"><FiZap /><span>{participant?.pinnedToProfile ? "Remove from profile" : "Add group to profile"}</span></button> : null}<button disabled={actionBusy} onClick={archiveSelectedConversation} type="button"><FiArchive /><span>{selected.archived ? "Unarchive chat" : "Archive chat"}</span></button>{selected.type !== "group" ? <><button disabled={actionBusy} onClick={() => { setChatMenuOpen(false); setReportTarget({ type: "conversation" }); }} type="button"><FiFlag /><span>Report</span></button><button disabled={actionBusy} onClick={() => { setChatMenuOpen(false); setChatConfirm({ type: "delete" }); }} type="button"><FiTrash2 /><span>Delete chat</span></button><button className="is-danger" disabled={actionBusy} onClick={() => { setChatMenuOpen(false); messagesQuery.data?.blockStatus?.blockedByMe ? toggleBlock(true) : setChatConfirm({ type: "block" }); }} type="button"><FiCircle /><span>{messagesQuery.data?.blockStatus?.blockedByMe ? "Unblock" : `Block ${participant?.displayName?.split(" ")[0] || participant?.username || "account"}`}</span></button></> : null}</section></div>, messagesPageRef.current || document.body) : null}
          {awaitingFollowupCreatorReply ? <div className="shrink-0 border-b border-atseen-warning/20 bg-atseen-warning/[0.055] px-4 py-2 text-center text-[10px] text-atseen-warning"><b><img alt={__msg("profile.coins")} className="inline-block h-[1em] w-[1em] shrink-0 object-contain align-[-0.12em]" src="/brand/goldcoin.png" />{directAccessWindow.priceStars} {__msg("fan.held")}</b> {__msg("fan.awaitingCreatorReply")} {directAccessTimeLabel} {__msg("fan.03Used")}</div> : fanAwaitingFreeAskReply || creatorCanReplyToFreeFanAsk ? <div className="shrink-0 border-b border-atseen-warning/20 bg-atseen-warning/[0.055] px-4 py-2 text-center text-[10px] text-atseen-warning"><b>{__msg("fan.freeFollowUpPending")}</b> {__msg("fan.noStarsChargedYet")}</div> : creatorCanAnswerClosedPaidWindow ? <div className="shrink-0 border-b border-atseen-warning/20 bg-atseen-warning/[0.055] px-4 py-2 text-center text-[10px] text-atseen-warning"><b>{__msg("fan.33FanMessagesUsed")}</b> {__msg("fan.youCanStillAnswer")} {directAccessTimeLabel}</div> : directAccessEffectivelyClosed && !viewerIsDirectAccessFan ? <div className="shrink-0 border-b border-atseen-line/70 px-4 py-2 text-center text-[10px] text-atseen-muted"><b>Direct Access ended</b> {__msg("fan.historyRemainsReadable")}</div> : null}
          {selected.type !== "group" && messagesQuery.data?.requestReceived ? <div className="shrink-0 border-b border-atseen-warning/20 bg-atseen-warning/[0.06] px-4 py-2 text-center text-[11px] font-semibold text-atseen-warning">{__msg("fan.theyWonTKnowYouVeSeenItUntil")}</div> : null}
          {hasActiveDirectAccessWindow ? <div className="shrink-0 border-b border-atseen-line/70 bg-atseen-bg-2 px-3 py-2 text-center">
            <button className={`inline-flex max-w-full items-center gap-1.5 rounded-full border border-atseen-blue/35 bg-atseen-blue/[0.08] px-3 py-1.5 text-[10px] font-bold text-atseen-blue outline-none transition focus-visible:ring-2 focus-visible:ring-atseen-blue/70 ${directAccessChipPulse ? "scale-[1.03] bg-atseen-blue/[0.2] ring-2 ring-atseen-blue/60" : ""}`} ref={directAccessChipRef} type="button">
              <span>Direct Access · {directAccessHeaderHours} h · {directAccessMessagesUsed} {__msg("onboarding.of")} {directAccessMessageLimit} · {directAccessStatusLabel}</span>
            </button>
          </div> : null}
          <section className="atseen-hide-scrollbar relative z-0 min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[radial-gradient(circle_at_top,rgba(94,155,255,0.07),transparent_36%)] px-5 py-4 sm:px-6 sm:py-6" onLoadCapture={handleThreadMediaLoad} ref={threadRef}>
            {selected.type !== "group" && (participant?.statusLine || participant?.personalLine) ? <div className="mx-auto mb-7 max-w-sm px-5 py-1 text-center"><span className="inline-flex items-center gap-1.5 rounded-full border border-atseen-blue/35 bg-atseen-blue/[0.035] px-3 py-1 text-[10px] font-black text-atseen-blue"><FiEye className="text-[11px]" />{participant.statusLine || "At seen"}</span>{participant.personalLine ? <p className="mt-2 line-clamp-2 text-xs italic leading-5 text-white/80">“{participant.personalLine}”</p> : null}<p className="mt-0.5 text-[10px] text-atseen-muted">{liveReplyLabel}</p></div> : null}
            {viewerIsDirectAccessCreator && directAccessWindow?.settlementStatus === "HELD" ? <div className="mx-auto mb-4 max-w-sm rounded-2xl border border-atseen-warning/20 bg-atseen-warning/[0.06] px-4 py-3 text-center"><p className="text-xs font-black text-atseen-warning">{__msg("fan.answerHonestlyEarn")}{Number(directAccessWindow.creatorNetUsd || 0).toFixed(2)}</p><p className="mt-1 text-[10px] leading-4 text-atseen-muted">{__msg("fan.yourFirstReplyCompletesThisPaidRequestAndReleases")}</p></div> : null}
            {messagesQuery.data?.pageInfo?.hasMore ? <div className="mb-4 text-center"><button className="inline-flex items-center gap-2 rounded-full border border-atseen-line px-4 py-2 text-xs font-bold text-atseen-muted hover:border-atseen-blue/40 hover:text-white disabled:opacity-50" disabled={loadingOlder} onClick={loadOlder} type="button"><FiRefreshCw className={loadingOlder ? "animate-spin" : ""} />{loadingOlder ? "Loading…" : "Load older messages"}</button></div> : null}
            {selected.type !== "group" ? <p className="mx-auto mb-7 max-w-sm text-center text-[11px] leading-5 text-atseen-dim">{__msg("fan.textMessagesArePrivateBetweenYouAndThis")} {participant?.role === "creator" ? "creator" : "fan"}.</p> : null}
            {messagesQuery.isLoading ? <p className="text-center text-sm text-atseen-muted">{__msg("fan.loadingMessages")}</p> : null}
            {messagesQuery.isError ? <div className="mx-auto max-w-sm text-center text-sm text-atseen-danger"><p>{__msg("fan.messagesCouldNotBeLoaded")}</p><button className="mt-3 rounded-full border border-atseen-danger/30 px-4 py-2 text-xs font-bold" onClick={() => messagesQuery.refetch()} type="button">{__msg("activity.retry")}</button></div> : null}
            {!messagesQuery.isLoading && !messagesQuery.isError && !messages.length ? <div className="mx-auto max-w-sm py-16 text-center"><FiMessageCircle className="mx-auto text-4xl text-atseen-blue" /><h2 className="mt-4 font-bold">{__msg("fan.startTheConversation")}</h2><p className="mt-2 text-sm text-atseen-muted">{__msg("fan.sendAMessageWhenYouAreReady")}</p></div> : null}
            {conversationTimeline.map((timelineItem) => {
              if (timelineItem.kind === "call") {
                const item = timelineItem.call;
                const reschedulePending = Boolean(item.rescheduleRequestedBy);
                const confirmed = !reschedulePending && (Boolean(item.scheduledFor) || ["RINGING", "ACTIVE", "COMPLETED"].includes(item.status));
                const ended = ["DECLINED", "MISSED", "CANCELED", "FAILED"].includes(item.status);
                const canSchedule = !ended && ((!item.scheduledFor && item.recipient?.id === myId) || (reschedulePending && item.rescheduleRequestedBy !== myId));
                return <article className={`mx-auto mb-3 w-full rounded-[18px] border text-center ${confirmed ? "max-w-[214px] border-[#2c745b] bg-[#111923] px-[14px] py-[14px]" : ended ? "max-w-[214px] border-atseen-line bg-white/[0.02] px-4 py-4 opacity-70" : "max-w-[214px] border-atseen-blue/40 bg-atseen-blue/[0.035] px-4 py-4"}`} key={timelineItem.id}>
                  <span className={`mx-auto grid h-10 w-10 place-items-center rounded-full text-[17px] ${confirmed ? "bg-[#193b39] text-[#59d89b]" : "bg-atseen-blue/15 text-atseen-blue"}`}><FiPhone /></span>
                  <h3 className={`${confirmed ? "mt-[13px] text-[13px] leading-4" : "mt-3 text-sm"} font-black`}>{confirmed ? "Call confirmed ✦" : reschedulePending ? "Reschedule requested" : ended ? "Call unavailable" : "Call requested"}</h3>
                  {item.topic ? <p className={`${confirmed ? "mt-[3px] text-[9px] leading-3 text-white" : "mt-1 text-[10px] text-white/75"} line-clamp-2 italic`}>“{item.topic}”</p> : null}
                  {!confirmed ? <p className="mt-2 text-[9px] text-atseen-muted">{item.type === "VIDEO" ? "video" : "audio"} · <img alt={__msg("profile.coins")} className="inline-block h-[1em] w-[1em] shrink-0 object-contain align-[-0.12em]" src="/brand/goldcoin.png" />{item.priceStars} · {Math.round((item.durationLimitSeconds || 0) / 60)} {__msg("messages.min")}</p> : null}
                  <p className={`${confirmed ? "mt-2 text-[8px] leading-[11px] text-[#7898bd]" : "mt-1 text-[8px] leading-3 text-atseen-dim"}`}>{confirmed ? <>{callScheduleLabel(item.scheduledFor)} · <span className="text-[#d2a43d]"><img alt={__msg("profile.coins")} className="inline-block h-[1em] w-[1em] shrink-0 object-contain align-[-0.12em]" src="/brand/goldcoin.png" />{item.priceStars}</span> {__msg("fan.reminder10MinBefore")}</> : reschedulePending ? "The other person can choose a new time within 24h" : ended ? "This request is no longer active" : "Coins held · answer within 24h"}</p>
                  {confirmed ? <p className="mx-auto mt-2 max-w-[188px] text-[8px] leading-[11px] text-[#7895a5]">{__msg("fan.noShowByThemFullRefundOnceConnectedThe")} <button className="font-black text-[#73b9ff] hover:underline" disabled={schedulingCallId === item.id} onClick={async () => { setSchedulingCallId(item.id); setError(""); try { await callService.requestReschedule(item.id); await callHistoryQuery.refetch(); } catch (requestError) { setError(requestError.response?.data?.message || "Could not request a new time."); } finally { setSchedulingCallId(""); } }} type="button">{__msg("fan.reschedule")}</button></p> : null}
                  {canSchedule ? <div className="mt-3 border-t border-white/10 pt-3"><input className="w-full rounded-lg border border-atseen-line bg-atseen-bg px-2 py-2 text-[10px] text-white" max={new Date(Date.now() + (24 * 60 * 60 * 1000)).toISOString().slice(0, 16)} min={new Date(Date.now() + (5 * 60 * 1000)).toISOString().slice(0, 16)} onChange={(event) => setCallScheduleDrafts((current) => ({ ...current, [item.id]: event.target.value }))} type="datetime-local" value={callScheduleDrafts[item.id] || ""} /><button className="mt-2 w-full rounded-full bg-atseen-blue px-3 py-2 text-[10px] font-black text-atseen-bg disabled:opacity-40" disabled={!callScheduleDrafts[item.id] || schedulingCallId === item.id} onClick={async () => { setSchedulingCallId(item.id); setError(""); try { await callService.schedulePaidCall(item.id, new Date(callScheduleDrafts[item.id]).toISOString()); await callHistoryQuery.refetch(); } catch (requestError) { setError(requestError.response?.data?.message || "Could not schedule this call."); } finally { setSchedulingCallId(""); } }} type="button">{schedulingCallId === item.id ? "Confirming…" : reschedulePending ? "Confirm new time" : "Confirm call time"}</button></div> : null}
                </article>;
              }
              const message = timelineItem.message;
              const index = timelineItem.messageIndex;
              const mine = message.senderId === myId;
              const deleted = Boolean(message.deletedAt || message.deletedForEveryone);
              const disappearing = !deleted && message.disappearAfterSeconds != null;
              const dateLabel = chatDateLabel(message.createdAt);
              const startsDay = index === 0 || chatDateKey(messages[index - 1].createdAt) !== chatDateKey(message.createdAt);
              const groupedWithPrevious = !startsDay && messagesAreGrouped(messages[index - 1], message);
              const groupedWithNext = messagesAreGrouped(message, messages[index + 1]);
              const reactions = message.reactions || [];
              const viewerReaction = reactions.find((reaction) => String(reaction.userId) === String(myId))?.emoji || null;
              const groupedReactions = Object.entries(reactions.reduce((groups, reaction) => ({ ...groups, [reaction.emoji]: (groups[reaction.emoji] || 0) + 1 }), {}));
              const canShareQuestionReply = Boolean(!mine && message.storyReply?.questionPrompt && message.body && !message.id.startsWith("pending:"));
              const storyReaction = !deleted && message.storyReply && String(message.body || "").match(/^Reacted\s+(.+?)\s+to your story$/i);
              const storyUnavailable = Boolean(message.storyReply && (expiredStoryIds.has(message.storyReply.storyId) || (message.storyReply.expiresAt && new Date(message.storyReply.expiresAt).getTime() <= clock)));
              return <Fragment key={message.id}>
                {startsDay ? <div className="sticky top-2 z-20 my-5 flex items-center justify-center"><span className="rounded-full border border-atseen-line bg-atseen-bg-2/95 px-3 py-1.5 text-[10px] font-bold text-atseen-muted shadow-sm backdrop-blur">{dateLabel}</span></div> : null}
                <div className={`group flex rounded-2xl transition ${groupedWithNext ? "mb-0.5" : "mb-2"} ${!deleted && !disappearing && message.mediaType === "gift" ? "justify-center" : mine ? "justify-end" : "justify-start"} ${forwardSelection.has(message.id) ? "bg-atseen-blue/10 ring-1 ring-inset ring-atseen-blue/30" : ""}`} data-chat-date-label={dateLabel} onClick={!deleted && !disappearing && message.mediaType === "gift" && message.gift ? () => setReplayGift({ gift: message.gift, mine, note: message.body && message.body !== message.gift.name ? message.body : "" }) : forwardSelection.size && !message.id.startsWith("pending:") ? () => setForwardSelection((current) => { const next = new Set(current); if (next.has(message.id)) next.delete(message.id); else next.add(message.id); return next; }) : undefined}>
                <div className={`relative flex max-w-[76%] flex-col ${storyReaction ? "w-[160px] max-w-[48%]" : ""} ${!deleted && !disappearing && message.mediaType === "gift" ? "items-center" : mine ? "items-end" : "items-start"}`}>
                  <div className={`${message.mediaType === "gift" ? "message-gift-bubble" : message.mediaType === "audio" ? "message-voice-bubble !border-0 !p-0 !shadow-none" : message.mediaType === "video" ? "message-video-bubble !overflow-visible !border-0 !bg-transparent !p-0 !shadow-none" : storyReaction ? "min-w-0 overflow-visible bg-transparent p-0 shadow-none" : `min-w-[112px] rounded-[19px] px-4 py-2.5 text-sm leading-5 shadow-sm sm:min-w-[128px] ${mine ? `${groupedWithPrevious ? "rounded-tr-md" : ""} ${groupedWithNext ? "rounded-br-md" : "rounded-br-[19px]"} bg-atseen-blue font-medium text-atseen-bg shadow-atseen-blue/10` : `${groupedWithPrevious ? "rounded-tl-md" : ""} ${groupedWithNext ? "rounded-bl-md" : "rounded-bl-[19px]"} border border-white/10 bg-atseen-surface-2 text-atseen-text shadow-black/20`}`} touch-manipulation select-none`} data-message-id={message.id} style={message.mediaType === "video" ? { background: "transparent", border: 0, boxShadow: "none", padding: 0, overflow: "visible" } : undefined} onDoubleClick={() => reactToMessage(message, "❤️")} onPointerCancel={cancelReactionHold} onPointerDown={(event) => beginReactionHold(event, message)} onPointerMove={moveReactionHold} onPointerUp={(event) => endReactionHold(event, message)} title={__msg("system.MessagesPage.d9b87303fe")}>
                    {selected.type === "group" && !mine && !groupedWithPrevious && message.sender?.displayName ? <p className="mb-0.5 text-[10px] font-bold text-atseen-blue">{message.sender.displayName}</p> : null}
                    {message.replyTo ? <button className={`mb-2 block w-full rounded-xl border-l-2 px-3 py-1.5 text-left ${mine ? "border-atseen-bg/40 bg-atseen-bg/10 text-atseen-bg/70" : "border-atseen-blue bg-black/20 text-atseen-muted"}`} onClick={() => document.querySelector(`[data-message-id="${message.replyTo.id}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" })} type="button"><span className="block text-[10px] font-bold">{message.replyTo.senderId === myId ? "You" : participant?.displayName}</span><span className="block max-w-[230px] truncate text-xs">{message.replyTo.body}</span></button> : null}
                    {message.storyReply && !storyReaction ? <StoryReplyPreview forceExpired={expiredStoryIds.has(message.storyReply.storyId)} mine={mine} onOpen={openStoryReply} reply={message.storyReply} /> : null}
                    {message.forwarded ? <p className={`mb-1 text-[9px] italic ${mine ? "text-atseen-bg/55" : "text-atseen-muted"}`}>{__msg("fan.forwarded_aa6f80")}</p> : null}
                    {message.messageKind === "CREATOR_ASK" ? <p className={`mb-1 text-[9px] font-black uppercase tracking-[0.16em] ${mine ? "text-atseen-bg/65" : "text-atseen-blue"}`}>{__msg("fan.asksYou")}</p> : null}
                    {message.messageKind === "FAN_FREE_ASK" ? <p className={`mb-1 text-[9px] font-black uppercase tracking-[0.16em] ${mine ? "text-atseen-bg/65" : "text-atseen-warning"}`}>{__msg("fan.freeFollowUp")}</p> : null}
                    {storyReaction ? <div className={mine ? "text-right" : "text-left"}><p className="mb-1 whitespace-nowrap text-[10px] text-atseen-muted">{mine ? "You reacted to their story" : "Reacted to your story"}</p><button className={`relative inline-block h-44 w-28 overflow-hidden rounded-[14px] border border-white/10 bg-atseen-surface-2 shadow-lg ${storyUnavailable ? "cursor-default" : ""}`} disabled={storyUnavailable} onClick={() => openStoryReply(message.storyReply, storyUnavailable)} type="button">{storyUnavailable ? <span className="flex h-full w-full flex-col items-center justify-center bg-[#171b21] px-3 text-center"><span className="grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-lg text-atseen-muted">⌛</span><b className="mt-3 text-[11px] text-atseen-text">{__msg("fan.storyUnavailable")}</b><span className="mt-1 text-[9px] leading-3 text-atseen-muted">This story expired or was removed</span></span> : <img alt="Story reacted to" className="h-full w-full object-cover" onError={() => setExpiredStoryIds((current) => new Set(current).add(message.storyReply.storyId))} src={resolveMediaUrl(message.storyReply.imageUrl)} />}<span className="absolute bottom-1.5 right-2 text-[9px] font-bold text-white drop-shadow-md">{chatTimeLabel(message.createdAt, chatLanguage)}{mine ? " ✓✓" : ""}</span></button><span className={`-mt-3 block text-[28px] leading-none drop-shadow-lg ${mine ? "-mr-1 text-right" : "-ml-1 text-left"}`}>{storyReaction[1]}</span></div> : message.disappearAfterSeconds !== null ? <button className="flex min-w-48 items-center gap-3 py-1 text-left" disabled={mine || disappearingViewerBusy || Boolean(message.expiresAt && new Date(message.expiresAt).getTime() <= clock)} onClick={() => openDisappearingViewer(message)} type="button"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-atseen-blue/15 text-atseen-blue"><FiClock /></span><span><b className="block text-xs">{message.expiresAt && new Date(message.expiresAt).getTime() <= clock ? "Disappearing message expired" : message.openedAt ? "Disappearing message opened" : mine ? "Disappearing message sent" : "Open disappearing message"}</b><span className="mt-0.5 block text-[10px] text-atseen-muted">{message.disappearAfterSeconds === 0 ? "View once" : `${message.disappearAfterSeconds} seconds`}{!mine && !message.openedAt ? " · tap to view" : ""}</span></span></button> : message.deletedAt ? <p className="flex items-center gap-1.5 italic opacity-65"><FiTrash2 className="shrink-0" />{mine ? "You deleted this message" : "This message was deleted"}</p> : message.mediaType === "gift" && message.gift ? <div className="min-w-40 py-1 text-center"><GiftArt className="mx-auto h-24 w-24" gift={message.gift} imageClassName="h-full w-full object-contain" /><p className="mt-1 font-black" dir="auto">{message.gift.name}</p><p className="message-gift-from"><span>{mine ? "Gift from you" : `Gift from @${participant?.username || "user"}`}</span><span aria-hidden="true"> · </span><img alt={__msg("profile.coins")} className="inline-block h-[1em] w-[1em] object-contain align-[-0.12em]" src="/brand/goldcoin.png" /><span>{Number(message.gift.stars).toLocaleString()}</span></p>{message.body && message.body !== message.gift.name ? <p className={`mx-auto mt-2 max-w-52 border-t pt-2 text-left text-xs italic ${mine ? "border-atseen-bg/15 text-atseen-bg/80" : "border-white/10 text-atseen-text"}`}>“{message.body}”</p> : null}</div> : message.sharedContent ? <div><SharedContentMessageCard content={message.sharedContent} mine={mine} onOpen={openSharedContent} />{message.body && message.body !== defaultSharedBody(message) ? <p className="whitespace-pre-wrap break-words">{message.body}</p> : null}</div> : message.mediaType === "image" && message.image ? <div><img alt={__msg("fan.sharedInChat")} className="max-h-80 w-full rounded-xl object-cover" loading="lazy" src={message.image.url} />{message.body && message.body !== "Image" ? <p className="mt-2 whitespace-pre-wrap break-words">{message.body}</p> : null}</div> : message.mediaType === "audio" && message.audio ? <VoiceMessageBubble audio={message.audio} mine={mine} /> : message.mediaType === "video" && message.video ? <VideoNoteBubble mine={mine} video={message.video} /> : <MessageText body={message.body} mine={mine} />}
                    {!storyReaction ? <p className={`mt-0.5 flex items-center justify-end gap-1 text-right text-[9px] ${mine ? "text-atseen-bg/60" : "text-atseen-muted"}`}>
                      <span>{chatTimeLabel(message.createdAt, chatLanguage)}{mine && message.deliveryState === "sending" ? " · Sending…" : mine && message.deliveryState === "failed" ? " · Failed" : ""}</span>
                      {mine && message.deliveryState !== "sending" && message.deliveryState !== "failed" ? <span aria-label={selected.type === "group" ? (message.readBy || []).some(receipt => receipt.userId !== myId) ? "Read" : (message.deliveredBy || []).some(receipt => receipt.userId !== myId) ? "Delivered" : "Sent" : message.readAt ? "Read" : message.delivered ? "Delivered" : "Sent"} className="message-delivery-ticks font-black">{(selected.type === "group" ? (message.readBy || []).some(receipt => receipt.userId !== myId) : message.readAt) ? "\u2713\u2713" : "\u2713"}</span> : null}
                      {mine && message.deliveryState === "failed" ? <button className="inline-flex items-center gap-1 font-bold text-atseen-bg underline" onClick={() => retryText(message)} type="button"><FiRefreshCw /> {__msg("activity.retry")}</button> : null}
                    </p> : null}
                  </div>
                  {isGiftRequestMessage(message, mine) ? <button className="mt-2 inline-flex items-center gap-2 rounded-full border border-atseen-warning/40 bg-atseen-warning/10 px-4 py-2 text-xs font-black text-atseen-warning transition hover:bg-atseen-warning/15" onClick={() => { dismissGiftTip(); setGiftOpen(true); }} type="button"><FiGift /> {__msg("profile.sendAGift")}</button> : null}
                  {groupedReactions.length ? <div className={`-mt-1 flex flex-wrap gap-1 ${mine ? "mr-2 justify-end" : "ml-2"}`}>{groupedReactions.map(([emoji, count]) => {
                    const matching = reactions.filter((reaction) => reaction.emoji === emoji);
                    const reactionPerson = (userId) => selected.type === "group" ? participant?.members?.find((member) => member.id === userId) : participant;
                    const names = matching.map((reaction) => reaction.userId === myId ? "You" : reactionPerson(reaction.userId)?.displayName || "Participant");
                    const detailsOpen = reactionDetails?.messageId === message.id && reactionDetails?.emoji === emoji;
                    return <span className="relative" key={emoji}>
                      <button aria-expanded={detailsOpen} aria-label={`${emoji} reaction by ${names.join(" and ")}`} className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-xs shadow ${matching.some((reaction) => reaction.userId === myId) ? "border-atseen-blue bg-atseen-blue/20" : "border-atseen-line bg-atseen-bg-2"}`} onClick={() => setReactionDetails((current) => current?.messageId === message.id && current?.emoji === emoji ? null : { messageId: message.id, emoji })} title={names.join(", ")} type="button"><MessageReactionGlyph emoji={emoji} eyeClassName="h-3.5 w-3.5" />{count > 1 ? <span className="ml-1 text-[9px]">{count}</span> : null}</button>
                      {detailsOpen ? <span className={`absolute bottom-7 z-30 block min-w-40 rounded-xl border border-atseen-line bg-atseen-bg-2 p-2 text-left shadow-2xl ${mine ? "right-0" : "left-0"}`}>{matching.map((reaction) => {
                        const isMine = reaction.userId === myId;
                        const reactingPerson = reactionPerson(reaction.userId);
                        return <span className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs" key={reaction.userId}><FanAvatar name={isMine ? user?.name || "You" : reactingPerson?.displayName} size="h-6 w-6" src={isMine ? user?.avatar || user?.avatarUrl : reactingPerson?.avatarUrl} /><span className="min-w-0 flex-1 truncate font-semibold">{isMine ? "You" : reactingPerson?.displayName || "Participant"}</span><span><MessageReactionGlyph emoji={emoji} eyeClassName="h-4 w-4" /></span>{isMine ? <button className="ml-1 text-[10px] font-bold text-atseen-danger hover:underline" onClick={() => { setReactionDetails(null); reactToMessage(message, emoji); }} type="button">{__msg("profile.remove")}</button> : null}</span>;
                      })}<span className="block px-2 pt-1 text-[9px] text-atseen-dim">{matching.some((reaction) => reaction.userId === myId) ? "Remove is available for your reaction." : "Reactions from this chat."}</span></span> : null}
                    </span>;
                  })}</div> : null}
                  {!message.deletedAt && (reactionFor === message.id || messageMenu === message.id) ? <div className={`relative mt-1 flex items-center gap-0.5 text-atseen-muted ${mine ? "self-end flex-row-reverse" : "self-start"}`}>
                    {reactionFor === message.id && messageMenu !== message.id ? <div className={`absolute bottom-8 z-20 flex gap-1 rounded-full border border-atseen-line bg-atseen-bg-2 p-1.5 shadow-2xl ${mine ? "right-0" : "left-0"}`} data-chat-popover>{MESSAGE_REACTIONS.map((emoji) => { const selectedReaction = viewerReaction === emoji; return <button aria-label={`React with ${emoji}${selectedReaction ? ", selected" : ""}`} aria-pressed={selectedReaction} className={`grid h-8 w-8 place-items-center rounded-full text-lg transition hover:scale-110 ${selectedReaction ? "bg-atseen-blue/35 ring-1 ring-atseen-blue/50" : "hover:bg-white/10"}`} key={emoji} onClick={() => reactToMessage(message, emoji)} type="button"><MessageReactionGlyph emoji={emoji} eyeClassName="h-[21px] w-[21px]" /></button>; })}<button aria-label="Open all reactions" className="grid h-8 w-8 place-items-center rounded-full border border-white/10 text-lg font-medium text-atseen-muted hover:bg-white/10 hover:text-white" onClick={() => { setReactionPickerFor(message); setReactionFor(null); setMessageMenu(null); }} title="All reactions" type="button">+</button></div> : null}
                    {messageMenu === message.id ? createPortal(<div className="fixed inset-0 z-[240] flex items-center justify-center bg-black/65 px-4 py-6 backdrop-blur-md" data-chat-popover onMouseDown={(event) => { if (event.target === event.currentTarget) { setMessageMenu(null); setReactionFor(null); } }}><div className="flex max-h-full w-full max-w-[360px] flex-col"><div className="flex w-full shrink-0 items-center justify-between rounded-full border border-atseen-line bg-[#171b1f] p-1.5 shadow-2xl">{MESSAGE_REACTIONS.map((emoji) => { const selectedReaction = viewerReaction === emoji; return <button aria-label={`React with ${emoji}${selectedReaction ? ", selected" : ""}`} aria-pressed={selectedReaction} className={`grid h-9 w-9 place-items-center rounded-full text-xl transition hover:scale-110 ${selectedReaction ? "bg-atseen-blue/35 ring-1 ring-atseen-blue/50" : "hover:bg-white/10"}`} key={emoji} onClick={() => reactToMessage(message, emoji)} type="button"><MessageReactionGlyph emoji={emoji} eyeClassName="h-[23px] w-[23px]" /></button>; })}<button aria-label="Open all reactions" className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-2xl font-light text-atseen-muted hover:bg-white/15 hover:text-white" onClick={() => { setReactionPickerFor(message); setReactionFor(null); setMessageMenu(null); }} title="All reactions" type="button">+</button></div><div className={`flex shrink-0 py-5 ${mine ? "justify-end" : "justify-start"}`}><div className={`max-w-[76%] overflow-hidden rounded-[18px] px-4 py-3 text-sm shadow-xl ${mine ? "rounded-br-md bg-atseen-blue font-medium text-atseen-bg" : "rounded-bl-md border border-atseen-line bg-atseen-surface-2 text-atseen-text"}`}>{message.storyReply?.imageUrl ? <img alt="Selected story" className="mb-2 max-h-52 w-full rounded-xl object-cover" src={resolveMediaUrl(message.storyReply.imageUrl)} /> : message.image?.url ? <img alt="Selected message" className="mb-2 max-h-52 w-full rounded-xl object-cover" src={message.image.url} /> : null}{message.body ? <p className="whitespace-pre-wrap break-words">{message.body}</p> : <p className="italic opacity-70">{__msg("admin.mediaMessage")}</p>}<p className={`mt-1 text-right text-[9px] ${mine ? "text-atseen-bg/60" : "text-atseen-muted"}`}>{chatTimeLabel(message.createdAt, chatLanguage)}{mine ? " ✓✓" : ""}</p></div></div><div className={`min-h-0 w-[248px] overflow-y-auto rounded-2xl border border-atseen-line bg-[#202124] p-1.5 shadow-2xl ${mine ? "self-end" : "self-start"}`}>
                      <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs hover:bg-white/5" onClick={() => { setMessageMenu(null); setReactionFor(null); setReplyTo(message); }} type="button"><FiCornerUpLeft /> {__msg("fan.reply")}</button>
                      {message.body && !message.deletedAt ? <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs hover:bg-white/5" onClick={() => copyMessage(message)} type="button"><FiCopy /> {__msg("creator.copy")}</button> : null}
                      {canShareQuestionReply ? <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs hover:bg-white/5" onClick={() => shareQuestionReplyAsStory(message)} type="button"><FiCamera /> {__msg("fan.shareAsStory")}</button> : null}
                      {selected.type === "group" && mine ? <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs hover:bg-white/5" onClick={() => { setMessageMenu(null); setGroupMessageInfo(message); }} type="button">{__msg("fan.messageInfo")}</button> : null}
                      {!message.id.startsWith("pending:") ? <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs hover:bg-white/5" onClick={() => { setMessageMenu(null); setForwardSelection(new Set([message.id])); }} type="button"><FiShare2 /> {__msg("fan.selectMessages")}</button> : null}
                      {!message.id.startsWith("pending:") ? <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs hover:bg-white/5" disabled={actionBusy} onClick={() => { setMessageMenu(null); setForwardingMessage(message); }} type="button"><FiShare2 /> {__msg("fan.forward")}</button> : null}
                      {!message.id.startsWith("pending:") ? <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-atseen-danger hover:bg-white/5" disabled={actionBusy} onClick={() => { setMessageMenu(null); setDeleteDialog({ message, scope: null }); }} type="button"><FiTrash2 /> {__msg("posts.delete")}</button> : null}
                      {!mine ? <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-atseen-warning hover:bg-white/5" onClick={() => { setMessageMenu(null); setReportTarget({ type: "message", message }); }} type="button"><FiFlag /> {__msg("discover.report")}</button> : null}
                    </div></div></div>, document.querySelector(".messages-page") || document.body) : null}
                  </div> : null}
                </div>
              </div>
              </Fragment>;
            })}
            {renderLegacyCallCards && conversationCalls.map((item) => {
              const reschedulePending = Boolean(item.rescheduleRequestedBy);
              const confirmed = !reschedulePending && (Boolean(item.scheduledFor) || ["RINGING", "ACTIVE", "COMPLETED"].includes(item.status));
              const ended = ["DECLINED", "MISSED", "CANCELED", "FAILED"].includes(item.status);
              const canSchedule = !ended && ((!item.scheduledFor && item.recipient?.id === myId) || (reschedulePending && item.rescheduleRequestedBy !== myId));
              return <article className={`mx-auto mb-3 w-full rounded-[18px] border text-center ${confirmed ? "max-w-[214px] border-[#2c745b] bg-[#111923] px-[14px] py-[14px]" : ended ? "max-w-[214px] border-atseen-line bg-white/[0.02] px-4 py-4 opacity-70" : "max-w-[214px] border-atseen-blue/40 bg-atseen-blue/[0.035] px-4 py-4"}`} key={`call:${item.id}`}>
                <span className={`mx-auto grid h-10 w-10 place-items-center rounded-full text-[17px] ${confirmed ? "bg-[#193b39] text-[#59d89b]" : "bg-atseen-blue/15 text-atseen-blue"}`}><FiPhone /></span>
                <h3 className={`${confirmed ? "mt-[13px] text-[13px] leading-4" : "mt-3 text-sm"} font-black`}>{confirmed ? "Call confirmed ✦" : reschedulePending ? "Reschedule requested" : ended ? "Call unavailable" : "Call requested"}</h3>
                {item.topic ? <p className={`${confirmed ? "mt-[3px] text-[9px] leading-3 text-white" : "mt-1 text-[10px] text-white/75"} line-clamp-2 italic`}>“{item.topic}”</p> : null}
                {!confirmed ? <p className="mt-2 text-[9px] text-atseen-muted">{item.type === "VIDEO" ? "video" : "audio"} · <img alt={__msg("profile.coins")} className="inline-block h-[1em] w-[1em] shrink-0 object-contain align-[-0.12em]" src="/brand/goldcoin.png" />{item.priceStars} · {Math.round((item.durationLimitSeconds || 0) / 60)} {__msg("messages.min")}</p> : null}
                <p className={`${confirmed ? "mt-2 text-[8px] leading-[11px] text-[#7898bd]" : "mt-1 text-[8px] leading-3 text-atseen-dim"}`}>{confirmed ? <>{callScheduleLabel(item.scheduledFor)} · <span className="text-[#d2a43d]"><img alt={__msg("profile.coins")} className="inline-block h-[1em] w-[1em] shrink-0 object-contain align-[-0.12em]" src="/brand/goldcoin.png" />{item.priceStars}</span> {__msg("fan.reminder10MinBefore")}</> : reschedulePending ? "The other person can choose a new time within 24h" : ended ? "This request is no longer active" : "Coins held · answer within 24h"}</p>
                {confirmed ? <p className="mx-auto mt-2 max-w-[188px] text-[8px] leading-[11px] text-[#7895a5]">{__msg("fan.noShowByThemFullRefundOnceConnectedThe")} <button className="font-black text-[#73b9ff] hover:underline" disabled={schedulingCallId === item.id} onClick={async () => { setSchedulingCallId(item.id); setError(""); try { await callService.requestReschedule(item.id); await callHistoryQuery.refetch(); } catch (requestError) { setError(requestError.response?.data?.message || "Could not request a new time."); } finally { setSchedulingCallId(""); } }} type="button">{__msg("fan.reschedule")}</button></p> : null}
                {canSchedule ? <div className="mt-3 border-t border-white/10 pt-3"><input className="w-full rounded-lg border border-atseen-line bg-atseen-bg px-2 py-2 text-[10px] text-white" max={new Date(Date.now() + (24 * 60 * 60 * 1000)).toISOString().slice(0, 16)} min={new Date(Date.now() + (5 * 60 * 1000)).toISOString().slice(0, 16)} onChange={(event) => setCallScheduleDrafts((current) => ({ ...current, [item.id]: event.target.value }))} type="datetime-local" value={callScheduleDrafts[item.id] || ""} /><button className="mt-2 w-full rounded-full bg-atseen-blue px-3 py-2 text-[10px] font-black text-atseen-bg disabled:opacity-40" disabled={!callScheduleDrafts[item.id] || schedulingCallId === item.id} onClick={async () => { setSchedulingCallId(item.id); setError(""); try { await callService.schedulePaidCall(item.id, new Date(callScheduleDrafts[item.id]).toISOString()); await callHistoryQuery.refetch(); } catch (requestError) { setError(requestError.response?.data?.message || "Could not schedule this call."); } finally { setSchedulingCallId(""); } }} type="button">{schedulingCallId === item.id ? "Confirming…" : reschedulePending ? "Confirm new time" : "Confirm call time"}</button></div> : null}
              </article>;
            })}
            {creatorCanAskAgain ? <button className="mx-auto mt-3 block max-w-sm px-4 text-center text-[10px] leading-4 text-atseen-muted transition hover:text-atseen-blue" onClick={() => { setError(""); setCreatorAskMode(true); setDraft("What happened next?"); window.setTimeout(() => document.querySelector('.message-composer-form textarea[aria-label="Message"]')?.focus(), 0); }} type="button">Window ended · ask {participant?.displayName?.split(" ")[0] || "them"} a question — they see it free, replying opens a new window <img alt={__msg("profile.coins")} className="inline-block h-3 w-3 object-contain align-[-2px]" src="/brand/goldcoin.png" />{selectedDirectAccessOfferQuery.data?.priceStars || directAccessWindow?.priceStars || 100} ›</button> : null}
            <div ref={bottomRef} />
          </section>
          {forwardSelection.size ? <div className="flex shrink-0 items-center gap-2 border-t border-atseen-line bg-atseen-bg-2 p-3"><button className="rounded-full border border-atseen-line px-3 py-2 text-xs font-bold" onClick={() => setForwardSelection(new Set())} type="button">{__msg("admin.cancel")}</button><span className="min-w-0 flex-1 text-center text-xs font-bold text-atseen-blue">{forwardSelection.size} {__msg("admin.selected")}</span><button aria-label={__msg("fan.deleteSelectedMessages")} className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-atseen-danger/35 text-atseen-danger hover:bg-atseen-danger/10" onClick={() => { const selectedMessages = messages.filter((message) => forwardSelection.has(message.id) && !message.id.startsWith("pending:")); if (selectedMessages.length) setBulkDeleteDialog({ messages: selectedMessages }); }} type="button"><FiTrash2 /></button><button className="rounded-full bg-atseen-blue px-4 py-2 text-xs font-black text-atseen-bg" onClick={() => { const selectedMessages = messages.filter((message) => forwardSelection.has(message.id) && !message.id.startsWith("pending:")); setForwardingMessage({ id: selectedMessages[0]?.id, body: `${selectedMessages.length} messages selected`, messages: selectedMessages }); }} type="button">{__msg("fan.forward")}</button></div> : null}
          {!forwardSelection.size && (messagesQuery.data?.blockStatus?.blockedByMe || messagesQuery.data?.blockStatus?.blockedMe ? <div className="shrink-0 border-t border-atseen-line bg-atseen-bg-2 p-4 text-center"><p className="text-xs text-atseen-muted">{messagesQuery.data.blockStatus.blockedByMe ? "You blocked this account. Unblock them to send messages." : "Messaging is unavailable for this conversation."}</p>{messagesQuery.data.blockStatus.blockedByMe ? <button className="mt-3 rounded-full border border-atseen-blue/40 px-4 py-2 text-xs font-bold text-atseen-blue" disabled={actionBusy} onClick={toggleBlock} type="button">{__msg("fan.unblock")}</button> : null}</div> : messagesQuery.data?.conversationStatus === "REQUEST" && messagesQuery.data?.requestReceived ? <div className="shrink-0 border-t border-atseen-line bg-atseen-bg-2 p-3 sm:p-4">
            <p className="mb-3 text-center text-xs text-atseen-muted">{__msg("fan.acceptThisRequestBeforeReplying")}</p>
            {error ? <p className="mb-2 text-xs text-atseen-danger">{error}</p> : null}
            <div className="flex gap-2"><button className="flex-1 rounded-full border border-atseen-line py-3 text-sm font-bold" disabled={requestBusy} onClick={() => handleRequest(false)} type="button">{__msg("posts.delete")}</button><button className="flex-[1.4] rounded-full bg-atseen-blue py-3 text-sm font-bold text-atseen-bg" disabled={requestBusy} onClick={() => handleRequest(true)} type="button">{__msg("fan.accept")}</button></div>
          </div> : messagesQuery.data?.conversationStatus === "REQUEST" ? <div className="shrink-0 border-t border-atseen-line bg-atseen-bg-2 p-4 text-center text-xs text-atseen-muted">{__msg("fan.messageRequestSentYouCanContinueAfterTheyAccept")}</div> : fanCanOpenNewWindow ? <section className="shrink-0 border-t border-atseen-line bg-atseen-bg-2 px-5 pb-5 pt-3 text-center">{hasPendingCreatorAsk ? <p className="text-[12.5px] font-bold text-atseen-text">{participant?.displayName?.split(" ")[0] || "The creator"} asked you a question</p> : <p className="text-[11px] text-atseen-muted">Your window with {participant?.displayName?.split(" ")[0] || "this creator"} has ended</p>}<button className="mt-2 w-full rounded-full bg-atseen-blue px-4 py-3 text-[13.5px] font-black text-atseen-bg transition hover:brightness-110 disabled:opacity-50" disabled={directAccessBusy} onClick={hasPendingCreatorAsk ? async () => { setDirectAccessBusy(true); setError(""); try { const offer = await messageService.getDirectAccessOffer(selected.id).then((response) => response.data.data); await confirmDirectAccess("PAID", { ...offer, reopenQuestionId: latestCreatorAsk.id }); } catch (requestError) { setError(requestError.response?.data?.message || "Could not open the new window."); } finally { setDirectAccessBusy(false); } } : () => openDirectAccess(true)} type="button">{directAccessBusy ? "Opening…" : <>{hasPendingCreatorAsk ? "Answer · " : ""}New window · <img alt={__msg("profile.coins")} className="inline-block h-3.5 w-3.5 object-contain align-[-2px]" src="/brand/goldcoin.png" />{selectedDirectAccessOfferQuery.data?.priceStars || directAccessWindow?.priceStars || 100}</>}</button><p className="mt-2 text-[10px] text-atseen-dim">Reading the thread is always free</p></section> : <form className="message-composer-form relative shrink-0 border-t border-atseen-line bg-atseen-bg-2 p-3 sm:p-4" onSubmit={send}>
            {error ? <p className="mb-2 text-xs text-atseen-danger">{error}</p> : null}
            {disappearingOpen ? <section aria-labelledby="disappearing-message-title" aria-modal="true" className="absolute bottom-0 left-0 right-0 z-[95] overflow-hidden rounded-t-[24px] border border-b-0 border-atseen-line bg-[#1b212c] px-5 pb-7 pt-2.5 shadow-[0_-24px_70px_rgba(0,0,0,.65)]" role="dialog"><div className="mx-auto mb-5 h-1 w-8 rounded-full bg-white/35" /><div className="flex items-start justify-between gap-4"><div><h2 className="text-lg font-black" id="disappearing-message-title">{__msg("fan.disappearingMessage")}</h2><p className="mt-1 text-xs text-atseen-muted">{__msg("fan.theTimerStartsWhenTheyOpenIt")}</p></div><button aria-label={__msg("fan.closeDisappearingMessageOptions")} className="grid h-8 w-8 place-items-center rounded-full hover:bg-white/5" onClick={() => setDisappearingOpen(false)} type="button"><FiX /></button></div><div className="mt-4">{[[0, "View once"], [3, "3 seconds"], [10, "10 seconds"], [30, "30 seconds"], [null, "Off"]].map(([seconds, label]) => <button className="flex w-full items-center border-b border-white/[0.07] py-3.5 text-left text-sm font-bold last:border-0" key={label} onClick={() => { setDisappearAfterSeconds(seconds); setDisappearingOpen(false); }} type="button"><span className="flex-1">{label}</span>{disappearAfterSeconds === seconds ? <span className="text-atseen-blue">✓</span> : null}</button>)}</div><p className="mt-2 text-[10px] leading-4 text-atseen-muted">{__msg("fan.disappearingMessagesAreRemovedForBothPeopleAfterOpening")}</p></section> : null}
            {giftOpen && selected?.type !== "group" ? <StoryGiftPicker onClose={() => setGiftOpen(false)} onSent={() => { queryClient.invalidateQueries({ queryKey: ["messages", selected.id] }); queryClient.invalidateQueries({ queryKey: ["fan", "activity"] }); }} recipient={{ id: selected.id, name: participant?.displayName || "them", username: participant?.username, avatar: participant?.avatarUrl }} sourceType="DIRECT" /> : null}
            {replyTo ? <div className="mb-2 flex items-center gap-3 rounded-xl border-l-2 border-atseen-blue bg-atseen-surface-2 px-3 py-2"><FiCornerUpLeft className="shrink-0 text-atseen-blue" /><div className="min-w-0 flex-1"><p className="text-[10px] font-bold text-atseen-blue">{__msg("creator.replyingTo")} {replyTo.senderId === myId ? "yourself" : participant?.displayName}</p><p className="truncate text-xs text-atseen-muted">{replyTo.body}</p></div><button aria-label={__msg("fan.cancelReply")} className="grid h-7 w-7 shrink-0 place-items-center rounded-full hover:bg-white/5" onClick={() => setReplyTo(null)} type="button"><FiX /></button></div> : null}
            {fanCanOpenNewWindow ? <div className="mb-2 rounded-xl border border-atseen-blue/20 bg-atseen-blue/[0.04] px-3 py-2 text-center text-[11px] leading-5 text-atseen-muted"><b className="text-atseen-blue">{__msg("system.MessagesPage.d0a49922a6")}</b> {__msg("system.MessagesPage.6cc083a261")}</div> : null}
            {viewerIsDirectAccessFan && awaitingFollowupCreatorReply ? <div className="mb-2 rounded-xl border border-atseen-warning/20 bg-atseen-warning/[0.05] px-3 py-2 text-center text-[11px] leading-5 text-atseen-muted"><b className="text-atseen-warning">{__msg("fan.waitingForTheCreator")}</b> · <img alt={__msg("profile.coins")} className="inline-block h-[1em] w-[1em] shrink-0 object-contain align-[-0.12em]" src="/brand/goldcoin.png" />{directAccessWindow.priceStars} {__msg("fan.isHeldAndWillBeFullyRefundedIfThey")}</div> : null}
            {fanAwaitingFreeAskReply ? <div className="mb-2 rounded-xl border border-atseen-warning/20 bg-atseen-warning/[0.05] px-3 py-2 text-center text-[11px] leading-5 text-atseen-muted"><b className="text-atseen-warning">{__msg("fan.waitingForTheCreator")}</b> {__msg("fan.noStarsHaveBeenChargedTheConfiguredDirectAccess")}</div> : null}
            {creatorCanReplyToFreeFanAsk ? <div className="mb-2 rounded-xl border border-atseen-warning/20 bg-atseen-warning/[0.05] px-3 py-2 text-[11px] leading-5 text-atseen-muted"><b className="text-atseen-warning">{__msg("fan.freeFanQuestion")}</b> {__msg("fan.yourReplyOpensAndSettlesANewPaidWindow")}</div> : null}
            {viewerIsDirectAccessCreator && directAccessWindow?.settlementStatus === "HELD" ? <p className="mb-2 text-center text-[11px] text-atseen-dim">{__msg("fan.answerTheActualQuestionSpecificAndRealYourReply")}</p> : null}
            {directAccessFanLocked && !fanCanOpenNewWindow && !awaitingFollowupCreatorReply ? <p className="mb-2 text-center text-xs font-bold text-atseen-warning">{__msg("fan.thisDirectAccessWindowIsClosedItsMessageHistory")}</p> : null}
            {giftTipVisible && selected.type !== "group" ? <div className="relative mb-2 ml-24 flex max-w-xs items-start gap-3 rounded-2xl border border-atseen-warning/30 bg-[#211f1a] px-4 py-3 text-xs shadow-xl"><FiGift className="mt-0.5 shrink-0 text-atseen-warning" /><p className="min-w-0 flex-1 leading-5"><b className="block text-atseen-warning">{__msg("system.MessagesPage.134b685c51")}</b><span className="text-atseen-muted">{__msg("system.MessagesPage.5be241fc3c")}</span></p><button aria-label={__msg("system.MessagesPage.cc7890d068")} className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-atseen-muted hover:bg-white/5 hover:text-white" onClick={dismissGiftTip} type="button"><FiX /></button><span className="absolute -bottom-1.5 left-7 h-3 w-3 rotate-45 border-b border-r border-atseen-warning/30 bg-[#211f1a]" /></div> : null}
            {attachmentSheetOpen ? <div aria-hidden="true" className="message-attachment-dim" onClick={() => setAttachmentSheetOpen(false)} /> : null}
            {attachmentSheetOpen ? <section aria-label="Message attachments" aria-modal="true" className="message-attachment-sheet" role="dialog"><div className="message-attachment-grab" />
              {selected.type !== "group" ? <button className="message-attachment-row" onClick={() => { setAttachmentSheetOpen(false); setGiftOpen(false); setDisappearingOpen(true); }} type="button"><span className="message-attachment-icon"><FiClock /></span><span><b>Disappearing photo or message</b><small>Opens once, then it’s gone</small></span></button> : null}
              {selected.type !== "group" ? <button className="message-attachment-row" disabled={giftBusy || directAccessFanLocked} onClick={() => { setAttachmentSheetOpen(false); setGiftOpen(true); }} type="button"><span className="message-attachment-icon"><FiGift /></span><span><b>Gift</b><small>Something that lands</small></span></button> : null}
              <VideoNoteRecorder compact disabled={sending || directAccessFanLocked} onSend={async (blob, onProgress) => { await sendVideoNote(blob, onProgress); setAttachmentSheetOpen(false); }} triggerClassName="message-attachment-row w-full" triggerContent={<><span className="message-attachment-icon"><FiVideo /></span><span><b>Video circle</b><small>Up to 60 seconds</small></span></>} wrapperClassName="w-full" />
              {selected.type !== "group" ? <button className="message-attachment-row" disabled={directAccessBusy || directAccessFanLocked} onClick={() => { setAttachmentSheetOpen(false); openDirectAccess(); }} type="button"><span className="message-attachment-icon"><FiZap /></span><span><b>Priority message</b><small>Direct Access — guaranteed answer</small></span></button> : null}
            </section> : null}
            <div className="message-prototype-composer flex items-center gap-2">
              <input accept="image/jpeg,image/png,image/webp" aria-label={__msg("system.MessagesPage.7f23b28cb9")} className="hidden" onChange={chooseAttachment} ref={attachmentInputRef} type="file" />
              <button aria-expanded={attachmentSheetOpen} aria-label="Open attachment options" className="message-composer-plain-action" disabled={sending || directAccessFanLocked} onClick={() => { setGiftOpen(false); setDisappearingOpen(false); setAttachmentSheetOpen((current) => !current); }} type="button"><FiPaperclip />{attachmentProgress > 0 ? <span className="message-upload-progress">{attachmentProgress}%</span> : null}</button>
              <div className="flex min-w-0 flex-1 items-center rounded-full border border-atseen-line bg-[#171a1f] px-3">
                <textarea aria-label={__msg("discover.message")} className="max-h-28 min-h-10 min-w-0 flex-1 resize-none bg-transparent py-2.5 text-[16px] leading-5 outline-none placeholder:text-atseen-dim disabled:opacity-50" disabled={directAccessFanLocked} maxLength={2000} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); send(event); } }} placeholder={__msg("fan.message")} rows={1} value={draft} />
              </div>
              {draft.trim() ? <button aria-label={__msg("stories.sendMessage")} className="message-composer-send" disabled={sending || directAccessFanLocked}><FiSend /></button> : <VoiceRecorder compact disabled={sending || directAccessFanLocked} onSend={sendVoice} showVideo={false} />}
            </div>
            {selected?.type !== "group" && !directAccessWindow && selectedDirectAccessOfferQuery.data?.enabled ? <button className="mx-auto mt-2 block text-[10px] text-atseen-muted transition hover:text-atseen-blue" disabled={directAccessBusy} onClick={openDirectAccess} type="button"><b className="text-atseen-blue">Priority message</b> · Direct Access — guaranteed answer ›</button> : null}
          </form>)}
        </> : null}
      </main>
    </div>

    {directAccessSetupOpen && creatorMode ? <DirectAccessSettingsSheet busy={directAccessBusy} eligibility={creatorDirectAccessQuery.data?.monetizationEligibility} error={error} onClose={() => setDirectAccessSetupOpen(false)} onEligibilityAction={() => { setDirectAccessSetupOpen(false); navigate("/settings/monetization"); }} onSave={saveDirectAccessSettings} settings={directAccessSettings} setSettings={setDirectAccessSettings} /> : null}
    <StoryCreator
      initialContent={storyShareContent}
      isOpen={Boolean(storyShareContent)}
      onClose={() => setStoryShareContent(null)}
      onPublished={() => {
        setStoryShareContent(null);
        queryClient.invalidateQueries({ queryKey: ["stories"] });
        queryClient.invalidateQueries({ queryKey: ["wall-stories"] });
      }}
    />

    {directAccessOffer && !hasActiveDirectAccessWindow ? createPortal(<div className="fixed inset-0 z-[300] flex justify-center bg-black/80 backdrop-blur-[2px]">
      <section aria-label={__msg("language.directAccess")} aria-modal="true" className="relative flex h-[100dvh] w-full max-w-[440px] flex-col overflow-hidden border-x border-[#202832] bg-[#080b0f] text-white shadow-[0_0_70px_rgba(0,0,0,.68)] max-[480px]:max-w-none max-[480px]:border-x-0" role="dialog">
        <header className="flex shrink-0 items-center gap-3 border-b border-[#1b222c] px-5 py-4"><button aria-label={__msg("system.MessagesPage.b4981dff91")} className="grid h-10 w-10 place-items-center rounded-full border border-[#202832] bg-[#12171d] text-white transition hover:bg-[#19212a]" disabled={directAccessBusy} onClick={() => setDirectAccessOffer(null)} type="button"><FiArrowLeft /></button><FanAvatar name={participant?.displayName} size="h-10 w-10" src={participant?.avatarUrl} /><div className="min-w-0"><h2 className="truncate text-base font-black">{participant?.displayName || "Direct Access"}</h2><p className="text-[10px] text-[#8bbcff]">Direct Access</p></div></header>
        <div className="atseen-hide-scrollbar min-h-0 flex-1 overflow-y-auto px-5 pb-32 pt-4">
          <p className="text-[10px] text-[#778497]">World members get priority replies</p>
          <div className="mt-3 flex items-center gap-3 rounded-2xl border border-[#26303c] bg-[#0d1116] p-4"><FanAvatar name={participant?.displayName} size="h-9 w-9" src={participant?.avatarUrl} /><div className="min-w-0"><p className="text-sm font-bold italic">{__msg("profile.writeAsYouAreIReadEverythingMyself")}</p><p className="mt-1 text-[9px] text-[#778497]">{participant?.displayName} {__msg("profile.directAccess")}</p></div></div>
          <h3 className="mb-2 mt-4 text-[10px] font-black tracking-[0.18em] text-[#657287]">RECENT PRIVATE REPLIES</h3>
          <div className="space-y-2.5" aria-label="Private reply preview">
            <div><div className="flex justify-end"><span className="max-w-[78%] rounded-[15px_15px_4px_15px] bg-[#9ccbff]/10 px-3 py-2 text-[11px] text-white/55 blur-[2.5px] select-none">How did you start when you had…</span></div><div className="mt-1 flex items-end gap-1.5"><span className="max-w-[78%] rounded-[15px_15px_15px_4px] bg-[#151a21] px-3 py-2 text-[11px] text-white/50 blur-[2.5px] select-none">Honestly? The first month I was terrified, but…</span><span className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border border-[#9ccbff]/30 bg-[#0a0d12] text-[8px] text-[#bfe3ff]"><FiLock /></span></div></div>
            <div><div className="flex justify-end"><span className="max-w-[78%] rounded-[15px_15px_4px_15px] bg-[#9ccbff]/10 px-3 py-2 text-[11px] text-white/55 blur-[2.5px] select-none">What would you tell someone who…</span></div><div className="mt-1 flex items-end gap-1.5"><span className="max-w-[78%] rounded-[15px_15px_15px_4px] bg-[#151a21] px-3 py-2 text-[11px] text-white/50 blur-[2.5px] select-none">Stop waiting for the perfect moment and…</span><span className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border border-[#9ccbff]/30 bg-[#0a0d12] text-[8px] text-[#bfe3ff]"><FiLock /></span></div></div>
          </div>
          <p className="mt-3 text-center text-[9.5px] text-[#778497]">{__msg("profile.privateStaysPrivateYoursWillLookLikeThisTo")}</p>
          <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-2 text-[10px] text-[#9aa6b6]"><span className="flex items-center gap-1"><FiClock /> replies within {Number(directAccessOffer.typicalReplyHours || 1)}h</span><span className="flex items-center gap-1"><FiHeart /> 98% warm calls</span><span className="flex items-center gap-1"><FiShield /> 48h or refund</span></div>
          {directAccessOffer.callEnabled ? <div className="mt-3 flex items-center gap-3 rounded-2xl border border-[#6ecf97]/25 bg-[#6ecf97]/[0.05] px-4 py-3"><FiPhone className="shrink-0 text-lg text-[#ff4d9d]" /><div className="min-w-0 flex-1"><b className="block text-[13px]">{__msg("profile.callWith")} {participant?.displayName?.split(" ")[0] || "creator"}</b><p className="mt-0.5 text-[10px] text-[#a1acbb]">{__msg("profile.aRealVoiceJustYouAnd")} {participant?.displayName?.split(" ")[0] || "them"}</p><p className="mt-1 text-[9px] text-[#768699]"><img alt={__msg("profile.coins")} className="inline-block h-[1em] w-[1em] shrink-0 object-contain align-[-0.12em]" src="/brand/goldcoin.png" />{directAccessOffer.callPriceStars} · {directAccessOffer.callDurationMinutes} {__msg("profile.minGuaranteedOrRefunded")}</p></div><button className="rounded-full bg-[#8bbcf3] px-4 py-2.5 text-[11px] font-black text-[#05080c]" onClick={() => { setDirectAccessOffer(null); startCall(participant, "AUDIO"); }} type="button">{__msg("profile.request")}</button></div> : null}
          <div className="mt-4 text-center"><div className="mx-auto grid h-[76px] w-[76px] place-items-center rounded-full border border-[#5279a5] bg-[#101923] shadow-[0_0_32px_rgba(112,169,255,.12)]"><span className="text-2xl text-[#8bbcff]">✦</span></div><h3 className="mt-5 text-[25px] font-black">{__msg("profile.aRealConversation")}</h3><p className="mx-auto mt-2 max-w-[280px] text-[13px] leading-[1.65] text-[#a1acbb]">{__msg("profile.notOneReplyIntoTheVoidAPrivate48")} {participant?.displayName?.split(" ")[0] || "this creator"}{__msg("profile.withAPromiseAttached")}</p></div>
          <div className="mt-6 space-y-5">{[[FiMessageCircle, "A 48-hour private window", `Up to 3 messages from you — ${participant?.displayName?.split(" ")[0] || "the creator"} replies to each. A back-and-forth, not a ticket.`], [FiInbox, "Top of the priority inbox", `Your message is placed above everything else ${participant?.displayName?.split(" ")[0] || "the creator"} sees — it can’t get lost.`], [FiClock, "First reply within 48 hours", `${participant?.displayName?.split(" ")[0] || "The creator"} guarantees a personal reply. Usually much faster — within ${Number(directAccessOffer.typicalReplyHours || 1)}h.`], [FiRefreshCw, "Returned if unanswered", "Your coins are reserved when you open Direct Access. If there is no reply within 48 hours, they return automatically."]].map(([Icon, title, description]) => <div className="flex gap-4" key={title}><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#42678e] bg-[#101923] text-[#8bbcff]"><Icon /></span><div><h4 className="text-[13px] font-black">{title}</h4><p className="mt-1 text-[11px] leading-[1.55] text-[#a1acbb]">{description}</p></div></div>)}</div>
          <div className="mt-5 rounded-[18px] border border-[#2a313a] bg-[#15191e] px-[18px] py-1.5"><div className="flex items-center justify-between border-b border-[#2a313a] py-3 text-sm"><span className="text-[#a5adba]">{__msg("fan.price")}</span><b><img alt={__msg("profile.coins")} className="inline-block h-[1em] w-[1em] shrink-0 object-contain align-[-0.12em]" src="/brand/goldcoin.png" />{directAccessOffer.priceStars}</b></div><div className="flex items-center justify-between border-b border-[#2a313a] py-3 text-sm"><span className="text-[#a5adba]">{__msg("profile.usuallyReplies")}</span><b className="text-[#8bbcff]">{__msg("profile.within")} {Number(directAccessOffer.typicalReplyHours || 1)}h</b></div><div className="flex items-center justify-between py-3 text-sm"><span className="text-[#a5adba]">{__msg("profile.guarantee")}</span><b className="text-[#6ecf97]">{__msg("profile.48hOrRefunded")}</b></div></div>
          <p className="mt-4 text-center text-[11px] text-[#778497]">Reserved now · charged only when {participant?.displayName?.split(" ")[0] || "the creator"} replies.</p>
        </div>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-b from-transparent via-[#080b0f]/95 to-[#080b0f] px-5 pb-5 pt-9">{error ? <p className="mb-2 rounded-xl border border-red-400/20 bg-[#2a1115] px-3 py-2 text-center text-[10px] leading-4 text-red-200" role="alert">{error}</p> : null}{!directAccessOffer.reopenQuestionId && directAccessOffer.premiumAllowance?.available ? <button className="mb-2 w-full rounded-full border border-[#5885b5] py-2.5 text-xs font-bold text-[#8bbcff]" disabled={directAccessBusy} onClick={() => confirmDirectAccess("PREMIUM_INCLUDED")} type="button">{__msg("fan.useIncludedPremiumWindow")}</button> : null}<button className="w-full rounded-[14px] bg-[#8bbcf3] py-3.5 text-sm font-black text-[#05080c] shadow-[0_8px_24px_rgba(139,188,243,.18)] transition hover:bg-[#9bc7f7] disabled:opacity-40" disabled={directAccessBusy || Number(directAccessOffer.walletBalance || 0) < directAccessOffer.priceStars} onClick={() => confirmDirectAccess("PAID")} type="button">{directAccessBusy ? "Unlocking…" : directAccessOffer.reopenQuestionId ? <>Answer · New window <CoinAmount value={directAccessOffer.priceStars} /></> : "Unlock Direct Access"}</button>{Number(directAccessOffer.walletBalance || 0) < directAccessOffer.priceStars && !directAccessOffer.premiumAllowance?.available ? <button className="mt-2 w-full text-xs font-bold text-atseen-warning" onClick={() => navigate("/fan/wallet")} type="button">{__msg("profile.notEnoughStarsOpenWallet")}</button> : null}</div>
      </section>
    </div>, document.body) : null}

    {groupMessageInfo && selected?.type === "group" ? <div className="absolute inset-0 z-[66] flex items-end bg-black/75 p-3 sm:items-center sm:justify-center"><div className="max-h-[78vh] w-full max-w-md overflow-hidden rounded-3xl border border-atseen-line bg-atseen-bg-2 shadow-2xl"><header className="flex items-center justify-between border-b border-atseen-line p-5"><div><h2 className="text-lg font-bold">{__msg("fan.messageInfo")}</h2><p className="mt-1 max-w-[280px] truncate text-xs text-atseen-muted">{groupMessageInfo.body}</p></div><button className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/5" onClick={() => setGroupMessageInfo(null)} type="button"><FiX /></button></header><div className="atseen-hide-scrollbar max-h-[60vh] overflow-y-auto p-4">{[{ label: "SEEN BY", rows: (groupMessageInfo.readBy || []).filter((receipt) => receipt.userId !== myId).map((receipt) => ({ ...receipt, at: receipt.readAt })) }, { label: "DELIVERED TO", rows: (groupMessageInfo.deliveredBy || []).filter((receipt) => receipt.userId !== myId && !(groupMessageInfo.readBy || []).some((read) => read.userId === receipt.userId)).map((receipt) => ({ ...receipt, at: receipt.deliveredAt })) }].map((section) => <section className="mb-5" key={section.label}><h3 className="mb-2 text-[10px] font-black tracking-[0.16em] text-atseen-muted">{section.label} <span className="text-atseen-blue">{section.rows.length}</span></h3>{section.rows.length ? section.rows.map((receipt) => { const member = participant.members?.find((item) => item.id === receipt.userId); return <div className="flex items-center gap-3 rounded-xl px-2 py-2" key={receipt.userId}><Identity compact person={member || { displayName: "Former member" }} subtitle="" /><span className="ml-auto text-[10px] text-atseen-muted"></span></div>; }) : <p className="px-2 py-2 text-xs text-atseen-muted">{__msg("fan.noMembersYet")}</p>}</section>)}</div></div></div> : null}
    {forwardingMessage ? <div className="absolute inset-0 z-[65] flex items-end bg-black/75 p-3 sm:items-center sm:justify-center"><div className="max-h-[78vh] w-full max-w-md overflow-hidden rounded-3xl border border-atseen-line bg-atseen-bg-2 shadow-2xl"><header className="flex items-center justify-between p-5"><div><h2 className="text-lg font-bold">{__msg("fan.forwardMessage")}</h2><p className="mt-1 max-w-[280px] truncate text-xs text-atseen-muted">{forwardingMessage.body}</p></div><button className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/5" onClick={() => setForwardingMessage(null)} type="button"><FiX /></button></header><label className="mx-4 mb-3 flex items-center gap-2 rounded-2xl border border-atseen-line bg-atseen-surface-2 px-4"><FiSearch className="text-atseen-muted" /><input className="w-full bg-transparent py-3 text-sm outline-none" onChange={(event) => setSearch(event.target.value)} placeholder={__msg("stories.searchPeople")} value={search} /></label><div className="atseen-hide-scrollbar max-h-[50vh] overflow-y-auto pb-3">{(groupsQuery.data || []).filter((group) => group.id !== selected?.id).map((group) => <button className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-white/[0.04]" disabled={actionBusy} key={`group:${group.id}`} onClick={() => forwardSelectedMessage(group)} type="button"><Identity compact person={{ displayName: group.name, avatarUrl: group.avatarUrl }} subtitle={`${group.members?.length || 0} members`} /><FiShare2 /></button>)}{orderedPeople.filter((person) => person.id !== selected?.id).map((person) => <button className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-white/[0.04]" disabled={actionBusy} key={person.id} onClick={() => forwardSelectedMessage({ ...person, type: "direct" })} type="button"><Identity compact person={person} presence={presence[person.id]} /><FiShare2 /></button>)}</div></div></div> : null}
    {groupInfoOpen && selected?.type === "group" ? <div className="absolute inset-0 z-50 flex items-end bg-black/60" onMouseDown={(event) => { if (event.target === event.currentTarget) setGroupInfoOpen(false); }} role="presentation">
      <section aria-label={__msg("fan.groupDetails")} aria-modal="true" className="relative max-h-[86%] w-full overflow-hidden rounded-t-[22px] border border-b-0 border-atseen-line bg-[#1b212c] shadow-[0_-22px_60px_rgba(0,0,0,.45)]" role="dialog">
        <div className="mx-auto mt-2.5 h-1 w-8 rounded-full bg-white/35" />
        <div className="atseen-hide-scrollbar max-h-[calc(86vh-14px)] overflow-y-auto px-5 pb-8 pt-4">
          <div className="flex items-center gap-3">
            <button aria-label={__msg("fan.groupPhotoOptions")} className="shrink-0 rounded-full ring-offset-2 ring-offset-[#1b212c] hover:ring-2 hover:ring-atseen-blue/50" disabled={actionBusy} onClick={() => setGroupPhotoMenuOpen(true)} type="button">
              <FanAvatar name={participant.displayName} size="h-11 w-11" src={participant.avatarUrl} />
            </button>
            {participant.admins?.includes(myId) || participant.permissions?.editGroupInfo === "ALL_MEMBERS" ? <>
              <input accept="image/jpeg,image/png,image/webp" className="hidden" onChange={changeSelectedGroupAvatar} ref={groupAvatarInputRef} type="file" />
              <input aria-label={__msg("fan.groupName")} className="min-w-0 flex-1 rounded-xl border border-atseen-line bg-[#10141c] px-3.5 py-3 text-sm font-bold text-white outline-none transition focus:border-atseen-blue/60" maxLength={60} onChange={(event) => setGroupInfoName(event.target.value)} value={groupInfoName} />
              <button className="rounded-xl border border-atseen-line bg-white/[0.025] px-4 py-2.5 text-xs font-black text-white disabled:opacity-40" disabled={actionBusy || !groupInfoName.trim() || groupInfoName.trim() === participant.displayName} onClick={saveSelectedGroupName} type="button">{__msg("contentEntities.save_efc007")}</button>
            </> : <h2 className="min-w-0 flex-1 truncate text-base font-bold">{participant.displayName}</h2>}
          </div>

          <h3 className="mt-4 text-sm font-black">{__msg("fan.members_816f61")} {participant.members?.length || 0}</h3>
          <div className="mt-1">
            {[...(participant.members || [])].sort((a, b) => Number(b.id === myId) - Number(a.id === myId)).map((member) => {
              const admin = participant.admins?.includes(member.id);
              const canManage = participant.admins?.includes(myId) && member.id !== myId;
              return <div className="flex min-h-[52px] items-center gap-3 border-b border-white/[0.07] py-2.5" key={member.id}>
                <FanAvatar name={member.displayName} size="h-9 w-9" src={member.avatarUrl} />
                <div className="min-w-0 flex-1"><p className="truncate text-xs font-bold">{member.displayName}{member.id === myId ? " (you)" : ""}</p>{admin ? <p className="mt-1 text-[10px] text-atseen-muted">Admin</p> : null}</div>
                {canManage ? <div className="flex items-center gap-1">
                  <button className="rounded-lg px-2 py-1 text-[9px] font-bold text-atseen-muted hover:bg-white/5 hover:text-white" disabled={actionBusy} onClick={() => updateSelectedGroupMember(member.id, admin ? "member" : "admin")} type="button">{admin ? "Remove admin" : "Make admin"}</button>
                  <button aria-label={`Remove ${member.displayName}`} className="rounded-lg px-2 py-1 text-xs text-atseen-muted hover:bg-atseen-danger/10 hover:text-atseen-danger" disabled={actionBusy} onClick={() => updateSelectedGroupMember(member.id, "remove")} type="button">›</button>
                </div> : member.id !== myId ? <span className="text-xs text-atseen-muted">›</span> : null}
              </div>;
            })}
          </div>

          {participant.admins?.includes(myId) || participant.permissions?.addMembers === "ALL_MEMBERS" ? <>
            <button className="flex w-full items-center gap-4 border-b border-white/[0.07] py-3.5 text-left text-sm font-bold text-atseen-blue" onClick={() => setGroupMemberPickerOpen((current) => !current)} type="button"><FiUserPlus className="text-base" /> {__msg("fan.addMembers")}</button>
            {groupMemberPickerOpen ? <div className="border-b border-white/[0.07] bg-black/10 py-2">
              <label className="mb-2 flex items-center gap-2 rounded-xl border border-atseen-line bg-[#10141c] px-3"><FiSearch className="text-atseen-muted" /><input className="min-w-0 flex-1 bg-transparent py-2.5 text-xs outline-none" onChange={(event) => setSearch(event.target.value)} placeholder={__msg("fan.findPeople")} value={search} /></label>
              {orderedPeople.filter((person) => !participant.members?.some((member) => member.id === person.id)).slice(0, 12).map((person) => <button className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-white/[0.04]" disabled={actionBusy} key={person.id} onClick={() => addSelectedGroupMember(person.id)} type="button"><Identity compact person={person} presence={presence[person.id]} /><FiPlus /></button>)}
            </div> : null}
          </> : null}

          {participant.admins?.includes(myId) ? <button className="flex w-full items-center gap-4 border-b border-white/[0.07] py-3.5 text-left" onClick={() => setGroupPermissionsOpen(true)} type="button"><FiSettings className="text-base text-atseen-muted" /><span className="min-w-0 flex-1"><b className="block text-sm">{__msg("fan.groupPermissions")}</b><span className="mt-1 block text-[10px] text-atseen-muted">{__msg("fan.chooseWhoCanEditGroupInfoAndAddMembers")}</span></span><span className="text-xs text-atseen-muted">›</span></button> : null}
          <button className="flex w-full items-center gap-4 border-b border-white/[0.07] py-3.5 text-left" disabled={actionBusy} onClick={pinSelectedGroup} type="button"><FiZap className="text-base text-atseen-muted" /><span><b className="block text-sm">{participant.pinnedToProfile ? "Remove from Profile" : "Add to Profile"}</b><span className="mt-1 block text-[10px] text-atseen-muted">{participant.pinnedToProfile ? "Stop showing this group on your profile" : "Show this group on your profile"}</span></span></button>
          <button className="flex w-full items-center gap-4 border-b border-white/[0.07] py-3.5 text-left text-sm font-bold" disabled={actionBusy} onClick={() => leaveOrDeleteSelectedGroup(false)} type="button"><FiLogOut className="text-base text-atseen-muted" /> {__msg("fan.leaveGroup")}</button>
          {participant.createdBy === myId ? <button className="flex w-full items-center gap-4 py-3.5 text-left" disabled={actionBusy} onClick={() => leaveOrDeleteSelectedGroup(true)} type="button"><FiTrash2 className="text-base text-atseen-danger" /><span><b className="block text-sm text-atseen-danger">{__msg("fan.deleteGroup")}</b><span className="mt-1 block text-[10px] text-atseen-muted">{__msg("fan.creatorOnlyRemovesItForEveryone")}</span></span></button> : null}
        </div>
      </section>
    </div> : null}
    {reactionPickerFor ? <div className="absolute inset-0 z-[250] flex items-end bg-black/55 backdrop-blur-[2px]" onMouseDown={(event) => event.target === event.currentTarget && setReactionPickerFor(null)} role="presentation"><section aria-label="All reactions" aria-modal="true" className="w-full rounded-t-[22px] border border-b-0 border-atseen-line bg-[#0e1218] px-8 pb-[max(28px,env(safe-area-inset-bottom))] pt-2.5 shadow-[0_-24px_70px_rgba(0,0,0,.62)]" role="dialog"><div className="mx-auto h-1 w-8 rounded-full bg-white/35" /><div className="mt-5 grid grid-cols-5 gap-x-5 gap-y-3">{ALL_MESSAGE_REACTIONS.map((emoji) => { const selectedReaction = (reactionPickerFor.reactions || []).some((reaction) => String(reaction.userId) === String(myId) && reaction.emoji === emoji); return <button aria-label={`React with ${emoji}${selectedReaction ? ", selected" : ""}`} aria-pressed={selectedReaction} className={`grid aspect-square min-h-11 place-items-center rounded-xl text-[28px] transition hover:scale-110 ${selectedReaction ? "bg-atseen-blue/30 ring-1 ring-atseen-blue/50" : "hover:bg-white/[0.07]"}`} key={emoji} onClick={() => reactToMessage(reactionPickerFor, emoji)} type="button"><MessageReactionGlyph emoji={emoji} eyeClassName="h-7 w-7" /></button>; })}</div><p className="mt-4 text-center text-[10px] text-atseen-muted">{__msg("fanWeb.oneReactionMakeItYours")}</p></section></div> : null}
    {inboxRowMenu ? <div className="message-context-overlay absolute inset-0 z-[90] bg-black/60 backdrop-blur-xl" onMouseDown={(event) => event.target === event.currentTarget && setInboxRowMenu(null)} role="presentation"><div className="message-context-stack"><section className="message-context-card"><FanAvatar name={inboxRowMenu.type === "group" ? inboxRowMenu.name : inboxRowMenu.participant?.displayName} size="h-[52px] w-[52px]" src={inboxRowMenu.type === "group" ? inboxRowMenu.avatarUrl : inboxRowMenu.participant?.avatarUrl} /><span><b>{inboxRowMenu.type === "group" ? inboxRowMenu.name : `@${inboxRowMenu.participant?.username || ""}`}</b><small>{inboxRowMenu.lastMessage?.body ? localizedInboxBody(inboxRowMenu.lastMessage.body) : __msg("No messages yet")}</small></span></section><section aria-label="Conversation actions" aria-modal="true" className="message-context-menu" role="dialog"><button onClick={() => updateInboxRowState(inboxRowMenu, { manualUnread: !inboxRowMenu.unreadCount })} type="button"><span>{inboxRowMenu.unreadCount ? "Mark as Read" : "Mark as Unread"}</span><FiCheckCircle /></button><button onClick={() => updateInboxRowState(inboxRowMenu, { pinned: !inboxRowMenu.pinned })} type="button"><span>{inboxRowMenu.pinned ? "Unpin" : "Pin"}</span><PiPushPinSimple /></button><button onClick={() => muteInboxRow(inboxRowMenu)} type="button"><span>{inboxRowMenu.muted ? "Unmute" : "Mute"}</span><FiVolumeX /></button>{inboxRowMenu.type !== "group" ? <button onClick={() => archiveInboxRow(inboxRowMenu)} type="button"><span>{inboxRowMenu.archived ? "Unarchive" : "Archive"}</span><FiArchive /></button> : null}<button className="is-danger" onClick={() => removeInboxRow(inboxRowMenu)} type="button"><span>{inboxRowMenu.type === "group" ? "Leave Group" : "Delete"}</span><FiTrash2 /></button></section></div></div> : null}
    {groupPhotoMenuOpen && selected?.type === "group" ? <div className="absolute inset-0 z-[70] flex items-end bg-black/65" onMouseDown={(event) => { if (event.target === event.currentTarget) setGroupPhotoMenuOpen(false); }} role="presentation"><section aria-modal="true" className="w-full rounded-t-[22px] border border-b-0 border-atseen-line bg-[#1b212c] px-5 pb-7 pt-2.5" role="dialog"><div className="mx-auto mb-4 h-1 w-8 rounded-full bg-white/35" /><h2 className="mb-2 text-base font-black">{__msg("fan.groupPhoto")}</h2>{participant.avatarUrl ? <button className="flex w-full items-center gap-4 border-b border-white/[0.07] py-3.5 text-left text-sm font-bold" onClick={() => { setGroupPhotoMenuOpen(false); setGroupImageViewerOpen(true); }} type="button"><FiEye className="text-atseen-muted" /> {__msg("fan.viewPhoto")}</button> : null}{participant.admins?.includes(myId) || participant.permissions?.editGroupInfo === "ALL_MEMBERS" ? <><button className="flex w-full items-center gap-4 border-b border-white/[0.07] py-3.5 text-left text-sm font-bold" onClick={() => groupAvatarInputRef.current?.click()} type="button"><FiCamera className="text-atseen-blue" /> {participant.avatarUrl ? "Change photo" : "Add photo"}</button>{participant.avatarUrl ? <button className="flex w-full items-center gap-4 py-3.5 text-left text-sm font-bold text-atseen-danger" disabled={actionBusy} onClick={removeSelectedGroupAvatar} type="button"><FiTrash2 /> {__msg("fan.removePhoto")}</button> : null}</> : <p className="py-3 text-xs text-atseen-muted">{__msg("fan.onlyPermittedGroupMembersCanChangeThisPhoto")}</p>}</section></div> : null}
    {groupImageViewerOpen && participant?.avatarUrl ? <div className="absolute inset-0 z-[75] flex items-center justify-center bg-black/95 p-5"><button aria-label={__msg("fan.closePhoto")} className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/10" onClick={() => setGroupImageViewerOpen(false)} type="button"><FiX /></button><img alt={`${participant.displayName} group`} className="aspect-square w-full max-w-md rounded-full object-cover shadow-2xl" src={participant.avatarUrl} /></div> : null}
    {groupCropSource ? <GroupImageCropper onCancel={() => { URL.revokeObjectURL(groupCropSource.url); setGroupCropSource(null); }} onSave={groupCropSource.target === "NEW_GROUP" ? storeCroppedNewGroupAvatar : uploadCroppedGroupAvatar} saving={groupCropSource.target === "NEW_GROUP" ? false : actionBusy} source={groupCropSource} /> : null}
    {attachmentCrop ? <ProfileImageCropper actionLabel="Send image" kind="message" onCancel={() => { URL.revokeObjectURL(attachmentCrop.url); setAttachmentCrop(null); }} onSave={async (file) => { const sent = await sendAttachment(file); if (sent) { URL.revokeObjectURL(attachmentCrop.url); setAttachmentCrop(null); } }} saving={sending} source={attachmentCrop.url} /> : null}
    {groupPermissionsOpen && selected?.type === "group" ? <div className="absolute inset-0 z-[72] flex items-end bg-black/65" onMouseDown={(event) => { if (event.target === event.currentTarget) setGroupPermissionsOpen(false); }} role="presentation"><section aria-modal="true" className="w-full rounded-t-[22px] border border-b-0 border-atseen-line bg-[#1b212c] px-5 pb-8 pt-2.5" role="dialog"><div className="mx-auto mb-4 h-1 w-8 rounded-full bg-white/35" /><div className="flex items-center justify-between"><div><h2 className="text-base font-black">{__msg("fan.groupPermissions")}</h2><p className="mt-1 text-[11px] text-atseen-muted">{__msg("fan.adminsCanAlwaysPerformTheseActions")}</p></div><button className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/5" onClick={() => setGroupPermissionsOpen(false)} type="button"><FiX /></button></div>{[["editGroupInfo", "Edit group info", "Change the group name and photo"], ["addMembers", "Add members", "Invite new people to this group"]].map(([key, title, description]) => <div className="border-b border-white/[0.07] py-4 last:border-0" key={key}><div><b className="text-sm">{title}</b><p className="mt-1 text-[10px] text-atseen-muted">{description}</p></div><div className="mt-3 grid grid-cols-2 gap-2">{[["ADMINS", "Admins only"], ["ALL_MEMBERS", "All members"]].map(([value, label]) => { const selectedPermission = (participant.permissions?.[key] || "ADMINS") === value; return <button className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${selectedPermission ? "border-atseen-blue bg-atseen-blue/10 text-atseen-blue" : "border-atseen-line text-atseen-muted"}`} disabled={actionBusy} key={value} onClick={() => updateGroupPermission(key, value)} type="button">{label}{selectedPermission ? " ✓" : ""}</button>; })}</div></div>)}</section></div> : null}
    {newChat ? <div className="absolute inset-0 z-40 flex items-end bg-black/70" onMouseDown={(event) => { if (event.target === event.currentTarget) setNewChat(false); }}><section aria-modal="true" className="w-full rounded-t-[22px] border border-b-0 border-atseen-line bg-[#1b212c] px-5 pb-8 pt-2.5 shadow-2xl" role="dialog"><div className="mx-auto mb-4 h-1 w-8 rounded-full bg-white/35" /><h2 className="mb-3 text-lg font-black">{__msg("fan.newMessage")}</h2><button className="flex w-full items-center gap-4 border-b border-white/[0.07] py-3.5 text-left" onClick={() => { setNewChat(false); setSearch(""); setNewDirectChat(true); }} type="button"><span className="grid h-7 w-7 place-items-center text-atseen-blue"><FiMessageCircle /></span><span className="min-w-0 flex-1"><b className="block text-sm">{__msg("fan.newChat")}</b><span className="mt-1 block text-[11px] text-atseen-muted">{__msg("fan.messageSomeoneDirectly")}</span></span><span className="text-lg text-atseen-muted">›</span></button><button className="flex w-full items-center gap-4 py-3.5 text-left" onClick={() => { setNewChat(false); setSearch(""); setNewGroup(true); }} type="button"><span className="grid h-7 w-7 place-items-center text-purple-400"><FiUserPlus /></span><span className="min-w-0 flex-1"><b className="block text-sm">{__msg("fan.newGroup")}</b><span className="mt-1 block text-[11px] text-atseen-muted">{__msg("fan.aPrivateGroupWithThePeopleYouChoose")}</span></span><span className="text-lg text-atseen-muted">›</span></button></section></div> : null}
    {newDirectChat ? <div className="absolute inset-0 z-50 flex items-end bg-black/75" onMouseDown={(event) => { if (event.target === event.currentTarget) setNewDirectChat(false); }}><section aria-modal="true" className="flex max-h-[64vh] w-full flex-col overflow-hidden rounded-t-[22px] border border-b-0 border-atseen-line bg-[#1b212c] px-5 pb-5 pt-2.5 shadow-2xl" role="dialog"><div className="mx-auto mb-4 h-1 w-8 shrink-0 rounded-full bg-white/35" /><h2 className="mb-2 shrink-0 text-lg font-black">{__msg("fan.newChat")}</h2><label className="mb-2 flex shrink-0 items-center gap-2 rounded-xl border border-atseen-line bg-atseen-surface-2 px-3"><FiSearch className="text-atseen-muted" /><input autoFocus className="w-full bg-transparent py-2.5 text-sm outline-none" onChange={(event) => setSearch(event.target.value)} placeholder={__msg("stories.searchPeople")} value={search} /></label><div className="atseen-hide-scrollbar min-h-0 flex-1 overflow-y-auto">{peopleQuery.isLoading ? <p className="p-5 text-sm text-atseen-muted">{__msg("stories.findingPeople")}</p> : null}{orderedPeople.map((person) => <button className="flex w-full items-center gap-3 border-b border-white/[0.07] py-3 text-left last:border-0 hover:bg-white/[0.03]" key={person.id} onClick={() => openPerson(person)} type="button"><Identity compact person={person} presence={presence[person.id]} /></button>)}{!peopleQuery.isLoading && !orderedPeople.length ? <p className="p-8 text-center text-sm text-atseen-muted">{__msg("stories.noPeopleFound")}</p> : null}</div></section></div> : null}
    {newGroup ? <div className="absolute inset-0 z-50 flex items-end bg-black/75" onMouseDown={(event) => { if (event.target === event.currentTarget && !actionBusy) setNewGroup(false); }}><form className="flex max-h-[76vh] w-full flex-col overflow-hidden rounded-t-[22px] border border-b-0 border-atseen-line bg-[#1b212c] px-5 pb-5 pt-2.5 shadow-2xl" onSubmit={createGroup}><div className="mx-auto mb-4 h-1 w-8 shrink-0 rounded-full bg-white/35" /><h2 className="mb-3 shrink-0 text-lg font-black">{__msg("fan.newGroup")}</h2><div className="flex shrink-0 items-center gap-3"><input accept="image/jpeg,image/png,image/webp" className="hidden" onChange={chooseNewGroupAvatar} ref={newGroupAvatarInputRef} type="file" /><button aria-label={__msg("fan.chooseGroupPhoto")} className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full border border-dashed border-atseen-muted text-atseen-muted" onClick={() => newGroupAvatarInputRef.current?.click()} type="button">{newGroupAvatar?.url ? <img alt={__msg("fan.newGroup_f9850c")} className="h-full w-full object-cover" src={newGroupAvatar.url} /> : <FiCamera />}</button><input className="min-w-0 flex-1 rounded-xl border border-atseen-line bg-atseen-surface-2 px-4 py-3 text-sm outline-none focus:border-atseen-blue/50" maxLength={60} onChange={(event) => setGroupName(event.target.value)} placeholder={__msg("fan.groupName")} value={groupName} /></div><h3 className="mb-1 mt-4 shrink-0 text-sm font-black">{__msg("fan.addMembers")}</h3><div className="atseen-hide-scrollbar min-h-0 flex-1 overflow-y-auto">{orderedPeople.map((person) => { const checked = groupMembers.includes(person.id); return <button className="flex w-full items-center gap-3 border-b border-white/[0.07] py-3 text-left last:border-0 hover:bg-white/[0.03]" key={person.id} onClick={() => setGroupMembers((current) => checked ? current.filter((id) => id !== person.id) : [...current, person.id])} type="button"><Identity compact person={person} presence={presence[person.id]} /><span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[10px] ${checked ? "border-atseen-blue bg-atseen-blue text-atseen-bg" : "border-atseen-muted"}`}>{checked ? "✓" : ""}</span></button>; })}</div><button className="mt-4 w-full shrink-0 rounded-xl bg-atseen-blue py-3 text-sm font-black text-atseen-bg shadow-[0_8px_24px_rgba(112,169,255,0.25)] disabled:opacity-40" disabled={!groupName.trim() || !groupMembers.length || actionBusy} type="submit">{actionBusy ? "Creating…" : "Create Group"}</button></form></div> : null}
    {deleteDialog ? <div className="absolute inset-0 z-[75] flex items-end justify-center bg-black/70 p-3 sm:items-center"><div aria-labelledby="delete-message-title" aria-modal="true" className="w-full max-w-[300px] rounded-2xl border border-atseen-line bg-atseen-bg-2 p-4 shadow-2xl" role="dialog"><div className="flex items-center justify-between"><h2 className="text-base font-bold" id="delete-message-title">{deleteDialog.scope ? "Confirm deletion" : "Delete message"}</h2><button aria-label={__msg("fan.closeDeleteMessage")} className="grid h-7 w-7 place-items-center rounded-full text-sm hover:bg-white/5" disabled={actionBusy} onClick={() => setDeleteDialog(null)} type="button"><FiX /></button></div>{deleteDialog.scope ? <><p className="mt-2 text-xs leading-5 text-atseen-muted">{__msg("fan.thisDisappearsOnlyFromYourChat")}</p><div className="mt-4 flex gap-2"><button className="flex-1 rounded-full border border-atseen-line py-2 text-xs font-bold" disabled={actionBusy} onClick={() => setDeleteDialog((current) => ({ ...current, scope: null }))} type="button">{__msg("discover.back")}</button><button className="flex-[1.3] rounded-full bg-atseen-danger px-3 py-2 text-xs font-bold text-white disabled:opacity-50" disabled={actionBusy} onClick={deleteSelectedMessage} type="button">{actionBusy ? "Deleting…" : "Delete"}</button></div></> : <><p className="mt-1 text-xs text-atseen-muted">{__msg("fan.chooseAnOption")}</p><div className="mt-3 grid gap-1"><button className="flex items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-white/5" onClick={() => setDeleteDialog((current) => ({ ...current, scope: "me" }))} type="button"><FiTrash2 className="shrink-0 text-sm text-atseen-danger" /><span><b className="block text-xs">{__msg("fan.deleteForMe")}</b><span className="mt-0.5 block text-[10px] text-atseen-muted">{__msg("fan.onlyRemovesItFromYourChat")}</span></span></button>{deleteDialog.message.senderId === myId ? <button className="flex items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-atseen-danger/5 disabled:opacity-50" disabled={actionBusy} onClick={() => deleteSelectedMessage({ message: deleteDialog.message, scope: "everyone" })} type="button"><FiTrash2 className="shrink-0 text-sm text-atseen-danger" /><span><b className="block text-xs text-atseen-danger">{actionBusy ? "Unsending…" : "Unsend for everyone"}</b><span className="mt-0.5 block text-[10px] text-atseen-muted">{__msg("fan.replacesItForBothPeople")}</span></span></button> : null}</div></>}</div></div> : null}
    {bulkDeleteDialog ? <div className="absolute inset-0 z-[76] flex items-end bg-black/70" onMouseDown={(event) => { if (event.target === event.currentTarget && !actionBusy) setBulkDeleteDialog(null); }} role="presentation"><section aria-modal="true" className="w-full rounded-t-[22px] border border-b-0 border-atseen-line bg-[#1b212c] px-5 pb-8 pt-2.5 shadow-2xl" role="dialog"><div className="mx-auto mb-4 h-1 w-8 rounded-full bg-white/35" /><div className="flex items-center justify-between"><div><h2 className="text-base font-black">{__msg("posts.delete")} {bulkDeleteDialog.messages.length} {__msg("fan.messages")}</h2><p className="mt-1 text-[11px] text-atseen-muted">{__msg("fan.chooseWhereTheSelectedMessagesShouldDisappear")}</p></div><button className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/5" disabled={actionBusy} onClick={() => setBulkDeleteDialog(null)} type="button"><FiX /></button></div><button className="mt-4 flex w-full items-center gap-4 border-b border-white/[0.07] py-4 text-left" disabled={actionBusy} onClick={() => deleteSelectedMessages("me")} type="button"><FiTrash2 className="text-atseen-danger" /><span><b className="block text-sm">{__msg("fan.deleteForMe")}</b><span className="mt-1 block text-[10px] text-atseen-muted">{__msg("fan.onlyRemovesTheSelectedMessagesFromYourChat")}</span></span></button>{bulkDeleteDialog.messages.every((message) => message.senderId === myId && !message.deletedAt) ? <button className="flex w-full items-center gap-4 py-4 text-left" disabled={actionBusy} onClick={() => deleteSelectedMessages("everyone")} type="button"><FiTrash2 className="text-atseen-danger" /><span><b className="block text-sm text-atseen-danger">{__msg("fan.deleteForEveryone")}</b><span className="mt-1 block text-[10px] text-atseen-muted">{__msg("fan.allSelectedMessagesWereSentByYou")}</span></span></button> : null}{actionBusy ? <p className="pt-3 text-center text-xs font-bold text-atseen-muted">{__msg("fan.deletingMessages")}</p> : null}</section></div> : null}
    {reportTarget ? (
      <div className="absolute inset-0 z-[70] flex items-end justify-center bg-black/75 p-3 sm:items-center">
        <form className="w-full max-w-md rounded-3xl border border-atseen-line bg-atseen-bg-2 p-5 shadow-2xl" onSubmit={submitReport}>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold">{__msg("discover.report")} {reportTarget.type === "message" ? "message" : "conversation"}</h2>
              <p className="mt-1 text-xs text-atseen-muted">{__msg("fan.yourReportIsPrivateAndWillBeReviewed")}</p>
            </div>
            <button aria-label={__msg("fan.closeReport")} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/5" disabled={actionBusy} onClick={() => setReportTarget(null)} type="button"><FiX /></button>
          </div>
          {reportError ? (
            <p aria-live="polite" className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-sm font-semibold text-red-300" role="alert">
              {reportError}
            </p>
          ) : null}
          <label className="mt-5 block text-xs font-bold text-atseen-muted">{__msg("discover.reason")}
            <select className="mt-2 w-full rounded-xl border border-atseen-line bg-atseen-surface-2 px-3 py-3 text-sm text-white [color-scheme:dark] outline-none" onChange={(event) => setReportReason(event.target.value)} value={reportReason}>
              {REPORT_REASONS.map(([value, label]) => <option className="bg-atseen-bg-2 text-white" key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="mt-4 block text-xs font-bold text-atseen-muted">{__msg("discover.additionalDetails")} <span className="font-normal">{__msg("admin.optional")}</span>
            <textarea className="mt-2 min-h-24 w-full resize-y rounded-xl border border-atseen-line bg-atseen-surface-2 p-3 text-sm text-white outline-none" maxLength={1000} onChange={(event) => setReportDetails(event.target.value)} value={reportDetails} />
          </label>
          <button className="mt-5 w-full rounded-full bg-atseen-danger py-3 text-sm font-bold text-white disabled:opacity-50" disabled={actionBusy} type="submit">{actionBusy ? "Submitting…" : "Submit report"}</button>
        </form>
      </div>
    ) : null}
    {replayGift ? <div className="message-gift-replay-host" style={{ "--profile-gifts-center-x": replayGiftPosition?.["--message-sheet-center-x"] || "50%", "--profile-gifts-column-width": replayGiftPosition?.["--message-sheet-column-width"] || "440px" }}><GiftCelebration caption={replayGift.gift.caption || replayGift.gift.tagline || replayGift.gift.description || ""} gift={{ ...replayGift.gift, celebrationId: `${replayGift.gift.id || "gift"}-${Date.now()}` }} onDismiss={() => setReplayGift(null)} senderName={replayGift.mine ? "you" : participant?.username ? `@${participant.username}` : participant?.displayName || ""} showSuccessToast={false} variant="is-profile-gift" /></div> : null}
    {conversationReportOpen ? <div className="message-chat-sheet-overlay" onMouseDown={(event) => event.target === event.currentTarget && !actionBusy && setConversationReportOpen(false)} role="presentation"><section aria-labelledby="report-conversation-title" aria-modal="true" className="message-report-sheet" role="dialog"><div className="message-chat-sheet-grab" /><h2 id="report-conversation-title">Report conversation</h2><p>Why are you reporting this?</p>{[["SPAM", "Spam"], ["DEFAMATION", "False information"], ["HARASSMENT", "Harassment"], ["HATE", "Hate"], ["SEXUAL_CONTENT", "Nudity"], ["SCAM", "Illegal content"], ["COPYRIGHT", "Copyright"], ["OTHER", "Other"]].map(([value, label]) => <button disabled={actionBusy} key={value} onClick={() => submitConversationReport(value)} type="button"><span>{label}</span><span aria-hidden="true">›</span></button>)}</section></div> : null}
    {reportSubmitted ? <div className="message-chat-sheet-overlay" role="presentation"><section aria-labelledby="report-thanks-title" aria-modal="true" className="message-result-sheet" role="dialog"><div className="message-chat-sheet-grab" /><FiEye /><h2 id="report-thanks-title">Thank you</h2><p>Our team will review this shortly.</p><button onClick={() => setReportSubmitted(false)} type="button">Done</button></section></div> : null}
    {chatConfirm ? <div className="message-chat-sheet-overlay" onMouseDown={(event) => event.target === event.currentTarget && !actionBusy && setChatConfirm(null)} role="presentation"><section aria-labelledby="chat-confirm-title" aria-modal="true" className="message-confirm-sheet" role="dialog"><div className="message-chat-sheet-grab" /><h2 id="chat-confirm-title">{chatConfirm.type === "delete" ? "Delete chat?" : `Block ${participant?.displayName?.split(" ")[0] || participant?.username || "account"}?`}</h2><p>{chatConfirm.type === "delete" ? `The conversation disappears from your inbox. ${participant?.displayName?.split(" ")[0] || "The other person"} keeps their copy.` : "They won’t be able to message you, see your profile, or interact with your content."}</p><button className="is-danger" disabled={actionBusy} onClick={() => chatConfirm.type === "delete" ? deleteSelectedConversation(true) : toggleBlock(true)} type="button">{actionBusy ? "Please wait…" : chatConfirm.type === "delete" ? "Delete" : "Block"}</button><button disabled={actionBusy} onClick={() => setChatConfirm(null)} type="button">Cancel</button></section></div> : null}
    {storyViewer?.story ? (
      <StoryViewer
        isOpen
        onClose={() => setStoryViewer(null)}
        stories={[storyViewer.story]}
      />
    ) : storyViewer ? (
      <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
        <div className="relative flex h-[min(78vh,620px)] w-full max-w-sm items-center justify-center overflow-hidden rounded-3xl border border-atseen-line bg-atseen-bg shadow-2xl">
          <button aria-label={__msg("stories.closeStory")} className="absolute right-3 top-3 z-10 grid h-10 w-10 place-items-center rounded-full bg-black/50 text-white" onClick={() => setStoryViewer(null)} type="button"><FiX /></button>
          {storyViewer.loading ? <p className="text-sm text-atseen-muted">{__msg("fan.loadingStory")}</p> : null}
          {storyViewer.expired ? <div className="px-8 text-center"><div className="text-5xl">⌛</div><h2 className="mt-5 text-xl font-bold">{__msg("fan.storyUnavailable")}</h2><p className="mt-2 text-sm leading-6 text-atseen-muted">{__msg("fan.thisStoryExpiredAfter24HoursOrWasDeleted")}</p></div> : null}
          {storyViewer.error ? <div className="px-8 text-center"><h2 className="text-xl font-bold">{__msg("fan.unableToOpenStory")}</h2><p className="mt-2 text-sm text-atseen-muted">{__msg("fan.pleaseCheckYourConnectionAndTryAgain")}</p></div> : null}
        </div>
      </div>
    ) : null}
  </div>;
}
