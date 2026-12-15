/* i18n-source-migrated */
import { msg as __msg } from "../i18n/runtime.js";
import { useLanguage as __useUiLanguage } from "../hooks/useLanguage.js";
import { Suspense, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { FiActivity, FiAlertTriangle, FiBarChart2, FiBell, FiCreditCard, FiDollarSign, FiFileText, FiGift, FiGlobe, FiHome, FiLogOut, FiMail, FiMenu, FiMoon, FiSun, FiSettings, FiShield, FiSliders, FiStar, FiUsers, FiX } from "react-icons/fi";
import { useAuth } from "../hooks/useAuth";
import { resolveMediaUrl } from "../utils/media";
import CenterRouteLoading, { CenterRefreshOverlay } from "../components/common/CenterRouteLoading";
import { adminService } from "../services/adminService";
import "../styles/adminTheme.css";
import AdminDialogProvider from "../components/admin/AdminDialogProvider";

const navigation = [
  { get title() { return __msg("stories.overview"); }, links: [{ get label() { return __msg("layouts.dashboard"); }, to: "/admin/dashboard", icon: FiHome }, { get label() { return __msg("layouts.analytics"); }, to: "/admin/analytics", icon: FiBarChart2 }, { get label() { return __msg("discover.recommendations"); }, to: "/admin/recommendations", icon: FiSliders }] },
  { get title() { return __msg("search.people"); }, links: [{ label: "Business verification", to: "/admin/business-verifications", icon: FiShield }, { get label() { return __msg("layouts.users"); }, to: "/admin/users", icon: FiUsers }, { get label() { return __msg("layouts.identityVerification"); }, to: "/admin/identity-verifications", icon: FiShield }, { get label() { return __msg("layouts.creatorApplications"); }, to: "/admin/creator-verifications", icon: FiShield }, { get label() { return __msg("layouts.verifiedCreators"); }, to: "/admin/verified-creators", icon: FiStar }] },
  { get title() { return __msg("layouts.trustSafety"); }, links: [{ label: "World approvals", to: "/admin/world-approvals", icon: FiShield }, { label: "Paid Seen approvals", to: "/admin/paid-seen-approvals", icon: FiFileText }, { label: "All report queue", to: "/admin/safety", icon: FiAlertTriangle }, { label: "Username protection", to: "/admin/username-protection", icon: FiShield }, { label: "Payment filter", to: "/admin/payment-filter", icon: FiShield }, { label: "Limited reach", to: "/admin/limited-reach", icon: FiShield }, { label: "Message review", to: "/admin/message-reports", icon: FiAlertTriangle }, { label: "User & profile review", to: "/admin/user-reports", icon: FiAlertTriangle }, { label: "Post & content review", to: "/admin/post-reports", icon: FiFileText }] },
  { get title() { return __msg("layouts.commerce"); }, links: [{ label: "Money overview", to: "/admin/money-overview", icon: FiBarChart2 }, { label: "Payout operations", to: "/admin/payouts", icon: FiDollarSign }, { label: "Country feature controls", to: "/admin/country-features", icon: FiGlobe }, { label: "Direct Access escrow", to: "/admin/direct-access-escrow", icon: FiCreditCard }, { label: "Creator referrals", to: "/admin/creator-referrals", icon: FiUsers }, { get label() { return __msg("layouts.financialOperations"); }, to: "/admin/financial", icon: FiCreditCard }, { get label() { return __msg("system.AdminLayout.7ecd315515"); }, to: "/admin/finance/users", icon: FiCreditCard }, { label: "World memberships", to: "/admin/world-memberships", icon: FiUsers }, { get label() { return __msg("layouts.bankReviews"); }, to: "/admin/bank-reviews", icon: FiCreditCard }, { get label() { return __msg("layouts.giftCatalog"); }, to: "/admin/gifts", icon: FiGift }] },
  { get title() { return __msg("layouts.communication"); }, links: [{ label: "Booking disputes", to: "/admin/support-inbox", icon: FiMail }, { label: "Creator announcements", to: "/admin/creator-announcements", icon: FiBell }, { get label() { return __msg("layouts.welcomeEmail"); }, to: "/admin/welcome-email", icon: FiMail }] },
  { get title() { return __msg("layouts.administration"); }, links: [{ get label() { return __msg("system.AdminLayout.428dd57903"); }, to: "/admin/staff", icon: FiUsers }, { get label() { return __msg("system.AdminLayout.823619e079"); }, to: "/admin/governance", icon: FiShield }, { label: "Alert delivery", to: "/admin/alert-settings", icon: FiShield }, { label: "Monitoring", to: "/admin/monitoring", icon: FiActivity }, { get label() { return __msg("system.AdminLayout.ee833cade6"); }, to: "/admin/content-export", icon: FiFileText }] },
  { title: "Launch tools", links: [{ label: "Owner daily view", to: "/admin/owner-view", icon: FiBarChart2 }, { label: "Support requests", to: "/admin/support-requests", icon: FiMail }, { label: "Boost & pin", to: "/admin/discover-boosts", icon: FiStar }, { label: "Dream review", to: "/admin/dream-review", icon: FiGift }, { label: "Buy & Sell rules", to: "/admin/buy-sell-rules", icon: FiSliders }, { label: "Child safety", to: "/admin/child-safety", icon: FiAlertTriangle }] }, // batch 2
];

const pathPermissions = { "/admin/business-verifications": "verification.view", "/admin/support-inbox": "moderation.view",
  "/admin/dashboard": "dashboard.view", "/admin/analytics": "analytics.view", "/admin/recommendations": "recommendations.manage",
  "/admin/users": "users.view", "/admin/identity-verifications": "verification.view", "/admin/creator-verifications": "verification.view", "/admin/verified-creators": "verification.view",
  "/admin/world-approvals": "moderation.view", "/admin/paid-seen-approvals": "moderation.view", "/admin/safety": "moderation.view", "/admin/username-protection": "moderation.view", "/admin/payment-filter": "moderation.view", "/admin/limited-reach": "moderation.view", "/admin/message-reports": "moderation.view", "/admin/user-reports": "moderation.view", "/admin/post-reports": "moderation.view",
  "/admin/money-overview": "finance.view", "/admin/payouts": "finance.view", "/admin/country-features": "finance.view", "/admin/direct-access-escrow": "finance.view", "/admin/creator-referrals": "finance.view", "/admin/financial": "finance.view", "/admin/finance/users": "finance.view", "/admin/world-memberships": "finance.view", "/admin/bank-reviews": "finance.view", "/admin/gifts": "gifts.manage",
  "/admin/creator-announcements": "announcements.view", "/admin/welcome-email": "welcome_email.manage", "/admin/governance": "governance.view", "/admin/alert-settings": "governance.view", "/admin/monitoring": "governance.view", "/admin/content-export": "exports.manage",
  "/admin/owner-view": "governance.manage", "/admin/support-requests": "users.view", "/admin/discover-boosts": "recommendations.manage", "/admin/dream-review": "moderation.view", "/admin/buy-sell-rules": "moderation.view", "/admin/child-safety": "moderation.view",
};
const permissionForPath = (path) => Object.entries(pathPermissions).sort((a, b) => b[0].length - a[0].length).find(([route]) => path === route || path.startsWith(`${route}/`))?.[1];

function AdminLayout() {
  __useUiLanguage();
  const { logout, user } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem("onlyme-admin-theme") === "light" ? "light" : "dark"; }
    catch { return "dark"; }
  });
  useEffect(() => {
    try { localStorage.setItem("onlyme-admin-theme", theme); } catch { /* Storage may be unavailable. */ }
  }, [theme]);
  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    const previousFocus = document.activeElement;
    document.body.style.overflow = "hidden";
    const desktop = window.matchMedia("(min-width: 1024px)");
    const onResize = () => { if (desktop.matches) setOpen(false); };
    desktop.addEventListener("change", onResize);
    const onKey = (event) => {
      if (event.key === "Escape") setOpen(false);
      if (event.key !== "Tab" || desktop.matches) return;
      const items = [...document.querySelectorAll('#admin-navigation a, #admin-navigation button')].filter((item) => item.getClientRects().length && getComputedStyle(item).display !== "none");
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener("keydown", onKey);
    document.querySelector(".admin-sidebar-nav a")?.focus();
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
      desktop.removeEventListener("change", onResize);
      previousFocus?.focus?.();
    };
  }, [open]);
  const adminRole = user?.adminRole || "MAIN_ADMIN";
  // Security enrollment is an account self-service route, not a role-granted
  // admin feature. It must remain usable when 2FA is still required and when
  // the role-policy request is unavailable; otherwise the layout hides the
  // very screen needed to unlock the admin console.
  const isAccountSelfServicePath = ["/admin/profile", "/admin/security"].includes(location.pathname);
  const accessQuery = useQuery({
    queryKey: ["admin", "my-access", adminRole],
    queryFn: () => adminService.getMyAccess().then((response) => response.data.data),
    enabled: !isAccountSelfServicePath,
    staleTime: 30000,
  });
  const accessErrorStatus = accessQuery.error?.response?.status;
  useEffect(() => { if (accessErrorStatus === 401) void logout(); }, [accessErrorStatus, logout]);
  const permissions = new Set(accessQuery.data?.permissions || []);
  const identityAccess = !user?.adminReadOnly && ["MAIN_ADMIN", "MODERATOR"].includes(adminRole);
  const isIdentityPath = (path) => ["/admin/business-verifications", "/admin/identity-verifications", "/admin/creator-verifications"].some((route) => path === route || path.startsWith(`${route}/`));
  const canSee = (path) => (!isIdentityPath(path) || identityAccess) && (adminRole === "MAIN_ADMIN" || (permissionForPath(path) && permissions.has(permissionForPath(path))));
  const visibleNavigation = navigation.map((section) => ({ ...section, links: section.links.filter((item) => ["/admin/staff", "/admin/monitoring"].includes(item.to) ? adminRole === "MAIN_ADMIN" && !(item.to === "/admin/staff" && user?.adminReadOnly) : canSee(item.to)) })).filter((section) => section.links.length);
  const activeItem = visibleNavigation.flatMap((section) => section.links).find((item) => location.pathname === item.to || location.pathname.startsWith(`${item.to}/`));
  const currentPermission = permissionForPath(location.pathname);
  const denied = (isIdentityPath(location.pathname) && !identityAccess) || (user?.adminReadOnly && location.pathname.startsWith("/admin/staff")) || (adminRole !== "MAIN_ADMIN" && currentPermission && accessQuery.isSuccess && !permissions.has(currentPermission));
  const accessUnavailable = !isAccountSelfServicePath && adminRole !== "MAIN_ADMIN" && accessQuery.isError && accessErrorStatus !== 401;

  return (
    <div data-admin-theme={theme} className="admin-shell min-h-screen bg-slate-100 text-slate-900"><AdminDialogProvider>
      <a className="admin-skip" href="#admin-content">Skip to content</a>
      {open && <button aria-label={__msg("layouts.closeNavigation")} className="fixed inset-0 z-40 bg-slate-950/30 lg:hidden" onClick={() => setOpen(false)} type="button" />}
      <aside id="admin-navigation" aria-label="Admin navigation" className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5">
          <Link className="flex items-center gap-3" to="/admin/dashboard"><span className="grid h-9 w-9 place-items-center rounded-xl bg-orange-500 font-black text-white">@</span><span><strong className="block leading-none">{__msg("layout.onlyme")}</strong><small className="text-xs text-slate-400">{__msg("layouts.adminConsole")}</small></span></Link>
          <button aria-label="Close navigation" className="rounded-lg p-2 text-slate-500 lg:hidden" onClick={() => setOpen(false)} type="button"><FiX /></button>
        </div>
        <nav className="admin-sidebar-nav min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
          {visibleNavigation.map((section) => <section key={section.title}><p dir="auto" className="px-3 pb-2 pt-4 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">{section.title}</p>{section.links.map((item) => <NavLink className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${isActive ? "bg-orange-50 text-orange-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"}`} key={item.to} onClick={() => setOpen(false)} to={item.to}><item.icon className="text-lg" /><span>{item.label}</span></NavLink>)}</section>)}
          <p className="px-3 pb-2 pt-6 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">{__msg("layouts.account")}</p>
          <NavLink className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${isActive ? "bg-orange-50 text-orange-600" : "text-slate-600 hover:bg-slate-50"}`} to="/admin/profile"><FiSettings className="text-lg" />{__msg("layouts.profileSettings")}</NavLink>
          <NavLink className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${isActive ? "bg-orange-50 text-orange-600" : "text-slate-600 hover:bg-slate-50"}`} to="/admin/security"><FiShield className="text-lg" />Security &amp; 2FA</NavLink>
          <Link className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50" to="/"><FiActivity className="text-lg" />{__msg("layouts.viewPlatform")}</Link>
        </nav>
        <div className="border-t border-slate-100 p-3"><button className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50" onClick={logout} type="button"><FiLogOut className="text-lg" />{__msg("layouts.logOut")}</button></div>
      </aside>
      <div className="lg:ps-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3"><button aria-expanded={open} aria-controls="admin-navigation" aria-label={__msg("layouts.openAdminNavigation")} className="rounded-lg border border-slate-200 p-2 text-slate-600 lg:hidden" onClick={() => setOpen(true)} type="button"><FiMenu /></button><div><p className="text-sm font-bold">{activeItem?.label || __msg("layouts.administration")}</p><p className="hidden text-xs text-slate-400 sm:block">{__msg("layouts.onlymeAdminConsole")}</p></div></div>
          <div className="flex items-center gap-3"><button className="admin-theme-switch" type="button" onClick={() => setTheme((value) => value === "dark" ? "light" : "dark")} aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}>{theme === "dark" ? <FiSun aria-hidden="true" /> : <FiMoon aria-hidden="true" />}<span className="hidden sm:inline">{theme === "dark" ? "Light" : "Dark"}</span></button>{user?.adminReadOnly ? <span className="rounded-full bg-blue-50 px-3 py-1 text-[11px] font-black text-blue-700">READ-ONLY TEST</span> : null}<div className="hidden text-end sm:block"><p dir="auto" className="text-sm font-semibold">{user?.name}</p><p className="text-xs capitalize text-slate-400">{adminRole.replace("_", " ").toLowerCase()}</p></div><span className="grid h-9 w-9 overflow-hidden rounded-full bg-slate-900 text-sm font-bold text-white">{user?.avatar ? <img alt={user.name} className="h-full w-full object-cover" src={resolveMediaUrl(user.avatar)} /> : <span className="grid place-items-center">{user?.name?.slice(0, 1)}</span>}</span></div>
        </header>
        <main id="admin-content" tabIndex={-1} className={`admin-main relative min-h-[calc(100vh-4rem)] p-4 sm:p-6 xl:p-8${user?.adminReadOnly ? " admin-read-only" : ""}`}><CenterRefreshOverlay light />{!isAccountSelfServicePath && accessQuery.isLoading ? <CenterRouteLoading light /> : accessUnavailable ? <section className="mx-auto mt-16 max-w-xl rounded-3xl border border-red-200 bg-white p-10 text-center shadow-sm"><FiAlertTriangle className="mx-auto text-4xl text-red-300" /><h1 className="mt-4 text-2xl font-black">Could not load role access</h1><p className="mt-2 text-sm leading-6 text-slate-500">Your permissions could not be checked. No access decision was made.</p><button className="mt-6 rounded-xl bg-slate-900 px-5 py-3 text-sm font-black text-white" onClick={() => accessQuery.refetch()} type="button">Try again</button></section> : denied ? <section className="mx-auto mt-16 max-w-xl rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-sm"><FiShield className="mx-auto text-4xl text-slate-300" /><h1 className="mt-4 text-2xl font-black">Access not assigned</h1><p className="mt-2 text-sm leading-6 text-slate-500">Your role does not currently include this page. Ask a Main Admin to update the role access policy.</p>{visibleNavigation[0]?.links[0] ? <Link className="mt-6 inline-flex rounded-xl bg-slate-900 px-5 py-3 text-sm font-black text-white" to={visibleNavigation[0].links[0].to}>Open an available page</Link> : null}</section> : <Suspense fallback={<CenterRouteLoading light />}><Outlet /></Suspense>}</main>
      </div>
    </AdminDialogProvider></div>
  );
}

export default AdminLayout;


