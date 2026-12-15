import AdminTable from "../../components/admin/AdminTable";
import AdminSelect from "../../components/admin/AdminSelect";
import { accountAge } from "../../../shared/accountAge.js";
import { enumLabel as __enumLabel } from "../../i18n/runtime.js";
import { getLocale as __uiLocale } from "../../i18n/runtime.js";
/* i18n-source-migrated */
import { msg as __msg } from "../../i18n/runtime.js";
import { useLanguage as __useUiLanguage } from "../../hooks/useLanguage.js";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FiExternalLink, FiSearch, FiShield, FiUsers, FiX } from "react-icons/fi";
import Loader from "../../components/common/Loader";
import AdminVerificationStatusBadge from "../../components/admin/AdminVerificationStatusBadge";
import { adminService } from "../../services/adminService";
import { adminVerificationService } from "../../services/adminVerificationService";
import { useAuth } from "../../hooks/useAuth";
import { useAdminDialog } from "../../components/admin/AdminDialogProvider";
import { confirmAccountAction } from "../../utils/confirmAccountAction";

const actionClass = "rounded-lg px-3 py-1.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-40";
const isApprovedCreator = (user) => ["fan", "creator"].includes(user.role) && user.creatorApprovalStatus === "approved";
const effectiveRole = (user) => isApprovedCreator(user) ? "creator" : user.role === "creator" ? "fan" : user.role;

