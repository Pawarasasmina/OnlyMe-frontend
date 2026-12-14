import { localizedTuple as __uiTuple } from "../../i18n/runtime.js";
/* i18n-source-migrated */
import { msg as __msg, optionLabel } from "../../i18n/runtime.js";
import { useLanguage as __useUiLanguage } from "../../hooks/useLanguage.js";
import { useEffect, useState } from "react";
import { supportService } from "../../services/launchOpsService";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import "./SupportPage.css";

const helpSections = [
  __uiTuple([{ __uiMessage: "options.Getting_started" }, [
    __uiTuple([{ __uiMessage: "options.What_is_seen" }, { __uiMessage: "system.copy.8860cf8e9eee" }]),
    __uiTuple([{ __uiMessage: "options.Seen_Story_World" }, { __uiMessage: "system.copy.be1ba36999ea" }]),
    __uiTuple([{ __uiMessage: "discover.discover" }, { __uiMessage: "settings.discoverShowsPeopleWorthSeeingNextFriendsFirst" }]),
  ]]),
  __uiTuple([{ __uiMessage: "options.Coins_money" }, [
    __uiTuple([{ __uiMessage: "options.How_money_works" }, { __uiMessage: "system.copy.6ecdbecd0d33" }]),
    __uiTuple([{ __uiMessage: "verification.bonusCoins" }, { __uiMessage: "options.Bigger_packs_include_bonus_coins_They_sit_in_a_separate_balance_are_spent_first_and_can_never_be_withdrawn" }]),
    __uiTuple([{ __uiMessage: "verification.payouts" }, { __uiMessage: "settings.yourEarningsLiveInWalletInDollarsWithdraw_f6ab49" }]),
  ]]),
  __uiTuple([{ __uiMessage: "profile.yourWorld" }, [__uiTuple(["", { __uiMessage: "system.copy.a4d06a343b23" }])]]),
  __uiTuple([{ __uiMessage: "options.Safety" }, [__uiTuple(["", { __uiMessage: "options.Block_report_mute_and_unsend_live_behind_on_every_post_profile_and_message_Views_are_always_silent_Saves_are_anonymous_You_choose_who_can_me" }])]]),
  __uiTuple([{ __uiMessage: "layouts.account" }, [__uiTuple(["", { __uiMessage: "system.copy.7e64078f80d7" }])]]),
];

const termsSections = [
  __uiTuple([{ __uiMessage: "options.Terms_of_service" }, [
    __uiTuple([{ __uiMessage: "options.The_deal" }, { __uiMessage: "system.copy.e41d00f69ad2" }]),
    __uiTuple([{ __uiMessage: "options.Content_rules" }, { __uiMessage: "system.copy.a8fa9d3bc410" }]),
    __uiTuple([{ __uiMessage: "options.Coins_subscriptions" }, { __uiMessage: "options.Coins_are_a_virtual_item_not_money_non_refundable_non_transferable_never_convertible_back_to_currency_World_subscriptions_renew_monthly_and_" }]),
    __uiTuple([{ __uiMessage: "options.Age" }, { __uiMessage: "settings.seenIsForPeople16AndOlder" }]),
  ]]),
  __uiTuple([{ __uiMessage: "settings.privacy" }, [
    __uiTuple([{ __uiMessage: "options.What_we_collect" }, { __uiMessage: "options.Your_profile_your_content_and_how_you_use_the_app_to_make_Discover_honest_and_payments_work_That_s_it" }]),
    __uiTuple([{ __uiMessage: "options.What_we_never_do" }, { __uiMessage: "options.We_don_t_sell_your_data_Views_are_silent_and_never_shown_to_others_Saves_are_anonymous_Your_messages_are_yours_we_read_them_only_on_your_rep" }]),
    __uiTuple([{ __uiMessage: "options.Your_controls" }, { __uiMessage: "options.Who_can_message_you_muted_blocked_public_supporters_on_off_delete_account_all_in_Settings_all_instant" }]),
    __uiTuple([{ __uiMessage: "options.Where_we_stand" }, { __uiMessage: "options.Atseen_operates_under_European_Union_law_GDPR_applies_to_everyone_everywhere_one_standard_the_strictest_one" }]),
  ]]),
];