function UserManagement({ fixedRole = null }) {
  __useUiLanguage();
  const dialog = useAdminDialog();
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [role, setRole] = useState("all");
  const [profileType, setProfileType] = useState("all");
  const [accountType, setAccountType] = useState("all");
  const [accountStatus, setAccountStatus] = useState("all");
  const [selectedIds, setSelectedIds] = useState([]);
  const selectedRole = fixedRole || role;
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [search]);
  const usersQuery = useQuery({
    queryKey: ["admin", "users", accountType, profileType, debouncedSearch, accountStatus],
    queryFn: () => adminService.getUsers({ ...(accountStatus === "all" ? {} : { status: accountStatus }), ...(profileType === "all" ? {} : { profileAccountType: profileType }), ...(accountType === "all" ? {} : { accountType }), ...(debouncedSearch ? { search: debouncedSearch } : {}) }).then((response) => response.data.data.users),
    placeholderData: (previous) => previous,
  });
  const verificationsQuery = useQuery({ queryKey: ["admin", "creator-verification-summaries"], queryFn: adminVerificationService.listAll, enabled: selectedRole !== "fan" });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin"] });
  const [notice, setNotice] = useState(""); // B20: short confirmation after an action
  const statusMutation = useMutation({ mutationFn: ({ userId, status, reason }) => adminService.updateUserStatus(userId, status, reason), onSuccess: (_response, { status }) => { setNotice(`Account ${status === "suspended" ? "suspended" : "activated"} and recorded in the audit log.`); refresh(); } });
  const bulkMutation = useMutation({ mutationFn: adminService.bulkUpdateUsers, onSuccess: (_response, { userIds }) => { setNotice(`${userIds.length} account(s) updated and recorded in the audit log.`); setSelectedIds([]); refresh(); } });
  const verificationByCreator = useMemo(() => new Map((verificationsQuery.data || []).map((item) => [item.creator?._id, item])), [verificationsQuery.data]);
  const users = useMemo(() => (usersQuery.data || []).filter((user) => selectedRole === "all" || effectiveRole(user) === selectedRole), [selectedRole, usersQuery.data]);
  const changeStatus = async (user) => {
    const status = user.status === "active" ? "suspended" : "active";
    const reason = await confirmAccountAction(dialog, { title: `${status === "suspended" ? "Suspend" : "Activate"} @${user.username}?`, inputLabel: "Audit reason (3–500 characters)", tone: status === "suspended" ? "danger" : "warning" });
    if (reason) statusMutation.mutate({ userId: user._id, status, reason });
  };
  const applyBulk = async (change) => {
    const userIds = [...selectedIds];
    const reason = await confirmAccountAction(dialog, { title: `Set ${change.status || change.accountType} for ${userIds.length} selected account(s)?`, description: users.filter((user) => userIds.includes(user._id)).map((user) => `@${user.username}`).join(", "), inputLabel: "Audit reason (3–500 characters)", confirmLabel: "Apply bulk change", tone: change.status === "suspended" ? "danger" : "warning" });
    if (reason) bulkMutation.mutate({ userIds, reason, confirmed: true, ...change });
  };

  if (usersQuery.isLoading) return <div className="text-slate-600"><Loader label={__msg("admin.loadingUsers")} /></div>;
  if (usersQuery.isError) return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">{__msg("admin.unableToLoadUsers")}</p>;
  const pageTitle = fixedRole === "fan" ? __msg("admin.fanManagement") : fixedRole === "creator" ? __msg("admin.creatorManagement") : __msg("admin.userManagement");
  const pageDescription = fixedRole === "fan" ? __msg("admin.reviewFanAccountsAndControlTheirPlatformAccess") : fixedRole === "creator" ? __msg("admin.manageCreatorAccountsAndOpenTheirSeparateVerification") : __msg("admin.managePlatformAccountAccess");

  return <div className="mx-auto max-w-[1600px]"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-500">{__msg("admin.accounts")}</p><h1 className="mt-1 text-2xl font-black sm:text-3xl">{pageTitle}</h1><p className="mt-1 text-sm text-slate-500">{pageDescription}</p></div>
    {notice && !statusMutation.isError && !bulkMutation.isError ? <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-bold text-emerald-700" role="status">{notice}</p> : null}
    {(statusMutation.isError || bulkMutation.isError) ? <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{statusMutation.error?.response?.data?.message || bulkMutation.error?.response?.data?.message || __msg("admin.unableToUpdateUsers")}</p> : null}
    {search.trim() && debouncedSearch === search.trim() && !usersQuery.isFetching && users.length === 1 ? <Link className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-black text-white" to={`/admin/users/${users[0]._id}`}><FiShield />{__msg("fan.open")} {users[0].name} {__msg("system.UserManagement.b6af7691e1")}</Link> : null}
    <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="admin-users-controls"><div className="admin-users-toolbar">
  <label className="admin-users-filter admin-users-filter-search"><span>Search</span><div className="relative"><FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input aria-label={__msg("admin.search", { value0: fixedRole ? fixedRole + "s" : "users" })} autoComplete="off" className="w-full rounded-xl border border-slate-200 py-2.5 ps-10 pe-10 text-sm outline-none" onChange={event => setSearch(event.target.value)} placeholder="Name, username or email" value={search} />{usersQuery.isFetching ? <span aria-label="Searching" className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin rounded-full border-2 border-slate-200 border-t-blue-500" role="status" /> : search ? <button aria-label="Clear search" className="absolute right-1 top-1/2 grid w-9 -translate-y-1/2 place-items-center rounded-lg text-slate-400" onClick={() => setSearch("")} type="button"><FiX aria-hidden="true" /></button> : null}</div></label>
  <label className="admin-users-filter"><span>Profile type</span><AdminSelect aria-label="Filter users by profile type" className="w-full" value={profileType} onChange={event => { setProfileType(event.target.value); setSelectedIds([]); }}><option value="all">All types</option><option value="business">Business</option><option value="creator">Creator</option><option value="personal">Personal</option></AdminSelect></label>
  <label className="admin-users-filter"><span>Account status</span><AdminSelect aria-label="Filter users by account status" className="w-full" value={accountStatus} onChange={event => { setAccountStatus(event.target.value); setSelectedIds([]); }}><option value="all">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option></AdminSelect></label>
  <div className="admin-users-filter admin-users-filter-dataset"><span>Data set</span><AdminSelect aria-label="Filter users by data set" className="admin-users-dataset-select" value={accountType} onChange={event => { setAccountType(event.target.value); setSelectedIds([]); }}><option value="all">All</option><option value="REAL">Real</option><option value="SEED">Seed</option><option value="TEST">Test</option></AdminSelect><div aria-label="Filter users by data set" className="admin-segmented admin-users-dataset-segments" role="group">{["all", "REAL", "SEED", "TEST"].map(item => <button aria-pressed={accountType === item} key={item} onClick={() => { setAccountType(item); setSelectedIds([]); }} type="button">{item === "all" ? "All" : item.charAt(0) + item.slice(1).toLowerCase()}</button>)}</div></div>
  {!fixedRole ? <div className="admin-users-filter admin-users-filter-role"><span>Role</span><div aria-label="Filter users by role" className="admin-segmented" role="group">{["all", "fan", "creator", "admin"].map(item => <button aria-pressed={role === item} key={item} onClick={() => setRole(item)} type="button">{item.charAt(0).toUpperCase() + item.slice(1)}</button>)}</div></div> : null}
</div>{selectedIds.length ? <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3" data-admin-action><strong className="me-2 text-xs">{selectedIds.length} {__msg("admin.selected")}</strong>{["REAL", "SEED", "TEST"].map((type) => <button className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold shadow-sm" disabled={bulkMutation.isPending} key={type} onClick={() => applyBulk({ accountType: type })} type="button">{__msg("admin.set")} {type}</button>)}<button className="rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-800" onClick={() => applyBulk({ status: "suspended" })} type="button">{__msg("admin.suspend")}</button><button className="rounded-lg bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800" onClick={() => applyBulk({ status: "active" })} type="button">{__msg("admin.activate")}</button></div> : null}</div>
      <div className="overflow-x-auto"><AdminTable aria-label="Users" mobileVisibleColumns={fixedRole === "fan" ? [2, 3, 5, 6] : [2, 3, 7, 8]} mobileDetailsLabel="Account details" className="w-full min-w-[1150px] text-start text-sm"><thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500"><tr><th className="px-4 py-3"><input aria-label={__msg("admin.selectAllVisibleUsers")} checked={users.length > 0 && users.every((user) => selectedIds.includes(user._id))} onChange={(event) => setSelectedIds(event.target.checked ? users.filter((user) => currentUser?.id !== user._id).map((user) => user._id) : [])} type="checkbox" /></th><th className="px-4 py-3">{__msg("admin.user")}</th><th className="px-4 py-3">{__msg("content.type")}</th><th className="px-4 py-3">{__msg("admin.role")}</th>{fixedRole !== "fan" ? <><th className="px-4 py-3">{__msg("admin.creatorAccess")}</th><th className="px-4 py-3">{__msg("social.verification")}</th></> : null}<th className="px-4 py-3">Birth date / age</th><th className="px-4 py-3">{__msg("layouts.account")}</th><th className="px-4 py-3">{__msg("fan.joined")}</th><th className="px-4 py-3 text-end">{__msg("admin.actions")}</th></tr></thead><tbody className="divide-y divide-slate-100">{users.map((user) => { const age = accountAge(user.dateOfBirth); const creator = isApprovedCreator(user); const verification = creator ? verificationByCreator.get(user._id) : null; const busy = statusMutation.isPending; return <tr className="hover:bg-slate-50/70" key={user._id}><td className="px-4 py-3"><input aria-label={__msg("admin.select", { value0: user.username })} checked={selectedIds.includes(user._id)} disabled={currentUser?.id === user._id} onChange={() => setSelectedIds((ids) => ids.includes(user._id) ? ids.filter((id) => id !== user._id) : [...ids, user._id])} type="checkbox" /></td><td className="admin-user-identity px-4 py-3"><Link to={`/admin/users/${user._id}`} className="font-bold text-slate-900 underline">{user.name}</Link><p dir="auto" className="mt-0.5 text-xs text-slate-500"><bdi dir="ltr">@{user.username}</bdi> · {user.email}</p></td><td className="px-4 py-3"><span className={`rounded-full px-2 py-1 text-xs font-black ${user.accountType === "TEST" ? "bg-violet-100 text-violet-700" : user.accountType === "REAL" ? "bg-blue-100 text-blue-700" : "bg-amber-100 text-amber-700"}`}>{user.accountType || __msg("admin.seed_92149c")}</span></td><td className="px-4 py-3 capitalize text-slate-600">{effectiveRole(user)}<small className="block text-slate-400">{String(user.profileAccountType || user.profileType || "personal").toLowerCase()}</small></td>{fixedRole !== "fan" ? <><td className="px-4 py-3 capitalize text-slate-600">{creator ? user.creatorApprovalStatus : "—"}</td><td className="px-4 py-3">{creator ? verification ? <AdminVerificationStatusBadge status={verification.status} /> : verificationsQuery.isLoading ? <span className="text-xs text-slate-400">{__msg("financial.loading")}</span> : <span className="text-xs text-slate-400">{__msg("admin.notAvailable")}</span> : <span className="text-slate-300">—</span>}</td></> : null}<td className="px-4 py-3"><p>{user.dateOfBirth ? String(user.dateOfBirth).slice(0, 10) : __msg("settings.dateOfBirthNotSet")}</p><p className={age !== null && age < 18 ? "font-bold text-red-700" : "text-slate-500"}>{age === null ? __msg("admin.notAvailable") : `${age} \u00b7 ${age < 18 ? __msg("settings.minimumAgeRequired") : __msg("settings.18OrOlder")}`}</p></td><td className="px-4 py-3"><span className={`rounded-full px-2 py-1 text-xs font-bold ${user.status === "active" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}>{__enumLabel(user.status)}</span></td><td className="px-4 py-3 text-slate-500">{new Date(user.createdAt).toLocaleDateString(__uiLocale())}</td><td className="px-4 py-3"><div className="flex justify-end gap-1.5">{creator ? <><a className={`${actionClass} inline-flex items-center gap-1 bg-slate-100 text-slate-600 hover:bg-slate-200`} href={`/creators/${user.username}`} rel="noreferrer" target="_blank">{__msg("social.profile")} <FiExternalLink /></a><Link className={`${actionClass} inline-flex items-center gap-1 bg-orange-50 text-orange-700 hover:bg-orange-100`} to={verification ? `/admin/creator-verifications/${verification.id}` : `/admin/creator-verifications?search=${encodeURIComponent(user.username)}`}><FiShield />{__msg("admin.review")}</Link></> : null}<button className={`${actionClass} bg-slate-100 text-slate-600 hover:bg-slate-200`} data-admin-action disabled={busy || currentUser?.id === user._id || (user.status !== "active" && age !== null && age < 18)} onClick={() => changeStatus(user)} type="button">{user.status === "active" ? __msg("admin.suspend") : __msg("admin.activate")}</button></div></td></tr>; })}</tbody></AdminTable></div>
      {!users.length ? <div className="grid place-items-center p-12 text-center"><FiUsers className="text-3xl text-slate-300" /><p className="mt-2 text-sm font-semibold text-slate-500">{__msg("admin.noUsersMatchYourFilters")}</p></div> : null}
    </section></div>;
}
export default UserManagement;