function PageHeader({ title }) {
  __useUiLanguage();
  const navigate = useNavigate();
  return <header className="support-page-header"><button aria-label={__msg("settings.backToSettings")} onClick={() => navigate("/settings")} type="button"><span aria-hidden="true" data-ui-directional="true">‹</span></button><h1>{title}</h1></header>;
}

function TextSections({ sections }) {
  __useUiLanguage();
  return <div className="support-text-sections">{sections.map(([heading, items]) => <section key={heading}><h2>{heading}</h2><div>{items.map(([title, copy]) => <article key={title}>{title ? <h3>{title}</h3> : null}<p>{copy}</p></article>)}</div></section>)}</div>;
}

// A16: the user's own requests — status, the full conversation with support, and a reply box.
const SUPPORT_STATUS_TEXT = { NEW: "Open — we'll reply soon", WAITING: "We replied — waiting for you", SOLVED: "Solved" };
const prettyTopic = (value = "") => value.replaceAll("_", " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());

function MySupportRequests({ tickets, onChanged }) {
  const [params] = useSearchParams();
  const [openId, setOpenId] = useState(params.get("ticket") || "");
  const [drafts, setDrafts] = useState({});
  const [busyId, setBusyId] = useState("");
  const [errors, setErrors] = useState({});
  useEffect(() => { const id = params.get("ticket"); if (id) { setOpenId(id); setTimeout(() => document.getElementById(`support-ticket-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 150); } }, [params, tickets.length]);
  if (!tickets.length) return null;
  const send = async (ticket) => {
    const text = (drafts[ticket.id] || "").trim();
    if (!text || busyId) return;
    setBusyId(ticket.id); setErrors({ ...errors, [ticket.id]: "" });
    try { await supportService.reply(ticket.id, text); setDrafts({ ...drafts, [ticket.id]: "" }); await onChanged(); }
    catch (error) { setErrors({ ...errors, [ticket.id]: error?.response?.data?.message || "Could not send. Please try again." }); }
    finally { setBusyId(""); }
  };
  return <section className="support-report-note" style={{ marginTop: 16 }}>
    <b>Your requests</b>
    {tickets.map((ticket) => {
      const open = openId === ticket.id;
      return <div id={`support-ticket-${ticket.id}`} key={ticket.id} style={{ marginTop: 10, border: "1px solid rgba(127,127,127,.25)", borderRadius: 12, padding: 10 }}>
        <button onClick={() => setOpenId(open ? "" : ticket.id)} style={{ display: "flex", width: "100%", justifyContent: "space-between", gap: 8, textAlign: "start" }} type="button">
          <span><b>{optionLabel(prettyTopic(ticket.category))}</b><small style={{ display: "block", opacity: 0.7 }}>{new Date(ticket.createdAt).toLocaleDateString()} · {SUPPORT_STATUS_TEXT[ticket.status] || ticket.status}</small></span>
          <span aria-hidden="true">{open ? "▴" : "▾"}</span>
        </button>
        {open ? <div style={{ marginTop: 8 }}>
          {ticket.messages.map((message) => <div key={message.id} style={{ margin: "6px 0", padding: 8, borderRadius: 10, background: message.from === "ADMIN" ? "rgba(255,140,0,.10)" : "rgba(127,127,127,.10)" }}>
            <small style={{ opacity: 0.7 }}>{message.from === "ADMIN" ? "@seen support" : "You"} · {new Date(message.createdAt).toLocaleString()}</small>
            <p dir="auto" style={{ whiteSpace: "pre-wrap", marginTop: 2 }}>{message.text}</p>
          </div>)}
          <textarea aria-label="Reply to support" maxLength={4000} onChange={(event) => setDrafts({ ...drafts, [ticket.id]: event.target.value })} placeholder={ticket.status === "SOLVED" ? "Still need help? Write here to reopen" : "Write a reply"} rows={3} style={{ width: "100%", marginTop: 6 }} value={drafts[ticket.id] || ""} />
          <button disabled={busyId === ticket.id || !(drafts[ticket.id] || "").trim()} onClick={() => send(ticket)} style={{ marginTop: 6 }} type="button">{ticket.status === "SOLVED" ? "Reopen and send" : "Send reply"}</button>
          {errors[ticket.id] ? <p role="alert">{errors[ticket.id]}</p> : null}
        </div> : null}
      </div>;
    })}
  </section>;
}

function ReportPage() {
  __useUiLanguage();
  const [category, setCategory] = useState("");
  const [details, setDetails] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [tickets, setTickets] = useState([]);
  // A16: requests go to the admin support inbox; replies arrive in notifications and below.
  const categories = ["Bug", "Coins not received", "Payout question", "Hacked account", "Data request", "Safety", "Idea"];
  const loadTickets = () => supportService.myTickets().then((response) => setTickets(response.data.data.tickets || [])).catch(() => {});
  useEffect(() => { void loadTickets(); }, []);
  const send = async (event) => {
    event.preventDefault();
    if (!details.trim() || busy) return;
    setBusy(true); setError("");
    try {
      await supportService.create({ category: category || "Bug", text: details.trim() });
      setSent(true); setDetails(""); setCategory("");
      void loadTickets();
    } catch (requestError) { setError(requestError?.response?.data?.message || "Could not send. Please try again."); } finally { setBusy(false); }
  };
  return <>
    <PageHeader title={__msg("settings.reportAProblem")} />
    <form className="support-report-form" onSubmit={send}>
      <p className="support-report-intro">{__msg("settings.tellUsWhatBrokeOrWhatFeelsWrongA")}</p>
      <div className="support-report-categories">{categories.map((item) => <button aria-pressed={category === item} key={item} onClick={() => setCategory(item)} type="button">{optionLabel(item)}</button>)}</div>
      <textarea aria-label={__msg("settings.whatHappened")} maxLength={2000} onChange={(event) => { setDetails(event.target.value); setSent(false); }} placeholder={__msg("settings.whatHappened")} required rows={5} value={details} />
      <button className="support-report-send" disabled={busy} type="submit">{__msg("fanWeb.send")}</button>
      {sent ? <p className="support-report-sent" role="status">Thanks, we got it. We usually reply within 24 hours. You'll see our reply in your notifications.</p> : null}
      {error ? <p className="support-report-sent" role="alert">{error}</p> : null}
      <p className="support-report-note">{__msg("settings.badContentReportItFasterViaRightOnThe")}</p>
      <MySupportRequests onChanged={loadTickets} tickets={tickets} />
    </form>
  </>;
}

function AboutPage() {
  __useUiLanguage();
  return <><PageHeader prototype title={__msg("settings.about")} /><div className="support-about-intro"><div className="support-about-logo"><span className="text-atseen-blue">@</span>{__msg("branding.seen")}</div><p className="mt-1 text-xs text-white/60">{__msg("settings.beSeenGetPaid")}</p></div><TextSections sections={[["What we believe", [["", "Social media made everyone watch a few. We think it should pay the many. Every person sees something worth showing — a morning, a city, a craft, a recovery, a first try. @seen turns being seen into income: not for influencers, for people."]]],["How it works", [["", "You post Seens — short chaptered pieces of real life. Free, always. When people want more of your world, they subscribe to it: one world per creator, one honest monthly price. Fans spend coins; creators earn dollars, instantly and automatically. @seen takes a share and never charges creators a fee to exist."]]],["How we build", [["", "Small team, big taste. Thin lines, quiet toasts, no dark patterns, no paywalled analytics, notifications that respect you, views that stay silent. Six languages from day one: English, العربية, Русский, Español, Français, Português. Built in Europe, GDPR-level privacy for everyone."]]]]} /><footer className="support-about-contact"><a href="mailto:hello@atseen.com">{__msg("settings.helloAtseenCom")}</a><span className="ms-2 text-xs text-white/40">{__msg("settings.atseenCom")}</span></footer></>;
}

export default function SupportPage() {
  __useUiLanguage();
  const { section } = useParams();
  return <main className={`support-help-page${section === "about" ? " support-about-page" : ""}${section === "report" ? " support-report-page" : ""}`}>{section === "report" ? <ReportPage /> : section === "about" ? <AboutPage /> : <><PageHeader title={section === "terms" ? __msg("settings.termsPrivacy") : __msg("settings.helpCenter")} /><TextSections sections={section === "terms" ? termsSections : helpSections} /><a className="support-contact" href="mailto:hello@atseen.com">{__msg("settings.helloAtseenCom")}</a></>}</main>;
}
